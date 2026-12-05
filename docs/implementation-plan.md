# Implementation Plan

**Purpose:** Map the 180‑minute hackathon build window to concrete daily/phase goals, checkpoint tags, and branch activity. This doc is the authoritative roadmap — every behaviour change must also update it (see `documentation-standards.md` §4 "Update‑in‑same‑branch rule").

**Reading reference:** `branching-and-pr-strategy.md` §7 (180‑minute timeline), `AGENTS.md` §3 (Definition of Done), `decisions.md` (7 ADRs).

---

## 1. Timeline & Phase Overview

| Window | Phase | Checkpoint tag | Git activity | Key deliverable |
|--------|-------|----------------|--------------|-----------------|
| **T+0 – T+10** | **0: Scaffold & CI skeleton** | `cp/00-scaffold` | `git checkout -b develop`; init Vite/Next repo; add `.env.example`, `prettier`, `eslint`, `vitest` config; first commit on `develop` | Repo ready, CI passes format/lint/typecheck on every commit |
| **T+10 – T+40** | **1: Tutor FSM + turn counters** | `cp/01-fsm` | Branch `feat/flow-01-turn-counters` off `develop`; implement `lib/tutor-state.ts` pure FSM; unit tests for 3‑turn/2‑hint/1‑clarification; verify `?debug=1` counters | State machine deterministic; all 3 counters enforced in app state, not prompts |
| **T+40 – T+70** | **2: AI proxy + provider chain** | `cp/02-ai` | Branch `feat/ai-01-provider-chain` off `develop`; implement `app/api/tutor/route.ts` with Gemini → NVIDIA → OpenRouter failover, 10 s timeout, one repair retry, deterministic fallback (label=`Getting Started`); schema validation per `ai-prompt-architecture.md` §5 | AI proxy works end‑to‑end; failover and fallback labelled correctly |
| **T+70 – T+95** | **3: UI screen + persistent problem header** | `cp/03-ui` | Branch `feat/ux-01-problem-card` off `develop`; wire `ProblemCard` (always visible), `Transcript`, `TutorInput`, `Show Solution`, `Start New Run` controls; `?debug=1` panel; accessibility basics (contrast, aria‑live, keyboard) | UI functional; problem array/target never hidden; all controls visible and keyboard‑operable |
| **T+95 – T+115** | **4: Key handling + input safety** | `cp/04-secure` | Branch `feat/sec-01-key-handling` off `develop`; enforce `process.env` keys only on server; CI secret‑grep step; input validation (strip HTML/JS, max 1000 chars, phrase‑match Show Solution); XSS‑safe rendering of AI output | No keys in client bundle; input safe; rate‑limit (429) works; all AI‑rendered text escaped |
| **T+115 – T+140** | **5: All 6 evaluator scenarios** | `cp/05-tested` | Branch `test/scenarios` (or `fix/*` from previous branches) off `develop`; write/verify 6 scenario tests (mock AI fixtures); run `MOCK_AI=1 scripts/repro.sh <n>` for each; ensure labels/evidence match `testing-and-evaluation.md` §2‑4; injection/off‑topic/clarification gates verified | All 6 scenarios produce correct final state trace; CI gate passes |
| **T+140 – T+155** | **6: Feature freeze → merge → tag** | `submission/v1` | Feature freeze at T+140 (no new `feat/*` / `fix/*`); merge `develop → main` `--no-ff`; annotate tag `submission/v1`; deploy to Vercel/Netlify; final self‑check per `AGENTS.md` §3 | `main` is submission‑ready snapshot; live demo URL works |
| **T+155 – T+180** | **7: Self‑check + submit** | — | No commits after T+180 except `hotfix/*` with `CODE‑FREEZE` in subject; write 150‑word project description; update README; run final `git log --oneline --all --since ... --until ...` to verify in‑window commits; submit project portal URL | Submission packet complete; README + description + live URL ready for judges |

---

## 2. Phase Deliverables (per‑phase checklist)

### Phase 0 – Scaffold & CI skeleton (`cp/00-scaffold`)
- [ ] Repo initialized (GitHub empty → `git init` → push to GitHub)
- [ ] Stack chosen (Next.js 13+ App Router + TypeScript + Vitest — confirmed with you)
- [ ] `.env.example` committed with placeholder keys; `*.env*` added to `.gitignore`
- [ ] `prettier`, `eslint`, `vitest` configured; pre‑commit hook runs format/lint/typecheck
- [ ] GitHub Actions workflow skeleton (`.github/workflows/ci.yml`) that runs the same checks on PR
- [ ] First commit on `develop`; tag `cp/00-scaffold` annotated

### Phase 1 – Tutor FSM + turn counters (`cp/01-fsm`)
- [ ] Create `lib/tutor-state.ts` with pure functions: `startRun`, `onLearnerMessage`, `askClarification`, `giveHint`, `gotoSummary`, `startNewRun`
- [ ] Invariants: `turnCount ≤ 3`, `hintCount ≤ 2`, `clarificationUsed` gates Hint 2 after clarification
- [ ] Unit tests (`tests/tutor-state.test.ts`) covering all 6 evaluator scenarios with mock AI
- [ ] `?debug=1` panel shows counters; panel gated on `NODE_ENV !== 'production' || /[?&]debug=1/.test(location.search)`
- [ ] Commit: `feat(flow): enforce 3‑turn cap and turn‑counter state machine [FLOW-01]`
- [ ] Merge to `develop`; tag `cp/01-fsm`

### Phase 2 – AI proxy + provider chain (`cp/02-ai`)
- [ ] Create `app/api/tutor/route.ts` (Next.js App Router serverless function)
- [ ] Prompt builder (L0‑L3) using `lib/concept-card.ts` + current FSM state; ask AI for JSON‑only output
- [ ] Provider chain: `callProvider(prompt, provider)` → Gemini (timeout 10s) → NVIDIA → OpenRouter → deterministic fallback
- [ ] Schema validation + 1 repair retry; on second failure → deterministic fallback JSON
- [ ] `model_version` field logged with every turn
- [ ] Unit tests (`tests/schema.test.ts`) for valid JSON, malformed JSON (repair retry), all‑failed fallback
- [ ] Commit: `feat(ai): provider chain Gemini→NVIDIA→OpenRouter + deterministic fallback [AI-01, AI-07]`
- [ ] Merge to `develop`; tag `cp/02-ai`

### Phase 3 – UI screen + persistent problem header (`cp/03-ui`)
- [ ] `components/ProblemCard.tsx` renders array `[3,8,12,17,23,31,38,42,56]` and target `31`; never unmounted/hidden
- [ ] `components/Transcript.tsx` displays message list with `aria-live="polite"`; each entry shows verdict/label
- [ ] `components/TutorInput.tsx` textarea + Submit; disabled when run ended or loading
- [ ] `components/RunControls.tsx` `[Show Solution]` and `[Start New Run]`; Show Solution triggers immediate reveal and ends run
- [ ] `components/SummaryCard.tsx` displays final label + evidence + one next‑step recommendation chip
- [ ] Accessibility: contrast ≥ AA, keyboard focus order, `aria-live` announcements
- [ ] Commit: `feat(ui): problem card, transcript, controls, summary [UX-01]`
- [ ] Merge to `develop`; tag `cp/03-ui`

### Phase 4 – Key handling + input safety (`cp/04-secure`)
- [ ] All `process.env.GEMINI_API_KEY / NVIDIA_API_KEY / OPENROUTER_API_KEY` read **only** in `app/api/tutor/route.ts`
- [ ] CI step `grep -rn "GEMINI_API_KEY\|NVIDIA_API_KEY\|OPENROUTER_API_KEY" ./dist/ || true` fails build if any key string appears in compiled client assets
- [ ] Input validation (SEC‑06..09): max 1000 chars, strip HTML/JS, reject code fences/backticks, phrase‑match Show Solution set
- [ ] XSS‑safe rendering: `textContent` or sanitiser for `hint_text`, `evidence`, `next_step` from AI
- [ ] Rate limiting: max 60 calls/min per IP → 429 with generic message
- [ ] Commit: `feat(sec): server‑only keys, input safety, rate limit [SEC-01..09]`
- [ ] Merge to `develop`; tag `cp/04-secure`

### Phase 5 – All 6 evaluator scenarios (`cp/05-tested`)
- [ ] Scenarios 1‑6 from `testing-and-evaluation.md` §2‑4 implemented with mock AI fixtures (`scripts/fixtures/scenario-1.json` … `scenario-6.json`)
- [ ] `npm run test:scenarios` passes all 6; each produces correct final state trace (label + evidence)
- [ ] Provider failover drill: block Gemini → verify NVIDIA/OpenRouter/fallback chain
- [ ] Clarification gate: after clarification, only Hint 1 may be given; Hint 2 blocked
- [ ] Commit: `test(scenarios): all 6 evaluator scenarios pass [SC-01..SC-06]`
- [ ] Merge to `develop`; tag `cp/05-tested`

### Phase 6 – Feature freeze → merge → tag (`submission/v1`)
- [ ] T+140: Feature freeze — stop opening new `feat/*` / `fix/*` branches
- [ ] Merge `develop → main` `--no-ff`; annotate `git tag -a submission/v1 -m "Submission‑ready snapshot"`
- [ ] Deploy to Vercel/Netlify; verify live URL
- [ ] Final self‑check per `AGENTS.md` §3 (Definition of Done) — all checklist items ticked
- [ ] Commit: `chore(release): freeze features, tag submission/v1, deploy [GIT-01]`
- [ ] No further commits after T+180 except `hotfix/*` with `CODE‑FREEZE` in subject, merged to `main` then back to `develop`

### Phase 7 – Self‑check + submit (`T+155‑T+180`)
- [ ] 150‑word project description (purpose, tech stack, AI integration, tutoring‑flow design) — word‑count ≤ 150
- [ ] README covers required sections per `product-spec.md` §J (purpose, tech stack, setup, AI integration, prompt structure, interaction flow, known limitations)
- [ ] Git history verified: every commit timestamp falls within the event window (2026‑01‑01 → 2026‑12‑31, or the actual hackathon window)
- [ ] Accessibility basics confirmed: Lighthouse/axe: contrast ≥ AA, `aria-live`, keyboard focus
- [ ] Submission packet: public repo URL + live demo URL + 150‑word description ready for PromptWars portal
- [ ] Final commit (if any): `chore(self‑check: final paperwork [DOC-01])`

---

## 3. Checkpoint Tag Usage (bisect anchors)

```bash
# After each phase, annotate the tag so git bisect has known‑good anchors:
git tag -a cp/01-fsm -m "FSM + turn counters verified"
git tag -a cp/02-ai -m "AI proxy + provider chain verified"
git tag -a cp/03-ui -m "UI screen + persistent problem header verified"
git tag -a cp/04-secure -m "Key handling + input safety verified"
git tag -a cp/05-tested -m "All 6 evaluator scenarios pass"
git tag -a submission/v1 -m "Submission‑ready snapshot; deployable"
```

`git bisect start submission/v1 cp/05-tested` will walk you to the earliest commit where a scenario broke.

---

## 4. ID Registry Mapping (new IDs introduced in this plan)

| Prefix | ID(s) | Doc(s) where first referenced |
|--------|-------|-------------------------------|
| `FLOW‑` | `FLOW-01`, `FLOW-02`, `FLOW-03` | `implementation-plan.md` §2, `tutor-flow-state-machine.md` |
| `AI‑`  | `AI-01`, `AI-02`, `AI-03`, `AI-07` | `implementation-plan.md` §2, `ai-prompt-architecture.md` |
| `SEC‑` | `SEC-01` … `SEC-09` | `implementation-plan.md` §2, `architecture-and-security.md` |
| `TEST‑`| `SC-01` … `SC-06` | `implementation-plan.md` §2, `testing-and-evaluation.md` |
| `GIT‑` | `GIT-01` (release), `GIT-02` (in‑window commit check), `GIT-03` (30‑min cap) | `implementation-plan.md` §2‑3, `branching-and-pr-strategy.md` |
| `DOC‑` | `DOC-01` (final paperwork) | `implementation-plan.md` §4 |

> **Never add free‑floating IDs.** If a new concern needs its own ID, add the prefix to the table in `product-spec.md` §0.2 **and** to the `Ids` field of every doc that references it.

---

## 5. How this doc stays in sync

- **Behaviour change → doc update:** Any code change that alters the FSM, AI proxy, UI flow, or security model must also update the relevant sections above (checklist, IDs, timeline).
- **PR requirement:** The PR body must include a `Docs:` section listing every doc modified, e.g.:

  ```
  Docs:
  - implementation-plan.md (updated phase timings, added GIT-04)
  - decisions.md (added ADR-008: hotfix procedure after freeze)
  - quality-gates-and-ci.md (added secret‑grep for new key name)
  ```
- **CI gate:** The `doc‑standards` CI stage (`documentation-standards.md` §4) will flag missing `Ids`/`Status` fields and block the merge until the docs are updated.

---