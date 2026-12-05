# AI Learning Companion — Documentation Hub

> **Applies to:** All source in `app/`, `components/`, `lib/`, and `server/`.
> **Reading order:** 1 → 2 → 3 → 4 → 5 → 6 → 7 → 8 → branching-and-pr-strategy → pull-request-guidelines → quality-gates-and-ci → debugging-and-observability → documentation-standards → decisions → deployment-and-runbook → AGENTS.md
> **Source-of-truth precedence:** PDF problem statement > these docs > AGENTS.md
> **Conventions:** `MUST` = required for MVP acceptance | `SHOULD` = expected unless documented | `MAY` = optional
> **ID prefix table:** see `product-spec.md` §0.2

---

## Documentation Directory

| Document | Scope & Key Contents | Primary Audience |
|---|---|---|
| [`product-spec.md`](./product-spec.md) | Product goals, personas, scope, 10 must-haves with acceptance criteria, traceability table, assumptions & open questions | Product lead / build owner |
| [`problem-statement.md`](./problem-statement.md) | Immutable transcription of the challenge PDF: concept card, interaction flow, evaluation labels, hint rules, constraints, deliverables | Engineer / evaluator |
| [`tutor-flow-state-machine.md`](./tutor-flow-state-machine.md) | Full state machine, counter definitions, transition table, pseudocode, 6 evaluator scenarios, reset semantics | Frontend / tutor engineer |
| [`ai-prompt-architecture.md`](./ai-prompt-architecture.md) | Prompt layers, JSON response schema, provider chain, fallback matrix, prompt versioning, degraded-mode labels | AI engineer / prompt designer |
| [`architecture-and-security.md`](./architecture-and-security.md) | Data-flow sketch, server-only secrets contract, input safety, rate limiting, XSS-safe rendering, sandbox rules | Backend / devops |
| [`code-quality-and-conventions.md`](./code-quality-and-conventions.md) | Cyclomatic complexity ceiling, decomposition rules, module boundaries, error handling, naming, stack-agnostic examples | All engineers |
| [`ui-ux-spec.md`](./ui-ux-spec.md) | Screen map, persistent practice problem, transcript, Show Solution / Start New Run, loading/failover/degraded states, accessibility, responsive, CSS tokens | Designer / frontend |
| [`testing-and-evaluation.md`](./testing-and-evaluation.md) | Unit tests for counters/state machine, 3 sample answers as golden cases, 6 finalist scenarios as E2E tests, injection regression, provider-failure tests, manual demo script | QA / engineer |
| [`branching-and-pr-strategy.md`](./branching-and-pr-strategy.md) | `main`/`develop` model, 30‑min branch cap, merge matrix, checkpoint tags, 180‑min timeline, git rules, why this helps debug | Contributor / build owner |
| [`pull-request-guidelines.md`](./pull-request-guidelines.md) | PR open/size/title rules, full body template, evidence standard, 6‑item merge checklist, post‑merge cleanup, agent/subagent rules | All contributors |
| [`quality-gates-and-ci.md`](./quality-gates-and-ci.md) | Pre‑commit + CI stages (format, lint, typecheck, complexity ≤ 6, secret grep, unit tests, schema/fixture tests, build), manual gates, submission gate | CI / build owner |
| [`debugging-and-observability.md`](./debugging-and-observability.md) | Per‑turn trace schema, `?debug=1` dev panel, deterministic replay, error catalogue, scenario recipes, bisect playbooks | Developer / QA |
| [`documentation-standards.md`](./documentation-standards.md) | Mandatory header block, ID registry extensions, cross‑link rules, update‑in‑same‑branch rule, per‑doc changelog | Doc owner / contributor |
| [`decisions.md`](./decisions.md) | 7 seed ADRs (provider order, in‑memory state, JSON contract, app‑enforced counters, no keys in bundle, FSM single source, develop+submit model) | Engineer / evaluator |
| [`deployment-and-runbook.md`](./deployment-and-runbook.md) | Vercel/Netlify deploy steps, env‑var matrix, verify/rollback, demo‑day checklist | Build owner |
| [`implementation-plan.md`](./implementation-plan.md) | 180‑minute phase timeline, checkpoint tags, branch activity, per‑phase checklists | Build owner / contributor |
| [`AGENTS.md`](./AGENTS.md) | Project‑root reading order, explicit `STACK: TBD`, build order, env vars, definition of done | All |

---

## 7 Architectural Principles

1. **AI-not-rules:** Generative AI powers the primary tutoring experience. A hard‑coded decision tree cannot replace it. Fallback is permitted only when the AI provider is temporarily unavailable or a request fails — it must be clearly labelled and must not replace the AI experience.
2. **Concept‑grounded:** Every assessment and explanation is grounded exclusively in the Concept Card (Binary Search learning material). The AI must not invent information beyond the card.
3. **Counters in application state:** Turn and hint counters are enforced in application state, not just in the AI prompt. This makes the flow deterministic and testable.
4. **Keys on server‑side only:** API keys must never appear in browser code, frontend bundles, public repositories, or application responses. Keep them in environment variables or an equivalent secret‑management facility. A static frontend is permitted only when it communicates with a backend or serverless proxy that securely holds the key.
5. **Every turn auditable:** Each learner turn, hint delivered, clarification asked, and solution reveal must be recordable for replay, logging, and evaluation. No hidden state that cannot be inspected.

---