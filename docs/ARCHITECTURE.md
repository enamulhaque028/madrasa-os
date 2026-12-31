# Architecture

```
src/
  config/     firebase.ts: public project settings, or null for demo only
  domain/     pure rules: roles, schemas, formats (no React, no Firebase)
  data/       source.ts (the contract), firebase.ts (live), demo.ts (in memory)
  app/        App (access, routes), Shell (menus), session (current user, live rows), nav
  features/   one folder per screen or module
  ui/         theme, shared components, texts
firestore.rules
tests/unit    domain, fees, ledger, notices tests/rules  rules + live data layer
tests/e2e     browser journeys on the production build
tools/        the client's demo video and Bangla guide, made from the demo
```

## From sign-in to screen

1. `App` starts Firebase (loaded on demand) or offers the demo.
2. After Google sign-in, `data/firebase.ts` watches `members/{email}`. Active member: open the app.
   Otherwise: "no access". Removing someone takes effect while their app is open.
   "Not on the list" counts only when the server says it: on a second visit Firestore first gives the same answer from the
   copy on the computer. If the server is silent for 10 seconds, the connection message appears, with a way to change account.
3. Screens call `useRows('funds')` for live rows and `source.save(...)` to write. They cannot tell the live
   source from the demo.
4. Signing out clears the offline copy, because office computers are shared.

## Writing data

`save` validates with the Zod schema, then commits two documents together: the record, with
`auditId`, and `auditLog/{auditId}`. The rules check that the log entry is new, names this record and
this user, and has the server's time. Offline, `save` fails with a message instead of queueing.

**Trash.** `source.setTrashed` adds or removes `deletedAt`, logged as `delete` or `restore`. The rules allow it to admins
only, refuse any other change in the same step, and refuse edits while a record is in the Trash. `useRows(name)` leaves
deleted records out; `useRows(name, 'trash')` returns only them. Deleted staff lose access at once. Because the record
still exists, older records that point to it can still show its name.

**Students.** The id is the student number: two digits for the year, four from a counter read and raised in the same
transaction. If two people save at once, the rules refuse the slower one with `permission-denied`, which Firebase does not
retry; `saveStudent` checks whether the counter moved and takes the next number. An edit
carries the version it was opened with and is refused (`ChangedError`) if someone saved a newer one.

**Excel.** `ui/excel.ts` reads and writes `.xlsx` (zip by `fflate`, loaded only when used); `domain/studentSheet.ts` checks
the rows with the same schema as the form. Import only adds: a student with the same name, father and phone is left out, so
an interrupted or corrected file can be given again. `addStudents` saves 8 per commit because the rules may look at only 20
other records per commit. Other lists should reuse `makeExcel`.

**Next class.** `features/students/Promote.tsx` changes class, session and roll through `updateStudents`, 8 per commit, all or
none, refused with `ChangedError` like a single edit. Moved students leave the list, so an interrupted run can simply be repeated.
`useInParts` saves any long list in parts and shows the progress.

**ID cards.** `features/id-cards/Card.tsx` is sized in millimetres (85.6 x 54) with fixed colours. Printing puts the pages in
`.print-root` on `body`, outside the app; the print rules in `ui/theme.css` hide everything else and give A4 without margins,
five students a page, front and back side by side to cut and fold. PDF is the browser's own Save as PDF, which keeps Bangla
text sharp. The QR code holds only the student number. Print other full pages the same way.

**Fees.** All arithmetic is in `domain/fees.ts`, used by the live source and the demo. A `feePlan` is one fee of one session with
an amount per class. An account holds charges under fixed names (`2026-12_{plan}`, or `{plan}` for a one-time fee), so adding a
month twice changes nothing. Unpaid = `amount - off - paid`; `full` is the rate before a standing discount.

- A change of class or kind in the middle of a session goes through `changedFrom` in `domain/fees.ts`, which notes the old one in
  `earlier`, so months before the change keep their old price.
- `MonthlyFees` (mounted for admins and accountants) adds what is missing up to this month, 20 students per commit. For an admin it
  also corrects this month's unpaid charges of a student who changed class or type. Paid charges never change.
- `takePayment` writes counter, receipt, account and log entry together. The rules accept a change of `paid` only with a new or newly
  cancelled receipt of exactly that amount, and a counter step only with its receipt. If two people save at once, the slower one is
  repeated with fresh data; if the fee is already paid, it ends in `ChangedError`.
- Changing a rate reprices the unpaid charges first and saves the plan last, so an interrupted change can be repeated.
- Deleting a fee moves its plan to the Trash first, then takes its unpaid charges off (`chargesToDrop`). A partly paid charge is
  lowered to what was paid and marked `closed`, so cancelling its receipt later does not make it due again. An admin's
  `MonthlyFees` finishes an interrupted delete. Restoring the plan adds the removed charges back; a `closed` one stays settled.
  Turning a fee off (`active: false`) only stops new charges.
- `checkAccounts` recalculates every account from the receipts (Receipts page, admins).
- A student moved to the next session early gets no more charges from the old one. Move a class up after its last month.

**Donations, income, expenses.** One collection, `ledger`, holds all three, told apart by `kind`; the arithmetic is in `domain/ledger.ts`.
`recordMoney` writes counter, entry, log entry and, for a new donor, the donor together. If the number was taken meanwhile it tries again.

- Each entry has `change: { fundId: amount }`, below zero for an expense, checked by the rules and removed on cancelling. A fund's
  balance is the server's sum of that field, so it is never stored and cannot drift. Ask once per fund: a combined Firestore
  sum counts only the records that have every one of the fields.
- Fees are not copied into the ledger. `settings/profile.feeFundId` names the fund they belong to, and `useBalances` adds the sum of
  `feeAccounts.paid` to it. Changing it moves all fees, also earlier ones.
- `report` adds up a period. Opening balances count in the fund but not as income.
- Names of fund, category and donor are copied into the entry, so later edits do not change old receipts. The app does not let a
  fund with entries be deleted; it can be turned off.

**Notices.** `saveNotice` gives the number (`2026/001`) when a notice is first published, in the same commit as its counter. The
number never changes, and a numbered notice cannot become a draft again. The rules let every member read all notices; the app
only hides drafts from those who cannot write, so a draft is not a secret. `domain/calendars.ts` gives the Bangla date
(Bangladesh's 2019 calendar) and the Hijri date (Umm al-Qura less one day). The moon decides the real Hijri date, so a notice
stores a correction, `hijriShift`, and a new notice starts with the one last used in that Hijri month.

**Dashboard.** This month is watched live. The five months before it come from `pastMoney`, which uses the copy on the computer
when its count equals the server's and always asks for receipts cancelled since. Totals are added up by `monthTotals`, not stored.

**Demo dates.** The sample in `data/demo.ts` is written for December 2026; `mover` shifts it to the current month and leaves out
what would lie in the future. Tests pass a fixed day to `createDemoSource`.

**Printing.** `usePaper` (`ui/paper.tsx`) prints any document alone. Hand it everything it shows: data loaded inside arrives too late.
`ListPaper` in `features/fees/paper.tsx` prints any list with the madrasa's heading.

**After an update.** Publishing removes the files of the version before, and a browser may keep the old page for ten minutes. Load
every on-demand part as `latest(import('...'))` (`ui/latest.ts`): if the part is gone and the site serves a newer version, the
page reloads itself once.

**Large collections.** `watchChanges` in `data/firebase.ts` starts from the copy on the computer, downloads only records
whose `updatedAt` is newer, then compares the server's count with its own and reloads everything if they differ. Use it for
any collection that grows into the hundreds. Pictures are shrunk in the browser (`ui/image.ts`): a record holds 1 MB at most.

## Data model so far

| Path | Fields | Write |
|---|---|---|
| `settings/profile` | names, address, phone, email, year, registration, logo, signature, `feeFundId` | admin |
| `sessions/{id}` | name, startsOn, endsOn, active | admin |
| `classes/{id}` | name, department, order, active | admin |
| `funds/{id}` | name, restricted, active | admin |
| `expenseCategories/{id}` | name, active | admin |
| `members/{email}` | email, name, role, active | admin, not own entry |
| `auditLog/{id}` | at, by, action, target, summary | with each change; never edited |
| `students/{number}` | profile, guardian, class, session, roll, `earlier` (class and kind before a change in the middle of a session; only fees use it), `leftOn`, `consentOn`, `thumb`, `updatedAt` | office, admin |
| `studentPhotos/{number}` | data (JPEG, 450 x 600) | with the student |
| `studentFiles/{id}` | studentId, name, data, `updatedAt` | office, admin; only they can read |
| `counters/students-{yy}` | last number given | with a new student |
| `feePlans/{id}` | name, sessionId, kind, month, who, rates by class, active | admin |
| `feeAccounts/{number}` | charges, discounts, charged, off, paid, due, `updatedAt` | accountant, admin; only admins lower a charge |
| `payments/F-{yy}-{number}` | student, name, class, lines, amount, dueAfter, method, reference, paidOn, by; cancelled fields | accountant, admin; admin cancels |
| `counters/fees-{yy}` | last number, its receipt | with a receipt |
| `donors/{id}` | name, phone, address, note, `updatedAt` | accountant, admin |
| `ledger/{D, I or E}-{yy}-{number}` | kind, fund, donor, name, category, note, amount, method, reference, on, by, `change`; cancelled fields | accountant, admin; admin cancels |
| `counters/{D, I or E}-{yy}` | last number, its entry | with an entry |
| `notices/{id}` | title, body, on, `hijriShift`, signedBy, state, number, `updatedAt` | office, admin |
| `counters/notices-{yy}` | last number, its notice | with a first publishing |

All but `settings`, `auditLog` and money records may also carry `deletedAt`: use `recordFields` in the rules, add the
name to `Trashable`, and add it to `features/settings/Trash.tsx`.

Dates are `YYYY-MM-DD` text, so time zones cannot shift them. `todayInDhaka()` gives today.
Later collections are in `docs/PLAN.md`, section 5. Anything without a rule is refused.

## Adding a module

1. Schema in `domain/schemas.ts` (add to `Collections` and `SCHEMAS`).
2. Rules in `firestore.rules`, with tests for who may and who may not.
3. Demo rows in `data/demo.ts`.
4. Screen in `features/`, route in `App.tsx`, menu entry in `app/nav.ts`, texts in `ui/i18n.ts`.
5. Browser journey in `tests/e2e`. Update the docs and the status in `AGENTS.md`.

Firestore charges per document read (50,000 a day free). Watch only a short period of a growing
collection, as the dashboard does.
