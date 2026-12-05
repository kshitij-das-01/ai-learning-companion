# AGENTS.md — AI Learning Companion

> **Reading order:** 1 → 2 → 3 → 4 → 5 → 6 → 7 → 8 → branching-and-pr-strategy → pull-request-guidelines → quality-gates-and-ci → debugging-and-observability → documentation-standards → decisions → deployment-and-runbook → (end)
> **Stack:** `STACK: TBD` — decide before you write production code. All docs are stack‑agnostic until then.
> **Definition of Done:** A run of the app that correctly exercises all 6 evaluator scenarios, passes the security checks, and produces a valid README + submission checklist. Additionally: checkpoint tag `submission/v1` pushed, branch/PR gate completed, and no commits after the code‑freeze.

---

## 0. Quickstart (after you pick a stack)

```bash
# 1. Install deps
npm install   # or: pnpm install, or: poetry install, etc.

# 2. Set env vars (never commit the real values)
cp .env.example .env
# edit .env and add your keys:
#   GEMINI_API_KEY=your_gemini_key
#   NVIDIA_API_KEY=your_nvidia_key   (optional, for failover)
#   OPENROUTER_API_KEY=your_openrouter_key  (optional)

# 3. Run locally
npm run dev   # or: next dev, or: expo start, etc.

# 4. Open http://localhost:3000  (or whatever port your stack uses)
# 5. You should see the practice problem visible, an input field,
#    and the "Show me the answer" control.

# 6. Try the scenarios (see testing-and-evaluation.md §7)
```

---

## 1. Environment variables (secret‑management)

| Variable | Purpose | Required? | Where it lives |
|----------|---------|-----------|----------------|
| `GEMINI_API_KEY` | Gemini API key (server‑side only) | **Yes** (unless you only use NVIDIA/OpenRouter) | `.env` (git‑ignored) or Vercel/Netlify dashboard UI |
| `NVIDIA_API_KEY` | NVIDIA hosted model key (free tier) | No — optional failover | same as above |
| `OPENROUTER_API_KEY` | OpenRouter key (fallback) | No — optional fallover | same as above |
| `PORT` | Default `3000` if your framework needs it | No | `.env` |
| `NODE_ENV` | `development` | No | `.env` |

**Never** commit actual values. The `.env` file is git‑ignored; add `*.env*` to `.gitignore` if it isn't already.

**.env.example** (committed, with placeholder comments):

```
# AI Learning Companion — environment variables (do not set these values)
GEMINI_API_KEY=PLACEHOLDER_GEMINI_KEY
NVIDIA_API_KEY=PLACEHOLDER_NVIDIA_KEY
OPENROUTER_API_KEY=PLACEHOLDER_OPENROUTER_KEY
PORT=3000
NODE_ENV=development
```

---

## 2. Build order (recommended)

| Step | What to do | Docs to reference |
|------|------------|-------------------|
| 1 | Scaffold your stack (Next.js, Vite+React, etc.). | `AGENTS.md` §0 quickstart |
| 2 | Implement the **tutor state machine** (turn/hint/clarification counters). | `tutor-flow-state-machine.md` |
| 3 | Build the **prompt builder** (L0‑L3) and the **JSON schema validator**. | `ai-prompt-architecture.md` §1‑5 |
| 4 | Create the **AI proxy** that chains Gemini → NVIDIA → OpenRouter, with fallback. | `ai-prompt-architecture.md` §6 |
| 5 | Implement the **`/api/tutor`** backend route. | `architecture-and-security.md` §7 |
| 6 | Wire the **frontend**: problem header, transcript, input, Show Solution, Start New Run. | `ui-ux-spec.md` |
| 7 | Add **error handling** (rate limiting, XSS escape, provider timeout). | `architecture-and-security.md` §2‑5 |
| 8 | Write **unit tests** for counters & state machine. | `testing-and-evaluation.md` §1 |
| 9 | Run **integration tests** for all 6 evaluator scenarios. | `testing-and-evaluation.md` §2 |
|10 | Add **accessibility** (contrast, aria‑live, keyboard). | `ui-ux-spec.md` §6 |
|11 | Final **self‑check** (see `product-spec.md` §J deliverables). | `product-spec.md` |

---

## 3. Definition of Done (checklist)

- [ ] **Live demo URL** works without login (Vercel/Netlify preview, or `localhost:3000`).
- [ ] **GitHub repo** is public and contains source code + event‑window commit history.
- [ ] **README** in the repo covers: purpose, tech stack, setup instructions, AI integration, prompt structure, interaction flow, known limitations.
- [ ] **Project description** ≤ 150 words, highlighting AI use and tutoring‑flow design (can be the same text you submit to the submission portal).
- [ ] **Final self‑check** passed: verify app, repo links, and demo URL all work.
- [ ] All 6 evaluator scenarios have been manually tested (see `testing-and-evaluation.md` §7).
- [ ] Security checks pass: no API keys in client assets (CI grep), input is XSS‑safe, rate limiting works.
- [ ] Accessibility basics: contrast ≥ AA, keyboard focus order, `aria-live` announced turns.
- [ ] Commit history: every commit includes an ID from the doc set (e.g. `#FLOW-01`, `#AI-01`). No commits after the code‑freeze.
- [ ] **Branch/PR gate completed**: every branch has a PR into `develop` with the checklist ticked and CI green; `main` only has the `submission/v1` tag and in‑window commits.
- [ ] **Checkpoint tags pushed**: at least `cp/05-tested` and `submission/v1` are annotated tags on `main`.
- [ ] The app respects the 3‑turn / 2‑hint / 1‑clarification limits even when the AI misbehaves (fallback engages correctly).