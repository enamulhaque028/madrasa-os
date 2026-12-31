# Decisions

| Date | Decision | Why |
|---|---|---|
| 2026-12-30 | Firestore for live data, Drive for backup (owner approved) | Several staff at once, enforced roles, unique receipt numbers. One Drive file loses changes when two people save. |
| 2026-12-30 | Expenses by fund included (owner approved) | Fund balances are wrong without them. |
| 2026-12-30 | Database in Mumbai (`asia-south1`) | Nearest: about 47 ms, against 55 ms for Singapore and 271 ms for the US. |
| 2026-12-30 | Analytics and Gemini off in Firebase | Not needed, and the app will hold children's data. |
| 2026-12-30 | Staff listed by Google email | The admin can add someone before their first sign-in. |
| 2026-12-30 | Admins cannot change their own entry | There is always at least one working admin. |
| 2026-12-30 | Log entry enforced by the rules | A changed or hacked copy of the app cannot skip it. |
| 2026-12-30 | Admin delete goes to a Trash; money is cancelled, never deleted (owner chose) | A mistaken click loses nothing, and the accounts keep matching the printed receipts. |
| 2026-12-30 | Student number: year plus four digits, given by the database | Unique with several staff, short enough to say aloud and type. |
| 2026-12-30 | Student lists download only changes | 1,000 students reopened 50 times would use the whole free daily limit. |
| 2026-12-30 | Scans visible to office and admin only | A birth certificate is not needed for fees or viewing. |
| 2026-12-30 | Excel import only adds students, never changes them | An old sheet could silently overwrite newer data. |
| 2026-12-30 | Own small Excel code on `fflate` | The well-known libraries are 2 to 20 MB or no longer kept up; we need one plain table. |
| 2026-12-30 | No offline writes | The user must know whether something was saved; receipt numbers need the server. |
| 2026-12-30 | `#/` addresses and a relative base path | GitHub Pages has no redirects; the build also works at any other address. |
| 2026-12-30 | Tailwind CSS 3 | Version 4 needs a newer browser than Chrome 109 (Windows 7). |
| 2026-12-30 | Own small form component instead of React Hook Form | One component driven by field lists covers these forms; one dependency fewer. |
| 2026-12-30 | Emulator through `npx firebase-tools@14` | The newest version needs Java 25; this one runs on 17. Outside `package.json` because it adds over 500 packages. |
| 2026-12-31 | ID card front and back side by side, folded | An ordinary printer is enough; two-sided printing shifts by a few millimetres. |
| 2026-12-31 | PDF through the browser's Save as PDF | Correct Bangla letters, sharp text, exact size and no extra library. |
| 2026-12-31 | One fee account per student, not one per session (changes the plan) | Old dues stay visible after moving up a class, and one record gives the whole balance. |
| 2026-12-31 | No stored monthly totals yet (changes the plan) | Totals are added up from the receipts of the chosen dates, so they cannot disagree with them. Phase 5 may add summaries if the dashboard reads too much. |
| 2026-12-31 | Receipt numbers go up by exactly one, checked by the database | A missing number would look like a removed receipt. |
| 2026-12-31 | Only admins give discounts | It lowers what is owed, like cancelling. |
| 2026-12-31 | Deleting a fee also clears its unpaid dues; turning it off keeps them | Delete is for a fee added by mistake. Money already paid and its receipt always stay. |
| 2026-12-31 | Fund balances are added up by the database when asked, never stored | They cannot disagree with the receipts, and one question costs about one read for each 1,000 entries. |
| 2026-12-31 | All fees belong to one fund, chosen in Settings | One choice for the admin, instead of one on every payment. |
| 2026-12-31 | An expense above the fund's balance gives a warning, not a refusal | Bills are often written down before the income that paid them. |
| 2026-12-31 | Opening balances are not counted as income in reports | They would make the first year's surplus look far too large. |
| 2026-12-31 | A receipt prints two copies on one A4 page | One for the guardian, one for the office, on an ordinary printer. |
| 2026-12-31 | QR code holds only the student number, made with `uqr` | A lost card's code gives nothing away. Small, MIT, no dependencies. |
| 2026-12-31 | A notice is numbered when published, not when written | Drafts that are never used leave no gap in the numbers. |
| 2026-12-31 | Hijri date is calculated, with a one-day correction on the notice | Bangladesh follows its own moon sighting, which no calculation can know. |
| 2026-12-31 | The stored signature is not printed on a notice | The signer signs the paper by hand, so a notice cannot be issued in their name by a click. |
| 2026-12-31 | The dashboard adds up real records and keeps past months on the computer | No stored totals that could disagree with the receipts, and few reads a day. |
| 2026-12-31 | The form asks from which month a new fee counts; earlier months are never charged again | Someone who moves in during March must not owe boarding for January. The old class is kept on the student (`earlier`). |
| 2026-12-31 | The demo video is filmed by a script from the in-app demo | Nothing real can appear in it, and it can be filmed again after a change. |
