# Task list

Last updated: 2026-12-31. Scope and reasons are in [PLAN.md](PLAN.md).

✅ Done and tested · 🔄 In progress · ⏳ Waiting for the owner · ⬜ Not started

| Phase | Status | Done |
|---|---|---|
| 1. Foundation | ✅ Online, with the live database | 15 of 15 |
| 2. Students and ID cards | ⏳ Built and tested; waiting for the owner's review | 8 of 9 |
| 3. Fees | ⏳ Built and tested; waiting for the owner's review and real fee rates | 8 of 9 |
| 4. Donations, income and expenses | ⏳ Built and tested; waiting for the owner's review | 7 of 8 |
| 5. Notices and dashboard | ⏳ Built and tested; waiting for the owner's review | 3 of 4 |
| 6. Backup and launch | 🔄 The user guide and demo video came first; the rest waits for the owner's word | 1 of 8 |

## Before delivery: replace the temporary parts

Owner's decision, 2026-12-30: build with a temporary account and realistic sample data, so clients can see
the finished product. **Agents: when the product is ready to deliver, remind the owner of every open item here.**

| No. | Temporary now | Replace with | Status |
|---|---|---|---|
| D1 | Firebase runs on the developer's own Google account | The madrasa's own Gmail as owner of the same Firebase project (steps below); change the first admin and the contact email | ⬜ |
| D2 | Sample name, logo, address and signature on ID cards and receipts | The madrasa's real details | ⬜ |
| D3 | Sample classes, sessions, fee rates, funds and staff | The real set-up | ⬜ |
| D4 | Our own ID card, receipt and notice designs | Designs matched to the madrasa's current papers, if wanted | ⬜ |
| D5 | Sample students, donors and payments | Removed before real data is entered | ⬜ |

**D1, how ownership moves** (owner's decision, 2026-12-31): the madrasa's staff are not technical, so they do not create a project.

1. The madrasa gives only its Gmail address, never the password.
2. The owner opens Firebase → Project settings → Users and permissions and adds that Gmail as **Owner**.
3. The madrasa's responsible person signs in to that Gmail and accepts the invitation.
4. Check that the new owner can open the project, that it is still on the free Spark plan and that no billing account is linked.
5. Change the first admin and the contact email. Then the developer's access is lowered or removed, as the madrasa wishes.

## Phase 1: Foundation

| No. | Task | Status |
|---|---|---|
| 1.1 | Project set-up and design system (light, dark, phone, computer) | ✅ |
| 1.2 | Bangla and English | ✅ |
| 1.3 | Roles and staff list | ✅ |
| 1.4 | Database rules, with tests | ✅ |
| 1.5 | Settings: madrasa details, sessions, classes, funds, expense categories | ✅ |
| 1.6 | Activity log | ✅ |
| 1.7 | Demo with sample dashboard, students and fee screens | ✅ |
| 1.8 | Automatic tests: rules, calculations, browser | ✅ |
| 1.9 | Project documents | ✅ |
| 1.10 | First commit | ✅ |
| 1.11 | Push to GitHub | ✅ |
| 1.12 | Create the Firebase project and first admin | ✅ |
| 1.13 | Test real Google sign-in and saving to the live database | ✅ |
| 1.14 | Publish on GitHub Pages: https://enamulhaque028.github.io/madrasa-os/ | ✅ |
| 1.15 | Delete and restore for admins (Trash) | ✅ |

## Phase 2: Students and ID cards

| No. | Task | Status |
|---|---|---|
| 2.1 | Student records and database rules | ✅ |
| 2.2 | Add and edit a student, with guardian and consent; admin delete and restore | ✅ |
| 2.3 | Photo and document upload, compressed | ✅ |
| 2.4 | List, search, filters and profile page | ✅ |
| 2.5 | Excel import with error check, and export | ✅ |
| 2.6 | Promote a class to the next session (also: same class again, or finished and leaving) | ✅ |
| 2.7 | ID card design, front and back, with QR code; logo and signature in Settings | ✅ |
| 2.8 | Print and PDF: one card, or a class on A4 | ✅ |
| 2.9 | Tests and documents (done), owner review | ⏳ |

## Phase 3: Fees

| No. | Task | Status |
|---|---|---|
| 3.1 | Fee rates by class and session; delete clears unpaid dues, turn off keeps them | ✅ |
| 3.2 | Discounts and waivers | ✅ |
| 3.3 | Automatic monthly fees; exam, admission and other fees | ✅ |
| 3.4 | Take payment: full, part or advance | ✅ |
| 3.5 | Unique receipt numbers with several staff at once | ✅ |
| 3.6 | Payment slip (all, one class or one student) and receipt: print and PDF | ✅ |
| 3.7 | Dues list and payment history | ✅ |
| 3.8 | Cancel a payment with a reason; balance check tool | ✅ |
| 3.9 | Tests and documents (done), owner review | ⏳ |

## Phase 4: Donations, income and expenses

| No. | Task | Status |
|---|---|---|
| 4.1 | Donor database, with admin delete and restore | ✅ |
| 4.2 | Donations by fund, with receipts | ✅ |
| 4.3 | Other income | ✅ |
| 4.4 | Expenses by fund and category, with vouchers | ✅ |
| 4.5 | Fund balances, with the fund that fees go to | ✅ |
| 4.6 | Reports by date: print, PDF and Excel | ✅ |
| 4.7 | Admin cancels a donation, income or expense with a reason | ✅ |
| 4.8 | Tests and documents (done), owner review | ⏳ |

## Phase 5: Notices and dashboard

| No. | Task | Status |
|---|---|---|
| 5.1 | Write, publish and archive notices; admin delete and restore | ✅ |
| 5.2 | Letterhead with English, Bangla and Hijri dates; print and PDF | ✅ |
| 5.3 | Dashboard with real figures | ✅ |
| 5.4 | Tests and documents (done), owner review | ⏳ |

## Final check of the calculations (2026-12-31)

| Found | Now |
|---|---|
| A student who started living at the madrasa, changed class or came back in the middle of a session was charged the new fee for all earlier months | Earlier months keep their old fee. The form asks from which month the new fee counts |
| A monthly discount larger than the fee became smaller when the fee went up | The whole discount is kept |
| After one failed attempt, new monthly fees were not added until the app was opened again | Tried again after a minute |

`tests/unit/stress.test.ts` keeps checking this: random histories of fees, payments, discounts and cancellations against the
receipts, and thousands of fund entries and amounts. The demo now holds 48 students and six months of money.

## Phase 6: Backup and launch

| No. | Task | Status |
|---|---|---|
| 6.1 | Daily backup to Google Drive; weekly full copy with Excel | ⬜ |
| 6.2 | Restore, tested on an empty database | ⬜ |
| 6.3 | Free-limit usage shown in Settings | ⬜ |
| 6.4 | Install as an app; open without internet | ⬜ |
| 6.5 | Bangla user guide (PDF) and narrated demo video for the client, made by `tools/guide` and `tools/video` | ✅ |
| 6.6 | Check on the madrasa's own computer, phone and printer | ⬜ |
| 6.7 | Security review | ⬜ |
| 6.8 | Enter real data and hand over | ⬜ |
