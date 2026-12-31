# Madrasa Management

A Bangla-first web app for madrasas: students, ID cards, notices, fees, donations, income and expenses.
Free to run on GitHub Pages and Firebase's free plan.

**Open the site: https://enamulhaque028.github.io/madrasa-os/**

Click **নমুনা দেখুন** (View the demo) to try it without an account. Everything in the demo is invented and nothing is
saved. Signing in with Google is only for approved staff.

## What works now

- **Students:** records, photo, documents, search and filters, in Bangla and English
- **Excel:** add many students from a sheet, with mistakes shown first; download the list
- **ID cards:** front and back with photo and QR code; one card or a whole class on A4, printed or saved as PDF
- **Fees:** rates by class, monthly fees added by themselves, discounts, full, part and advance payments, numbered receipts,
  payment slips, dues and receipt lists for paper and Excel, cancelling with a reason, balance check
- **Donations, income and expenses:** donor list and statements, numbered receipts and vouchers, a balance for every fund,
  reports by date for paper and Excel
- **Notices:** draft, publish with a number, archive; printed on the madrasa's letterhead with English, Bangla and Hijri dates
- **Dashboard:** today's and this month's income, dues, six months of income and expenses, fund balances, latest receipts and notices
- **New session:** move a class up together, with new rolls
- **Settings:** madrasa details, logo, signature, sessions, classes, funds, expense heads, staff and their roles
- **Safety:** deleted records go to a Trash and can be restored; every change is logged
- Computer, tablet and phone; light and dark

Next: backup to Google Drive. Progress is in the [task list](docs/TASKS.md).

## Run it on your computer

Needs Node.js 22 or newer.

```bash
npm install
npm run dev
```

## Documents

- [Plan](docs/PLAN.md) · [Task list](docs/TASKS.md) · [Setup](docs/SETUP.md) · [Architecture](docs/ARCHITECTURE.md) · [Decisions](docs/DECISIONS.md)
- AI agents: start with [AGENTS.md](AGENTS.md)
