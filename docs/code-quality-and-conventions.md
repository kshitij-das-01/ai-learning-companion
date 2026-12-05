# Code Quality & Conventions

> **Applies to:** All TypeScript/JavaScript source in `app/`, `components/`, `lib/`, and `server/`.
> **ID prefixes:** `PROD-*` (scope links), `FLOW-*` (counter/module links), `AI-*` (prompt/contract), `SEC-*` (anti‑patterns), `OQ-*` (open questions).
> **Hard ceiling:** Cyclomatic complexity ≤ 6 per function. No `eslint-disable` / `@ts-ignore` / `@ts-expect-error` ever.

---

## 0. Cyclomatic Complexity

| Rule | Detail | ID |
|------|--------|----|
| **Hard ceiling** | Every function, hook, server action, and React component has an absolute cyclomatic complexity limit of **6**. | PROD-07 |
| **No lint disables** | Never add `eslint-disable`, `eslint-disable-next-line`, `@ts-ignore`, or `@ts-expect-error` to bypass complexity rules, type checking, or linter warnings. | PROD-08 |
| **Refactor if > 6** | If a function exceeds complexity 6, refactor and decompose it immediately into smaller functions. | PROD-09 |
| **Illustrative example** | ```typescript ❌ Anti-pattern: ```<br>`export function giant(state: Any, data: FormData) { if (!auth) ... if (!role) ... if (!valid) ... if (type === 'A') ... else if (type === 'B') ... else ... }` ✅ Correct Pattern: ```<br>`export async function updateProgramAction(state: FormState, formData: FormData) {`<br>`  const authResult = await assertAdminSession();`<br>`  if (!authResult.ok) return { ok: false, error: authResult.error };`<br>`  const parsed = parseProgramInput(formData);`<br>`  if (!parsed.ok) return { ok: false, fieldErrors: parsed.errors };`<br>`  return executeProgramUpdate(parsed.data);`<br>`}` | PROD-10 |

---

## 1. Module Boundaries

| Module | Responsibility | Exported API (illustrative) | ID |
|--------|---------------|----------------------------|----|
| **tutor-state-machine** | Pure in‑memory FSM (turn/hint/clarification counters, state transitions). No AI calls, no DOM, no secrets. | `startRun()`, `onLearnerMessage(msg)`, `askClarification()`, `giveHint(level)`, `gotoSummary(label, evidence)`, `startNewRun()` | FLOW-11 |
| **prompt-builder** | Constructs the L0‑L3 prompt string for the AI provider. Takes the current FSM state + learner answer + Concept Card text. Returns the prompt string + a "parsed JSON" validator. | `buildPrompt(context)`, `validateJsonResponse(raw)` | AI-02 |
| **ai-proxy** | Thin wrapper around the provider chain (Gemini → NVIDIA → OpenRouter). Calls the model with the prompt, validates the JSON response, handles retry + fallback. | `callAI(prompt)`, ` Fallback JSON` | AI-03, SEC-01 |
| **response-schema** | Exports the JSON schema (type‑safe TypeScript interface) and validation logic (required fields, types, progressive hint check). | `Schema`, `validate(response)` | AI-01 |
| **ui‑router** | Handles turn routing, Show Solution, Start New Run. Pure UI logic; no business rules embedded. | `router.onTurnSubmit(msg)`, `router.onShowSolution()`, `router.onStartNewRun()` | FLOW-12 |
| **api‑route-handler** | The `/api/tutor` POST handler. Calls `ai-proxy`, applies the response schema, returns JSON to frontend. No business logic beyond wiring. | `handler(req, res)` | SEC-01, AI-03 |

**Key invariant:** The **tutor-state-machine** is the single source of truth for counters and flow. Nothing duplicated in the UI or the proxy.

---

## 2. Error Handling

| Situation | Handling | ID |
|-----------|----------|----|
| **AI returns invalid JSON** (after repair retry) | Deterministic fallback JSON (ai-prompt-architecture.md §4.5). Label = `Getting Started`, evidence = "AI provider failure, deterministic fallback engaged". | AI-04 |
| **Provider timeout (>10s)** | Move to next provider in chain. If all three fail → fallback. | AI-05 |
| **429 / rate limit** | Return 429 to frontend with user‑friendly message. Do not retry blindly. | SEC-07 |
| **401 / invalid API key** | Immediate fallback to next provider. If all fail → deterministic fallback. Log redaction: never write the key name or value. | SEC-04 |
| **XSS‑relevant text in AI output** | HTML‑escape before DOM insertion. Use `textContent` or a trusted sanitiser. | SEC-06 |
| **Unhandled runtime error (e.g. TypeError in handler)** | Return 500 with generic message "Something went wrong. Refresh and try again." Log the full error on the server, but show only the generic message to the user. | OQ-01 (operational default) |

**Never** swallow errors silently. Always either recover gracefully (fallback) or surface a user‑friendly message.

---

## 3. Naming Conventions

| Artifact | Naming pattern | Example | ID |
|----------|---------------|---------|----|
| **FSM state constant** | `UPPER_SNAKE_CASE` | `STATE_RUNNING` | FLOW-13 |
| **Counter variable** | `camelCase` with `count` suffix | `turnCount`, `hintCount` | FLOW-14 |
| **Function (tutor actions)** | `verbNoun` lowerCamelCase | `startRun()`, `onLearnerMessage()`, `giveHint()` | FLOW-15 |
| **Type / Interface** | `PascalCase` (TypeScript) | `TutorResponse`, `FsmContext` | AI-05 |
| **Env var** | `UPPER_SNAKE_CASE` | `GEMINI_API_KEY`, `NVIDIA_API_KEY` | SEC-01 |
| **File (module)** | `kebab-case` or `camelCase` .ts/.tsx | `tutor-state-machine.ts`, `prompt-builder.ts` | PROD-11 |
| **API route** | `app/api/...*ts` | `app/api/tutor/route.ts` | SEC-02 |

---

## 4. Type‑Safety (TypeScript)

| Rule | Detail | ID |
|------|--------|----|
| **Schema is a TypeScript interface** | The JSON response schema (product-spec.md §5) is also a TS interface. The `ai-proxy` must type‑guard the parsed response against it. | AI-06 |
| **All public functions must have return types** | Even internal helpers should be typed where practical. | PROD-12 |
| **No `any` in new code** | Use specific types or `unknown` + type‑narrowing. `any` is only permitted when interfacing with third‑party JS that has no type definitions. | PROD-13 |
| **Enumerations for verdict / label** | Use `const enum` or `readonly const` arrays so the UI and FSM can pattern‑match exhaustively. | AI-07 |
| **Cyclomatic complexity check in CI** | Add a CI step (e.g. `eslint --rule complexity:[2,6]` or `pliny`) that fails the build if any function exceeds 6. | PROD-14 |

---

## 5. No‑Disabled‑Rule Enforcement

- The project must not contain any `eslint-disable` / `@ts-ignore` / `@ts-expect-error` comments in the initial code base.
- If a linter warning is genuinely needed, the function must be refactored to ≤ complexity 6, and the disable must be the **absolute last resort**, documented in a comment with the format `// eslint-disable-line reason — to be removed after refactor`.
- CI will flag any new disable comments; a maintainer must approve them.

---