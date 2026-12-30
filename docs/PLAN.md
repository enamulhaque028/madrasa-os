# Madrasa Management Web App: plan

Status: **approved 2026-12-30** with Firestore, Drive backup and expenses by fund. Progress, task by task, is in [TASKS.md](TASKS.md).

## 1. The main decision: where the data lives

**Recommendation:** publish the site on GitHub Pages as you planned. Keep the live data in a free
Firebase database (Cloud Firestore) owned by the madrasa's Google account, and save backups to that
account's Google Drive.

This changes your original idea in one way: Drive becomes the backup, not the live database.

| | Drive file (as in the ERP) | Google Sheets | Apps Script + Sheets | **Firestore + Drive backup** |
|---|---|---|---|---|
| Cost | Free | Free | Free | Free, no card needed |
| Several staff at once | No: whole-file conflicts | Weak | Yes, with a lock | **Yes** |
| Roles enforced outside the browser | No | No | Yes, own code | **Yes, database rules** |
| Unique receipt numbers | Not across computers | Not guaranteed | Yes | **Yes, transactions** |
| Staying signed in | Renew about hourly | Renew about hourly | Own login needed | **Yes** |
| Works when offline | Yes | No | No | View only for money (section 5) |

Why not copy the ERP design: it was made for one computer at a time. If two computers change the data,
the user must choose which whole copy to keep. In a madrasa, that could discard fee receipts another
person had just recorded.

### Free limits and what they mean here

| Limit | Effect | How the design handles it |
|---|---|---|
| Firestore: 1 GiB, 50,000 reads and 20,000 writes a day | Enough for roughly 1,000 students (estimate) | One fee-account record per student per session; fetch only changed records; usage shown in Settings |
| Going over a daily limit | The database stops until the reset, around midnight Pacific (early afternoon in Bangladesh). With no card on file, there is no bill | Clear message; saved data stays viewable |
| Firebase file storage needs a paid plan | Not used | Photos (about 40 KB) and scans (about 150 KB) are compressed and stored in the database |
| Firestore's own backups need billing | Not used | The app writes its own backups to Drive |
| Free GitHub Pages needs a public repository | The **code** is public | No student data, names or secrets ever go in the repository |
| GitHub Pages is not for commercial SaaS or e-commerce | An internal madrasa tool should be fine | The same build can move to Firebase Hosting |

## 2. What will be built

Everything in the message, plus what those features need to work.

| Module | Contents |
|---|---|
| **Dashboard** | Student count, today's and this month's collection, dues, donations, recent notices |
| **Students** | Profile, guardian, photo, documents, department/class, roll, residential or not, status; search in Bangla or English; filters; Excel import and export; promotion to the next session |
| **ID cards** | Made from the profile; standard card size, front and back, QR code holding only the student ID; one card, or a whole class on A4 with cut marks |
| **Notices** | Write, save as draft, publish, archive; madrasa letterhead; reference number; English, Bangla and Hijri dates |
| **Fees** | Fee rates by class and session; monthly, exam, admission and other fees; discounts and waivers; part and advance payments; dues list; payment history; payment slip and receipt |
| **Donors and income** | Donor database, donation receipts, other income, funds (General, Zakat, Sadaqah, Lillah Boarding, Construction; editable) |
| **Expenses** | Expenses by fund and category, vouchers, money left in each fund |
| **Reports** | Income, donations and expenses by date range, collection by day/class/staff, dues, donor statement |
| **Print and download** | The same Print, PDF and (for tables) Excel buttons in every module |
| **Settings** | Madrasa name, logo, signature; classes; sessions; fee rates; staff and roles; backup and restore; activity log |

Two madrasa-specific choices:

- **Sessions have their own start and end dates.** Many madrasas run Shawwal to Shaban, not January to December.
- **Every donation belongs to a fund.** This keeps Zakat money separate from general money in every report.

### Not included unless you ask

- Attendance, exam results, Hifz progress, teacher salary, a guardian login.
- SMS and online bKash/Nagad payment: these normally cost money. Staff can still record a bKash
  payment and its transaction number.

## 3. Look and feel

- Bangla first, with an English switch. Bangla digits on screen and in print.
- Calm, modern style: deep green main colour, warm gold accent, light and dark themes, large clear text.
- Computer: side menu. Phone: bottom menu, with tables turned into cards.
- Common jobs in few steps. For fees: find student → tick the months → take payment → print receipt.
- Clear empty, loading and error states; keyboard use; readable contrast.

You will see the main screens with sample data at the end of Phase 1, before the rest is built.

## 4. Technology

- **App:** React, TypeScript (strict) and Vite. Tailwind CSS 3, because version 4 drops Chrome 109,
  the last Chrome for Windows 7.
- **Forms and checks:** one Zod schema per record type, used by forms, import and restore.
- **Routing:** `#/` addresses, because GitHub Pages cannot redirect unknown paths.
- **Sign-in:** Firebase Google sign-in in a pop-up. The redirect method has problems in current browsers on this kind of hosting.
- **PDF:** the browser draws the page, which is then placed in the PDF. I tested this with Bangla
  conjuncts (ক্ষ, জ্ঞ, ন্ত্র, ষ্ণ, স্ত্রী) and they came out correctly. The text in these PDFs cannot be selected.
  Long reports use Print → Save as PDF, or Excel.
- **Publishing:** GitHub Actions runs the checks, then publishes to GitHub Pages.

```
src/
  domain/     pure rules: fees, funds, numbering, dates (no screen or database code)
  data/       the only code that talks to Firestore or Drive
  features/   students, id-cards, notices, fees, donations, reports, settings
  ui/         shared components, theme, Bangla and English text
  print/      receipt, slip, ID card, notice and report templates
firestore.rules
tests/
docs/
```

## 5. Data integrity

| Record | Purpose |
|---|---|
| `students`, `studentPhotos`, `studentFiles` | Profile, with photos and scans kept apart so lists load fast |
| `sessions`, `classes`, `feePlans` | Set-up |
| `feeAccounts/{session_student}` | One student's charges, payments applied and balance for one session |
| `payments`, `donors`, `donations`, `otherIncome` | Money received |
| `expenses` | Money spent, always from one fund |
| `notices` | Drafts and published notices |
| `counters`, `monthlyTotals` | Next receipt numbers and report totals |
| `members`, `auditLog`, `settings` | Staff roles, who did what, madrasa details |

Rules:

1. **Money records are never edited or deleted.** A mistake is cancelled with a reason and entered again. Both stay visible. Only an admin can cancel.
   Other records can be deleted by an admin, which moves them to a Trash they can be restored from.
2. **A payment saves completely or not at all.** Receipt number, payment, student balance, monthly total and log entry go in one transaction.
3. **No double charging.** Each charge has a fixed key, such as `2027-01 monthly`, so running the monthly fees twice adds nothing.
4. **Old receipts never change.** The name, class and amounts are stored on the receipt.
5. **Amounts are whole taka**, never decimals.
6. **Recording money needs internet**, because a unique receipt number cannot be guaranteed offline. Records already loaded stay viewable.
7. **A check tool** recalculates every balance from the payments and reports any difference.

"Automatic" monthly fees: free hosting has no server that wakes up by itself. The month's fees are created
the first time an authorised staff member opens the app that month.

## 6. Security and privacy

| Role | Can do |
|---|---|
| Admin | Everything, including staff, settings, cancelling receipts and restore |
| Accountant | Fees, donations, income, expenses, reports |
| Office | Students, ID cards, notices |
| Viewer | Read only |

- Only Google accounts on the staff list can open any data. The database checks this, not just the screen.
- No passwords are stored.
- Drive permission is limited to files this app creates (`drive.file`).
- The activity log can be added to but not changed.
- Bangladesh's Personal Data Protection Ordinance 2025 reportedly requires a guardian's consent for children's data.
  I will add a consent tick and date to admission. Please have someone check the current law.

**Backup:** once a day, when an admin uses the app, changed records are saved to the madrasa's Drive. A full
copy is saved weekly as a restore file and as Excel. Google may ask the admin for one click. Settings shows
the last backup date and warns when it is old.

## 7. Phases

Each phase ends with a working app for you to try.

| Phase | Result | Finished when |
|---|---|---|
| **1. Foundation** | Design, sign-in, roles, database rules, settings, sample data, docs | Someone not on the staff list is refused by the database |
| **2. Students and ID cards** | Student database, import, photos, cards | A class of cards prints at the correct size |
| **3. Fees** | Fee rates, charges, payments, slips, receipts, dues | Two people taking payments together get different receipt numbers and correct balances |
| **4. Donations, income and expenses** | Donors, funds, receipts, expense vouchers, date reports | Report totals equal the receipts, and each fund balance equals income minus expenses |
| **5. Notices and dashboard** | Notice board, letterhead, dashboard | A notice prints correctly on A4 |
| **6. Backup and launch** | Drive backup, restore, installable app, user guide | A backup restored into an empty database matches the original |

Tests: fee and fund rules, database rules, and full browser journeys on computer and phone sizes. Development
uses a local copy of the database, so tests never touch real data.

## 8. Documentation

| File | For |
|---|---|
| `AGENTS.md` (`CLAUDE.md` points to it) | Any AI agent: rules, commands, current status |
| `docs/ARCHITECTURE.md` | Developers: structure, data model, how to add a module |
| `docs/DECISIONS.md` | Why each major choice was made |
| `docs/SETUP.md` | Creating the Firebase project and publishing, step by step |
| `docs/USER_GUIDE_BN.md` | Staff, in Bangla |
| `docs/QA_CHECKLIST.md` | Manual checks, including a real printer |

## 9. What I need from you

**Before launch:**

- The Google account that will own the data. Best is one belonging to the madrasa, not one person.
- Madrasa name in Bangla and English, address, phone, logo, and signature for cards.
- Classes and departments, fee rates, session dates, and roughly how many students and staff users.
- Photos of the current receipt book, ID card and a notice, so the new ones feel familiar.

You will create the Firebase project yourself with `docs/SETUP.md`. I will ask before every commit, push and
publish, and commits will carry only your name.

## Sources

- [Firestore free limits](https://firebase.google.com/docs/firestore/quotas)
- [Firestore transactions fail offline](https://firebase.google.com/docs/firestore/manage-data/transactions)
- [Firebase storage needs the paid plan](https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024)
- [Firebase sign-in: redirect and pop-up](https://firebase.google.com/docs/auth/web/redirect-best-practices)
- [Google browser access tokens](https://developers.google.com/identity/oauth2/web/guides/use-token-model)
- [Drive permission scopes](https://developers.google.com/workspace/drive/api/guides/api-specific-auth)
- [Google Sheets limits](https://developers.google.com/workspace/sheets/api/limits)
- [Apps Script limits](https://developers.google.com/apps-script/guides/services/quotas)
- [GitHub Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)
- [GitHub Pages and public repositories](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages)
- [Data Protection Ordinance summary, The Daily Star](https://www.thedailystar.net/tech-startup/news/bangladeshs-personal-data-protection-ordinance-2025-key-takeaways-4015401)
- [Reference ERP](https://github.com/enamulhaque028/oneplus_fashion_erp)
