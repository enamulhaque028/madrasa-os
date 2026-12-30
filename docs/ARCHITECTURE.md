# Architecture

```
src/
  config/     firebase.ts: public project settings, or null for demo only
  domain/     pure rules: roles, schemas, formats (no React, no Firebase)
  data/       source.ts (the contract), firebase.ts (live), demo.ts (in memory)
  app/        App (access, routes), Shell (menus), session (current user, live rows), nav
  features/   one folder per screen or module; preview/ holds sample figures
  ui/         theme, shared components, texts
firestore.rules
tests/unit    domain          tests/rules  rules + live data layer
tests/e2e     browser journeys on the production build
```

## From sign-in to screen

1. `App` starts Firebase (loaded on demand) or offers the demo.
2. After Google sign-in, `data/firebase.ts` watches `members/{email}`. Active member: open the app.
   Otherwise: "no access". Removing someone takes effect while their app is open.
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
retry; `saveStudent` checks whether the counter moved and takes the next number. Receipts need the same treatment. An edit
carries the version it was opened with and is refused (`ChangedError`) if someone saved a newer one.

**Excel.** `ui/excel.ts` reads and writes `.xlsx` (zip by `fflate`, loaded only when used); `domain/studentSheet.ts` checks
the rows with the same schema as the form. Import only adds: a student with the same name, father and phone is left out, so
an interrupted or corrected file can be given again. `addStudents` saves 8 per commit because the rules may look at only 20
other records per commit. Other lists should reuse `makeExcel`.

**Large collections.** `watchChanges` in `data/firebase.ts` starts from the copy on the computer, downloads only records
whose `updatedAt` is newer, then compares the server's count with its own and reloads everything if they differ. Use it for
any collection that grows into the hundreds. Pictures are shrunk in the browser (`ui/image.ts`): a record holds 1 MB at most.

## Data model so far

| Path | Fields | Write |
|---|---|---|
| `settings/profile` | names, address, phone, email, year, registration | admin |
| `sessions/{id}` | name, startsOn, endsOn, active | admin |
| `classes/{id}` | name, department, order, active | admin |
| `funds/{id}` | name, restricted, active | admin |
| `expenseCategories/{id}` | name, active | admin |
| `members/{email}` | email, name, role, active | admin, not own entry |
| `auditLog/{id}` | at, by, action, target, summary | with each change; never edited |
| `students/{number}` | profile, guardian, class, session, roll, `leftOn`, `consentOn`, `thumb`, `updatedAt` | office, admin |
| `studentPhotos/{number}` | data (JPEG, 450 x 600) | with the student |
| `studentFiles/{id}` | studentId, name, data, `updatedAt` | office, admin; only they can read |
| `counters/students-{yy}` | last number given | with a new student |

All but `settings`, `auditLog` and money records may also carry `deletedAt`: use `recordFields` in the rules, add the
name to `Trashable`, and add it to `features/settings/Trash.tsx`.

Dates are `YYYY-MM-DD` text, so time zones cannot shift them. `todayInDhaka()` gives today.
Later collections are in `docs/PLAN.md`, section 5. Anything without a rule is refused.

## Adding a module

1. Schema in `domain/schemas.ts` (add to `Collections` and `SCHEMAS`).
2. Rules in `firestore.rules`, with tests for who may and who may not.
3. Demo rows in `data/demo.ts`.
4. Screen in `features/`, route in `App.tsx`, texts in `ui/i18n.ts`; remove `phase` in `app/nav.ts`.
5. Browser journey in `tests/e2e`. Update the docs and the status in `AGENTS.md`.

Firestore charges per document read (50,000 a day free). Do not watch a large collection from the
dashboard; keep totals in summary records.
