# Documentation Standards

> **Purpose:** Keep the 16‑doc set from drifting. Every doc has a header, an owner, a status, and a version. Cross‑links go through the single ID registry. Updates travel in the same branch as the behaviour change.
> **Enforcement:** Pre‑commit hook (`doc-standards-check`) and CI stage (`doc‑standards`) flag missing or stale metadata.

---

## 1. Mandatory header block

Every `.md` file in the `docs/` root must start with this exact block (the first 7 lines of the file). No leading blanks, no `#` before it.

```markdown
---
<!-- Applies to:  automatically generated from the first comment in the file -->
<!-- Status: draft | active | immutable -->
<!-- Owner: @your‑github‑handle (or “team”) -->
<!-- Last updated: YYYY‑MM‑DD -->
<!-- Version: 1.0.0 -->
<!-- Ids:  comma‑separated list of IDs referenced (e.g. FLOW-01, AI-03) -->
<!-- See also:  comma‑separated list of sibling‑doc filenames (e.g. product-spec.md, tutor-flow-state-machine.md) -->
```

**What each field means:**

| Field | Required? | Description |
|-------|-----------|-------------|
| `Status` | **YES** | `draft` = written during the sprint and not yet merged; `active` = the version the code currently reads; `immutable` = the PDF problem statement and the doc that must never be edited (e.g. `problem-statement.md`). |
| `Owner` | **YES** | The GitHub handle of the person who last updated it, or `"team"` if it’s a shared convention (e.g. `branching-and-pr-strategy.md`). |
| `Last updated` | **YES** | ISO‑8601 date (`YYYY‑MM‑DD`) of the most recent change. |
| `Version` | **YES** | Semantic‑ish `MAJOR.MINOR.PATCH` (increment `PATCH` for tiny edits, `MINOR` for new sections, `MAJOR` for a restructure that changes the ID registry). |
| `Ids` | **YES** (except for `README.md` and `AGENTS.md`) | A comma‑separated list of every requirement/bug ID that this doc touches (drawn from the ID registry in `product-spec.md` §0.2). |
| `See also` | optional | Other docs in the hub that are frequently consulted together (helps the reader jump). |

**Automation:** A pre‑commit script (`doc-standards-check`) parses the first 7 lines and errors if any field is missing, the `Status` isn’t one of the three values, or the `Last updated` date is more than 30 days old without a version bump.

---

## 2. ID registry (single source of truth)

The registry lives in `product-spec.md` §0.2 and is **extended** with these prefixes:

| Prefix | Area | Example |
|--------|------|---------|
| `FLOW‑` | Turn / counter / state‑machine behaviour | `FLOW-01`, `FLOW-02`, `FLOW-03` |
| `AI‑` | Prompt / provider / response contract | `AI-01`, `AI-02`, `AI-03`, `AI-04`, `AI-05`, `AI-06`, `AI-07`, `AI-08` |
| `SEC‑` | Secrets / input safety / error catalogue | `SEC-01`, `SEC-02`, `SEC-03`, `SEC-04`, `SEC-05`, `SEC-06`, `SEC-07`, `SEC-08`, `SEC-09` |
| `PROD‑` | Product scope / goals / non‑goals | `PROD-01` … `PROD-06` |
| `NFR‑` | Non‑functional requirements (a11y, performance) | `NFR-01`, `NFR-02` |
| `TEST‑` | Unit / integration / scenario tests | `TEST-01`, `TEST-02`, `TEST-03`, `TEST-04` |
| `GIT‑` | Branch / PR / commit conventions | `GIT-01`, `GIT-02`, `GIT-03` |
| `PR‑` | Pull‑request‑specific IDs | `PR-01` (merge criteria), `PR-02` (checklist) |
| `DOC‑` | Documentation‑only IDs (status, owner, version) | `DOC-01` (header block rule), `DOC-02` (ID registry) |
| `ADR‑` | Architecture decision records | `ADR-001` … `ADR-007` (see `decisions.md`) |
| `DEP‑` | Deployment / run‑book steps | `DEP-01`, `DEP-02` |
| `CP‑` | Checkpoint tags (the `cp/…` tags in the branching doc) | `cp/00-scaffold`, `cp/01-fsm`, `cp/02-ai`, `cp/03-ui`, `cp/04-secure`, `cp/05-tested`, `submission/v1` |
| `ADV‑` | Adversarial‑reviewer subagent run IDs | `ADV-001` … (optional) |

**How to extend:** If you invent a new concern that needs its own ID, add the prefix to the table in `product-spec.md` §0.2 **and** to the `Ids` field of every doc that references it. Do not create free‑floating IDs.

**Registry compliance check (pre‑commit):**

```bash
# Extract all IDs from the doc’s header Ids field, verify each exists in product-spec.md
grep -iE '^ (FLOW|AI|SEC|PROD|NFR|TEST|GIT|PR|DOC|ADR|DEP|CP|ADV)-' docs/product-spec.md | cut -d' ' -f2 | tr -d ':'
```

If any ID in the doc’s `Ids` line is absent from that list, the pre‑commit fails.

---

## 3. Cross‑link rules

- **Never duplicate a concept** across docs. If a rule appears in two places, pick the *primary* doc (the one with the ID in its `Ids` line) and in the secondary doc reference it with `See also: <doc>`.
- **Always include the ID** in the `Ids` field of any doc that mentions a requirement, bug, or design decision. If the doc doesn’t carry an ID, it should be in `docs/` but **not** in the registry — treat it as a narrative doc (e.g. a high‑level essay) and keep it out of the main hub.
- **When you add a new doc**, open a PR that also adds the doc filename to the `See also` section of the most‑relevant existing doc, and adds the doc to the reading order in `README.md` and `AGENTS.md`.

**Example cross‑link:** `pull-request-guidelines.md` lists `See also: branching-and-pr-strategy.md, quality-gates-and-ci.md, debugging-and-observability.md` in its header block.

---

## 4. Update‑in‑same‑branch rule

**You must not open a PR that changes behaviour (code, FSM, AI prompt) *without* also updating the associated docs in the same branch.** The PR body must include a `Docs:` section listing every doc that was modified, e.g.:

```
Docs:
- branching-and-pr-strategy.md (added GIT-03 to Ids, updated timeline table)
- quality-gates-and-ci.md (added secret‑grep check for new key name)
- decisions.md (added ADR-008: provider failover order)
```

If a behaviour change is merged without the doc updates, the CI stage `doc‑standards` will flag the missing `Ids`/`Status` fields and block the merge until the docs are updated.

**Rationale:** The docs are the evaluation surface. If the behaviour changes but the docs don’t, the evaluators score “Documentation and Clarity” lower, and you lose the traceability that the ID system provides.

---

## 5. Per‑doc changelog (optional but recommended)

Each doc may have a tiny `CHANGELOG` section at the bottom (or a separate `CHANGELOG.md` at the repo root). Format:

```markdown
### Unreleased
- <YYYY‑MM‑DD> — <short summary> [ID]  (Owner)

### 1.0.0 – 2024‑01‑15
- Initial draft [FLOW-01] (alice)
```

If you keep a per‑doc changelog, the repo‑root `CHANGELOG.md` (see below) can aggregate the unreleased entries from each doc.

---

## 5. Repository‑root CHANGELOG.md (aggregated view)

> **Optional** — if you have the bandwidth, keep a top‑level `CHANGELOG.md` that lists every unreleased change from all docs, grouped by doc.

```markdown
# CHANGELOG

## Unreleased
- `docs/branching-and-pr-strategy.md` — added GIT‑03 (30‑min cap), updated timeline table (alice, 2026‑08‑24)
- `docs/quality-gates-and-ci.md` — added secret‑grep for new NVIDIA key name (bob, 2026‑08‑24)
- `docs/decisions.md` — added ADR‑008: provider failover order (alice, 2026‑08‑24)

## 1.0.0 – 2026‑05‑01
- Initial doc set created.
```

**How to generate (one‑liner, run after each commit):**

```bash
# Append unreleased entries from each doc to the top of CHANGELOG.md
for f in docs/*.md; do
  head -8 "$f" | grep -q "Last updated" && grep -A1 "Unreleased" "$f" | head -2 >> CHANGELOG.md
done
```

Dedup manually if needed.

---

## 6. Immutable marker

`problem-statement.md` **must** carry `Status: immutable` in its header. The pre‑commit hook will reject any attempt to change its content without a `code‑freeze` exception noted in the PR body. This is the source‑of‑truth precedence rule: PDF > docs > AGENTS.md.

---