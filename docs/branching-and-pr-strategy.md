# Branching & PR Strategy

> **Purpose:** One concern per branch, 30‑minute lifetime, deterministic CI checkpoints, and a submission‑ready `main` that never receives unreviewed work.
> **Model:** `main` / `develop` with short‑lived `feat/*`, `fix/*`, `test/*`, `refactor/*`, `docs/*`, `chore/*`, and `hotfix/*`.
> **Enforcement:** Branch protection on `develop` and `main` (PR required, CI checks, block force‑push/delete, 0 required approvals).

---

## 1. Branch grammar

```
<type>/<id>-<slug>
```

| Field | Allowed values | Example |
|-------|----------------|---------|
| `type` | `feat` | `feat/flow-01-turn-counters` |
|       | `fix`  | `fix/ai-06-json-repair-retry` |
|       | `test` | `test/flow-02-hint-progression` |
|       | `refactor` | `refactor/ux-01-input-handling` |
|       | `docs` | `docs/git-01-branching` |
|       | `chore` | `chore/update-env-example` |
|       | `hotfix` | `hotfix/submission-live-url` |
| `id` | Any requirement/bug ID from the doc set (e.g. `FLOW‑`, `AI‑`, `SEC‑`, `PROD‑`, `TEST‑`, `GIT‑`) | `feat/flow-01-turn-counters` |
| `slug` | 2–5 kebab‑case words describing the concern | `turn-counters`, `provider-chain`, `json-repair-retry` |

**Naming rule:** `git branch --list` should read like the spec. If you can't attach an ID, use a descriptive slug; never leave the slot empty.

---

## 2. Topology

```
main            submission/freeze; deployable; merged from develop at checkpoints; tagged
 └ develop      integration; always runnable; every branch merges here
    ├ feat/*          new behaviour / feature
    ├ fix/*           bug or scenario correction
    ├ test/*          test‑only changes, fixtures, mocks
    ├ refactor/*      behaviour‑preserving restructure
    ├ docs/*          documentation‑only changes
    └ chore/*          tooling, deps, CI updates
 └ hotfix/*        off main, only during freeze; merged back to develop
```

**`main` never receives direct commits from a feature branch.** It only advances:

1. `develop` → `main` via `--no-ff` merge + annotated tag at a **checkpoint**.
2. `hotfix/*` → `main` during the final freeze, then merged back into `develop`.

---

## 3. Branch lifecycle & 30‑minute cap

| Phase | Action | Timebox |
|-------|--------|---------|
| **Create** | `git checkout -b feat/<id>-<slug>` from `develop` (or from `main` if you need a hotfix). | < 2 min |
| **Work** | One vertical slice: one requirement, one bug, one test suite, one doc set, one chore. | ≤ 30 min |
| **Push** | `git push -u origin feat/<id>-<slug>`. | < 1 min |
| **PR** | Open a PR into `develop` (draft while working, mark ready when CI is green). | < 5 min |
| **Merge** | `git checkout develop && git merge --no-ff feat/<id>-<slug>` → delete remote branch. | < 2 min |
| **Cleanup** | `git branch -D feat/<id>-<slug>` (local). | < 1 min |
| **Hotfix (freeze only)** | `git checkout -b hotfix/<id>-<slug>` from `main` → fix → PR into `main` → PR into `develop`. | ≤ 30 min |

**If a branch lives longer than 30 minutes, split it** into two concerns. The 30‑minute cap is the primary defence against merge‑storm and bisect‑fog.

---

## 4. Merge matrix

| Source → target | Method | Why |
|---|---|---|
| `feat/*`, `fix/*`, `test/*`, `refactor/*` → `develop` | `--no-ff` merge commit | Preserves topology; `git log --graph` is the build plan; `git bisect` stays meaningful. |
| `docs/*`, `chore/*` → `develop` | squash (allowed) | Noise reduction; no behavioural risk. |
| `develop` → `main` | `--no-ff` + annotated tag (`cp/…` or `submission/v1`) | `main` only moves at known‑good snapshots. |
| `hotfix/*` → `main` | `--no-ff`, then `git checkout develop && git merge --no-ff hotfix/<id>-<slug>` | Keeps both branches consistent during freeze. |

**Never force‑push or delete `develop` or `main`**. If you must rewrite history for local unpushed work, use `git reflog` and re‑create the branch.

---

## 5. Branch protection (public repo, solo or team)

| Rule | Setting |
|------|---------|
| **Require a pull request before merging** | ✅ (0 required approvals for solo; >0 if team) |
| **Require status checks to pass before merging** | ✅ (CI checklist, see `quality-gates-and-ci.md`) |
| **Include administrators** | ✅ (or explicit bypass list) |
| **Block force pushes** | ✅ |
| **Delete branch** | ✅ (after merge; never on `develop`/`main` without a replacement) |
| **Required linear history** | ✖️ (we use `--no‑ff` merge commits) |
| **Allow auto‑merge** | ✅ (CI green + mergeable) |

These rules are set in the GitHub repo settings (Branch protection rules for `develop` and `main`). They apply even when you're the sole contributor — the PR is the audit trail and the evidence the evaluators read.

---

## 6. Tag catalogue (bisect anchors + demo rollback targets)

| Tag | When created | Meaning |
|-----|--------------|---------|
| `cp/00-scaffold` | After scaffold + CI skeleton (T+0‑10) | Last known‑good start state. |
| `cp/01-fsm` | After tutor FSM implementation (T+10‑40) | FSM + turn counters verified. |
| `cp/02-ai` | After AI proxy + provider chain (T+40‑70) | Gemini → NVIDIA → OpenRouter + fallback. |
| `cp/03-ui` | After UI screen + accessibility (T+70‑95) | Problem always visible, transcript, Show Solution. |
| `cp/04-secure` | After key handling + input safety (T+95‑115) | No keys in bundle, XSS‑safe rendering. |
| `cp/05-tested` | After all 6 evaluator scenarios pass (T+115‑140) | Full interaction flow verified. |
| `submission/v1` | Final merge to `main` (T+155‑180) | Submission‑ready snapshot; tag used for deploy and judging. |

Use `git tag -a cp/01-fsm -m "FSM + turn counters"` etc. `git bisect start submission/v1 cp/01-fsm` will then walk you to the earliest commit where the FSM was broken.

---

## 7. 180‑minute timeline (mapping window → branch activity)

| Window | Branch activity | Checkpoint tag |
|--------|----------------|----------------|
| **0–10** | repo init, `develop` created, CI skeleton, first commit | `cp/00-scaffold` |
| **10–40** | `feat/flow-01‑*` → FSM + turn counters | `cp/01-fsm` |
| **40–70** | `feat/ai-01‑*`, `feat/ai-03‑*` → AI proxy, provider chain | `cp/02-ai` |
| **70–95** | `feat/ux-01‑*` → UI screen, persistent problem header | `cp/03-ui` |
| **95–115** | `feat/sec‑01‑*`, `feat/ai-02‑*` → key handling, input safety | `cp/04-secure` |
| **115–140** | `test/*`, `fix/*` from scenario runs → all 6 evaluator scenarios | `cp/05-tested` |
| **140–155** | freeze features, stabilise `develop`, merge → `main`, tag `submission/v1`, deploy | `submission/v1` |
| **155–180** | self‑check, README + 150‑word description, submit | — |

---

## 8. Freeze & hotfix procedure

1. **Feature freeze at T+140** — stop opening new `feat/*` / `fix/*` branches.
2. **Code‑freeze at deadline (T+180)** — no more commits; only `hotfix/*` for critical crashes.
3. **If a hotfix is needed** after the deadline:
   - Create `hotfix/<id>-<slug>` from `main`.
   - Fix, PR into `main` (must include `CODE-FREEZE` in the subject line).
   - After merge, also PR into `develop` so the next sprint starts from a consistent `develop`.
4. **Never push after T+180** except a `hotfix/*` with the `CODE-FREEZE` tag; the organisers may check timestamps.

**Recovery if you accidentally push after freeze:** `git revert <sha>` (creates a new commit, history stays clean). Avoid `git reset --hard` on anything already pushed.

---

## 9. Why this is debug‑friendly (explicit section)

- **One concern per branch** → small diff → PR carries the exact repro.
- **Merge commits are `--no‑ff`** → topology preserved; `git log --graph` is the build plan.
- **Checkpoint tags** → `git bisect` has known‑good anchors; you can bisect to the exact commit that broke a scenario.
- **30‑minute cap** → branches never grow too large; the diff you review is the diff that matters.
- **Hotfix flow** → a crash after freeze is a single revert, not a git‑reset nightmare.
- **`?debug=1` panel + deterministic replay** (see `debugging-and-observability.md`) lets you reproduce a turn without an AI call, and the bisect anchors let you locate the regression fast.

---

## 10. Commit convention (ID‑mapped)

```
<type>(<area>): <imperative summary> [<ID>]

Refs: <ID>
```

| Field | Values |
|-------|--------|
| `type` | `feat`, `fix`, `test`, `refactor`, `docs`, `chore` |
| `area` | `flow`, `ai`, `api`, `ui`, `state`, `sec`, `test`, `ci`, `docs` |
| `summary` | Imperative, < 72 chars |
| `ID` | Any requirement/bug ID from the doc set (`FLOW-01`, `AI-03`, `SEC-01`, etc.) |
| `Refs` | Trailer that the CI/lint can parse; optional but encouraged |

**Examples:**

```
feat(flow): enforce 3-turn cap and turn-counter state machine [FLOW-01]

Refs: FLOW-01

fix(ai): repair JSON parse failure after third repair retry [AI-06]

Refs: AI-06
```

The CI/lint step (see `quality-gates-and-ci.md`) will flag any commit that doesn't carry a valid ID in the body or footer.

---