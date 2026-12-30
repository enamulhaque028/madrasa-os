import { createContext, useContext } from 'react'
import * as f from '@/domain/format'

// Every visible text. Bangla is the source; TypeScript refuses a missing English entry.
const bn = {
  'app.name': 'মাদ্রাসা ম্যানেজমেন্ট', 'app.tagline': 'শিক্ষার্থী, ফি, অনুদান ও নোটিশ, সব এক জায়গায়',
  'nav.dashboard': 'ড্যাশবোর্ড', 'nav.students': 'শিক্ষার্থী', 'nav.idCards': 'আইডি কার্ড', 'nav.notices': 'নোটিশ বোর্ড',
  'nav.fees': 'ফি আদায়', 'nav.donations': 'অনুদান ও আয়', 'nav.donations.short': 'অনুদান', 'nav.expenses': 'ব্যয়', 'nav.reports': 'রিপোর্ট', 'nav.settings': 'সেটিংস',
  'nav.more': 'আরও', 'nav.group.people': 'শিক্ষা ও অফিস', 'nav.group.money': 'আর্থিক', 'nav.group.system': 'সিস্টেম', 'nav.main': 'প্রধান মেনু',
  'auth.google': 'Google দিয়ে সাইন ইন', 'auth.demo': 'নমুনা দেখুন', 'auth.demoHint': 'নমুনার সব তথ্য কাল্পনিক। কিছুই সংরক্ষণ হয় না।',
  'auth.notConfigured': 'সাইন ইন এখনো চালু হয়নি। নমুনা দেখতে পারেন।', 'auth.signOut': 'সাইন আউট', 'auth.staffOnly': 'শুধু অনুমোদিত স্টাফ প্রবেশ করতে পারবেন।',
  'auth.notMember': 'এই অ্যাকাউন্টের অনুমতি নেই', 'auth.notMemberHelp': 'অ্যাডমিনকে বলুন সেটিংস থেকে এই ইমেইলটি স্টাফ তালিকায় যোগ করতে:',
  'auth.other': 'অন্য অ্যাকাউন্ট ব্যবহার করুন', 'auth.failed': 'সাইন ইন হয়নি। আবার চেষ্টা করুন।', 'auth.popup': 'সাইন ইন উইন্ডো খোলেনি। ব্রাউজারে পপ-আপ চালু করুন।',
  'auth.connection': 'সংযোগ করা যায়নি। ইন্টারনেট দেখে আবার চেষ্টা করুন।',
  'role.admin': 'অ্যাডমিন', 'role.accountant': 'হিসাবরক্ষক', 'role.office': 'অফিস', 'role.viewer': 'শুধু দেখা',
  'role.admin.help': 'সব কাজ: স্টাফ, সেটিংস, রসিদ বাতিল', 'role.accountant.help': 'ফি, অনুদান, আয়, ব্যয়', 'role.office.help': 'শিক্ষার্থী, আইডি কার্ড, নোটিশ', 'role.viewer.help': 'কোনো কিছু বদলাতে পারবেন না',
  'ui.save': 'সংরক্ষণ', 'ui.saving': 'সংরক্ষণ হচ্ছে…', 'ui.cancel': 'বাতিল', 'ui.close': 'বন্ধ', 'ui.edit': 'সম্পাদনা', 'ui.add': 'নতুন যোগ', 'ui.retry': 'আবার চেষ্টা', 'ui.loading': 'লোড হচ্ছে…',
  'ui.saved': 'সংরক্ষণ হয়েছে', 'ui.active': 'চালু', 'ui.inactive': 'বন্ধ', 'ui.all': 'সব', 'ui.theme.dark': 'গাঢ় থিম', 'ui.theme.light': 'হালকা থিম', 'ui.lang': 'English',
  'ui.demo': 'নমুনা: তথ্য কাল্পনিক, সংরক্ষণ হয় না', 'ui.offline': 'ইন্টারনেট নেই। আগের দেখা তথ্য দেখা যাবে, কিন্তু কিছু সংরক্ষণ করা যাবে না।',
  'ui.print': 'প্রিন্ট', 'ui.none': 'এখনো কিছু যোগ করা হয়নি', 'ui.skip': 'মূল অংশে যান', 'ui.preview': 'নকশার নমুনা',
  'err.required': 'এটি পূরণ করুন', 'err.tooLong': 'লেখা বেশি বড়', 'err.date': 'তারিখ দিন', 'err.dateOrder': 'শেষের তারিখ শুরুর পরে হতে হবে', 'err.number': '০ থেকে ৯৯৯ এর মধ্যে সংখ্যা দিন',
  'err.email': 'সঠিক ইমেইল দিন', 'err.duplicate': 'এই ইমেইল আগে থেকেই আছে', 'err.offline': 'ইন্টারনেট নেই। সংরক্ষণ হয়নি।', 'err.denied': 'আপনার এই কাজের অনুমতি নেই।', 'err.save': 'সংরক্ষণ হয়নি। আবার চেষ্টা করুন।', 'err.load': 'তথ্য লোড হয়নি।',
  'err.crash': 'একটি সমস্যা হয়েছে', 'err.reload': 'পাতাটি আবার খুলুন',
  'set.intro': 'মাদ্রাসার তথ্য, শ্রেণি, ফান্ড ও স্টাফ', 'set.profile': 'মাদ্রাসার তথ্য', 'set.sessions': 'শিক্ষাবর্ষ', 'set.classes': 'শ্রেণি ও বিভাগ', 'set.funds': 'ফান্ড', 'set.expenseCategories': 'ব্যয়ের খাত', 'set.members': 'স্টাফ ও অনুমতি', 'set.audit': 'কার্যক্রমের লগ',
  'set.profile.help': 'রসিদ, আইডি কার্ড ও নোটিশে এই তথ্য ছাপা হবে।', 'set.sessions.help': 'শিক্ষাবর্ষ যেকোনো মাসে শুরু ও শেষ হতে পারে, যেমন শাওয়াল থেকে শাবান।', 'set.classes.help': 'ক্রম অনুযায়ী তালিকায় দেখাবে।',
  'set.funds.help': 'প্রতিটি অনুদান ও ব্যয় একটি ফান্ডে জমা হয়। যাকাতের মতো নির্দিষ্ট ফান্ডের টাকা আলাদা থাকে।', 'set.expenseCategories.help': 'ব্যয় লেখার সময় খাত বেছে নিতে হবে।', 'set.members.help': 'শুধু এই তালিকার Google অ্যাকাউন্ট প্রবেশ করতে পারে। নিজের অনুমতি নিজে বদলানো যায় না।', 'set.audit.help': 'কে, কখন, কী বদলেছেন। এই লগ মোছা বা বদলানো যায় না।',
  'set.adminOnly': 'শুধু অ্যাডমিন বদলাতে পারেন।', 'set.audit.empty': 'এখনো কোনো পরিবর্তন হয়নি', 'set.you': 'আপনি', 'audit.create': 'যোগ', 'audit.update': 'বদল', 'audit.delete': 'ডিলিট', 'audit.restore': 'ফেরত',
  'ui.delete': 'ডিলিট', 'err.inTrash': 'এই ইমেইল ট্র্যাশে আছে। সেখান থেকে ফেরত আনুন।',
  'set.trash': 'ট্র্যাশ', 'set.trash.help': 'ডিলিট করা তথ্য এখানে থাকে, যেকোনো সময় ফেরত আনা যায়।',
  'trash.ask': 'ডিলিট করবেন?', 'trash.askHelp': 'এটি ট্র্যাশে যাবে। পরে ফেরত আনা যাবে।', 'trash.askMember': 'তিনি সঙ্গে সঙ্গে প্রবেশের অনুমতি হারাবেন। পরে ট্র্যাশ থেকে ফেরত আনা যাবে।',
  'trash.done': 'ট্র্যাশে রাখা হয়েছে', 'trash.restore': 'ফেরত আনুন', 'trash.restored': 'ফেরত আনা হয়েছে', 'trash.empty': 'ট্র্যাশ খালি',
  'f.nameBn': 'নাম (বাংলা)', 'f.nameEn': 'নাম (ইংরেজি)', 'f.addressBn': 'ঠিকানা', 'f.phone': 'ফোন', 'f.email': 'ইমেইল', 'f.established': 'প্রতিষ্ঠার সাল', 'f.registrationNo': 'রেজিস্ট্রেশন নম্বর',
  'f.name': 'নাম', 'f.startsOn': 'শুরু', 'f.endsOn': 'শেষ', 'f.department': 'বিভাগ', 'f.order': 'ক্রম', 'f.restricted': 'শুধু নির্দিষ্ট কাজে খরচ করা যাবে', 'f.restricted.tag': 'নির্দিষ্ট খাত', 'f.active': 'চালু আছে', 'f.role': 'দায়িত্ব', 'f.googleEmail': 'Google ইমেইল',
  'dash.hello': 'আসসালামু আলাইকুম', 'dash.students': 'মোট শিক্ষার্থী', 'dash.today': 'আজকের আদায়', 'dash.month': 'এ মাসের আদায়', 'dash.due': 'মোট বকেয়া', 'dash.dueFrom': 'জনের কাছে', 'dash.receipts': 'টি রসিদ', 'dash.new': 'জন নতুন এ মাসে', 'dash.ofExpected': 'লক্ষ্যের {p}%',
  'dash.chart': 'আয় ও ব্যয়', 'dash.chartSub': 'গত ৬ মাস, হাজার টাকায়', 'dash.income': 'আয়', 'dash.expense': 'ব্যয়', 'dash.table': 'টেবিলে দেখুন', 'dash.asChart': 'চার্টে দেখুন', 'dash.monthCol': 'মাস',
  'dash.funds': 'ফান্ডের স্থিতি', 'dash.recent': 'সাম্প্রতিক রসিদ', 'dash.takeFee': 'ফি নিন', 'dash.setup': 'শুরু করার ধাপ', 'dash.setupHelp': 'এগুলো পূরণ করলে শিক্ষার্থী ও ফি যোগ করার প্রস্তুতি শেষ।',
  'stu.search': 'নাম, আইডি বা ফোন দিয়ে খুঁজুন', 'stu.class': 'শ্রেণি', 'stu.roll': 'রোল', 'stu.id': 'আইডি', 'stu.guardian': 'অভিভাবক', 'stu.due': 'বকেয়া', 'stu.noDue': 'পরিশোধিত', 'stu.found': 'জন শিক্ষার্থী', 'stu.none': 'কোনো শিক্ষার্থী পাওয়া যায়নি', 'stu.noneHelp': 'বানান বা শ্রেণি বদলে দেখুন।', 'stu.residential': 'আবাসিক', 'stu.day': 'অনাবাসিক', 'stu.type': 'ধরন',
  'fee.pick': 'শিক্ষার্থী', 'fee.months': 'কোন কোন ফি নিচ্ছেন?', 'fee.method': 'মাধ্যম', 'fee.cash': 'নগদ', 'fee.bkash': 'বিকাশ', 'fee.bank': 'ব্যাংক', 'fee.total': 'মোট', 'fee.receipt': 'রসিদ দেখুন', 'fee.none': 'অন্তত একটি ফি বেছে নিন', 'fee.clear': 'এই শিক্ষার্থীর কোনো বকেয়া নেই।',
  'fee.receiptTitle': 'টাকা প্রাপ্তির রসিদ', 'fee.receiptNo': 'রসিদ নং', 'fee.date': 'তারিখ', 'fee.sample': 'নমুনা রসিদ, বৈধ নয়', 'fee.signature': 'আদায়কারীর স্বাক্ষর', 'fee.item': 'বিবরণ', 'fee.amount': 'টাকা',
  'soon.title': 'এই অংশটি এখনো তৈরি হয়নি', 'soon.help': 'এটি পরিকল্পনার ধাপে তৈরি হবে:', 'soon.phase': 'ধাপ',
}
export type Key = keyof typeof bn

const en: Record<Key, string> = {
  'app.name': 'Madrasa Management', 'app.tagline': 'Students, fees, donations and notices in one place',
  'nav.dashboard': 'Dashboard', 'nav.students': 'Students', 'nav.idCards': 'ID cards', 'nav.notices': 'Notice board',
  'nav.fees': 'Collect fees', 'nav.donations': 'Donations & income', 'nav.donations.short': 'Donations', 'nav.expenses': 'Expenses', 'nav.reports': 'Reports', 'nav.settings': 'Settings',
  'nav.more': 'More', 'nav.group.people': 'Office', 'nav.group.money': 'Money', 'nav.group.system': 'System', 'nav.main': 'Main menu',
  'auth.google': 'Sign in with Google', 'auth.demo': 'View the demo', 'auth.demoHint': 'Everything in the demo is invented. Nothing is saved.',
  'auth.notConfigured': 'Sign-in is not set up yet. You can view the demo.', 'auth.signOut': 'Sign out', 'auth.staffOnly': 'Only approved staff can enter.',
  'auth.notMember': 'This account does not have access', 'auth.notMemberHelp': 'Ask an admin to add this email to the staff list in Settings:',
  'auth.other': 'Use another account', 'auth.failed': 'Sign-in did not finish. Try again.', 'auth.popup': 'The sign-in window could not open. Allow pop-ups in your browser.',
  'auth.connection': 'Could not connect. Check the internet and try again.',
  'role.admin': 'Admin', 'role.accountant': 'Accountant', 'role.office': 'Office', 'role.viewer': 'View only',
  'role.admin.help': 'Everything: staff, settings, cancelling receipts', 'role.accountant.help': 'Fees, donations, income, expenses', 'role.office.help': 'Students, ID cards, notices', 'role.viewer.help': 'Cannot change anything',
  'ui.save': 'Save', 'ui.saving': 'Saving…', 'ui.cancel': 'Cancel', 'ui.close': 'Close', 'ui.edit': 'Edit', 'ui.add': 'Add new', 'ui.retry': 'Try again', 'ui.loading': 'Loading…',
  'ui.saved': 'Saved', 'ui.active': 'Active', 'ui.inactive': 'Off', 'ui.all': 'All', 'ui.theme.dark': 'Dark theme', 'ui.theme.light': 'Light theme', 'ui.lang': 'বাংলা',
  'ui.demo': 'Demo: invented data, nothing is saved', 'ui.offline': 'No internet. Data you have already opened can be viewed, but nothing can be saved.',
  'ui.print': 'Print', 'ui.none': 'Nothing added yet', 'ui.skip': 'Skip to main content', 'ui.preview': 'Design preview',
  'err.required': 'Fill this in', 'err.tooLong': 'This is too long', 'err.date': 'Enter a date', 'err.dateOrder': 'The end must be after the start', 'err.number': 'Enter a number from 0 to 999',
  'err.email': 'Enter a valid email', 'err.duplicate': 'This email is already on the list', 'err.offline': 'No internet. It was not saved.', 'err.denied': 'You do not have permission to do this.', 'err.save': 'It was not saved. Try again.', 'err.load': 'The data did not load.',
  'err.crash': 'Something went wrong', 'err.reload': 'Reload the page',
  'set.intro': 'Madrasa details, classes, funds and staff', 'set.profile': 'Madrasa details', 'set.sessions': 'Sessions', 'set.classes': 'Classes', 'set.funds': 'Funds', 'set.expenseCategories': 'Expense categories', 'set.members': 'Staff & access', 'set.audit': 'Activity log',
  'set.profile.help': 'Printed on receipts, ID cards and notices.', 'set.sessions.help': 'A session can start and end in any month, such as Shawwal to Shaban.', 'set.classes.help': 'Lists follow the order number.',
  'set.funds.help': 'Every donation and expense belongs to a fund. Restricted money, such as Zakat, stays separate.', 'set.expenseCategories.help': 'Each expense is recorded under one of these.', 'set.members.help': 'Only Google accounts on this list can enter. You cannot change your own access.', 'set.audit.help': 'Who changed what, and when. This log cannot be edited or deleted.',
  'set.adminOnly': 'Only an admin can change this.', 'set.audit.empty': 'No changes yet', 'set.you': 'You', 'audit.create': 'Added', 'audit.update': 'Changed', 'audit.delete': 'Deleted', 'audit.restore': 'Restored',
  'ui.delete': 'Delete', 'err.inTrash': 'This email is in the Trash. Restore it from there.',
  'set.trash': 'Trash', 'set.trash.help': 'Deleted records stay here and can be restored at any time.',
  'trash.ask': 'Delete this?', 'trash.askHelp': 'It goes to the Trash. You can restore it later.', 'trash.askMember': 'They lose access immediately. You can restore them from the Trash later.',
  'trash.done': 'Moved to Trash', 'trash.restore': 'Restore', 'trash.restored': 'Restored', 'trash.empty': 'The Trash is empty',
  'f.nameBn': 'Name (Bangla)', 'f.nameEn': 'Name (English)', 'f.addressBn': 'Address', 'f.phone': 'Phone', 'f.email': 'Email', 'f.established': 'Year established', 'f.registrationNo': 'Registration number',
  'f.name': 'Name', 'f.startsOn': 'Starts', 'f.endsOn': 'Ends', 'f.department': 'Department', 'f.order': 'Order', 'f.restricted': 'May only be spent on its own purpose', 'f.restricted.tag': 'Restricted', 'f.active': 'In use', 'f.role': 'Role', 'f.googleEmail': 'Google email',
  'dash.hello': 'Assalamu alaikum', 'dash.students': 'Students', 'dash.today': 'Collected today', 'dash.month': 'Collected this month', 'dash.due': 'Total due', 'dash.dueFrom': 'students owe', 'dash.receipts': 'receipts', 'dash.new': 'new this month', 'dash.ofExpected': '{p}% of expected',
  'dash.chart': 'Income and expenses', 'dash.chartSub': 'Last 6 months, thousand taka', 'dash.income': 'Income', 'dash.expense': 'Expenses', 'dash.table': 'Show as table', 'dash.asChart': 'Show as chart', 'dash.monthCol': 'Month',
  'dash.funds': 'Fund balances', 'dash.recent': 'Recent receipts', 'dash.takeFee': 'Collect fee', 'dash.setup': 'Getting started', 'dash.setupHelp': 'Complete these to be ready for students and fees.',
  'stu.search': 'Search by name, ID or phone', 'stu.class': 'Class', 'stu.roll': 'Roll', 'stu.id': 'ID', 'stu.guardian': 'Guardian', 'stu.due': 'Due', 'stu.noDue': 'Paid up', 'stu.found': 'students', 'stu.none': 'No students found', 'stu.noneHelp': 'Try another spelling or class.', 'stu.residential': 'Residential', 'stu.day': 'Day student', 'stu.type': 'Type',
  'fee.pick': 'Student', 'fee.months': 'Which fees are being paid?', 'fee.method': 'Method', 'fee.cash': 'Cash', 'fee.bkash': 'bKash', 'fee.bank': 'Bank', 'fee.total': 'Total', 'fee.receipt': 'View receipt', 'fee.none': 'Choose at least one fee', 'fee.clear': 'This student has nothing due.',
  'fee.receiptTitle': 'Payment receipt', 'fee.receiptNo': 'Receipt no.', 'fee.date': 'Date', 'fee.sample': 'Sample receipt, not valid', 'fee.signature': 'Received by', 'fee.item': 'Description', 'fee.amount': 'Taka',
  'soon.title': 'This part is not built yet', 'soon.help': 'It is planned for:', 'soon.phase': 'Phase',
}

export const dictionaries = { bn, en }
export const isKey = (k: string): k is Key => k in bn

export type Ui = {
  lang: f.Lang
  setLang: (l: f.Lang) => void
  theme: 'light' | 'dark'
  setTheme: (t: 'light' | 'dark') => void
}
export const UiContext = createContext<Ui | null>(null)

export function useUi() {
  const ui = useContext(UiContext)
  if (!ui) throw new Error('UiContext missing')
  const { lang } = ui
  return {
    ...ui,
    t: (k: Key) => dictionaries[lang][k],
    n: (v: number) => f.count(v, lang),
    d: (v: string | number) => f.digits(v, lang),
    taka: (v: number) => f.taka(v, lang),
    date: (iso: string) => f.dateText(iso, lang),
  }
}
