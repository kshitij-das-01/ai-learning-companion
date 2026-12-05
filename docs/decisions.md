# Architecture Decision Records

> **Purpose:** Seed ADRs that the evaluators will read when scoring "Technical decisions". Each record follows the standard format: ID, status, context, decision, consequences, revisit trigger.
> **How to add more:** Open a PR that adds `ADR-<NNN>` to the `Ids` field of any doc that references it, and follow the template below.

---

## Seed ADRs (7 records — cover the core choices)

### ADR-001: Provider order & failover

| Field | Value |
|-------|-------|
| **Context** | The tutoring flow requires a generative AI model as the primary tutor, but the hackathon constraints forbid paid services and demand server‑side key only. |
| **Decision** | Use a **ranked provider chain**: Gemini (free tier) → NVIDIA (free tier) → OpenRouter (fallback). All keys live on the server in environment variables; the frontend never sees them. On any error (network, quota, 4xx/5xx, timeout > 10s) the app immediately attempts the next provider with the **same** prompt. If all three fail, the **deterministic fallback** JSON (ai-prompt-architecture.md §4.5) is engaged, the label is `Getting Started`, and `reveal_solution: true`. |
| **Consequences** | - Pros: No paid services; resilient to single‑provider outages; fits the 180‑minute window; keys never in bundle. <br> - Cons: Slightly more complex proxy code; one extra round‑trip if the primary provider fails (still < 10s per attempt). |
| **Revisit trigger** | When a new model becomes available on the free tier, or when the hackathon organisers change the API‑key policy. |

---

### ADR-002: In‑memory, per‑run state (no persistence)

| Field | Value |
|-------|-------|
| **Context** | The tutoring flow must respect the 3‑turn / 2‑hint / 1‑clarification limits. The app needs to track counters and assessment state across the run. |
| **Decision** | Keep **all flow state in memory** for the duration of the HTTP session (or passed in the request/response). Do **not** persist turns, hint counts, or clarification flags to a database or localStorage. On `Start New Run`, reset every counter, flag, and the AI conversation context. If the app uses URL params or cookies for "resume later", they must be **cleared** on `Start New Run`. |
| **Consequences** | - Pros: Simple to reason about; deterministic replay (`MOCK_AI=1 scripts/repro.sh`) works out‑of‑the‑box; no database schema or migration needed; fits the 180‑minute sprint. <br> - Cons: State is lost if the user refreshes without clicking `Start New Run`; not suitable for a production‑grade always‑on tutor (but this is a hackathon submission). |
| **Revisit trigger** | If we ever need to support multi‑session persistence (e.g. a real product), we would need to add a session store and a persistence protocol. |

---

### ADR-003: Strict JSON response contract (one repair retry)

| Field | Value |
|-------|-------|
| **Context** | The AI must output a structured object that the app can parse to control the interaction (verdict, hint level, label, next step, etc.). |
| **Decision** | Every AI turn **must** return a single JSON object conforming to the schema in `ai-prompt-architecture.md` §5. If the JSON is missing, malformed, or fails validation after **one repair retry**, the app uses the **deterministic fallback** (label = `Getting Started`, `reveal_solution: true`). The repair retry sends the same prompt with the instruction: "The previous response was not valid JSON per the schema. Please output exactly one JSON object with all required fields." If the retry also fails, fallback is engaged. |
| **Consequences** | - Pros: The app’s behaviour is deterministic and testable; the mock/fixture system in `debugging-and-observability.md` works; evaluators can trace every decision to a JSON field. <br> - Cons: One extra AI call on failure (negligible within the 10s timeout); the model must be prompted to output *only* JSON (constitution L0). |
| **Revisit trigger** | When we switch to a model that doesn’t support JSON‑mode, or when we want to add new schema fields. |

---

### ADR-004: App‑enforced counters (not just prompt limits)

| Field | Value |
|-------|-------|
| **Context** | The PDF says "3 turns max, 2 hints max, 1 clarification max". A prompt alone cannot guarantee these limits if the model misbehaves or the network fails. |
| **Decision** | Enforce **turn_count**, **hint_count**, and **clarification_used** in **application state** (the FSM in `tutor-flow-state-machine.md`). The AI may suggest a hint or a verdict, but the app **overrules** it: if `hint_count = 2`, the next hint is suppressed even if the AI sends `hint_level: 3`; if `clarification_used = true`, only `hint_level = 1` may be delivered thereafter. The JSON `hint_level` field is *informational* for the UI; the app computes the actual limit. |
| **Consequences** | - Pros: Guarantees the interaction contract regardless of AI behaviour; makes the FSM and unit tests deterministic; the `?debug=1` panel shows the real counters, not what the AI claimed. <br> - Cons: Slightly more code (the FSM + validation); if the AI outputs `reveal_solution: true` on Turn 1, the app still respects the turn limit and will still allow Turns 2 and 3 (or end the run per the flow). |
| **Revisit trigger** | If we ever want to trust the model’s internal counter (e.g. a future model that natively enforces limits), we could relax the app‑enforcement, but that would require a full audit of the interaction flow. |

---

### ADR-005: No API keys in any client bundle

| Field | Value |
|-------|-------|
| **Context** | The hackathon rules explicitly forbid exposing AI keys in browser code, frontend bundles, or public repositories. |
| **Decision** | All `GEMINI_API_KEY`, `NVIDIA_API_KEY`, `OPENROUTER_API_KEY` must be loaded **only** on the server (Node.js/Vercel Function / Cloud Run). The frontend may only call `/api/tutor` (POST). A CI step (`gitleaks` + `grep`) fails the build if any of these strings appear in `./dist/` or `./build/`. The `.env` file is git‑ignored; in production the vars are set via the host dashboard (Vercel/Netlify). A `.env.example` is committed with placeholder values only. |
| **Consequences** | - Pros: Compliant with the rules; evaluators can audit the repo without secret leakage; the app works on the free tiers of Vercel/Netlify which enforce env‑var secrecy. <br> - Cons: Requires a server‑side proxy; the app cannot be a completely static HTML/JS bundle. |
| **Revisit trigger** | If we switch to a model that offers a client‑side SDK with built‑in key management (e.g. OpenAI’s browser‑compatible keys), we would need a thorough security review before enabling it. |

---

### ADR-006: In‑memory FSM is the single source of truth for counters

| Field | Value |
|-------|-------|
| **Context** | The tutor flow has three counters (turn_count ≤ 3, hint_count ≤ 2, clarification_used ≤ 1) and three labels. Multiple code paths (UI, proxy, FSM) could duplicate this logic. |
| **Decision** | The **tutor-state-machine** module (`tutor-flow-state-machine.md`) is the **single source of truth**. Every handler (UI onSubmit, AI proxy response, `/api/tutor` route) must call its exported functions (`startRun`, `onLearnerMessage`, `askClarification`, `giveHint`, `gotoSummary`, `startNewRun`). The UI must never read `turnCount` from localStorage or URL params; it must ask the FSM. |
| **Consequences** | - Pros: One bug fix fixes all paths; the FSM can be unit‑tested in isolation; the `?debug=1` panel reads from the FSM, not from scattered variables. <br> - Cons: Slightly more abstraction layer; if a developer bypasses the FSM (quick hack), they must remember to re‑synchronise. |
| **Revisit trigger** | If we ever split the app into multiple micro‑frontends, we would need to synchronise the FSM state via a shared state store (Redux, Zustand, etc.). For the hackathon, keep it in‑memory. |

---

### ADR-007: Develop with `develop` + sub‑branches, submit from `main` tagged snapshot

| Field | Value |
|-------|-------|
| **Context** | The 180‑minute individual challenge needs a branching model that is debuggable, produces a known‑good submission artefact, and respects the code‑freeze rule. |
| **Decision** | Adopt the **`main` / `develop`** model documented in `branching-and-pr-strategy.md`. All work happens on short‑lived `feat/*`, `fix/*`, `test/*`, etc. branches off `develop`. Checkpoint tags (`cp/00‑scaffold`, `cp/01‑fsm`, … `submission/v1`) mark known‑good states for `git bisect`. At the end of the sprint, freeze features at T+140, merge `develop` → `main` with an annotated tag `submission/v1`, and deploy. No commits after the deadline except `hotfix/*` with `CODE‑FREEZE` in the subject, merged to `main` then back into `develop`. |
| **Consequences** | - Pros: One concern per branch → small diffs; PR evidence for evaluators; bisectable checkpoints; clear code‑freeze boundary; `main` is always submission‑ready. <br> - Cons: Slightly more overhead than a flat `feat/tutor-flow` branch (≈15‑25 min across the sprint). <br> - Cons: None beyond the overhead, which is worth it for the debugging and evaluation benefits. |
| **Revisit trigger** | If the challenge format changes (e.g. team instead of individual, or a longer build window), the branching model can be relaxed or adapted. |

---