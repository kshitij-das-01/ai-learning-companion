# Architecture & Security

> **Applies to:** Backend engineer, devops, anyone handling API keys or data flow.
> **ID prefixes:** `SEC-*` (secrets, input safety), `AI-*` (provider chain), `OQ-*` (open questions).
> **Design goal:** Zero trust. API keys never touch the browser. Every input is validated. No PII is stored.

---

## 0. Data‑Flow Sketch (textual)

```
┌───────────────────────────────────────────────────────┐
│                      FRONTEND                           │
│  - React / plain HTML (no secrets)                      │
│  - Calls /api/tutor (POST)                              │
│  - Sends: { learner_answer, turn_number }               │
│  - Receives: JSON per AI‑prompt-architecture.md §5       │
│  - Renders: problem, transcript, hint, summary, controls │
└───────▲─────────────────────┬───────────────────────────┘
        │                     │
        │                     │ HTTPS only (never HTTP)
        │   ┌───────────────┴───────────────┐
        │   │   SERVERLESS / BACKEND        │
        │   │  (Node.js, Python, or          │
        │   │   Vercel Function, Cloud Run) │
        │   └───────▲───────────────────────┘
        │          │  GEMINI_API_KEY, NVIDIA_API_KEY,
        │          │  OPENROUTER_API_KEY stored in
        │          │  environment variables only.
        │          │  NEVER set NEXT_PUBLIC_*.
        │          │
        │          │  1. Build prompt (L0‑L3, see
        │          │     ai-prompt-architecture.md)
        │          │  2. Call AI provider (Gemini →
        │          │     NVIDIA → OpenRouter)
        │          │  3. Validate JSON response
        │          │     against schema (product-spec.md §5)
        │          │  4. Apply repair retry if needed
        │          │  5. If all fail → deterministic
        │          │     fallback JSON (tutor-flow-state-machine.md §4)
        │          │
        │          │  Returns only the JSON object
        │          │  to the frontend. No raw model
        │          │  output is ever sent directly.
        │          │
        ▼          │
┌───────────────────────────────────────────────────────┐
│                     SECRETS                            │
│  - .env file (git‑ignored)                             │
│  - Vercel/Netlify env var UI                           │
│  - No secret in any client‑bundle output (CI check)    │
│  - Rotation procedure: update env var, redeploy         │
└───────────────────────────────────────────────────────┘
```

---

## 1. Server‑Only Secrets Contract

| Rule | Detail | ID |
|------|--------|----|
| **No key in client bundle** | `GEMINI_API_KEY`, `NVIDIA_API_KEY`, `OPENROUTER_API_KEY` must never appear in any `.js`, `.css`, `.html`, or other asset served to the browser. | SEC-01 |
| **Environment variables only** | Load from `process.env.GEMINI_API_KEY` etc. at runtime. Use a `.env` file that is git‑ignored. In production (Vercel/Netlify), set the vars in the dashboard UI. | SEC-02 |
| **Never `NEXT_PUBLIC_*`** | Even if the framework supports it, do not expose any AI key via a `NEXT_PUBLIC_` prefix. | SEC-03 |
| **Key rotation** | When a key is rotated, update the env var and redeploy. Old keys must be revoked in the provider console. | SEC-04 |
| **One key per provider** | Only one active key per provider at a time. The failover chain uses the single key for each rank. | SEC-05 |

**Enforcement:** Add a CI step (e.g. `grep -R "API_KEY\|gemini\|nvidia\|openrouter" ./dist/ || true`) that fails the build if any of these strings appear in the compiled client assets.

---

## 2. Input Safety

| Input | Validation | Limit | ID |
|-------|------------|-------|----|
| **Learner answer text** | - Must be a string. <br>- Disallow HTML/JS (strip tags). <br>- Reject if contains code fences, backticks, or markdown syntax that could be executed. | Max 1000 characters. | SEC-06 |
| **Turn number** | - Must be integer 1, 2, or 3. <br>- Anything else → reject with 400. | Exact integer. | SEC-07 |
| **Show Solution request** | - Exact phrase match against known set: `"show me the answer"`, `"show solution"`, `"give me the answer"`, `"reveal answer"`. <br>- UI control click also counts. | Phrase‑only. | SEC-08 |
| **Empty / off‑topic** | - If stripped text length = 0 → empty. <br>- If contains none of the Binary Search domain words (`mid`, `low`, `high`, `search`, `array`, `target`, `index`) → treat as off‑topic/injection. | N/A | SEC-09 |

**XSS‑safe rendering:** Any text coming from the AI (`hint_text`, `evidence`, `next_step`) must be **HTML‑escaped** before inserting into the DOM. Use `textContent` or a sanitisation library that escapes `<`, `>`, `&`, `"`, `'`.

**Rate limiting:** Maximum 1 API call per learner turn (by definition). Additionally, cap at 60 calls/minute per IP to prevent abuse. Return 429 with user‑friendly message if exceeded.

---

## 3. Ephemeral Session State

- **No persistent storage per run.** All state (`turn_count`, `hint_count`, `clarification_used`, etc.) lives in memory on the backend for the duration of the HTTP session (or is passed in the request/response).
- **`Start New Run`** completely resets in‑memory state. If the app uses cookies or URL params for "resume later", those must be **cleared** on `Start New Run`.
- **No PII.** The app must not collect or store real student names, emails, or any sensitive user details. The only data associated with a run is the learner's answers (which are part of the tutoring flow, not personal data).
- **Logging redaction.** Any logs that include the AI response or learner answers must redact the `api_key` env var name and mask any personally identifying content. A simple approach: never log the full JSON; log only the `verdict`, `label`, and `hint_level`.

---

## 4. Sandbox Rules (stretch — code‑evaluation extension)

If the optional sandboxed code‑evaluation feature is implemented:

| Rule | Detail |
|------|--------|
| **Isolation** | Execute learner‑submitted Binary Search implementations in a properly isolated environment (e.g. Docker container with no network, read‑only filesystem, resource limits). |
| **No file access** | The sandbox must restrict access to files, network resources, secrets, and system‑level capabilities. |
| **Test‑case only** | The only inputs are the 6 test cases defined in `problem-statement.md` §C.7. The sandbox runs each test and returns pass/fail. |
| **No environment variables** | The sandbox process must not see the API keys. They must be passed in a way that the sandbox cannot read (e.g. via a parent process that immediately exits). |
| **Timeout** | Each test case must complete within 2 seconds. |
| **Graceful degradation** | If the sandbox is unavailable or the feature is not implemented, the core tutoring experience (written explanation only) must remain fully functional. The stretch feature must never block the main flow. |

---

## 5. Error Taxonomy & User‑Facing Messages

| Error type | HTTP status | User‑facing message | Log (internal) |
|-----------|-------------|--------------------|----------------|
| `VALIDATION_ERROR` | 400 | "Your answer was not valid. Please type a short response and try again." | `invalid input: <sanitized snippet>` |
| `RATE_LIMIT` | 429 | "You're answering too quickly. Please wait a moment and try again." | `rate limit exceeded for IP <ip>` |
| `PROVIDER_TIMEOUT` | 504 | "The tutor is thinking. If this persists, refresh the page." | `provider <X> timeout after 10s` |
| `PROVIDER_ALL_FAILED` | 502 | "The tutor is currently unavailable. Please refresh and try again." | `Gemini + NVIDIA + OpenRouter all failed` |
| `MALFORMED_AI_RESPONSE` | 502 (app handles internally) | See deterministic fallback in `ai-prompt-architecture.md` §4.5. | `AI response failed validation after retry` |
| `OK` | 200 | (JSON response as per AI‑prompt-architecture.md) | — |

All user‑facing messages must be **generic** and must not reveal any internal details (API keys, model names, stack traces, etc.).

---

## 6. API Contract (POST /api/tutor)

| Field | Type | Description |
|-------|------|-------------|
| `learner_answer` | string | The text the learner submitted this turn. |
| `turn_number` | integer | 1, 2, or 3 — which turn of the current run this is. |
| `run_id` (optional) | string | If the app wants to keep state in a backend session, an opaque run identifier. If the app is pure‑in‑memory, this may be omitted. |

**Response (200):**

```json
{
  "intent": "tutor",
  "verdict": "correct|partial|incorrect|off_topic|injection",
  "misconception": "none|confuses_low_high|skips_mid|one_by_one|wrong_index|other",
  "hint_level": 0|1|2,
  "hint_text": "string (present only if hint_level > 0)",
  "clarification": "string (empty if not a clarification; at most one per run)",
  "reveal_solution": boolean,
  "label": "Demonstrated Understanding|Developing|Getting Started",
  "evidence": "string",
  "next_step": "string",
  "injection_suspected": boolean,
  "model_version": "string"
}
```

**Response on `Show Solution` or Turn 3 fail (200, but app handles state):**

Same schema with `reveal_solution: true` and `verdict: "incorrect"` (or as appropriate) and `label: "Getting Started"`.

**Error responses:** See §5 error taxonomy.

---

## 7. Stack & Architecture Choice (hackathon implementation)

**Recommended stack:** Next.js 13+ (App Router) + TypeScript + Vitest, deployable on Vercel free tier.

| Layer | Tech | Reason |
|------|------|--------|
| **Frontend** | Next.js components (`app/page.tsx`, `components/`) | Full‑stack React, server‑side API routes keep keys hidden; fast preview via `npm run dev` |
| **State & Flow** | Pure TS module `lib/tutor-state.ts` (no I/O) | Deterministic counters, guards, reset – testable with Vitest; enforces FLOW‑01/02/03/04, ASMT‑01/02, OQ‑01/02/07 |
| **AI Proxy** | `app/api/tutor/route.ts` (serverless function) | Calls Gemini → NVIDIA → OpenRouter with 10 s timeout; schema validation + 1 repair retry; deterministic fallback (AI‑01/AI‑07) |
| **Prompt Builder** | `lib/prompt-builder.ts` (L0‑L3) | Assembles Concept Card‑grounded prompt; returns JSON‑only request; no browser code ever sees keys |
| **Schema & Validation** | `lib/schema.ts` (hand‑rolled or Zod) | Validates AI response against product‑spec.md §5 table; guards against malformed output |
| **Testing** | `tests/` – unit + 6 evaluator scenarios (scenario JSON fixtures from `demo-and-qa` skill) | Fast CI; covers turn/hint/clarification limits, Show Solution, Start New Run, provider failure |
| **Styling** | TailwindCSS (or minimal CSS) + `ui-ux-pro-max` skill optional after flow works | Keeps UI functional & accessible; visual polish can be added later without touching flow logic |

**Module boundaries (key invariants):**
- `components/*` never import providers or env vars.
- `lib/providers/*` never import React; they export pure `callProvider(prompt): Promise<string>`.
- `lib/tutor-state.ts` is a pure state machine (`turnCount`, `hintCount`, `clarificationUsed`, `finalLabel`, `degraded`). All transitions are guarded; the route handler validates before/after each AI call.
- `app/api/tutor/route.ts` is the only place that reads `process.env.GEMINI_API_KEY` etc.; it normalises the AI response, enforces app‑level invariants, and returns the canonical JSON shape.

**Deterministic vs generative ownership:**
| Owned by | Reason |
|----------|--------|
| **App state machine** (`tutor-state.ts`) | Turn/hint/clarification caps, Show Solution, run reset, final label – must not rely on AI prompt (FLOW‑01/02/03, PROD‑01/02). |
| **AI (primary)** | Socratic questions, hints, misconception detection, next‑step recommendation – generates content grounded in Concept Card. |
| **App (final authority)** | Computes `label` (`Demonstrated Understanding / Developing / Getting Started`) and `evidence` after AI turn, clamping hint levels, handling fallback. |

**Failover chain (as per `ai-prompt-architecture.md` §6):**
1. Gemini (`GEMINI_API_KEY`)
2. NVIDIA (`NVIDIA_API_KEY`)
3. OpenRouter (`OPENROUTER_API_KEY`)
4. Deterministic fallback (label = `"Getting Started"`, evidence = `"AI provider failure, deterministic fallback engaged"`)

**CI enforcement (architecture‑and‑security.md §1‑2):**
- `grep -R "API_KEY\|gemini\|nvidia\|openrouter" ./dist/ || true` fails build if any key string appears in compiled client assets.
- Rate‑limit check (60 calls/min per IP) – optional simple middleware.
- Schema validation test suite runs on every PR.

**Source references:**
- `tutor-flow-state-machine.md` – state machine, counter definitions, transition table, 6 evaluator scenarios, reset semantics.
- `product-spec.md` – MUST/SHOULD/STRETCH IDs, JSON response schema ( §5 ), traceability table.
- `ai-prompt-architecture.md` – prompt layers L0‑L3, provider chain, failover matrix, model versioning.
- `architecture-and-security.md` – secrets contract, input safety, error taxonomy.
- `code-quality-and-conventions.md` – cyclomatic complexity ceiling, module boundaries, naming.

---