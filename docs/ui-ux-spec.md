# UI/UX Specification

> **Applies to:** Frontend engineer, designer.
> **ID prefixes:** `UX-*` (screen tokens, accessibility), `FLOW-*` (turn/counter UI), `ASMT-*` (label display), `OQ-*` (open questions).
> **Design goal:** Socratic, never‑telling, visible practice problem at all times.

---

## 0. Screen Map (single‑page app)

| Area | Purpose | ID |
|------|---------|----|
| **Problem header** | Persistent display of the practice problem: sorted array + target element. Never removed or hidden. | UX-01 |
| **Transcript area** | Log of every turn with badges: `Turn 1`, `Hint 1`, `Hint 2`, `Clarification`, `Solution`. Each entry shows the learner's answer and the AI's response (hint label / solution). | UX-02 |
| **Input area** | Text input field + Send button. Submitted message counts as a turn (including empty/off‑topic). | UX-03 |
| **Show Solution control** | Plain button or link labelled "Show me the answer". Triggers immediate solution reveal, ends the run. | FLOW-04, UX-04 |
| **Start New Run control** | Shown after every summary. Resets all counters, clears conversation context, re‑displays the practice problem. | FLOW-01 (reset), UX-05 |
| **Summary card** (shown after Turn 3 or Show Solution) | - **Label**: `Demonstrated Understanding` / `Developing` / `Getting Started` <br> - **Evidence**: brief 1‑2 sentence explanation <br> - **Next Step**: one recommendation chip (e.g. "Trace a search where the target is absent") <br> - **Start New Run** button | ASMT-01, ASMT-02, UX-06 |
| **Loading / failover state** | If the AI provider is slow or unavailable, show a transient "Tutor is thinking..." message. If the provider fails completely, show the deterministic fallback summary immediately. | AI-05, SEC-07 |

**Layout (mobile‑first):**

```
┌─────────────────────────────────────┐
│  [Array: 3, 8, 12, 17, 23, 31, 38,   │
│   42, 56]   Target: 31               │
│  ──────────────────────────────────── │
│  Transcript (scrollable)              │
│  – Turn 1: “ learner answer ”        │
│  – Hint 1: “ … ”                     │
│  – Turn 2: “ learner answer ”        │
│  ──────────────────────────────────── │
│  [ Input field ]  [ Send ]            │
│  ──────────────────────────────────── │
│  (Show me the answer)                 │
└─────────────────────────────────────┘
```

On wider screens (tablet/desktop) the transcript may have a larger height and the input area may shift to a bottom bar, but the **persistent problem header** must remain visible.

---

## 1. Persistent Practice Problem (UX-01)

- The array and target are rendered in a **sticky header** that has `position: sticky; top: 0; z-index: 10;`.
- The header must **never** be unmounted or replaced during a run.
- Even when the summary card is shown, the problem header remains underneath or overlay‑transparent, so the learner can always see which problem they are working on.
- Accessibility: `aria-label="Binary Search practice problem"` and `role="region"`.

---

## 2. Transcript Badges & State Awareness (UX-02)

Each transcript entry gets a coloured badge that shows what happened that turn:

| Badge | Colour | Meaning |
|-------|--------|---------|
| `Turn 1` | Teal (`#00BEA7`) | First learner attempt. |
| `Hint 1` | Orange (`#FFA502`) | First hint delivered. |
| `Hint 2` | Dark teal (`#009879`) | Second hint delivered. |
| `Clarification` | Purple (`#6C5CE7`) | Neutral clarifying question was asked. |
| `Solution` | Red (`#EF5350`) | Worked solution was revealed. |

**Badge layout:** Badge sits inside the turn's text bubble, right‑aligned. The badge text must be screen‑reader friendly (e.g. `aria-hidden="true"` with a visually hidden label).

**State awareness:** The current turn number and hint count are displayed somewhere persistent (e.g. a small status bar) so the learner always knows "Turn 2 of 3", "Hint 1 of 2".

---

## 3. Input Handling (UX-03)

- The input field should **automatically focus** when a new run starts and after each summary (if the user hasn't manually focused something else).
- **Send on Enter** (shift+Enter for new line, if desired).
- **Disabled while AI is thinking** — while the request to the backend is pending, the Send button is disabled and the input is read‑only, with a spinner or "Tutor is thinking..." message.
- **Empty submission** — if the user clicks Send with an empty field, show a brief inline error "Type your answer or ask for help" and **consume the turn** (turn_count increments). No hint is given.
- **Off‑topic detection** — if the answer clearly has nothing to do with Binary Search (e.g. contains no domain‑specific words), show a redirect "Let's stay focused on Binary Search" and consume the turn.

---

## 4. Show Solution (FLOW-04, UX-04)

- The control is labelled **"Show me the answer"** (exact phrasing).
- Visible at all times, but **disabled** after the run is over (i.e. after Summary is shown, until `Start New Run`).
- **Click behaviour:**
  1. Send a `/api/tutor` request with `learner_answer: ""` and `turn_number: current_turn` and a flag or payload indicating "Show Solution".
  2. Backend returns JSON with `reveal_solution: true`, `label: "Getting Started"`.
  3. Frontend immediately displays the worked solution (reference answer table from the Concept Card).
  4. Frontend shows the Summary card with label `Getting Started` and the evidence "Learner required the worked solution after Show Solution request."
  5. `Start New Run` control appears.
- **Keyboard accessibility:** `Enter` on the button triggers it. `Esc` does not cancel it (the PDF says it ends the run).

---

## 5. Summary Card (ASMT-01, ASMT-02, UX-06)

The summary card appears modally or in a dedicated page section after the final turn. It contains:

| Component | Content | ID |
|-----------|---------|----|
| **Label** | Large text: `Demonstrated Understanding` / `Developing` / `Getting Started`. Colour‑coded: green / amber / red. | ASMT-01 |
| **Evidence** | Brief 1‑2 sentence explanation, e.g. "Correct on Turn 1, no hints given." or "Correct after Hint 1." or "Required the worked solution." | ASMT-01 |
| **Next Step chip** | One rectangular chip with a short recommendation, e.g. "Trace a search where the target is absent" or "Re‑try with a new target." Must be actionable but not reveal the answer. | ASMT-02 |
| **Start New Run** | Primary button that returns the learner to `IDLE` state, clears all counters, and re‑displays the practice problem. | UX-05 |

**Visual hierarchy:** Label > Evidence > Next Step chip > Start New Run button.

**Responsive:** On mobile, the card may expand vertically; on desktop it can be a centered modal.

---

## 6. Accessibility (A‑AA)

| Requirement | Implementation | ID |
|-------------|----------------|----|
| **Contrast** | All text ≥ 4.5:1 AA contrast. Label colours must be supplemented with icons or text labels for color‑blind users. | UX-07 |
| **Keyboard navigation** | `Tab` order: Problem header → Transcript → Input → Show Solution → Start New Run. `Enter` sends the input. `Esc` closes modals without triggering any run‑changing action. | UX-08 |
| **`aria-live` region** | The transcript region should have `aria-live="polite"` and `aria-atomic="true"` so that screen readers announce new turns immediately. | UX-09 |
| **Reduced motion** | If the app uses any animated transitions, respect the `prefers-reduced-motion` media query. No auto‑scroll that cannot be disabled. | UX-10 |
| **Focus management** | On `Start New Run`, focus returns to the input field. On summary card close, focus returns to the input field. | UX-11 |
| **Label text** | The understanding label (`Demonstrated Understanding` etc.) must also be conveyed via `aria-label` on the summary element. | ASMT-01 |

---

## 7. Copy Deck (text that must appear verbatim)

| Element | Copy |
|---------|------|
| **Problem header label** | "Binary Search — Practice Problem" |
| **Target field** | "Target: 31" |
| **Show Solution button** | "Show me the answer" |
| **Start New Run button** | "Start New Run" |
| **Summary label** | "Understanding: Demonstrated Understanding / Developing / Getting Started" |
| **Evidence template** | "Evidence: <brief explanation>" |
| **Next Step chip copy** (examples) | - "Trace a search where the target is absent" <br> - "Try a new target element" <br> - "Review the reference answer and retry" |
| **Redirect for off‑topic** | "Let's stay focused on Binary Search." |
| **Redirect for empty** | "Type your answer or ask for help." |

---