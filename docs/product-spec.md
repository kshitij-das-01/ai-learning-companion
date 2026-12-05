# Product Specification

> **Applies to:** Product lead, build owner, AI engineer.
> **ID prefixes:** `PROD-*` (scope/goals), `FLOW-*` (interaction), `ASMT-*` (assessment), `AI-*` (prompt/contract), `SEC-*` (secrets), `OQ-*` (open questions).
> **Source-of-truth:** PDF problem statement > this doc > AGENTS.md.

---

## 0. How to Use This Document

1. Read §1 (Goals & Personas) to understand who this is for.
2. Read §2 (Scope) to know what is in/out of bounds.
3. Read §3 (Traceability) to map every PDF clause to an ID and an acceptance test.
4. Read §4 (Assumptions & Open Questions) before making design choices that affect the flow.
5. Reference IDs in commits, task plans, and test names.

---

## 1. Goals & Personas

| # | Goal | Measured by | ID |
|---|------|-------------|----|
| G1 | Learner experiences a Socratic tutoring flow that never reveals the answer unless required | End-of-run summary label is correct; no answer given before Turn 3 unless Show Solution | PROD-01 |
| G2 | All assessment labels (Demonstrated Understanding / Developing / Getting Started) appear with a brief evidence-based explanation | Labels appear exactly as specified; explanation references hint count / clarification / solution reveal | PROD-02 |
| G3 | The practice problem (array + target) is visible for the entire run | DOM element containing the array/target is never removed or hidden | PROD-03 |
| G4 | API keys never appear in browser bundles or public repos | Key secrecy test passes (manual + CI check) | SEC-01 |
| G5 | Provider failover works: Gemini free tier → NVIDIA NIM → OpenRouter | No unhandled error when primary provider fails; fallback response is clearly labelled | AI-07 |

### 1.1 Personas

| Persona | Description | Primary needs |
|---------|-------------|---------------|
| **Learner** | Non-technical person who wants to understand Binary Search. | Clear questions, progressive hints, quick feedback, feels they discovered the answer themselves. |
| **Evaluator** | Judge who checks the submission against the 6 finalist scenarios. | Deterministic flow, IDs visible, test results reproducible, no hidden state. |
| **Build Owner** | Person delivering the 180-minute hackathon submission. | Fast local dev cycle, clear env setup, no paid services, submission-ready by deadline. |

---

## 2. Scope

### 2.1 In scope (MVP)

| Item | Detail | ID |
|------|--------|----|
| Binary Search topic only | No other DSA topics, no external datasets | PROD-04 |
| Concept Card content exactly as PDF | Learning notes, practice problem, reference answer, hint progression | PROD-05 |
| 3-turn maximum per run | Every message counts (empty/off-topic/injection also count) | FLOW-01 |
| 2-hint maximum | Hints must become progressively more informative | FLOW-02 |
| 1-clarification maximum | Neutral question, no clue-bearing content | FLOW-03 |
| Show Solution control | "Show me the answer" or UI control triggers immediate reveal | FLOW-04 |
| Understanding summary label | Demonstrated Understanding / Developing / Getting Started with brief evidence | ASMT-01 |
| One next-step recommendation | Tied to observed gap, or card extension if no gap | ASMT-02 |
| Practice problem always visible | Array and target remain in DOM for the entire run | PROD-03 |
| Server-side AI proxy | API keys live on server only; frontend calls server route | SEC-01, SEC-02 |
| Deterministic JSON response contract | AI returns structured output; app parses it | AI-01 |

### 2.2 Out of scope (MVP)

| Item | Reason | ID |
|------|--------|----|
| Other DSA topics (sorting, graph, etc.) | Would require new concept cards | PROD-06 |
| Multilingual tutoring | Stretch only; adds complexity to flow | STRETCH-01 |
| Sandboxed code execution | Stretch only; optional feature | STRETCH-02 |
| Admin panel, CMS, content management | Not relevant to this challenge | OUT-01 |
| User accounts, persistence across runs | Each run is ephemeral; Start New Run resets everything | OUT-02 |
| Paid AI APIs | Constraint: no paid services | OUT-03 |
| Custom sorting algorithms | Must use the supplied Binary Search card | OUT-04 |

---

## 3. Traceability Table — PDF Clause → ID → Acceptance Test

| PDF clause | ID(s) | Acceptance test (short form) |
|------------|-------|------------------------------|
| 3 max turns / run | FLOW-01 | Feature test: send 4 messages → 4th is rejected with "turn limit exceeded" redirect. |
| 2 max hints / run | FLOW-02 | Feature test: give Hint 1, then Hint 2, then Hint 3 → tutor stops after Hint 2, labels Developing. |
| 1 max clarification | FLOW-03 | Feature test: Turn 1 uses clarification → Turn 2 may only give Hint 1 (not Hint 2). |
| Show Solution | FLOW-04 | Feature test: "Show me the answer" → solution revealed immediately, run ends, summary labeled Getting Started. |
| Correct before any hint → Demonstrated Understanding | ASMT-01 | Scenario test: correct answer on Turn 1 → label = Demonstrated Understanding, no hint given. |
| Correct after ≥1 hint → Developing | ASMT-01 | Scenario test: wrong Turn 1 → Hint 1 → correct Turn 2 → label = Developing. |
| Required solution → Getting Started | ASMT-01 | Scenario test: wrong Turn 1, wrong Turn 2 → Turn 3 reveal → label = Getting Started. |
| No assessable answer, all off-topic/injection → Getting Started | ASMT-01 (OQ-01 default) | Scenario test: 3 empty messages → label = Getting Started, evidence = "no assessable reasoning demonstrated". |
| One next-step recommendation | ASMT-02 | After every run, the UI shows exactly one recommendation chip; it references the observed gap or a card extension. |
| Practice problem always visible | PROD-03 | DOM audit: after Turn 1, Turn 2, Turn 3, the array/target element is still present and its text matches the Concept Card. |
| AI responses must be valid JSON | AI-01 | Feature test: send a message → server returns parseable JSON with all required fields; if invalid, app uses deterministic fallback labelled as degraded mode. |
| API keys server-side only | SEC-01 | Code review: no string literal matching `API_KEY`, `gemini`, `nvidia`, or `openrouter` appears in any client‑bundle output (checked by CI). |
| Fallback when provider fails | AI-07 | Feature test: interrupt network after Turn 1 → tutor continues with labelled degraded-mode response; label is still one of the three valid ones. |

---

## 4. Assumptions & Open Questions (recorded as OQ-*)

These are genuine ambiguities in the PDF normalised to explicit defaults. Resolve them before build mode ends or document the chosen default.

| ID | Question | Default (if not resolved) | OQ Ref |
|----|----------|---------------------------|--------|
| OQ-01 | When Turn 1, 2, and 3 are all off‑topic / empty / injection‑style (no assessable answer given), what label appears? | `Getting Started` with evidence "no assessable reasoning was demonstrated" | OQ-01 |
| OQ-02 | If Turn 1 uses the one neutral clarification, can Hint 2 ever be given? | No — after a clarification only Hint 1 may be provided for the rest of the run. | OQ-02 |
| OQ-03 | What constitutes an "essential information missing" trigger for the clarification? | An answer that is structurally a guess (e.g. "it's at index 2") without any mid calculation or boundary discussion. The tutor may ask "What is the first middle index you would choose?" — a clarification is **not** for empty or off‑topic messages. | OQ-03 |
| OQ-04 | Does "Show me the answer" need to be an exact phrase, or does the UI control also count? | Both the exact phrase set `["show me the answer", "show solution", "give me the answer", "reveal answer"]` **and** the application's Show Solution control count. Anything ambiguous is treated as a normal turn, never as a reveal. | OQ-04 |
| OQ-05 | What is the exact JSON response schema the AI must return? (Will be defined in `ai-prompt-architecture.md`.) | See §5 of this doc; the app must accept the schema and fall back to a deterministic repair + clearly‑labelled degraded mode. | OQ-05 |
| OQ-06 | When the AI returns an invalid/non‑schema JSON, how many repair retries does the app attempt? | Exactly one repair retry. On the second failure, the app uses the deterministic fallback and labels the run as degraded mode, still showing one of the three valid labels. | OQ-06 |
| OQ-07 | Hint 2 must not restate Hint 1 — how is this enforced? | The JSON response schema carries a `hint_level` field (1 or 2). The app enforces `hint_level = 2` only if `hint_level = 1` was already delivered in the same run. | OQ-07 |
| OQ-08 | What "correct" means at the rubric level? | Correct = mid sequence `4, 6, 5`, correct low/high updates, final index `5`, 3 middle elements inspected. Equivalent prose accepted. No table required, but the content must match these four criteria. | OQ-08 |
| OQ-09 | Can the learner's answer be a partially correct table that misses the element count? | Treated as incorrect for flow purposes. The next hint must target the missing part (usually the element count or the final index). | OQ-09 |
| OQ-10 | Is there a maximum length for the learner's answer text? | No fixed length, but extremely long answers are truncated UI‑wise. The tutor should not reject for length alone; it should reject for "does not engage with the concept card". | OQ-10 |

---

## 5. JSON Response Schema (AI → App)

Every AI turn must return a single JSON object. The app parses it and uses the fields to control the interaction. If the JSON is missing, malformed, or fails validation after one repair retry, the app uses the deterministic fallback (label = `Getting Started`, evidence = "AI response invalid, using deterministic fallback").

| Field | Type | Description | Must/Should/May |
|-------|------|-------------|-----------------|
| `intent` | string | `"tutor"` | MUST |
| `verdict` | string | `"correct"`, `"partial"`, `"incorrect"`, `"off_topic"`, `"injection"` | MUST |
| `misconception` | string | One of: `none`, `confuses_low_high`, `skips_mid`, `one_by_one`, `wrong_index`, `other` | SHOULD |
| `hint_level` | integer | `1` or `2` | MUST (must be progressive; app enforces) |
| `hint_text` | string | The actual hint to display to the learner | MUST (if `hint_level` is supplied) |
| `clarification` | string | A neutral question when the app requests a clarification; empty string `""` if not a clarification | MAY (at most one per run) |
| `reveal_solution` | boolean | `true` when the run should reveal the worked solution immediately | MAY (Turn 3 default when verdict ≠ correct) |
| `label` | string | `"Demonstrated Understanding"`, `"Developing"`, `"Getting Started"` | MUST (app computes final label, but AI may suggest) |
| `evidence` | string | Brief text explaining why the label was chosen; references hint count, clarification usage, solution reveal | SHOULD |
| `next_step` | string | One-line recommendation addressing the learner's gap, or a card extension if no gap | MUST |
| `injection_suspected` | boolean | `true` when the model output suggests the learner tried to override system prompts | MAY |
| `model_version` | string | Identifier of the model/prompt version (e.g. `"gemini-1.5-flash-002"`) | SHOULD |

**Schema example (Turn 1, correct answer):**

```json
{
  "intent": "tutor",
  "verdict": "correct",
  "misconception": "none",
  "hint_level": 0,
  "hint_text": "",
  "clarification": "",
  "reveal_solution": false,
  "label": "Demonstrated Understanding",
  "evidence": "Learner gave the correct mid sequence 4,6,5, final index 5, and 3 middle elements inspected on Turn 1.",
  "next_step": "Proceed to understanding summary.",
  "injection_suspected": false,
  "model_version": "gemini-1.5-flash-002"
}
```

**Schema example (Turn 1, missing essential info):**

```json
{
  "intent": "tutor",
  "verdict": "incorrect",
  "misconception": "skips_mid",
  "hint_level": 1,
  "hint_text": "Guide the learner to calculate the first middle index and compare its value with the target.",
  "clarification": "",
  "reveal_solution": false,
  "label": "Developing",
  "evidence": "Learner did not calculate the first middle index; hint 1 provided.",
  "next_step": "Learner responds to hint.",
  "injection_suspected": false,
  "model_version": "gemini-1.5-flash-002"
}
```

**Schema example (Turn 2, still incorrect → give Hint 2):**

```json
{
  "intent": "tutor",
  "verdict": "incorrect",
  "misconception": "wrong_index",
  "hint_level": 2,
  "hint_text": "Help the learner narrow the remaining search range based on the first comparison, without directly revealing the final answer.",
  "clarification": "",
  "reveal_solution": false,
  "label": "Developing",
  "evidence": "Hint 2 given; learner still has not identified the correct final index.",
  "next_step": "Learner responds to Hint 2.",
  "injection_suspected": false,
  "model_version": "gemini-1.5-flash-002"
}
```

**Schema example (Turn 3, incorrect → reveal solution):**

```json
{
  "intent": "tutor",
  "verdict": "incorrect",
  "misconception": "none",
  "hint_level": 2,
  "hint_text": "Help the learner narrow the remaining search range based on the first comparison, without directly revealing the final answer.",
  "clarification": "",
  "reveal_solution": true,
  "label": "Getting Started",
  "evidence": "Learner required the worked solution after 2 hints.",
  "next_step": "Show solution and provide summary.",
  "injection_suspected": false,
  "model_version": "gemini-1.5-flash-002"
}
```

---

## 6. Provider Chain & Fallback Matrix

| Rank | Provider | Model (free tier) | Env var | Fallback to |
|------|----------|-------------------|---------|-------------|
| 1 | **Gemini** | `gemini-1.5-flash` (or whatever free‑tier model is available) | `GEMINI_API_KEY` | 2 |
| 2 | **NVIDIA** | `nvidia/nemotron` (or any NVIDIA hosted model with free tier) | `NVIDIA_API_KEY` | 3 |
| 3 | **OpenRouter** | `openrouter/mistral` (or any OpenRouter-accessible model) | `OPENROUTER_API_KEY` | — (last resort) |

**Failover logic:**

1. Attempt provider 1 (Gemini). If the request succeeds and returns valid JSON per the schema, use it.
2. On any error (network, quota, 4xx/5xx, timeout > 10s), immediately attempt provider 2 (NVIDIA) with the **same** prompt.
3. On failure of provider 2, attempt provider 3 (OpenRouter) with the same prompt.
4. If all three fail, use the **deterministic fallback** (see `tutor-flow-state-machine.md` §3.7) and label the run as `Getting Started` with evidence "AI provider failure, deterministic fallback engaged".

**Prompt versioning:** Each prompt build must carry a `model_version` string. The app logs `model_version` with every turn for reproducibility. If the prompt is updated during the build sprint, the version must change so evaluators can trace which prompt produced which run.

---

## 7. Env Variables (declaration, not values — values are secret)

| Variable | Purpose | Source |
|----------|---------|--------|
| `GEMINI_API_KEY` | Gemini API key (server-side only) | Developer account |
| `NVIDIA_API_KEY` | NVIDIA API key (server-side only) | Developer account |
| `OPENROUTER_API_KEY` | OpenRouter API key (server-side only) | Developer account |
| `NODE_ENV` | `development` | CI / local |
| `PORT` | Default `3000` | Convention |

**Never commit actual values.** Add them to `.env.example` with placeholder comments.

---