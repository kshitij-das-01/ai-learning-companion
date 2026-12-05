# Pull Request Guidelines

> **Purpose:** Every branch (even solo) gets a PR into `develop`. The PR body is the evidence the evaluators read; the checklist replaces a human reviewer.
> **When to open:** Immediately after you push a new branch. Start it as `draft` while working, mark `ready for review` when CI is green.
> **Size cap:** ≤ ~400 changed lines or one vertical slice (one requirement, one bug, one test suite, one doc set, one chore).
> **Merge criteria:** CI green + the scenario described in the PR body actually passes + checklist complete + no unlabelled `TODO`/`FIXME`.

---

## 1. When to open a PR

| Situation | Action |
|-----------|--------|
| **New branch created** (`feat/*`, `fix/*`, `test/*`, `refactor/*`, `docs/`, `chore/`, `hotfix/*`) | Open a PR into `develop` immediately. |
| **While working** | Keep the PR in `draft` status; switch to `ready for review` when the branch is push‑able and CI starts passing. |
| **Bug fix after merge** | Open a new PR (do not amend old commits on `develop`). |
| **Docs‑only or chore** | PR still required — the checklist ensures no ID drift. |

**Solo rule:** Open a PR anyway. The body + checklist is the evidence the evaluators inspect; there is no "second reviewer" to skip.

---

## 2. PR template (copy this into `.github/pull_request_template.md`)

```markdown
## What & why

One or two sentences on what this branch changes and why it matters for the tutoring flow.

## Requirement IDs touched

List every ID from the doc set that this branch touches (space‑separated, e.g. `#FLOW-01 #AI-03 #SEC-01`). If none apply, write `N/A`.

## Scenario / repro

**Exact learner inputs** and the **expected turn/hint/clarification trace**:

- Turn 1: `<learner answer>`
- Turn 2: `<learner answer>` (if applicable)
- Turn 3: `<learner answer>` (if applicable)
- Expected hint levels, clarification usage, verdict, label.

**Expected JSON** returned by the AI proxy (paste a sanitized snippet if the full object is long).

**How to reproduce locally** (brief CLI or run‑command steps).

## Evidence

- Test output (screenshots, `npm test` logs, the returned JSON).
- Lint / complexity report if relevant.
- Link to the running demo URL (if the branch is deployed).

## Before / after (for fixes only)

- **Failing state:** what the runner produced before the fix (label, evidence, JSON).
- **Fixed state:** what it produces after the fix.

## Risk & blast radius

Which of the following could be affected? Check all that apply:

- [ ] Flow (turn/hint/clarification counters)
- [ ] AI (prompt, provider chain, fallback)
- [ ] Security (keys in bundle, input escaping)
- [ ] UI (problem visibility, Show Solution, summary labels)
- [ ] None of the above

## Rollback

- `git revert <sha>` of the merge commit, or
- `git checkout <tag>` to the last checkpoint (`cp/…` or `submission/v1`).

## Checklist (tick each box)

- [ ] 3‑turn cap respected even when AI misbehaves
- [ ] 2‑hint progression is progressive (hint_level 1 before 2)
- [ ] 1‑clarification gate: after a clarification only hint_level=1 may be given
- [ ] Understanding label maps correctly ( Demonstrated Understanding / Developing / Getting Started )
- [ ] Practice problem always visible in DOM
- [ ] No answer leakage (AI never reveals mid/index unless required)
- [ ] Provider chain + fallback works (Gemini → NVIDIA → OpenRouter → deterministic)
- [ ] No API keys in compiled client assets (CI grep passes)
- [ ] Learner answer text is HTML‑escaped before DOM insertion
- [ ] Rate limiting (429) works as specified
- [ ] Tests green (`npm test` or equivalent)
- [ ] Docs/IDs updated (any new or changed ID appears in the ID registry)
- [ ] Accessibility: contrast, `aria-live`, keyboard focus if UI changed

**Merge criteria (must all be true):**

1. CI status is **green** for all required checks.
2. The scenario described in the "Scenario / repro" section actually produces the expected state trace when run against this branch.
3. Every checklist item is ticked.
4. No unlabelled `TODO`/`FIXME` remains in the diff.

**Post‑merge:**

- Delete the remote branch (`git push origin --delete feat/<id>-<slug>`).
- Delete the local branch (`git branch -D feat/<id>-<slug>`).
- If the branch was a milestone (e.g. checkpoint), annotate the tag: `git tag -a cp/02-ai -m "AI proxy + provider chain"`.
- Update `CHANGELOG.md` if behaviour changed (see `documentation-standards.md`).

## Agent / subagent rules

- One branch per agent; never two agents working on one branch simultaneously.
- No shared working tree across agents.
- Agent‑opened PRs must include the "Scenario / repro" section and a `Co‑authored‑by <agent‑name>` trailer.
- The adversarial‑reviewer subagent (if invoked) will run the scenario trace and report any checklist violations.