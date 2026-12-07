# Billing Drawer Payment Terms Labels Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (or superpowers:subagent-driven-development) to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

| Field | Value |
| --- | --- |
| Status | **Accepted** — 2026-12-08 (revision 2) |
| Revision | 2 — 2026-12-08. Wording only: M5 round 1 non-blocking findings N1–N4. Revision 1 was the subject of M5 round 1. |
| M5 history | **Round 1 — Accepted, no blocking findings**, 2026-12-08, on revision 1. The reviewer was a fresh agent, on the most capable model, that did not author the plan or the spec. It executed the plan in a throwaway detached worktree at `676d8d4`, since removed. The baseline passed 6/6. The fail-first run gave 1 failed and 6 passed (7), on `expected 'PAY_NOW' to be 'Pay now'`. After the fix, 7/7 passed. `--numstat` printed `1 1`. `tsc --noEmit`, `pnpm run lint` and `pnpm run test` exited 0: web 65 files and 2685 tests, api 91 suites and 1426 tests. A separate probe, outside any commit and reverted, showed that the negative assertion fails on unchanged code by itself. The reviewer found that `apps/web` has no Prettier config, so ESLint alone applies, and it passes. Non-blocking: **N1** Review Focus 1 overclaimed that the fail-first step shows both assertions failing. **N2** the evidence row did not name an exact path. **N3** the archive directory does not exist yet. **N4** `pnpm` is not on PATH in this environment; `corepack pnpm` works. Revision 2 applies all four (Review Focus, Task 1 Step 2a, Risks, Closeout inventory). Revision 2 has **not** had another independent M5 review. Its changes are the wording corrections the reviewer specified, applied by the author. |
| M5 decision | **Accepted** — 2026-12-08, by the owner, on revision 2, on M5 round 1's Accept with N1–N4 applied. Revision 2 was accepted at SHA-256 `164e3b00fd99471ed9bffdafea9637323e31892a1c372289549099a5322d5cb1`; that value is from before this row was filled in. The owner found that the four adjustments improve accuracy and reproducibility without changing scope, and acknowledged that revision 2 had no second independent review. The owner authorized M6 under revision 2: local commits only. Push, PR, merge and deployment need separate approval. |
| Date | 2026-12-08 |
| Tracking issue | [#233](https://github.com/rexescario-dev/clensy-platform/issues/233) |
| Branch | `fix/233-billing-payment-terms`, from `origin/main` at `0ecfcab`. Worktree: `.worktrees/233-billing-payment-terms`. The Accepted spec is committed at `676d8d4`. |
| Scope | `apps/web` only. Files: `apps/web/app/app/billing/page.tsx`, `apps/web/lib/billing-page.render.test.tsx`. |
| Implements (Accepted) | [Translated Payment Terms in the Billing Invoice Drawer — Design](../specs/2026-12-08-billing-drawer-payment-terms-labels-design.md), Status **Accepted** (M3 round 1 plus owner decision, 2026-12-08, revision 2, SHA-256 `353621f3e0e05fbaa9aad62c8e6768054cfe2f7a18c81557e498b6fc648974d0` at `676d8d4`). |
| Relies on (Accepted) | The specs that spec relies on, through it: [Laundry Invoices](../specs/2026-09-06-laundry-invoices-design.md) §4.10, [Single-App i18n Provider](../specs/2026-10-02-single-app-i18n-provider-design.md), [Laundry Payments](../specs/2026-11-02-laundry-payments-design.md) §4.10. This plan adds no dependency of its own. |
| Authority | Where this plan and the Accepted spec disagree, the **spec wins** and this plan must be revised. The test title, its position in the file and task grouping are planning decisions, not product semantics. |
| Edit anchors | Every edit is located by **quoted code**, not by line number. Line numbers are from `0ecfcab` and are for orientation only. |

**Goal:** The billing invoice drawer's Payment terms value shows the translated label (`PAY_NOW` → "Pay now") through the existing `laundry.paymentTerms.*` messages. A test proves it (spec §4.1, §6).

**Architecture:** In `apps/web/app/app/billing/page.tsx`, the drawer already has `const t = useClensyTranslations('laundry')`. The Payment terms `<dd>` changes from `{invoice.paymentTerms}` to `` {t(`paymentTerms.${invoice.paymentTerms}`)} ``. Nothing else changes.

**Tech Stack:** React 19, Next.js (`apps/web`), Vitest. `billing-page.render.test.tsx` runs in jsdom with `createRoot` and no i18n provider. The translator falls back to the default English messages (`packages/web/src/i18n/i18n-context.tsx`), as the existing "Partially paid" assertions show. There is no Testing Library.

**Pre-validation:** none claimed. No command below has been run against this plan's edits.

## Global Constraints

Copied from the Accepted spec. Every task implicitly includes them.

- The value is exactly `` t(`paymentTerms.${invoice.paymentTerms}`) ``, using the drawer's existing `laundry` translator (§4.1).
- No mapping table, helper or component for terms (§4.2 invariant 5).
- `@clensy/web` messages are unchanged: no key added, renamed or reworded (§2, §4.2 invariant 4).
- The "Payment terms" row label, and every other drawer row's label and value, stay unchanged in text and order (§4.2 invariant 3).
- No change to the laundry order page, GraphQL, the API or data (§2).
- Expected text in tests is a **literal English string**, never built with `t(...)`. This matches the file's style (§6).

## Non-goals of this plan

- Translating any drawer label (spec §9 follow-on). No follow-up issue is created by this plan.
- Asserting terms other than `PAY_NOW`. The spec allows it but does not require it, and the owner decision names `PAY_NOW` (§6).
- A browser or end-to-end check (spec §2, §8).

## Review Focus

1. **Fail first:** the new test must fail on unchanged code. Vitest stops at the first failing `expect`, so Task 1 Step 2 shows only the positive assertion failing. Task 1 Step 2a shows separately that the negative assertion fails too.
2. **One-line production diff:** `page.tsx` changes exactly one line, the Payment terms `<dd>`.
3. **No characterization tests:** this plan has none. The one new test pins new behavior and is test-driven. No existing test is changed.

---

### Task 0: Prepare the worktree and commit the plan (type: code — environment setup)

- [ ] **Step 1:** In `.worktrees/233-billing-payment-terms`, run `pnpm install --frozen-lockfile`. Expected: exit 0, and `git status --short` shows no change to `pnpm-lock.yaml`.
- [ ] **Step 2: Baseline.** Run `pnpm --filter web exec vitest run lib/billing-page.render.test.tsx`. Expected: 1 file, 6 tests, all pass on unchanged code. Record the count in the M6 record.
- [ ] **Step 3: Commit the plan.** This step runs only after M5 Accepted and the owner authorized M6. Run `git add docs/superpowers/plans/2026-12-08-billing-drawer-payment-terms-labels-plan.md`, then `git commit -m "docs(233): add the Accepted plan for translated payment terms in the billing drawer"`. Expected: `git show --stat HEAD` lists exactly that one file.

### Task 1: Translated payment terms value in the drawer (type: code, TDD)

**Files:**
- Test: `apps/web/lib/billing-page.render.test.tsx`
- Modify: `apps/web/app/app/billing/page.tsx`

- [ ] **Step 1: Write the failing test.** In `describe('/app/billing invoice drawer', …)`, add this test immediately after the test titled `'labels the drawer payment status row in words'` (it ends before `it('renders the payments panel below the amount block'`):

```tsx
  it('labels the drawer payment terms row in words (#233)', () => {
    openDrawer(PARTIAL);
    const terms = [...drawer().querySelectorAll('dt')].find((term) => term.textContent === 'Payment terms');
    expect(terms, 'terms row').toBeDefined();
    expect(terms!.nextElementSibling?.textContent).toBe('Pay now');
    expect(drawer().textContent).not.toContain('PAY_NOW');
  });
```

  It reuses the file's `openDrawer`, `drawer` and `PARTIAL` fixtures. The `useInvoiceQuery` mock already returns `paymentTerms: 'PAY_NOW'`, so no fixture or mock change is needed.

- [ ] **Step 2: Run and see it fail.** Run the Task 0 Step 2 command. Expected: exactly 1 test fails, `labels the drawer payment terms row in words (#233)`, on `expected 'PAY_NOW' to be 'Pay now'`. The other 6 pass.
- [ ] **Step 2a: Probe the negative assertion (evidence, outside the commit).** In the new test, temporarily comment out the `toBe('Pay now')` line, then run the Task 0 Step 2 command. Expected: the same single test fails, now on `not to contain 'PAY_NOW'`. Restore the line exactly, and check that `git diff -- apps/web/lib/billing-page.render.test.tsx` shows only the Step 1 addition. Do not stash. Record the result in the M6 record.
- [ ] **Step 3: Implement.** In `apps/web/app/app/billing/page.tsx`, replace this line:

```tsx
          <dd className="text-slate-900">{invoice.paymentTerms}</dd>
```

  with:

```tsx
          <dd className="text-slate-900">{t(`paymentTerms.${invoice.paymentTerms}`)}</dd>
```

  `t` is the `useClensyTranslations('laundry')` already declared in the drawer component. Add no import, no other edit.

- [ ] **Step 4: Run and see it pass.** Run the Task 0 Step 2 command. Expected: 7 tests, all pass.
- [ ] **Step 5: Check the production diff.** Run `git diff --numstat -- apps/web/app/app/billing/page.tsx`. Expected: `1	1	apps/web/app/app/billing/page.tsx`.
- [ ] **Step 6: Commit.** `git add apps/web/app/app/billing/page.tsx apps/web/lib/billing-page.render.test.tsx`, then `git commit -m "fix(web): translate payment terms in the billing invoice drawer (#233)"`. Expected: `git show --stat HEAD` lists exactly those two files.

### Task 2: Whole-change verification (type: code; no edits expected)

- [ ] **Step 1:** `pnpm --filter web exec tsc --noEmit`. Expected: exit 0.
- [ ] **Step 2:** `pnpm run lint`. Expected: exit 0.
- [ ] **Step 3:** `pnpm run test`. Expected: every package's tests pass. This is the CI `test` job's command.
- [ ] **Step 4:** `git diff --stat 0ecfcab..HEAD`. Expected: only the two Scope files, the spec (committed at `676d8d4`) and this plan.

If a step fails for a reason outside this slice's files, stop and report it. Do not change unrelated files to make it pass.

## Traceability

| Spec requirement | Task |
| --- | --- |
| §4.1 value is `` t(`paymentTerms.${…}`) `` with the existing `laundry` translator | Task 1 Step 3 |
| §4.2 inv. 1, no raw value | Task 1 Step 1 (negative assertion), Steps 2 and 4 |
| §4.2 inv. 2, same key as the order page | Task 1 Step 3 (same expression as `laundry-invoice-payment.tsx`) |
| §4.2 inv. 3, other rows unchanged | Task 1 Step 5 (one-line diff); existing drawer tests stay green (Step 4) |
| §4.2 inv. 4, messages unchanged | Task 2 Step 4 (no `packages/web` file in the diff) |
| §4.2 inv. 5, no helper or mapping | Task 1 Steps 3 and 5 |
| §6 verification contract | Task 1 Steps 1–4 |
| §9 follow-on (drawer labels) | Not implemented. |

## Risks (execution only)

- **Worktree dependencies:** the worktree has no `node_modules` until Task 0 Step 1.
- **Shared stash:** the stash stack is shared with other worktrees. Do not stash. Task 1 Step 2a's probe is reverted by hand.
- **`pnpm` on PATH:** in this environment `pnpm` may not be on PATH. Use `corepack pnpm` (the version `packageManager` pins), or put a corepack shim on PATH (`corepack enable --install-directory <dir>`) so turbo's `pnpm run lint` and `pnpm run test` can find it. This changes no expected result.
- **Unrelated failures:** Task 2 runs the whole suite. A failure outside the Scope files is reported, not fixed here.

## Closeout inventory

Accepting this plan makes these resources *eligible* for the cleanup the CLAUDE.md "Post-merge cleanup" table allows. It approves no destructive removal.

| Resource | Created by this slice | Fate after merge | Authorization | Evidence archive |
| --- | --- | --- | --- | --- |
| Worktree `.worktrees/233-billing-payment-terms` | Yes | Remove | Automatic once the archive is verified and the CLAUDE.md conditions hold. Otherwise ask. | `/home/rex/Project/ContextForge/repositories/clensy-platform/evidence/233/` |
| Local branch `fix/233-billing-payment-terms` | Yes | Remove (`git branch -d`, after the worktree is removed) | Automatic | Same |
| Remote branch `fix/233-billing-payment-terms` (if pushed) | Yes | Remove | Explicit owner approval at closeout, naming the branch and its tip | Same |
| Slice evidence: `.worktrees/233-billing-payment-terms/.superpowers/sdd/2026-12-08-billing-drawer-payment-terms-labels-plan/` (M6 test output, Step 2a probe output, M7 review report; git-ignored) | Yes | Archive | Automatic (local copy, with a `sha256sum` manifest) | Same |

This slice creates no database, container, image, volume or temporary file outside the worktree. The archive directory does not exist yet. It is created at closeout.

## Gate outcomes

*(M6–M10 records are appended here as they arrive.)*

### M6 — Implementation: Complete (2026-12-08)

Executed on `fix/233-billing-payment-terms` in `.worktrees/233-billing-payment-terms`, under the owner's M6 authorization (local commits only). Plan revision 2, Accepted. Spec revision 2, Accepted. Commands ran through `corepack pnpm` 10.30.3, with a corepack shim on PATH for turbo (Risks).

| Step | Result |
| --- | --- |
| T0 S1 `pnpm install --frozen-lockfile` | Exit 0. `pnpm-lock.yaml` unchanged. |
| T0 S2 baseline | 1 file, 6 passed. |
| T0 S3 plan commit | `0a3a818` (originally `a1b092f`; see Commit-message correction below): the plan only. |
| T1 S1 test added | `labels the drawer payment terms row in words (#233)`, inserted as written. |
| T1 S2 fail first | 1 failed, 6 passed (7). The new test failed on `expected 'PAY_NOW' to be 'Pay now'`. |
| T1 S2a probe (outside the commit) | With the `toBe('Pay now')` line commented out, the same test failed on `expected 'INV-2026-000001×CustomerAna ReyesLaun…' not to contain 'PAY_NOW'`. 1 failed, 6 passed. The line was restored from a copy. `git diff` showed only the Step 1 addition. No stash was used. |
| T1 S3 fix | The Payment terms `<dd>` now renders `` {t(`paymentTerms.${invoice.paymentTerms}`)} ``. Nothing else changed. |
| T1 S4 pass | 7 passed (7). |
| T1 S5 numstat | `1	1	apps/web/app/app/billing/page.tsx`. |
| T1 S6 commit | `0dd101c` (originally `745a7b3`): `page.tsx` and `billing-page.render.test.tsx` only. |
| T2 S1 `tsc --noEmit` (web) | Exit 0. |
| T2 S2 lint | `pnpm run lint` exit 0. It was a turbo cache hit for identical inputs, so it was re-run uncached (`turbo run lint --force`): 6/6 tasks, 0 cached, exit 0. |
| T2 S3 test | `pnpm run test` exit 0. It was a cache hit, so it was re-run uncached (`turbo run test --force`): 10/10 tasks, 0 cached, exit 0. web 2685, api 1426, `@clensy/web` 431, `@clensy/ui` 124, `@clensy/validation` 79, `@clensy/client` 15, all passed. |
| T2 S4 `git diff --stat 0ecfcab..HEAD` | 4 files: `page.tsx` (2 ±), the test file (+8), the spec and the plan. |

Evidence (git-ignored, with a `sha256sum` manifest `SHA256SUMS`): `.worktrees/233-billing-payment-terms/.superpowers/sdd/2026-12-08-billing-drawer-payment-terms-labels-plan/`. It is archived at closeout to `/home/rex/Project/ContextForge/repositories/clensy-platform/evidence/233/` (Closeout inventory).

Deviations: none from the task steps. Both planned commit messages keep the plan's subject lines and add a body. The spec commit (`9db122d`) also has a body.

**Commit-message correction (M7 round 1 return).** All three branch commits had been created with a `Co-Authored-By: Claude …` trailer, which the owner's standing git instructions forbid. Before any push, the messages were reworded to drop that line, with `git rebase 0ecfcab --exec 'git commit --amend …'` and no stash. Each commit's tree is identical before and after. Subjects and bodies are otherwise unchanged. Mapping, old → new:

| Commit | Old | New |
| --- | --- | --- |
| Spec | `676d8d4` | `9db122d` |
| Plan | `a1b092f` | `0a3a818` |
| Implementation | `745a7b3` | `0dd101c` |

The Accepted plan text still cites `676d8d4` (Branch row and M5 history). Read it as `9db122d`, which has the same tree. The spec's content SHA-256 `353621f3…974d0` is unaffected.

### M7 — Code Review: Approved for merge (2026-12-08)

The review is independent, as CLAUDE.md requires for application code. The reviewer was a fresh agent, on the most capable model, that did not implement the change. It was given the Accepted spec, the Accepted plan and the branch diff. This record is written by the implementer and cites that review. Reports: `m7-round1-review.md` and `m7-round2-review.md` in the slice evidence folder.

- **Round 1 — Returned for Revision**, on `0ecfcab..745a7b3`. The code, tests and spec conformance passed. The reviewer re-ran fail-first in a throwaway worktree with `page.tsx` reverted, re-ran the negative probe, `tsc` and `eslint`, and checked the manifest. **Blocking finding 1** (owner conventions): all three commits carried a `Co-Authored-By: Claude` trailer, which the owner's git instructions forbid. It was resolved in M6 by rewording the messages only (see Commit-message correction above).
- **Round 2 — Approved for merge**, on `0ecfcab..0dd101c`. The reviewer verified identical trees for each old/new pair, no trailers, and messages otherwise unchanged. It re-ran the target test (7/7). Blocking findings: none. Non-blocking: keep the SHA mapping table; the M6 logs were produced on the old commits with identical trees; a wording note, applied above.

**Approved head:** `0dd101ca0bab66882e5ce405d1cde78bb84c96d7`. Push, PR and merge need separate owner approval. Merge preflight follows CLAUDE.md.


### M8 — Refactoring: N/A (2026-12-08)

M7: Approved for merge (`0dd101c`). The owner authorized M8–M10 on 2026-12-08.

- **Scope considered:** the one-line `<dd>` change in `apps/web/app/app/billing/page.tsx` and the new test in `apps/web/lib/billing-page.render.test.tsx`.
- **Decision: N/A.** There is no worthwhile maintainability improvement. The production change is a single expression that follows the drawer's existing status-badge pattern. Spec invariant 5 forbids a helper or mapping. M7 observation 2 (the file's `definition()` helper could shorten the new test) is optional, and the current form is what spec §6 asks for. Changing it would be churn without benefit.

### M9 — Documentation: Complete (2026-12-08)

M7: Approved for merge (`0dd101c`). M8: N/A.

Scope: `docs/superpowers/README.md` (the design-records index) and this plan's Gate outcomes.

| Change | Kind | Caused by |
| --- | --- | --- |
| Added the spec to the index's "Web console" table, Status Accepted | Content | Spec Accepted (M3, `9db122d`) |
| Plan count "81 so far" → "82 so far" | Content | This plan (`0a3a818`) |
| M6–M10 records in this section | Content | M6–M10 outcomes |

The following were checked and need no change:
- `apps/web/README.md`: it does not describe the billing drawer's rows.
- `docs/features/laundry.md`: it mentions the drawer only as the payments panel's mount point.
- `docs/history/shipped-slices.md`: notes there are for slices that changed the API's behavior, and web slices are recorded in their plans.
- No changelog exists.

Editorial verification:
- Internal links: every relative `.md` link in the index, the spec and this plan resolves (a scripted check of each target path).
- Heading hierarchy: the new sections are `###` under `## Gate outcomes`, like the precedent plans.
- Status consistency: the spec and the plan are both Accepted, and the index row says Accepted.
- Terminology: "Payment terms value" and "Terms label" are used as spec §3 defines them.
- No contradictory or outdated references were found.

### M10 — Workflow Validation: N/A (2026-12-08)

The slice changes no workflow asset: nothing under `docs/workflows/`, no `workflow.yaml`, no `.claude/**`. Under process spec §2.12, M10 applies only when a slice changes workflow assets.

### Gate status

| Gate | Result |
| --- | --- |
| M2/M3 | Spec Accepted (revision 2; owner, 2026-12-08) |
| M4/M5 | Plan Accepted (revision 2; owner, 2026-12-08) |
| M6 | Complete |
| M7 | Approved for merge (independent; round 2, `0dd101c`) |
| M8 | N/A |
| M9 | Complete |
| M10 | N/A |

Ready for closeout once the owner approves push and PR, and after the CLAUDE.md merge preflight.
