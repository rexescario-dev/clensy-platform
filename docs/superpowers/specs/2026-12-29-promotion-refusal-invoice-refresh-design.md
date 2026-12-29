# Promotion Refusal: Refresh the Order's Invoice State — Design

| Field | Value |
| --- | --- |
| Status | **Accepted (revision 4)**, 2026-12-29 (M3 round 4). It brings refused removals into scope (§7.2, decision 1). **Amendment A1: Accepted**, 2026-12-29 (§12). The rest stays Accepted |
| M3 decision | Round 1, 2026-12-29: **Returned for Revision** by an independent reviewer, on SHA-256 `de8a20cc18ab03a4d3e02e46591eb97e0144963b17d27c025d5cd162017b0187`. One blocking finding, resolved in §11. Round 2, 2026-12-29: **Returned for Revision** by the same reviewer, on SHA-256 `cd988c11a22bb1fcedfe2d8bf1fc65dc711b67c4d2d4e9f6df5f8cb4c2f6355a`. One blocking finding, resolved in §11. Round 3, 2026-12-29: **Accepted** by the same reviewer, on SHA-256 `e188fd0fd735d5670461c31ffe66f2d40d62926a5d092b65f9f9a6c20417903b`, taken before this row and the Status row were filled in. No design blockers. Non-blocking notes carried forward: (1) a change of order status after settling, such as cancelling the order on this page, does not end a remaining message; this is rare, and changing it would need an amendment; (2) the plan must not count the refresh's own result as a later change under §5.2 item 4; (3) a message that hides and shows again before settling may be announced twice by a screen reader. Round 4, 2026-12-29: **Accepted** by the same reviewer, on SHA-256 `5cb67ab53f5567174132c37ce451543ac0619a912100fc8dae01a774b4617e18`, taken before this row and the Status row were filled in and before one wording change the reviewer proposed (§5.2 item 2: the confirmation may close earlier). No design blockers. Notes for M4: test both actions in the cells where they differ; a removal's message is behind the open confirmation until settled; "try the same action again" applies only where its control is shown. **Amendment A1:** round 1 **Returned** with three findings (§12); round 2 **Accepted** by the same independent reviewer, on SHA-256 `4c9a5fb8df2889bf00529f4edc09981cee705b4d5891e5480033b2ffc9194ea9`, with no design blockers. This record and three wording fixes the reviewer suggested followed (§5.2 item 6, §6) |
| Date | 2026-12-29 |
| Document kind | Architecture RFC. It defines how one section of the order page behaves after one refusal |
| Tracking issue | [#292](https://github.com/rexescario-dev/clensy-platform/issues/292), follow-up to [#40](https://github.com/rexescario-dev/clensy-platform/issues/40) (merged in PR #291) |
| Depends on | See §8 |
| Followed by | Implementation plan (M4) |
| Owner decisions | 2026-12-29: the three in §7.2, and the request for Amendment A1 (§12) |

## 1. Primary question and thesis

**Question:** When the server refuses to apply or remove a promotion because the order already has an active invoice, how does an order page that did not know about that invoice catch up?

**Thesis:** That refusal proves the page's invoice state is stale. The page then reloads its own invoice query, once, and everything that reads it, including the Promotion section, follows from the result. No other refusal says anything about invoices, so no other refusal reloads them.

## 2. Problem

The order page loads the order's invoices once and passes the Promotion section a flag saying whether one is active. If an invoice is generated elsewhere, for example in a second tab, the flag stays false and the section keeps offering the apply form.

Applying from that page is refused correctly with `ORDER_HAS_ACTIVE_INVOICE`, and the message for that reason is shown. The section then reloads the applied promotion and the selectable list, but not the invoices. The form stays, and every further attempt is refused the same way until the page is reloaded. A refused removal leaves the same stale view: the promotion still offers Remove.

## 3. Scope

**In scope (normative):** what the order page does after an apply (by code or by selection) or a removal is refused with `ORDER_HAS_ACTIVE_INVOICE`.

**Goals:** the page shows the order's real invoice state without a full page reload, and the user can always see why apply or Remove is no longer offered.

**Non-goals (out of scope):**
- any change to the API, the refusal reasons, the apply rules or the message texts;
- live updates across tabs, by subscription or polling;
- an invoice reload after any other failure, or after a successful apply or removal;
- the same staleness in other order-page sections, which is recorded separately if found.

## 4. Terminology

- **Active invoice:** an invoice whose payment status is not `VOID` (#40 specification §3).
- **The attempt:** one apply, by code or by selection, or one confirmed removal.
- **The trigger:** an attempt refused with the reason `ORDER_HAS_ACTIVE_INVOICE`.
- **Invoice state:** the result of the order page's one invoice query. The Promotion, Logistics and Invoice sections, the pay-on-delivery notice and the section navigation all read it. It is **unresolved** while there is no finished, error-free result with an invoice list.
- **The refresh:** one reload of that query from the server.
- **The applied reload:** the existing reload of the order's applied promotion, which runs after every attempt.
- **Settled:** the refresh and every existing reload of the attempt have finished, whether they succeeded or failed.
- **The hint:** the Promotion section's existing text for an order with an active invoice: "This order has an invoice. Void the invoice to change its promotion."
- **The refusal message:** the existing text for `ORDER_HAS_ACTIVE_INVOICE`.

## 5. Contract

### 5.1 When the refresh runs

1. The trigger **MUST** cause exactly one refresh, in addition to the reloads that already follow every attempt.
2. The trigger **MUST** be recognized by its machine-readable reason, never by message text or error code (#272 §5).
3. Nothing else in the Promotion section may cause a refresh: not another refusal reason, an unrecognized reason, a not-found or network failure, or a successful apply or removal.
4. The refresh **MUST** update the page's one invoice state. The Promotion section **MUST NOT** hold a separate copy, or assume an active invoice from the refusal alone.
5. The page's mutation lock (#165) **MUST** stay held until the refresh and the existing reloads have all settled, even if one of them fails early. This applies after the trigger only; other attempts release it as today.

### 5.2 What the user sees

The section's existing rules choose its view from the applied promotion and the invoice state. This specification adds only when the refusal message is shown with that view.

| Refresh result | Applied reload: no promotion | Applied reload: a promotion is in effect | Applied reload: failed |
| --- | --- | --- | --- |
| Not finished yet | The apply form, disabled, **with the message** | The promotion, with Remove disabled, **with the message** | The existing load error, **with the message** |
| An active invoice | Read-only with the hint, no message | The promotion, read-only with the hint, no message | The existing load error, **with the message** |
| No active invoice (voided in the meantime) | The apply form, **with the message** after a refused apply only | The promotion, with Remove by the existing rules, **with the message** after a refused removal only | The existing load error, **with the message** |
| Failed, or finished without an invoice list | Read-only without the hint, **with the message** | The promotion, read-only without the hint, **with the message** | The existing load error, **with the message** |

1. While the applied reload has not finished, the section **MUST** look as in the column for what it showed when the attempt was made: "no promotion" for an apply, "a promotion is in effect" for a removal. In the "no active invoice" row, the user may try the same action again once settled.
2. Where the table says "with the message", the refusal message **MUST** be visible in the section, once. Where the control the user used is still shown, it keeps its current position: next to the code field, the list, or the promotion. A removal's message **MUST NOT** appear as an error of the code field. The removal's confirmation closes once settled, or earlier if the promotion is no longer shown.
3. *(A1)* Until settled, the refusal message **MUST** stay visible with whatever view the existing rules give, even beside the hint. The table's "no message" cells apply only once settled. The view after settling **MUST NOT** depend on the order in which the reloads finished.
4. Once settled, the message stays or is gone as the table says. If it stays, it ends at the first of these: the user makes another attempt, the page's invoice state changes between active, not active and unresolved, or *(A1)* the order's status becomes one that allows no promotion change (#40 §3 "Billable order"), such as Cancelled. Any other status change leaves the message as it is.
5. A message that is gone after settling, or has ended, **MUST NOT** return without a new refusal. For example, if the user voids the invoice on this page, the form or Remove comes back without it. The section's view keeps following its existing rules.
6. *(A1)* **Announced once.** For each trigger, the page **MUST** raise the refusal message as an alert at these moments only, and never twice:
   - **After a refused apply:** as soon as it is refused.
   - **After a refused removal:** once settled and with the confirmation closed, if the message is still shown then. Until then the message is visible text only, because the confirmation is in front of it.

   A change of view, a reload finishing or a focus move **MUST NOT** raise it again. Reading it again because the user returns to the code field is not a repeat.
7. *(A1)* **Focus is not lost.** This is checked **once per trigger**: when it has settled, the page shows the reloads' results and any confirmation has closed. Later changes do not move focus. If at that moment the section offers neither the apply form (after a refused apply) nor Remove (after a refused removal), and focus is on no element, focus **MUST** move to the section's explanation:
   - the hint, when it is shown;
   - otherwise the text that states the promotion's state: the load error, "No promotion applied.", or the promotion's name.

   That text becomes focusable by script only, not with the Tab key, and **MUST** show a visible focus indicator for keyboard use. Focus **MUST NOT** be taken from an element that has it.

The other sections that read the invoice state follow the refresh by their existing rules. For example, the Invoice section shows the invoice instead of offering to generate one. This is intended.

### 5.3 Unchanged

1. The server's refusal, and the order in which it checks its rules.
2. The message, its position and the reloads for every other failure.
3. The section's views and texts when the page loads with an active invoice.

## 6. Known limits

- The page is still stale until the user tries to apply or remove a promotion.
- After a failed refresh, the section offers neither apply nor Remove, and nothing on the page retries the invoice query. The user must reload or reopen the page. An invoice load that fails when the page opens already behaves this way.
- *(A1)* After a refused removal, a screen reader user hears the outcome only once settled and with the confirmation closed: the alert if the message is still shown, or the hint through the focus move.
- *(A1)* If the user has moved focus elsewhere, the hint is not announced. After a refused apply, the alert has already given the same reason. After a refused removal, nothing is announced in that case.
- *(A1)* Where the action the user tried (apply in general, or Remove) is still offered, this contract does not move focus. In particular, if a selected promotion is no longer in the reloaded list, its button is gone and focus is lost, as after any other refusal.

## 7. Rationale

### 7.1 Where the refresh lives

| Approach | Trade-off | Decision |
| --- | --- | --- |
| A. The order page gives the section a way to ask for a refresh of the page's invoice query | One owner of the invoice state, and every section agrees. The Invoice section already works this way after a payment or a void. The section gains one input | **Chosen** |
| B. The section reloads the query by its name, through the client library | No new input, but the section depends on a query it does not own, by a name nothing checks | Not chosen |
| C. The section treats the refusal itself as proof and switches to read-only | No request, but the Invoice section would still offer to generate an invoice, and the section would stay wrong if the invoice was voided | Not chosen |
| D. The server pushes invoice changes to open pages (WebSocket subscriptions) | Pages would update before the user acts. It needs infrastructure the project does not have, and an API change #292 excludes. It would not replace A: an attempt can still be refused before the update arrives | Not chosen |

- **Why only this reason.** It is the only refusal that contradicts the page's invoice state. Reloading after every refusal would add a request that cannot change the outcome.
- **Why the message stays after a failed refresh.** Without it, this change would make the form disappear with no explanation in the section.

### 7.2 Owner decisions (2026-12-29)

1. **A refused removal is in scope.** #292 names apply only. A removal can be refused with the same reason and leaves the same stale view, so it triggers the refresh too.
2. **A failed refresh leaves the section read-only with the refusal message** (§5.2). The cost is that the user must reload the page to try again (§6), where today the stale control would remain. Adding a retry would be a wider change to the page.
3. **A refusal message that has ended does not return** (§5.2 items 4 and 5). Without this, voiding the invoice on this page would bring back a message saying that the order has an active invoice.

## 8. Relationships

| Document | Relationship |
| --- | --- |
| [Laundry promotions & discounts](2026-12-26-laundry-promotions-design.md) §4.6, §4.7 | **Relies on**, unchanged: the refusal and its rules |
| Same, §4.12 | **Extends**: it defines the three states and the refusal message, but not a page that learns of an invoice from a refusal. **Constrains** the message's place and life after the trigger: the hint replaces it once the invoice is known, and it may appear with no field beside it |
| [Error contracts and dialog height](2026-12-11-error-contracts-dialog-height-design.md) §5 | **Relies on**, unchanged: refusals are recognized by reason |
| [Laundry orders & lifecycle](2026-09-06-laundry-orders-lifecycle-design.md) §8.4.4 | **Relies on**, unchanged: the order workspace |
| [Invoice voiding & replacement](2026-12-09-invoice-voiding-design.md), including §4.10 | **Relies on**, unchanged: at most one active invoice per order, and how the page picks it. *(A1)* **Follows** §4.10 point 7, which moves lost focus to the hint, and applies it here also where the control is gone, not only disabled |
| [Laundry lifecycle actions plan](../plans/2026-10-24-laundry-lifecycle-actions-plan.md) (#165) | **Relies on** the page's mutation lock, which this plan and the code define; no specification does. §5.1 item 5 **extends** how long one attempt holds it |

## 9. Required verification

| #292 acceptance criterion | Contract | Verified by |
| --- | --- | --- |
| Apply with an active invoice still returns `ORDER_HAS_ACTIVE_INVOICE` | §5.3 item 1 | The existing API tests, unchanged |
| The page refreshes its invoice state without a full reload | §5.1 items 1, 4 | An automated test of the order page: it loads with no invoice, apply is refused, and one refresh runs |
| The section is then read-only and no longer offers apply | §5.2 | The same test: the refresh returns an active invoice; the hint shows, and the form and list are gone |
| Other refusals do not trigger the refresh | §5.1 item 3 | Automated tests for every other reason, an unrecognized reason, a failure with no reason, a successful apply and a successful removal, and for removals refused for another reason |
| Tests cover the stale tab and an unrelated refusal | — | The rows above |

*(A1)* Automated tests also cover the message staying until settled; its end when the order is cancelled, including after a failed refresh, and its staying through another status change; the alert raised once per trigger, at the moment item 6 gives; and each focus rule in §5.2 item 7, including focus that must not move. On the real order page, they cover a refresh that fails with a server error as well as a network error. What a screen reader says is checked with Orca only if the owner authorizes a pass on this machine. Otherwise it is recorded as NOT RUN.

Automated tests also cover both ways of applying, a removal refused with the trigger's reason, every cell of the §5.2 table; its items 1 to 5, including both settling orders for an active invoice with a failed applied reload, and the void example; and the lock in §5.1 item 5.

## 10. Acceptance criteria for this specification

It may move to Accepted when M3 finds that:

1. each #292 acceptance criterion, and owner decision 1, maps to a contract item and a verification item;
2. every combination of refresh and applied-reload results has a defined outcome;
3. it does not contradict the #40 specification, and states where it constrains it;
4. M4 can plan without inventing behavior.

## 11. M3 findings and resolutions

| Round | Finding | Resolution |
| --- | --- | --- |
| 1 | §5.2 defined the section from the refresh alone, and contradicted the existing views when the applied reload failed or settled first | §5.2 now covers each combination of the two results, and §9 tests each one |
| 2 | If the refresh returned an active invoice first and the applied reload then failed, two §5.2 rules conflicted: the message had to be visible, and could not return | The message can end only once all reloads have settled, so the final view no longer depends on their order (§5.2 items 3 to 5) |

The non-blocking notes of both rounds are also applied. Round 1: no retry after a failed refresh, a result without an invoice list, the lock and #222 §4.10 dependencies, the second #40 constraint, when the longer lock applies, and the pay-on-delivery notice. Round 2: when the user may try again, a message outliving a later void, verification of every §5.2 item, and the author's rule on ended messages listed for the owner (§7.2, decision 3).

Revision 4 follows the owner's decisions of 2026-12-29. It adds refused removals throughout, and approach D to §7.1. In §5.2, the "no active invoice" row now depends on which action was refused, and item 1 on what the section showed before.

## 12. Amendment A1 (2026-12-29)

Requested by the owner after M7, before the merge of PR #297. Tracking issue: #292.

**Changes:**
1. **A message with the wrong reason** (§5.2 item 4). If the refresh found no active invoice and the user then cancelled the order on this page, the message stayed and gave the wrong reason. It now ends when the order's status allows no promotion change.
2. **Screen reader and keyboard use** (§5.2 items 3, 6 and 7). The message could hide and return while the reloads ran, and could be announced twice, or only behind the removal's confirmation. Focus was lost when the control disappeared.

§6, §8 and §9 are updated to match.

**Unchanged:** §5.1; the §5.2 table once settled, and items 1, 2 and 5; §5.3; §7.2; and every #292 acceptance criterion. Owner decisions 2 and 3 still hold: after a failed refresh the message stays while the order could still have a promotion change, and an ended message does not return.

**Rationale:**
- **Only a status that closes the order to promotion changes.** Ending the message on every status change would remove the only explanation after a failed refresh, for example when the user marks the order as paid.
- **A removal's alert waits for the confirmation to close.** The confirmation is modal, and some screen readers do not announce changes outside it.
- **Focus goes to the hint, or to the text that states the promotion's state, and never to the refusal message.** Focusing the message would read it a second time.

**M3 round 1 findings on A1 (Returned, on SHA-256 `b2c2df51733f8001768e24e1a2448f539598d628aa634753b110e108b0eca8d5`):**

| # | Finding | Resolution |
| --- | --- | --- |
| 1 | Any status change ended the message, so an ordinary step after a failed refresh removed the only explanation | Only a status that allows no promotion change ends it (item 4) |
| 2 | A removal's message was announced only behind the confirmation | Raised once the confirmation has closed (item 6); §6 corrected |
| 3 | The focus rule could be read as a standing rule | Checked once per trigger, at a stated moment (item 7) |

The non-blocking notes are also resolved: the focus indicator, the #222 relationship, the meaning of the action for a selection, and the sections changed.

**Acceptance:** A1 may be Accepted when M3 finds that it closes both findings, that it does not contradict the unchanged text, and that M4 can plan it without inventing behavior.
