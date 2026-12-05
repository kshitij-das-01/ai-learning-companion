# Quality Gates & CI

> **Purpose:** Pre‑commit + CI stages that gate merges into `develop` and the final submission to `main`. Every gate maps to a rule in the other docs (complexity ≤ 6 from `code-quality-and-conventions.md`, secret‑grep from `architecture-and-security.md`, 6 scenarios from `testing-and-evaluation.md`).
> **Enforcement:** Branch protection rules (see `branching-and-pr-strategy.md` §5) require all these checks to pass before a PR can be merged.

---

## 1. Pre‑commit (husky / lint-staged / simple-git-hooks)

Run on every `git commit`. Fail the commit if any rule breaks.

| Check | Command | Docs reference | Fail action |
|-------|---------|----------------|-------------|
| **Format** | `npx prettier --write . && git add .` | `code-quality-and-conventions.md` §4 (naming) | abort commit |
| **Lint** | `npx eslint . --rule complexity:[2,6]` | `code-quality-and-conventions.md` §1 (hard ceiling) | abort commit |
| **Typecheck** | `npx tsc --noEmit` (or `pype` / `pyright` for Python) | `code-quality-and-conventions.md` §5 (type‑safety) | abort commit |
| **No‑disable grep** | `grep -n "eslint-disable\|@ts-ignore\|@ts-expect-error" --include="*.ts" --include="*.tsx" . || true` | `code-quality-and-conventions.md` §1 (no lint disables) | abort commit if any match |
| **Secret grep** | `grep -rn "GEMINI_API_KEY\|NVIDIA_API_KEY\|OPENROUTER_API_KEY\|aws_secret\|stripe" --include="*.ts" --include="*.tsx" --include="*.js" --include="*.json" . || true` | `architecture-and-security.md` §1 (no key in bundle) | abort commit if any match |
| **Complexity ceiling** | `npx pliny --max-complexity 6` (or equivalent) | `code-quality-and-conventions.md` §1 | abort commit if any function > 6 |

**Tip:** Configure your CI to run the same checks; pre‑commit protects the local developer, CI protects the PR.

---

## 2. CI pipeline (GitHub Actions example)

The CI yaml should run on every PR into `develop` and on pushes to `main`. Stages (order matters for fast feedback):

| Stage | Job | Purpose | Docs reference |
|-------|-----|---------|----------------|
| **Install** | `npm ci` (or `pnpm install --frozen-lockfile`) | Deterministic deps | — |
| **Format check** | `npx prettiest .` (or `prettier --check .`) | `code-quality-and-conventions.md` §4 | fail → block merge |
| **Lint + complexity** | `npx eslint . --rule complexity:[2,6]` | `code-quality-and-conventions.md` §1 | fail → block merge |
| **Typecheck** | `npx tsc --noEmit` | `code-quality-and-conventions.md` §5 | fail → block merge |
| **Secret scan** | `gitleaks protect` or custom `grep` | `architecture-and-security.md` §1 | fail → block merge |
| **Unit tests** | `npm test` (Jest / Vitest) | `testing-and-evaluation.md` §1‑2 | fail → block merge |
| **Schema/fixture tests** | `npm run test:schema` (validates AI JSON responses against the contract) | `ai-prompt-architecture.md` §4‑5 | fail → block merge |
| **Build** | `npm run build` (or `next build`, `vite build`, etc.) | ensures the bundle compiles | — |
| **Optional E2E smoke** | `npm run test:e2e` (Playwright, Cypress — only if you have time) | validates the full turn flow against mock AI | `testing-and-evaluation.md` §7 |

**Gate logic:** All stages must pass. If any stage fails, the PR cannot be merged (branch protection enforces this).

**Fast‑fail shortcuts:** `format` and `lint` run on every commit (pre‑commit). The heavier stages (test, build) run on CI. You can `skip-ci` only for maintainers, never for a PR author.

---

## 3. Manual gates (run locally or as a reviewer checklist)

| Gate | How to run | Docs reference | Pass criteria |
|------|-----------|----------------|---------------|
| **6 evaluator scenarios** | `npm run test:scenarios` (scripts that drive the FSM with mock AI and assert the final label/evidence) | `testing-and-evaluation.md` §2‑4 | All 6 scenarios produce the correct final state trace. |
| **Provider failover drill** | Temporarily block Gemini (e.g. `nock` offline) and verify the fallback chain works. | `ai-prompt-architecture.md` §6 | After Gemini failure, next provider in chain is used; if all fail, deterministic fallback engages and `label = "Getting Started"`. |
| **Accessibility (axe / Lighthouse)** | `npx axe-cli ./` or `npx lighthouse --only-categories=accessibility http://localhost:3000` | `ui-ux-spec.md` §6 | Contrast ≥ AA, `aria-live` announced, keyboard focus order, no keyboard traps. |
| **Code‑freeze drill** | Attempt a commit after `T+180` (simulate); the pre‑commit should either allow it (if you’re the admin) or the CI should reject it because the `CODE-FREEZE` tag is missing. | `branching-and-pr-strategy.md` §8 | Commit blocked or tagged appropriately. |

**How to run (example):**

```bash
# 6 scenarios
npm run test:scenarios

# provider failover (example with nock)
npx node -e "
const nock = require('nock');
const scope = nock('https://generativelanguage.googleapis.com');
scope.get('/v1beta/models/*:generateContent').replyWithError('ECONNREFUSED');
// run your app's test suite; it should fall back to NVIDIA/OpenRouter or deterministic fallback.
"

# axe accessibility
npx axe-cli http://localhost:3000
```

---

## 4. Submission gate (the final checkpoint before you submit)

| Check | How to verify | Docs reference |
|-------|--------------|----------------|
| **README completeness** | Checklist in `product-spec.md` §J (live URL, repo, README sections, 150‑word description). | `product-spec.md` §J |
| **In‑window commits** | `git log --oneline --all --since="2026-01-01" --until="2026-12-31"` (or whatever the event window is). Every commit timestamp must fall within the 180‑minute build window counted from challenge reveal. | `branching-and-pr-strategy.md` §2 (duration) |
| **Code freeze** | No commits after the deadline; `main` only has the `submission/v1` tag and hotfix commits with `CODE-FREEZE` in the subject. | `branching-and-pr-strategy.md` §8 |
| **Public repo** | Repository is `public` on GitHub/GitLab. | `product-spec.md` §J |
| **Live demo URL** | Deployed (Vercel/Netlify) and accessible without login. | `product-spec.md` §J |
| **Project description ≤ 150 words** | Count words; must describe purpose, tech stack, AI integration, and tutoring‑flow design. | `product-spec.md` §J |
| **Final self‑check** | Run through the `Definition of Done` checklist in `AGENTS.md` §3. | `AGENTS.md` §3 |

**Submission gate pass** → you are allowed to `git push origin main` and submit the project portal URL. Fail any of the above → fix before pushing.

---

## 4. CI failure triage

| Failure type | Fix‑forward vs revert | How to decide |
|-------------|----------------------|---------------|
| **Format / lint** | Fix‑forward (auto‑fix with Prettier/ESLint, `git add .`, recommit). | Never revert for style; it rewrites history unnecessarily. |
| **Complexity > 6** | Refactor the function (extract, split, simplify) then recommit. | If the function is core and can't be simplified within the sprint, flag as `NFR‑01` and document the exception in `decisions.md`. |
| **Secret detected** | Remove the key string, add to `.env` (or the host's secret store), pre‑commit will pass next time. | If the key was accidentally committed to history, rotate the key in the provider console and `git revert` the commit that added it. |
| **Unit test failure** | Fix the production code or the test expectation (whichever is correct). | If the test is wrong (e.g. mismatched with the spec), update the test *and* the spec doc together. |
| **Schema/fixture test failure** | Update the mock fixture to match the new behaviour **and** update the prompt/response contract in `ai-prompt-architecture.md`. | Never just loosen the schema; the contract is the source of truth. |
| **E2E / scenario failure** | Re‑read the scenario recipe in `testing-and-evaluation.md`; adjust the mock AI response or the FSM logic. | If the scenario itself was mis‑spec'd, update `product-spec.md` traceability table and all dependent docs. |

**Golden rule:** Fix the root cause, then run the failing gate again. If you can't fix it before the deadline, tag the commit with `DEFERRED` and note it in the submission checklist — evaluators will see the honesty.

---