/**
 * Domain types for the tutor flow state machine.
 * ID references: FLOW-01..04, ASMT-01, OQ-01
 */

export type Verdict = "correct" | "partial" | "incorrect" | "off_topic" | "injection";
export type HintLevel = 0 | 1 | 2;
export type Label = "Demonstrated Understanding" | "Developing" | "Getting Started";

export interface TurnRecord {
  learnerAnswer: string;
  verdict: Verdict;
  hintLevel?: HintLevel;
  clarificationUsed?: boolean;
  solutionRevealed?: boolean;
  label?: Label;
  evidence?: string;
  nextStep?: string;
}

export interface RunState {
  runId: string;
  status: "active" | "ended";
  turnCount: 0 | 1 | 2 | 3;
  hintCount: 0 | 1 | 2;
  clarificationUsed: boolean;
  solutionRevealed: boolean;
  finalLabel?: Label;
  evidence?: string;
  nextStep?: string;
  degraded: boolean;
  transcript: TurnRecord[];
}