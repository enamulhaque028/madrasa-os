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
| 2026-12-31 | QR code holds only the student number, made with `uqr` | A lost card's code gives nothing away. Small, MIT, no dependencies. |
