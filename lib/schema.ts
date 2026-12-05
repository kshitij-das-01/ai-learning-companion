/**
 * Schema validation for AI tutor JSON responses.
 * Validates against the definitive JSON Response Contract schema from
 * ai-prompt-architecture.md §5. All field types, enums, and required/optional
 * status are enforced here. One repair retry is expected at the route level;
 * this module just validates.
 *
 * ID references: AI-04, SEC-01
 */

import type { Verdict, HintLevel, Label } from "./types";

// Exact schema fields (ordered as the app expects)
export type AIResponse = {
  intent: "tutor";
  verdict: Verdict;
  misconception: "none" | "confuses_low_high" | "skips_mid" | "one_by_one" | "wrong_index" | "other";
  hint_level: HintLevel;
  hint_text: string;
  clarification: string;
  reveal_solution: boolean;
  label: Label;
  evidence: string;
  next_step: string;
  injection_suspected: boolean;
  model_version: string;
};

// Whitelisted enums for quick validation
const VALID_VERDICTS = new Set(["correct", "partial", "incorrect", "off_topic", "injection"]);
const VALID_MISCONCEPTIONS = new Set(["none", "confuses_low_high", "skips_mid", "one_by_one", "wrong_index", "other"]);
const VALID_LABELS = new Set(["Demonstrated Understanding", "Developing", "Getting Started"]);
const VALID_HINT_LEVELS = new Set([0, 1, 2] as const);

/**
 * Strip optional Markdown ```json``` fences from the model output.
 * Returns the inner JSON string, or the original text if it looks already clean.
 */
export function stripFences(raw: string): string {
  const trimmed = raw.trim();

  // If it starts with ```json and ends with ```, strip them
  if (trimmed.startsWith("```json")) {
    const lines = trimmed.split("\n");
    // Remove first and last lines (the fence lines)
    const inner = lines.slice(1, -1).join("\n");
    return inner.trim();
  }
  if (trimmed.startsWith("```") && trimmed.endsWith("```")) {
    const lines = trimmed.split("\n");
    const inner = lines.slice(1, -1).join("\n");
    return inner.trim();
  }

  return trimmed;
}

/**
 * Parse a JSON string safely. Returns the parsed object or null.
 * This does NOT do full schema validation — just type coercion.
 */
export function safeParseJSON(raw: string): JSON | null {
  try {
    const cleaned = stripFences(raw);
    return JSON.parse(cleaned);
  } catch {
    return null;
  }
}

/**
 * Validate that a parsed AI response conforms to the AIResponse schema.
 * Returns { valid: true, data: AIResponse } or { valid: false, errors: string[] }.
 */
export function validateAIResponse(
  raw: string
): { valid: true; data: AIResponse } | { valid: false; errors: string[] } {
  const parsed = safeParseJSON(raw);
  if (!parsed) {
    return { valid: false, errors: ["Response is not valid JSON after fence stripping."] };
  }

  const errors: string[] = [];

  // Check all required fields exist
  const requiredFields: (keyof AIResponse)[] = [
    "intent", "verdict", "misconception", "hint_level", "hint_text",
    "clarification", "reveal_solution", "label", "evidence", "next_step",
    "injection_suspected", "model_version",
  ];

  for (const field of requiredFields) {
    if (!(field in parsed)) {
      errors.push(`Missing required field: "${field}"`);
    }
  }

  // Validate enum types
  if (parsed.verdict !== undefined && !VALID_VERDICTS.has(parsed.verdict)) {
    errors.push(`Invalid verdict: "${parsed.verdict}". Must be one of: ${Array.from(VALID_VERDICTS).join(", ")}`);
  }

  if (parsed.misconception !== undefined && !VALID_MISCONCEPTIONS.has(parsed.misconception)) {
    errors.push(`Invalid misconception: "${parsed.misconception}"`);
  }

  if (parsed.hint_level !== undefined && !VALID_HINT_LEVELS.has(parsed.hint_level)) {
    errors.push(`Invalid hint_level: "${parsed.hint_level}". Must be 0, 1, or 2.`);
  }

  if (parsed.label !== undefined && !VALID_LABELS.has(parsed.label)) {
    errors.push(`Invalid label: "${parsed.label}". Must be one of: ${Array.from(VALID_LABELS).join(", ")}`);
  }

  // Type checks for critical fields
  if (typeof parsed.hint_level !== "number") {
    errors.push(`hint_level must be a number, got ${typeof parsed.hint_level}`);
  }
  if (typeof parsed.reveal_solution !== "boolean") {
    errors.push(`reveal_solution must be a boolean`);
  }
  if (typeof parsed.injection_suspected !== "boolean") {
    errors.push(`injection_suspected must be a boolean`);
  }
  if (typeof parsed.model_version !== "string") {
    errors.push(`model_version must be a string`);
  }
  if (typeof parsed.evidence !== "string") {
    errors.push(`evidence must be a string`);
  }
  if (typeof parsed.next_step !== "string") {
    errors.push(`next_step must be a string`);
  }
  if (typeof parsed.hint_text !== "string") {
    errors.push(`hint_text must be a string`);
  }
  if (typeof parsed.clarification !== "string") {
    errors.push(`clarification must be a string`);
  }
  if (typeof parsed.intent !== "string" || parsed.intent !== "tutor") {
    errors.push(`intent must be "tutor", got "${parsed.intent}"`);
  }

  // Cross-field: hint_text required when hint_level > 0
  if (parsed.hint_level > 0 && !(parsed.hint_text && parsed.hint_text.trim())) {
    errors.push("hint_text must be present and non-empty when hint_level > 0");
  }

  if (errors.length === 0) {
    return { valid: true, data: parsed as AIResponse };
  }
  return { valid: false, errors };
}

/**
 * Coerce a raw model output into a validated AIResponse, with a repair
 * suggestion string if validation fails. The caller (route) uses this for
 * the repair retry mechanism.
 */
export function tryParseAndValidate(
  raw: string
): {
  success: true; data: AIResponse;
} | {
  success: false;
  errors: string[];
  repairPrompt: string;
} {
  // Step 1: strip fences and try parse
  const stripped = stripFences(raw);
  const result = validateAIResponse(stripped);

  if (result.valid) {
    return { success: true, data: result.data };
  }

  // Step 2: build a repair prompt string that the route will append to the
  // existing L0-L3 prompt, asking the model to fix the JSON.
  const repairPrompt = `The previous response was not valid JSON per the AI tutor schema. Please output exactly one JSON object with all required fields: intent, verdict, misconception, hint_level, hint_text, clarification, reveal_solution, label, evidence, next_step, injection_suspected, model_version. Do not include any prose, Markdown fences, or pre‑ambles. The JSON must conform strictly to the schema.`;

  return {
    success: false,
    errors: result.errors,
    repairPrompt,
  };
}