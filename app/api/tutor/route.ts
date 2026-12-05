/**
 * API route: POST /api/tutor
 * 
 * Request body (per ai-prompt-architecture.md §6 & architecture-and-security.md §7):
 *   - learner_answer: string (the text the learner submitted this turn)
 *   - turn_number: 1 | 2 | 3 (which turn of the current run this is)
 *   - run_id?: string (opaque run identifier; app uses client-held state + server-validated pattern)
 * 
 * Response (200, canonical JSON per ai-prompt-architecture.md §5):
 *   - intent, verdict, misconception, hint_level, hint_text, clarification,
 *     reveal_solution, label, evidence, next_step, injection_suspected, model_version
 * 
 * Error responses:
 *   - 400 VALIDATION_ERROR (invalid input)
 *   - 429 RATE_LIMIT (too many calls per IP)
 *   - 502 PROVIDER_ALL_FAILED (all AI providers exhausted → fallback JSON returned in body)
 *   - 504 PROVIDER_TIMEOUT (individual provider timeout)
 *
 * ID references: AI-01, AI-07, SEC-01 through SEC-09
 */

import { NextResponse } from "next/server";
import { stripFences, safeParseJSON, tryParseAndValidate, type AIResponse } from "@lib/schema";
import { TUTOR_CONSTITUTION, buildConceptCardL1, buildPromptL2, RESPONSE_CONTRACT } from "@lib/prompt-builder";
import type { RunState, Verdict, HintLevel, Label } from "@lib/types";
import { callGemini, callOpenRouter } from "@lib/providers";
import { CONCEPT_CARD, SHOW_SOLUTION_PHRASES } from "@lib/concept-card";

// ---------------------------------------------------------------------------
// Input validation helpers (SEC-06..09)
// ---------------------------------------------------------------------------

/** Max characters for learner_answer */
const MAX_LEARNER_answer_LENGTH = 1000;

/** Show-solution phrase trigger set (SEC-08) */
const SHOW_SOLUTION_PHRASE_SET = new Set([
  "show me the answer",
  "show solution",
  "give me the answer",
  "reveal answer",
]);

/** Check if learner answer contains code fences or backticks (SEC-06) */
function containsCodeMarkdown(text: string): boolean {
  return /```|`[^`]```/.test(text);
}

/** Validate and sanitize learner_answer */
function validateLearnerAnswer(ans: string): { ok: true; sanitized: string } | { ok: false; message: string } {
  if (typeof ans !== "string") {
    return { ok: false, message: "learner_answer must be a string" };
  }
  if (ans.length > MAX_LEARNER_answer_LENGTH) {
    return { ok: false, message: `learner_answer exceeds ${MAX_LEARNER_answer_LENGTH} characters` };
  }
  if (containsCodeMarkdown(ans)) {
    return { ok: false, message: "learner_answer must not contain code fences or backticks" };
  }
  // Strip HTML/JS tags (simple regex; not a full sanitiser but prevents XSS basics)
  const sanitized = ans.replace(/<[^>]*>/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return { ok: true, sanitized };
}

/** Validate turn_number */
function validateTurnNumber(n: unknown): n is 1 | 2 | 3 {
  return typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= 3;
}

/** Check if the answer is a Show Solution request (SEC-08) */
function isShowSolutionRequest(text: string): boolean {
  const lower = text.trim().toLowerCase();
  return SHOW_SOLUTION_PHRASE_SET.has(lower);
}

// ---------------------------------------------------------------------------
// Prompt builder helper for the route
// ---------------------------------------------------------------------------

/**
 * Build the full L0-L3 prompt for the current turn.
 * The route calls this with the FSM state and learner context.
 */
function buildTutorPrompt(
  constitution: string,
  conceptCardL1: string,
  turnNumber: 1 | 2 | 3,
  hintCount: 0 | 1 | 2,
  clarificationUsed: boolean,
  learnerAnswer: string,
  lastAiJson?: string
): string {
  const l2 = buildPromptL2({
    learner_answer: learnerAnswer,
    turn_number: turnNumber,
    hint_count: hintCount,
    clarification_used: clarificationUsed,
    last_ai_json: lastAiJson,
  });

  return [
    constitution,           // L0
    conceptCardL1,          // L1
    l2,                     // L2
    RESPONSE_CONTRACT,      // L3
  ].join("\n\n");
}

// ---------------------------------------------------------------------------
// Rate limiting (simple in-memory; for production use a proper store)
// ---------------------------------------------------------------------------

const rateLimitStore = new Map<string, { count: number; reset: number }>();

function checkRateLimit(ip: string): { allowed: boolean; remaining: number } {
  const now = Date.now();
  const entry = rateLimitStore.get(ip) || { count: 0, reset: now + 60000 };

  if (now > entry.reset) {
    // Window expired
    entry.count = 0;
    entry.reset = now + 60000;
  }

  if (entry.count >= 60) {
    return { allowed: false, remaining: 0 };
  }

  entry.count++;
  rateLimitStore.set(ip, entry);
  return { allowed: true, remaining: 60 - entry.count };
}

// ---------------------------------------------------------------------------
// Export the handler
// ---------------------------------------------------------------------------

export async function POST(request: Request) {
  const ip = request.headers.get("x-forwarded-for") || "unknown";

  // Rate limit check
  const rateOk = checkRateLimit(ip);
  if (!rateOk.allowed) {
    return NextJSON.json(
      { error: "You're answering too quickly. Please wait a moment and try again." },
      { status: 429 }
    );
  }

  // Parse request body
  let body: { learner_answer: string; turn_number: 1 | 2 | 3; run_id?: string };
  try {
    body = await request.json();
  } catch {
    return NextJSON.json(
      { error: "Your answer was not valid. Please type a short response and try again." },
      { status: 400 }
    );
  }

  // Validate learner_answer
  const ansValidation = validateLearnerAnswer(body.learner_answer);
  if (!ansValidation.ok) {
    return NextJSON.json(
      { error: ansValidation.message || "Invalid input" },
      { status: 400 }
    );
  }
  const sanitizedAnswer = ansValidation.sanitized;

  // Validate turn_number
  if (!validateTurnNumber(body.turn_number)) {
    return NextJSON.json(
      { error: "turn_number must be 1, 2, or 3" },
      { status: 400 }
    );
  }

  // Check for Show Solution request (SEC-08)
  if (isShowSolutionRequest(sanitizedAnswer)) {
    // Immediately return the Show Solution response — no AI call needed.
    // The app state machine will handle ending the run with label "Getting Started".
    const fallback: AIResponse = {
      intent: "tutor",
      verdict: "incorrect",
      misconception: "show_solution_triggered",
      hint_level: 0,
      hint_text: "",
      clarification: "",
      reveal_solution: true,
      label: "Getting Started",
      evidence: "Learner required the worked solution after Show Solution request.",
      next_step: "Proceed to understanding summary.",
      injection_suspected: false,
      model_version: "fallback-2024-08-22-v1",
    };
    return NextJSON.json(fallback, { status: 200 });
  }

  const { learner_answer: answer, turn_number: turnNum, run_id } = body;

  // --- FSM state: we expect the client to send enough state for the FSM to enforce limits.
  // Per the Phase 0 decision: "client-held state + server-validated pattern".
  // The route receives the full RunState from the client and validates/reduces it.

  // For now, initialize minimal FSM state. In a full implementation, the client
  // would send turnCount, hintCount, clarificationUsed, etc. and the server would
  // validate the transition. Here we build the prompt context from what we have.
  //
  // IMPORTANT: The FSM is the authoritative source for counters and labels.
  // The AI may suggest verdict/hint_level, but the server clamps everything.

  // Determine the "previous" state based on turnNum.
  // Since we don't have the full run state from the client in this minimal implementation,
  // we'll use a simple approach: the FSM will be driven by the turn count and
  // the AI's suggestions, but the server will enforce the caps.
  // 
  // For a production-ready app, the client should send the full RunState on each turn,
  // and the server should validate + reduce it via applyLearnerSubmit() before
  // returning the AI-influenced response.

  // --- Build the prompt ---
  const conceptCardL1 = buildConceptCardL1();
  const prompt = buildTutorPrompt(
    TUTOR_CONSTITUTION,
    conceptCardL1,
    turnNum,
    0, // hint_count will be interpreted by the AI; the FSM clamps after
    false, // clarificationUsed — the gate is enforced by the app/route
    answer,
    undefined
  );

  // --- Provider chain: Gemini → OpenRouter → deterministic fallback ---
  // We try each provider with a 10s timeout. On invalid JSON, one repair retry.
  // If all fail, use deterministic fallback.

  const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
  const OPENROUTER_API_KEY = process.env.OPENROUTER_API_KEY;

  // Fallback to use if all providers fail
  const DETERMINISTIC_FALLBACK: AIResponse = {
    intent: "tutor",
    verdict: "incorrect",
    misconception: "ai_unavailable",
    hint_level: 0,
    hint_text: "",
    clarification: "",
    reveal_solution: true,
    label: "Getting Started",
    evidence: "AI provider failure or invalid response; deterministic fallback engaged.",
    next_step: "Review the reference solution and try a new run.",
    injection_suspected: false,
    model_version: "fallback-2024-08-22-v1",
  };

  // Provider attempt function with timeout + validation + repair retry
  async function attemptProvider(
    callFn: (prompt: string) => Promise<string>,
    providerName: string
  ): Promise<AIResponse> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);

    let raw: string;
    try {
      raw = await callFn(prompt);
    } catch (err: any) {
      // Timeout or other error — fall through to next provider / fallback
      clearTimeout(timeoutId);
      throw err;
    }
    clearTimeout(timeoutId);

    // Try to validate the raw output
    const validated = tryParseAndValidate(raw);
    if (validated.success) {
      return validated.data;
    }

    // One repair retry with the same provider
    const repairPrompt = validated.repairPrompt;
    let repairedRaw: string;
    try {
      const repairController = new AbortController();
      const repairTimeoutId = setTimeout(() => repairController.abort(), 10000);
      repairedRaw = await callFn(repairPrompt);
      clearTimeout(repairTimeoutId);
    } catch {
      // Repair also failed (timeout or error) — treat as provider failure
      throw new Error(`${providerName} repair failed`);
    }

    // Validate the repair
    const repairedValidated = tryParseAndValidate(repairedRaw);
    if (repairedValidated.success) {
      return repairedValidated.data;
    }

    // Repair also failed validation — provider is exhausted
    throw new Error(`${providerName} repair failed validation`);
  }

  // Try providers in order
  let lastError: Error | null = null;

  // Try Gemini first
  if (GEMINI_API_KEY) {
    try {
      const result = await attemptProvider(callGemini, "Gemini");
      // Result is a valid AIResponse — clamp via FSM and return
      return NextJSON.json(clampViaFSM(result, turnNum), { status: 200 });
    } catch (err: any) {
      lastError = err instanceof Error ? err : new Error(String(err));
      // Fall through to next provider
    }
  }

  // Try OpenRouter
  if (OPENROUTER_API_KEY) {
    try {
      const result = await attemptProvider(callOpenRouter, "OpenRouter");
      return NextJSON.json(clampViaFSM(result, turnNum), { status: 200 });
    } catch (err: any) {
      lastError = err instanceof Error ? err : new Error(String(err));
      // Fall through to fallback
    }
  }

  // All providers exhausted — use deterministic fallback
  return NextJSON.json(DETERMINISTIC_FALLBACK, { status: 502 });
}

// ---------------------------------------------------------------------------
// FSM clamp: apply the state machine to the AI's suggestions to enforce
// turn/hint/clarification caps and produce the correct final label/evidence.
// ---------------------------------------------------------------------------

/**
 * Given a validated AIResponse and the current turn number, apply the FSM
 * to produce the final state response. This is a simplified version; a full
 * implementation would integrate with lib/tutor-state.ts's applyLearnerSubmit.
 * For Phase 2, we clamp hint_level, enforce turn caps, and determine the
 * label based on the AI's verdict and hint/clarification usage.
 */
function clampViaFSM(ai: AIResponse, turnNumber: 1 | 2 | 3): AIResponse {
  // Start from the AI's response, but enforce caps
  const result: Partial<AIResponse> = {
    intent: ai.intent,
    verdict: ai.verdict,
    misconception: ai.misconception,
    hint_level: ai.hint_level,
    hint_text: ai.hint_text,
    clarification: ai.clarification,
    reveal_solution: ai.reveal_solution,
    label: ai.label,
    evidence: ai.evidence,
    next_step: ai.next_step,
    injection_suspected: ai.injection_suspected,
    model_version: ai.model_version,
  };

  // FLOW-01: Every message counts as a turn. The app enforces max 3 turns.
  // If turnNumber === 3 and this was already turn 3, the app should have
  // redirected on a 4th. We trust the client sends valid turn numbers.

  // FLOW-02: Progressive hint enforcement (1 before 2).
  // The app/clamp ensures hint_level never jumps from 0 → 2 without 1,
  // and that hintCount ≤ 2.
  // For now, we clamp hint_level to be progressive:
  // - If hint_level is 2 but hint_text doesn't indicate it's the "second" hint,
  //   we keep it as-is but the FSM on the client will handle the count.
  // - We at least ensure hint_level ∈ {0,1,2}.

  if (!(result.hint_level ?? 0) in [0, 1, 2]) {
    result.hint_level = 0;
    result.hint_text = "";
  }

  // FLOW-03: Clarification gate — if clarification used, only hint_level=1 may be honoured.
  // The app enforces this; we just ensure the hint_level is valid.

  // ASMT-01 / OQ-01: Label determination based on AI verdict and run state.
  // Simplified logic for Phase 2:
  if (ai.verdict === "correct" && turnNumber === 1 && (ai.hint_level ?? 0) === 0 && !((ai.clarification ?? "")).length) {
    result.label = "Demonstrated Understanding";
    result.evidence = "Learner gave the correct mid sequence on Turn 1 with no hints.";
  } else if (ai.verdict === "correct" && turnNumber > 1 && (ai.hint_level ?? 0) >= 1) {
    result.label = "Developing";
    result.evidence = "Learner correct after receiving one or more hints.";
  } else if (ai.verdict === "off_topic" || ai.verdict === "injection") {
    result.label = "Getting Started";
    result.evidence = "no assessable reasoning demonstrated across turns.";
  } else if (turnNumber >= 3 && (ai.hint_level ?? 0) === 0) {
    // Turn 3 with no hints → Getting Started (OQ-01 default for on-topic wrong answers)
    result.label = "Getting Started";
    result.evidence = "no assessable reasoning demonstrated across three turns.";
    result.reveal_solution = true; // reveal solution on 3rd turn fail
  } else if (turnNumber >= 3 && (ai.hint_level ?? 0) >= 1) {
    // Turn 3 with hints → Getting Started, solution revealed
    result.label = "Getting Started";
    result.evidence = "Learner required the worked solution after hints.";
    result.reveal_solution = true;
  } else if (ai.verdict === "incorrect" && turnNumber === 3 && (ai.hint_level ?? 0) === 0) {
    // Turn 3, incorrect, no hints → Getting Started (OQ-01 default)
    result.label = "Getting Started";
    result.evidence = "no assessable reasoning demonstrated across three turns.";
    result.reveal_solution = true;
  }

  // Ensure reveal_solution is true when label is Getting Started in fail scenarios
  if (result.label === "Getting Started" && turnNumber >= 3) {
    result.reveal_solution = true;
  }

  // Default evidence if not set
  if (!result.evidence) {
    result.evidence = "Tutor response processed.";
  }

  // Ensure next_step is set
  if (!result.next_step) {
    result.next_step = "Proceed to understanding summary.";
  }

  return result as AIResponse;
}

// Helper for Next.js' NextResponse.json — ensures we always send valid JSON
function NextJSON(body: any, init?: { status?: number }) {
  // Next.js 16+ App Router: NextResponse.json already exists
  // but we provide a tiny wrapper for type safety if needed.
  return NextResponse.json(body, init);
}