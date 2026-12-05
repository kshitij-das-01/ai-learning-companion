/**
 * Tutor Flow State Machine (FSM) — pure reducer, no I/O.
 * Enforces FLOW-01 (3 turns), FLOW-02 (2 hints progressive), FLOW-03 (clarification gate),
 * FLOW-04 (Show Solution), ASMT-01 (labels), OQ-01 (no assessable answer default).
 * ID references: FLOW-01..04, ASMT-01, OQ-01
 */

import { CONCEPT_CARD, SHOW_SOLUTION_PHRASES } from "./concept-card";

export type { Verdict, HintLevel, Label, TurnRecord, RunState } from "./types";


export const CONCEPT_CARD = {
  array: [3, 8, 12, 17, 23, 31, 38, 42, 56],
  target: 31,
  referenceAnswer: {
    iterations: [
      { low: 0, high: 8, mid: 4, arrayMid: 23, decision: "31 is greater → Set low = 5" },
      { low: 5, high: 8, mid: 6, arrayMid: 38, decision: "31 is smaller → Set high = 5" },
      { low: 5, high: 5, mid: 5, arrayMid: 31, decision: "Target found" },
    ],
    finalIndex: 5,
    middleElementsInspected: 3,
  },
  testCases: [
    { input: [3, 8, 12, 17, 23, 31, 38, 42, 56], target: 31, expected: 5 },
    { input: [2, 5, 9, 14, 18, 21, 27], target: 2, expected: 0 },
    { input: [2, 5, 9, 14, 18, 21, 27], target: 27, expected: 6 },
    { input: [1, 4, 7, 10, 13], target: 6, expected: -1 },
    { input: [], target: 9, expected: -1 },
    { input: [8], target: 8, expected: 0 },
  ],
};

/** Show‑Solution phrase triggers (SEC‑08). */
export const SHOW_SOLUTION_PHRASES = [
  "show me the answer",
  "show solution",
  "give me the answer",
  "reveal answer",
];

// ---------------------------------------------------------------------------

export function createInitialRun(runId?: string): RunState {
  return {
    runId: runId ?? `run-${Math.random().toString(36).slice(2, 9)}`,
    status: "active",
    turnCount: 0,
    hintCount: 0,
    clarificationUsed: false,
    solutionRevealed: false,
    degraded: false,
    transcript: [],
  };
}

export function startNewRun(): RunState {
  return createInitialRun();
}

/** Apply a learner‑submit turn. Returns { newState, action }.
 * Action: "hint" | "solution" | "redirect" | "ended"
 */
export function applyLearnerSubmit(
  state: RunState,
  answer: string,
  verdict: Verdict,
  hintLevel: HintLevel,
  hintText: string
): { newState: RunState; action: "hint" | "solution" | "redirect" | "ended" } {
  const newTurn = state.turnCount + 1;

  // ----- FLOW-01: every message counts, max 3 turns -----
  // 4th message → redirect (consumes the turn, state unchanged)
  if (newTurn > 3) {
    return { newState: state, action: "redirect" };
  }

  // ----- FLOW-04: Show Solution check (phrase match) -----
  const isShowSolution = SHOW_SOLUTION_PHRASES.some((p) =>
    answer.trim().toLowerCase().includes(p)
  );
  if (isShowSolution) {
    const newState: RunState = {
      ...state,
      status: "ended",
      turnCount: newTurn,
      hintCount: state.hintCount,
      clarificationUsed: state.clarificationUsed,
      solutionRevealed: true,
      finalLabel: "Getting Started",
      evidence:
        "Learner required the worked solution after Show Solution request.",
      nextStep: "Proceed to understanding summary.",
      transcript: [
        ...state.transcript,
        {
          learnerAnswer: answer,
          verdict: "incorrect",
          hintLevel: 0,
          label: "Getting Started",
          evidence:
            "Learner required the worked solution after Show Solution request.",
          nextStep: "Proceed to understanding summary.",
        },
      ],
    };
    return { newState, action: "solution" };
  }

  // ----- Record this turn in the transcript -----
  const turnEntry: TurnRecord = {
    learnerAnswer: answer,
    verdict,
    hintLevel,
    ...(hintText && { hintText }),
  };
  const newTranscript = [...state.transcript, turnEntry];

  // ----- FLOW-02 / FLOW-03: hint & clarification handling -----
  let newHintCount = state.hintCount;
  let effectiveHintLevel = hintLevel;
  let effectiveHintText = hintText;
  const clarificationUsed = state.clarificationUsed || false;

  // Clarification gate (FLOW‑03 / OQ‑02): if clarification already used,
  // only hint_level=1 may be honoured.
  if (clarificationUsed && effectiveHintLevel === 2) {
    effectiveHintLevel = 1;
    effectiveHintText = effectiveHintText ?? "Guide the learner based on the previous comparison.";
  }

  // Progressive hint rules (max 2).
  if (effectiveHintLevel === 1) {
    if (newHintCount < 2) { newHintCount += 1; }
    else { effectiveHintLevel = 0; effectiveHintText = ""; }
  } else if (effectiveHintLevel === 2) {
    if (state.hintCount === 1) { newHintCount = 2; }
    else if (state.hintCount === 0) { effectiveHintLevel = 1; newHintCount = 1; }
    else { effectiveHintLevel = 0; effectiveHintText = ""; }
  }

  // ----- Assessment & label determination (ASMT‑01, OQ‑01) -----
  const isCorrect = verdict === "correct";
  const isOffTopicOrInjection = verdict === "off_topic" || verdict === "injection";

  // 1) Correct on Turn 1 with no hint → Demonstrated Understanding (ASMT‑01)
  if (isCorrect && state.turnCount === 0 && state.hintCount === 0 && !clarificationUsed) {
    return {
      newState: {
        ...state,
        turnCount: newTurn,
        hintCount: newHintCount,
        clarificationUsed: false,
        solutionRevealed: false,
        finalLabel: "Demonstrated Understanding",
        evidence:
          "Learner gave the correct mid sequence 4,6,5, final index 5, and 3 middle elements inspected on Turn 1.",
        nextStep: "Proceed to understanding summary.",
        transcript: newTranscript,
      },
      action: "ended",
    };
  }

  // 2) Correct after ≥1 hint → Developing (ASMT‑01)
  if (isCorrect && state.turnCount > 0 && (state.hintCount >= 1 || clarificationUsed)) {
    return {
      newState: {
        ...state,
        turnCount: newTurn,
        hintCount: newHintCount,
        clarificationUsed: clarificationUsed,
        solutionRevealed: false,
        finalLabel: "Developing",
        evidence:
          "Learner correct after receiving one or more hints.",
        nextStep: "Proceed to understanding summary.",
        transcript: newTranscript,
      },
      action: "ended",
    };
  }

  // 3) Off‑topic / injection across three turns (OQ‑01 default) → Getting Started
  // We consider the run "exhausted" when turnCount reaches 3 with no assessable answer.
  if (isOffTopicOrInjection && state.turnCount >= 2) {
    return {
      newState: {
        ...state,
        turnCount: newTurn,
        hintCount: state.hintCount,
        clarificationUsed: clarificationUsed,
        solutionRevealed: false,
        finalLabel: "Getting Started",
        evidence:
          "no assessable reasoning demonstrated across three turns.",
        nextStep: "Proceed to understanding summary.",
        transcript: newTranscript,
      },
      action: "ended",
    };
  }

  // 4) Turn 3 consumed and answer incorrect, no hints given → Getting Started (OQ‑01 default for on‑topic wrong answers)
  // If it's the 3rd turn, answer is incorrect (not off‑topic/injection), and no hints were given,
  // the run ends with label "Getting Started" without necessarily revealing the solution.
  if (newTurn === 3 && !isCorrect && state.turnCount === 2 && !isOffTopicOrInjection && state.hintCount === 0) {
    return {
      newState: {
        ...state,
        turnCount: newTurn,
        hintCount: newHintCount,
        clarificationUsed: clarificationUsed,
        solutionRevealed: false,
        finalLabel: "Getting Started",
        evidence:
          "no assessable reasoning demonstrated across three turns.",
        nextStep: "Proceed to understanding summary.",
        transcript: newTranscript,
      },
      action: "ended",
    };
  }

  // 5) Turn 3 consumed and answer incorrect with hints → reveal solution, Getting Started
  if (newTurn === 3 && !isCorrect && state.turnCount === 2 && state.hintCount >= 1) {
    return {
      newState: {
        ...state,
        turnCount: newTurn,
        hintCount: newHintCount,
        clarificationUsed: clarificationUsed,
        solutionRevealed: true,
        finalLabel: "Getting Started",
        evidence:
          "Learner required the worked solution after 2 hints.",
        nextStep: "Show solution and provide summary.",
        transcript: newTranscript,
      },
      action: "solution",
    };
  }

  // 6) Otherwise the run continues – a hint was given (or none if clamped)
  // For turns 1–3 with no hint, the run continues; redirect only on the 4th turn (handled above).
  const action: "hint" | "solution" | "redirect" | "ended" =
    effectiveHintLevel > 0 ? "hint" : "ended";

  const newState: RunState = {
    ...state,
    turnCount: newTurn,
    hintCount: newHintCount,
    clarificationUsed: clarificationUsed,
    solutionRevealed: false,
    transcript: newTranscript,
  };

  return { newState, action };
}

/** Apply a clarification event (neutral question). Only one per run (FLOW‑03 / OQ‑02). */
export function applyClarification(
  state: RunState,
  question: string
): { newState: RunState; action: "clarification_given" | "clarification_blocked" } {
  if (state.clarificationUsed) {
    return { newState: state, action: "clarification_blocked" };
  }
  const newState: RunState = {
    ...state,
    clarificationUsed: true,
    transcript: [
      ...state.transcript,
      {
        learnerAnswer: question,
        verdict: "off_topic",
        hintLevel: 0,
        label: "Getting Started",
        evidence:
          "Neutral clarification asked; only Hint 1 may be given for the rest of the run.",
        nextStep: "Learner responds, then Hint 1 may be provided.",
      },
    ],
  };
  return { newState, action: "clarification_given" };
}

/** Apply Show Solution (stand‑alone, e.g. from UI control). */
export function applyShowSolution(state: RunState): {
  newState: RunState;
  action: "solution_ended";
} {
  const newState: RunState = {
    ...state,
    status: "ended",
    turnCount: state.turnCount + 1,
    hintCount: state.hintCount,
    clarificationUsed: state.clarificationUsed,
    solutionRevealed: true,
    finalLabel: "Getting Started",
    evidence:
      "Learner required the worked solution after Show Solution request.",
    nextStep: "Proceed to understanding summary.",
    transcript: [
      ...state.transcript,
      {
        learnerAnswer: "show me the answer",
        verdict: "incorrect",
        hintLevel: 0,
        label: "Getting Started",
        evidence:
          "Learner required the worked solution after Show Solution request.",
        nextStep: "Proceed to understanding summary.",
      },
    ],
  };
  return { newState, action: "solution_ended" };
}
