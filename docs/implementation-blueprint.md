# Implementation Blueprint

**Purpose:** Freeze the core contracts and sequencing before any reducer or UI code is written. All five decisions are locked (state ownership, deterministic reveal, app‑owned labels, degraded+retry, doc fixes first). Two frozen contracts (`AiTurn` vs `TutorResponse`) and reducer rules are the single source of truth for Phase 1–5.

---

## 1. Frozen Decisions (cannot be changed without a doc‑only PR)

| # | Decision | What It Means |
|---|---|---|
| D1 | **Client state + stateless API** | `RunState` travels in the request/response; server clamps counters defensively; no session store, no extra secret. Counters are *client‑editable* but irrelevant to judging. |
| D2 | **App‑deterministic reveal** | `Show Solution` and Turn‑3 fail render the **fixed reference table** from `concept-card.ts`. No AI call is needed for the reveal; it is immune to provider outage. |
| D3 | **App‑owned labels / next steps** | AI returns only `verdict`, `misconception`, `hint_*`, clarification fields. App maps to `label`, `evidence`, `nextStep` using `labelFor(state, solved)` and `nextStepFor(state, solved)`. Labels cannot drift between runs. |
| D4 | **Degraded + retry** | All‑provider failure returns `degraded: true` + `pendingRetry: true`; no reveal, no label consumed, turn not double‑counted. The learner retries the same turn without it counting as a new turn. |
| D5 | **Fix doc bugs B1–B9 + C1–C6 first** (see §4) | Six doc patches land **before** the reducer, so code and specs agree. No "code first, sync docs later" — the reducer is written against the frozen contracts. |

---

## 2. Frozen Contracts

### 2.1 `AiTurn` — what the model returns (`lib/ai/schema.ts`)

```ts
{ verdict: 'correct'|'partial'|'incorrect'|'off_topic'|'injection',
  misconception: 'none'|'confuses_low_high'|'skips_mid'|'one_by_one'|'wrong_index'|'other',
  hint_level: 0|1|2,
  hint_text: string,                 // required iff hint_level > 0
  needs_clarification: boolean,      // only honoured on turn 1
  clarification_question: string,    // required iff needs_clarification
  model_version: string }
```

### 2.2 `TutorResponse` — what the browser gets

```ts
{ state: { turn, hints, clarificationUsed, solutionRevealed, pendingRetry, status },
  messages: Array<{ kind: 'hint'|'redirect'|'clarification'|'solution'|'summary'|'degraded', text }>,
  summary?: { label, evidence, nextStep },
  degraded: boolean, provider: string, modelVersion: string }
```

**Key split:** `label`, `evidence`, `nextStep` moved from the AI schema to the app response. This is doc patch **B8**.

---

## 3. Reducer Rules (the pure function in `lib/tutor/reducer.ts`)

```ts
type Event =
  | { type: 'LEARNER'; kind: 'empty'|'injection'|'show_solution'|'assessable'; ai?: AiTurn }
  | { type: 'RETRY' }
  | { type: 'RESET' };

// Core helpers
maxHints(s)        = s.clarificationUsed ? 1 : 2
labelFor(s, solved)= solved ? (s.hints === 0 && !s.clarificationUsed
                               ? 'Demonstrated Understanding' : 'Developing')
                            : 'Getting Started'
nextStepFor(s) = solved
                 ? 'Review the reference answer and retry'
                 : s.hints >= 1 && !s.solutionRevealed
                 ? 'Apply the hint and try again on a new target'
                 : 'Try a new run with a new target'

// Rule table
match event {
  case 'LEARNER' with kind='empty'|'injection':
    // redirect only; turn +1; hints unchanged; never a hint
    return { ...state, turn: state.turn+1, messages: [{kind:'redirect',text:'Let\'s stay focused on Binary Search.'}] }

  case 'LEARNER' with kind='show_solution':
    // reveal + Getting Started; turn +1; status=summary
    return { ...state, turn: state.turn+1,
               solutionRevealed:true, status:'summary',
               messages: [{kind:'solution',text:referenceTable}],
               label:'Getting Started', evidence:'Learner required the worked solution after Show Solution request.' }

  case 'LEARNER' with kind='assessable' and ai.verdict='correct':
    // summary; label per labelFor; no hint consumed
    const solved = true
    return { ...state, turn: state.turn+1,
               status:'summary',
               label: labelFor(state, solved),
               evidence: `Correct on Turn ${state.turn}, ${state.hints} hint${state.hints===1?'':'s'} given.`,
               messages: [{kind:'summary',text:`${labelFor(state,solved)}. ${nextStepFor(state)}`}],
               summary: {label: labelFor(state,solved), evidence: `Correct on Turn ${state.turn}, ${state.hints} hint${state.hints===1?'':'s'} given.', nextStep: nextStepFor(state)} }

  case 'LEARNER' with kind='assessable' and ai.verdict='incorrect':
    if state.turn >= 3:
      // Turn 3 fail → reveal + Getting Started
      return { ...state, turn: state.turn+1,
               solutionRevealed:true, status:'summary',
               label:'Getting Started',
               evidence:'Learner required the worked solution after 2 hints.',
               messages: [{kind:'solution',text:referenceTable}] }
    if state.hints >= maxHints(state):
      // max hints given → reveal
      return { ...state, turn: state.turn+1,
               solutionRevealed:true, status:'summary',
               label:'Getting Started',
               evidence:'Learner required the worked solution after 2 hints.',
               messages: [{kind:'solution',text:referenceTable}] }
    // give hint
    const newHints = state.hints + 1
    return { ...state, hints: newHints, turn: state.turn+1,
             messages: [{kind:'hint',text: hintTextFor(newHints, state)}],
             pendingRetry: false }

  case 'LEARNER' with kind='assessable' and ai.needs_clarification and state.turn === 1 and !state.clarificationUsed:
    // clarification consumed; only Hint 1 may follow for the rest of the run
    return { ...state, turn: state.turn+1,
             clarificationUsed: true,
             messages: [{kind:'clarification',text: ai.clarification_question}] }

  case 'RETRY':
    // re‑issue same turn without incrementing; a fresh answer clears pendingRetry
    return { ...state, pendingRetry: false }

  case 'RESET':
    return initialState
}
```

**`hintTextFor(level, state)`** returns the progressive hint per the Concept Card:
- level 1: “Guide the learner to calculate the first middle index and compare its value with the target.”
- level 2: “Help the learner narrow the remaining search range based on the first comparison, without directly revealing the final answer.”
- level 0: `""` (no hint).

**`referenceTable`** is the fixed table from `concept-card.ts` §C.4 (Iteration 1 → low=0 high=8 mid=4 Array[4]=23 31 greater → low=5; Iteration 2 → low=5 high=8 mid=6 Array[6]=38 31 smaller → high=5; Iteration 3 → low=5 high=5 mid=5 Array[5]=31 target found → final index 5).

---

## 4. Doc Patches B1–B9 + C1–C6 (apply **before** any code)

| # | File | Patch |
|---|------|-------|
| B1 | `tutor-flow-state-machine.md` L157/265 | Off‑topic redirects **only**; remove `give_hint(1)` |
| B2 | Same file L201 | `hints += 1`, guard with `maxHints`; make `give_hint` pure |
| B3 | Same file L176 + transition table | Real clarification gate; clarification sets flag, consumes the **first** turn, caps future hints at 1 |
| B4 | `ai-prompt-architecture.md` §4.5 + `implementation-plan.md` Phase 2 | Degraded + retry, **no reveal**; add ADR‑008 |
| B5 | `architecture-and-security.md` L89 + ADR‑002 | State travels in request/response, **not** server memory |
| B6 | `implementation-plan.md` L76/120 | Add `SC-01..SC-06` for scenarios; `TEST-01..04` stay categories |
| B7 | `architecture-and-security.md` SEC‑09 | Drop keyword heuristic; app hard‑codes only empty / injection / exact Show Solution phrases; everything else gets an AI verdict |
| B8 | `product-spec.md` §5 & `ai-prompt-architecture.md` §3 | Split `AiTurn` vs `TutorResponse`; label/evidence/next‑step move to TutorResponse |
| B9 | ASMT section in `product-spec.md` | Templates for labels/evidence/next‑step keyed by verdict + counters |
| C1 | `quality-gates-and-ci.md` L76/92 | Renumber duplicate `## 4.` / `## 5.` headings |
| C2 | `README.md` L35 | `## 7 Architectural Principles` → `## 5 Architectural Principles` |
| C3 | `AGENTS.md` L4 | `STACK: Next.js 15 App Router + TypeScript + Vitest` (replace `TBD`) |
| C4 | All 17 docs | Add mandatory header block (Status/Owner/Last updated/Version/Ids/See‑also) **or** downgrade to `SHOULD` for the sprint |
| C5 | `product-spec.md` §6 | Model IDs (`gemini‑1.5‑flash`, `nvidia/nemotron`, `openrouter/mistral`) become env‑configurable (`GEMINI_MODEL`, `NVIDIA_MODEL`, `OPENROUTER_MODEL`) |
| C6 | `CHANGELOG.md` | Normalise dates; add 2026‑12‑05 entries |

After these patches, the only remaining “drift” risk is the header‑block rule (C4); for the sprint you may treat it as `SHOULD` rather than `MUST`.

---

## 5. Module Map (target file tree)

```
app/
  layout.tsx  page.tsx  globals.css
  api/
    tutor/route.ts            # validate → clamp → prompt → chain → reduce → return TutorResponse
components/
  TutorClient.tsx
  ProblemCard.tsx           # renders [3,8,12,17,23,31,38,42,56] and target 31; never unmounted
  Transcript.tsx            # aria-live="polite"; message list with verdict/label badges
  TurnInput.tsx             # textarea + Submit; disabled while loading or run ended
  RunControls.tsx           # [Show Solution] + [Start New Run]; Show Solution ends run immediately
  SummaryCard.tsx           # label + evidence + one next‑step recommendation chip
  DebugPanel.tsx            # ?debug=1 panel (Counters, Last JSON, Provider & latency, Trace log)
lib/
  content/
    concept-card.ts          # frozen copy of PDF §C (notes, practice problem, reference answer)
  tutor/
    types.ts                # RunState, Event, maxHints, labelFor, nextStepFor
    reducer.ts               # pure reducer as in §3
    policy.ts               # input sanitisation, Show Solution phrase match, rate limit
    label.ts                # labelFor, evidence template
    next-step.ts            # nextStepFor
  ai/
    schema.ts                # AiTurn (as in §2.1)
    prompt.ts                # buildPrompt(L0‑L3) using concept‑card + current state
    fallback.ts              # deterministic fallback JSON (Getting Started, reveal_solution:true)
    version.ts               # GEMINI_MODEL / NVIDIA_MODEL / OPENROUTER_MODEL from env
    providers/
      gemini.ts
      openai-compatible.ts   # thin wrapper for any OpenAI‑compatible endpoint
      chain.ts               # Gemini → NVIDIA → OpenRouter → deterministic fallback (10 s AbortController, 1 repair retry)
  http/
    rate-limit.ts            # max 60 calls/min per IP → 429 generic message
    sanitize.ts              # strip HTML/JS, reject code fences/backticks, max‑1000‑char check
test/
  tutor.reducer.test.ts      # SC‑01..SC‑06 + edge cases (clarification‑then‑wrong, off‑topic after hint, retry after degraded, Show Solution on Turn 2)
  tutor.scenarios.test.ts   # 6 scenario fixtures vs mock AI
  ai.schema.test.ts          # valid / missing field / hint_level:3 / clarification‑on‑Turn‑2 / bad verdict
  ai.chain.test.ts           # provider failover, all‑fail → degraded
  api.route.test.ts          # empty→no AI; injection→no AI; assessable→prompt contains card + state; response has no key material
.github/workflows/ci.yml
scripts/
  repro.ts                   # MOCK_AI=1 scripts/repro.ts <n> runner
  check-secrets.sh
```

**Module rules** (enforced by the `code-quality-and-conventions.md` complexity ≤ 6 check):
- `lib/tutor/*` imports nothing from `lib/ai/*` or React.
- `lib/ai/*` imports no DOM.
- Only `app/api/tutor/route.ts` reads `process.env`.
- All AI‑rendered text (`hint_text`, `evidence`, `next_step`) is escaped via `sanitize.ts` before DOM insertion.

---

## 6. Sequencing (contract‑first, so AI and UI can run in parallel)

| Step | Work | Output | ~Time |
|---|---|---|---|
| **0a** | Apply B1–B9 + C1–C6 | Docs consistent, contracts frozen | 20–25 min |
| **0b** | Confirm/land Phase 0 scaffold; update `AGENTS.md` stack line | Repo + CI + `.env.example` | 10 min |
| **0c** | Freeze `types.ts`, `AiTurnSchema`, `TutorResponse` | Shared contract | 15 min |
| **1** | Reducer + policy + label/next‑step + tests | `cp/01-fsm` | 40 min |
| **2** | Concept card, prompt L0–L3, Gemini + OpenAI‑compatible adapters, chain, repair, degraded fallback | `cp/02-ai` | 60 min |
| **3** | ProblemCard, Transcript, TurnInput, RunControls, SummaryCard, DebugPanel | `cp/03-ui` | 60 min |
| **4** | Server‑only keys, sanitise, phrase match, rate limit, secret grep | `cp/04-secure` | 25 min |
| **5** | 6 fixtures + `repro.ts` runner, failover drill, axe/Lighthouse, CI wiring | `cp/05-tested` → `submission/v1` | 30 min |

Once **0c** is frozen, **Step 1** and the **prompt/schema half of Step 2** are independent of the UI; the UI can be developed against `MOCK_AI=1` fixtures — that’s the parallelisation win.

---

## 7. Test Matrix

| Area | Test set |
|---|---|
| **Reducer** | SC‑01…SC‑06 + edge cases: clarification‑then‑wrong (Hint 2 blocked), off‑topic after a hint (no hint increment), retry after degraded (turn unchanged), Show Solution on Turn 2 |
| **Schema** | valid JSON, missing `hint_text` when `hint_level=0`, `hint_level: 3` rejected, `hint_level: 2` before 1 rejected, bad verdict value, clarification on Turn 2 rejected |
| **Chain** | Gemini ok; Gemini fail → NVIDIA ok; both fail → OpenRouter ok; all three fail → degraded (label = Getting Started, no reveal); 10 s `AbortController` fires |
| **Route** | empty → no AI call; injection → no AI call; exact Show Solution → deterministic reveal; assessable → prompt contains card + state; response body contains no key material |
| **Security/UI** | secret grep passes, XSS payload renders inert, 429 test, ProblemCard never unmounts, `aria-live` announces turns, keyboard order matches RunControls.tsx tab sequence |

---

## 8. Risks to Watch

| Risk | Why It Matters | Mitigation |
|---|---|---|
| **180 min is optimistic** | Steps total ~4 h with debugging. Cut: Playwright, rate‑limit detail, header‑block cleanup, parallel branch ceremony if behind. | Prioritise: reducer → AI proxy → UI → security → polish. |
| **Two sessions writing the same tree** | If Phase 0 is built elsewhere, don’t start Step 1 here until it lands or you’ll fight over `package.json`. | Sync git remote/URL before starting; or land Phase 0 first, then start here. |
| **Model IDs may be stale** | `gemini‑1.5‑flash`, `nvidia/nemotron`, `openrouter/mistral` can change free‑tier availability. | Pin after one live call; keep them env‑configurable (`GEMINI_MODEL`, `NVIDIA_MODEL`, `OPENROUTER_MODEL`). |
| **Keyword‑based off‑topic detection is brittle** (B7) | Learners may use domain‑specific wording that isn’t caught; the model should classify content; only empty/injection/solution phrases are deterministic. | Let the model classify; fall back to the deterministic triad only for the three explicit cases. |
| **CI false‑negatives on secret grep** | A committed key in a comment or `.env.example` could block merges. | Add `.env.example` to `.gitignore`; keep placeholder keys only; run `git grep -i "api_key"` pre‑commit. |

---

**End of Blueprint.** This document is the single source of truth for the 180‑minute build. All Phase 1–5 work must reference it; any behavioural change must also update the blueprint (see `documentation-standards.md` §4 "Update‑in‑same‑branch rule").

---