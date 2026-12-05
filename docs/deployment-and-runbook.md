# Deployment & Runbook

> **Purpose:** One‑click deploy steps for the free‑tier hosts, env‑var matrix, verify‑after‑deploy, rollback, and the demo‑day checklist. All steps assume the code is on `main` with the `submission/v1` tag.
> **Audience:** Build owner; adversarial‑reviewer subagent (if invoked).

---

## 1. Host options (free tier)

| Host | How to deploy | Env‑var setup | Notes |
|------|--------------|---------------|-------|
| **Vercel** | `vercel deploy` (or push to the Vercel repo; each `git push` triggers a preview). | Set `GEMINI_API_KEY`, `NVIDIA_API_KEY`, `OPENROUTER_API_KEY` in the **Vercel Dashboard → Settings → Environment Variables** (uncheck `NEXT_PUBLIC_` for all). | Zero‑config Next.js/Node‑compatible. Preview URLs are automatic; protect the production URL with a custom domain or just use the `vercel.com` URL for judging. |
| **Netlify** | `netlify deploy --prod` or push to the Netlify repo (continuous deployment from `main`). | Same three keys in **Netcify UI → Site settings → Build & deploy environment variables**. | Also supports `_redirects` for SPA routing; the `/api/tutor` route must be a **Netlify Function** (`netlify/functions/tutor.js`) or a external backend URL. |
| **Render** | `git push` to the Render repo; service auto‑deploys. | Dashboard → Service → Environment variables. | Slightly more setup for the Node service, but free tier always‑up. |
| **Fly.io** | `fly launch` → `fly deploy`. | `fly secrets set GEMINI_API_KEY=...` etc. | More control but more commands; free tier has 1x shared VM which sleeps after inactivity (cold start on first request). |

**Pick one** before you write the rest of the runbook. The steps below assume **Vercel** because it’s the smoothest for a Next.js/Node‑compatible stack.

---

## 2. Vercel‑specific steps

### 2.1. Initial deploy

```bash
# 1. From the repo root (ai-learning-companion, not the docs folder)
vercel login          # follow the browser flow
vercel                # answer the prompts (scope, yes to “Export as project”)
vercel pull           # pull the existing project config if you re‑joined later
```

### 2.2. Add env variables (Vercel Dashboard)

1. Go to **https://vercel.com/your‑account/ai-learning-companion/settings**.
2. Click **Environment Variables** → **Add Variable**.
3. Add (uncheck `NEXT_PUBLIC_` for every one):

| Variable | Value | Where to get it |
|----------|-------|-----------------|
| `GEMINI_API_KEY` | Your Gemini free‑tier key | Google AI Studio / Vertex AI |
| `NVIDIA_API_KEY` | Your NVIDIA hosted‑model key (optional) | NVIDIA API console |
| `OPENROUTER_API_KEY` | Your OpenRouter key (optional) | OpenRouter dashboard |

### 2.3. Deploy

```bash
vercel deploy --prod   # deploys the latest `main` branch to the production URL
```

or simply push:

```bash
git push origin main   # if Vercel is linked to the GitHub repo (recommended)
```

The production URL (e.g. `https://ai-learning-companion.vercel.app`) is now live.

### 2.4. Verify after deploy

Open the URL and run the **6 evaluator scenarios** manually (or via the `scripts/test:scenarios` npm script). Check:

- Turn 1 correct → `Demonstrated Understanding`.
- Wrong → Hint 1 → Turn 2 correct → `Developing`.
- Wrong × 3 → `Getting Started` with solution revealed.
- Show Solution → immediate reveal, `Getting Started`.
- Off‑topic × 3 → `Getting Started`, evidence "no assessable reasoning".
- Prompt injection → redirect, `Getting Started`.

Also open `?debug=1` and verify the panel shows correct counters and the last JSON.

### 2.5. Rollback (if something is broken)

```bash
# Vercel keeps the last 5 deployments by default.
vercel rollback   # switches the production URL to the previous deployment.
# Or, manually:
vercel ls            # list deployments, note the numeric ID of the good one
vercel promote <id> # make a specific deployment production.
```

### 2.6. Provider‑outage procedure (during a demo)

If the Gemini API goes down mid‑demo:

1. The app should automatically fall back to NVIDIA (or OpenRouter) — verify the `?debug=1` panel shows `provider: nvidia` or `provider: fallback`.
2. If **all three** fail, the deterministic fallback engages, the summary label becomes `Getting Started`, and the evidence reads "AI provider failure, deterministic fallback engaged".
3. **Do not** restart the server or change env vars; the failover is built into the `/api/tutor` handler.

---

## 3. Netlify‑specific steps (if you choose Netlify)

### 3.1. Function file

Create `netlify/functions/tutor.js` (or `netlify/functions/ai-proxy.js`) that contains the same logic as the Vercel serverless function: build the prompt, call the provider chain, validate JSON, repair retry, deterministic fallback.

```js
// Example skeleton (replace with your real implementation)
exports.handler = async (event) => {
  // 1. Build prompt (L0‑L3) using the Concept Card + current FSM state
  // 2. Call provider chain (Gemini → NVIDIA → OpenRouter) with timeout 10s
  // 3. Validate JSON against schema; one repair retry
  // 4. If all fail → deterministic fallback JSON
  // 5. Return JSON body + 200
};
```

### 3.2. Netlify env vars

Same as Vercel: add `GEMINI_API_KEY`, `NVIDIA_API_KEY`, `OPENROUTER_API_KEY` in the Netlify UI, unchecked `NEXT_PUBLIC_`.

### 3.3. Deploy

```bash
netlify deploy --prod   # or just push to the main branch if continuous deployment is on.
```

### 3.3. Verify & rollback

Netlify keeps a history of deploys in the UI; click “Rollback” to the previous successful deploy.

---

## 4. Demo‑day checklist (run before you hand the project to the judges)

| # | Item | How to verify | Pass? |
|---|------|--------------|-------|
| 1 | **Live URL works** without login | Open the Vercel/Netlify URL in an incognito window. | ✅ / ❌ |
| 2 | **6 evaluator scenarios** all pass | Run `npm run test:scenarios` locally and also manually through the UI. | ✅ / ❌ |
| 3 | **No API keys in source** | `git grep -i "api_key\|gemini\|nvidia\|openrouter"` → should find nothing in `*.ts`, `*.tsx`, `*.js`, `*.json` (except in `.env.example` placeholders). | ✅ / ❌ |
| 4 | **`?debug=1` panel functional** | Append `?debug=1` to the URL; counters update, last JSON visible, provider switch works. | ✅ / ❌ |
| 5 | **150‑word project description** ready | Count words in the description text you’ll submit to the portal; must be ≤ 150. | ✅ / ❌ |
| 6 | **README covers required sections** | Checklist in `product-spec.md` §J (purpose, tech stack, setup, AI integration, prompt structure, interaction flow, known limitations). | ✅ / ❌ |
| 7 | **Git history is in‑window** | `git log --oneline --all --since="2026-01-01" --until="2026-12-31"` (or the exact event window). Every commit timestamp falls inside the 180‑minute build window. | ✅ / ❌ |
| 8 | **Code freeze respected** | No commits after the deadline; `main` only has the `submission/v1` tag and hotfixes with `CODE‑FREEZE` in the subject. | ✅ / ❌ |
| 9 | **Accessibility basics** | Lighthouse or axe: contrast ≥ AA, `aria-live` announced, keyboard focus order. | ✅ / ❌ |
|10 | **Submission packet** (URL + repo + description) prepared | Have the three pieces (live URL, public GitHub repo, 150‑word description) ready to paste into the PromptWars portal. | ✅ / ❌ |

If any item is ❌, fix it before handing the project to the judges.

---

## 5. Post‑submission (optional)

- **Cleanup:** Remove the `?debug=1` capability from the production build (ensure it’s gated on `NODE_ENV !== 'production' || /[?&]debug=1/.test(location.search)`).
- **Key rotation:** If the demo used keys that you’ll later rotate, update the env vars on the host and redeploy.
- **Documentation refresh:** Run `npm run doc:standards` (if you add the script) to ensure all headers are still valid.
- **Congrats!** Send yourself a well‑deserved break. You’ve built a Socratic AI tutor in under 3 hours, with full documentation, git hygiene, and deployment readiness.

---