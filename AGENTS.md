# AGENTS.md: context for AI coding agents

Read this before changing anything. `CLAUDE.md` imports it. Keep it short and true: update it in the
same change whenever a rule, command or status changes.

## What this is

A web app for running a Bangladeshi madrasa: students, ID cards, notices, fees, donations, income and
expenses. Bangla first, with English. Static site on GitHub Pages; live data in Cloud Firestore (free
Spark plan); backups to Google Drive (Phase 6). Repository: `enamulhaque028/madrasa-os`.

| File | Read it for |
|---|---|
| `docs/PLAN.md` | Approved scope, phases, data-integrity rules |
| `docs/TASKS.md` | Every task and its status; the owner follows progress here |
| `docs/ARCHITECTURE.md` | Structure, data model, how to add a module |
| `docs/DECISIONS.md` | Why things are the way they are |
| `docs/SETUP.md` | Firebase project and publishing |
| `tools/video/README.md` | Making the client's demo video and the Bangla PDF guide again |

## Commands

```bash
npm install
npm run dev          # local site; "View the demo" needs no Firebase
npm run typecheck
npm test             # domain rules
npm run test:rules   # firestore.rules and the data layer, in the emulator (Java 17+)
npm run test:e2e     # builds, then browser journeys in installed Chrome, computer and phone sizes
```

Run all of them before calling a change done. `test:rules` and `test:e2e` can run side by side.
Do not run two `npm install` commands at once: one drops the other's `package.json` change.

## Rules that must not be broken

1. **Git:** ask the owner before every commit and every push. The only author is `enamulhaque028`. No
   co-author lines and no AI attribution anywhere.
2. **The repository is meant to be public.** Never add real names, student data, service-account keys or
   secrets. The Firebase web config is public by design; `firestore.rules` is the protection.
3. **No billing.** Only Spark-plan features: no Cloud Storage, Functions or scheduled backups.
4. **Permissions live in two places:** `firestore.rules` (enforced) and `src/domain/roles.ts` (what the
   screen shows). Change both together, with a rules test.
5. **Nothing is erased.** An admin's Delete moves a record to the Trash (`source.setTrashed`, field `deletedAt`) and can
   be undone. Money records are never deleted or edited: an admin cancels them with a reason.
6. **Every write goes through a `DataSource` method** (`save`, `saveStudent`, `takePayment`, ...), which adds the activity-log entry in the same commit.
   The rules refuse a write without one.
7. **Money is whole taka integers.** Use `taka()`, `groupBd()` and `parseTaka()` from `src/domain/format.ts`.
8. **Only `src/data/` imports Firebase.** `src/domain/` imports neither React nor Firebase.
9. **Every visible text is in `src/ui/i18n.ts`**, in both languages. TypeScript refuses a missing one.
10. **Browsers:** Chrome 109 and up (Windows 7). Tailwind stays on version 3 for this reason.
11. **Colours** come from the variables in `src/ui/theme.css`. The two chart colours were checked for
    colour-blind readers; re-check them if they change.
12. **Keep `docs/TASKS.md` current** (owner's request). Mark a task 🔄 when you start it and ✅ only when it
    is built and tested. Update the phase counts and the date in the same change.
13. **At delivery, remind the owner** of every open item under "Before delivery" in `docs/TASKS.md`. Until then,
    use realistic invented data, never real people's.
14. **Keep it simple and good-looking** (owner's request): screens, PDFs and prints alike. Few steps, few choices, plain
    words. Look at screenshots and printed pages before calling them done.

## Status

Task by task: `docs/TASKS.md`. Things to know:

- **Phase 1 (foundation): built** 2026-12-30. Sign-in, roles, rules, settings, app frame, demo.
  - Live Firebase project `madrasa-os` (Mumbai, Spark plan) is connected and its rules are published. Google sign-in
    and saving were confirmed there on 2026-12-30. It runs on the developer's account and is for **development and client demos**
    until delivery, when the owner gives the real account (`docs/TASKS.md`, D1). Add invented data there as needed. Publish `firestore.rules` there by hand whenever
    it changes (last published 2026-12-31, with `earlier`).
  - Online since 2026-12-31: https://enamulhaque028.github.io/madrasa-os/. **Every push to `main` publishes the site.**
- **Phase 2 (students and ID cards): built** 2026-12-31, waiting for the owner's review: records, photo, documents, Excel, moving a class
  up, ID cards on A4. The database holds 15 invented students, an invented logo and signature, and two sessions.
- **Phase 3 (fees): built** 2026-12-31, waiting for the owner's review: fee rates, automatic monthly fees, discounts, payments, receipts, slips,
  dues, cancelling, balance check. The fee rates and receipts in the database are invented.
- **Phase 4 (donations, income, expenses): built** 2026-12-31, waiting for the owner's review: donors, receipts, vouchers, fund balances,
  reports, cancelling.
  Fees count in the fund chosen in Settings, Funds.
- **Phase 5 (notices, dashboard): built** 2026-12-31, waiting for the owner's review: notices with number, letterhead and three dates;
  dashboard from real records.
- **Final check of the calculations: done** 2026-12-31 (what was found is in `docs/TASKS.md`). It changed `firestore.rules` (students may
  carry `earlier`), published the same day.
- **Bangla guide and demo video: made** 2026-12-31 for the client; the files are in `video-out/`, which git ignores.
- **Next:** the backup, then the rest of Phase 6. Start only when the owner says so.
