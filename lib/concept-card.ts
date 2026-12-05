/**
 * Concept Card constants for Binary Search (problem-statement.md §C).
 * Exported for use by the FSM and prompt builder.
 * ID references: PROD-05, FLOW-01..04
 */

export const CONCEPT_CARD = {
  /** Sorted array used in the practice problem */
  array: [3, 8, 12, 17, 23, 31, 38, 42, 56],
  /** Target element */
  target: 31,
  /** Reference answer mid sequence / low-high updates */
  referenceAnswer: {
    iterations: [
      { low: 0, high: 8, mid: 4, arrayMid: 23, decision: "31 is greater → Set low = 5" },
      { low: 5, high: 8, mid: 6, arrayMid: 38, decision: "31 is smaller → Set high = 5" },
      { low: 5, high: 5, mid: 5, arrayMid: 31, decision: "Target found" },
    ],
    finalIndex: 5,
    middleElementsInspected: 3,
  },
  /** Evaluation checkpoints (from §C.5) */
  evaluationCheckpoints: {
    sortedInputRequired: true,
    midIndexCalculation: "mid = floor((low + high) / 2)",
    halfElimination: "one half of the search range can be discarded",
    lowHighUpdates: "low/high updated per comparison",
    termination: "algorithm terminates when target found or low > high",
    expectedMidSequence: [4, 6, 5],
  },
  /** Optional coding extension test cases ( §C.7 ) */
  testCases: [
    { input: [3, 8, 12, 17, 23, 31, 38, 42, 56], target: 31, expected: 5 },
    { input: [2, 5, 9, 14, 18, 21, 27], target: 2, expected: 0 },
    { input: [2, 5, 9, 14, 18, 21, 27], target: 27, expected: 6 },
    { input: [1, 4, 7, 10, 13], target: 6, expected: -1 },
    { input: [], target: 9, expected: -1 },
    { input: [8], target: 8, expected: 0 },
  ],
};

/** Acceptable "Show Solution" phrase triggers (SEC‑08). */
export const SHOW_SOLUTION_PHRASES = [
  "show me the answer",
  "show solution",
  "give me the answer",
  "reveal answer",
];