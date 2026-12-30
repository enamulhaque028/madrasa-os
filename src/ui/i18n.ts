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
  'err.phone': '০১ দিয়ে শুরু ১১ সংখ্যার মোবাইল নম্বর দিন', 'err.pick': 'একটি বেছে নিন', 'err.roll': '১ থেকে ৯৯৯ এর মধ্যে সংখ্যা দিন', 'err.rollTaken': 'এই শ্রেণিতে এই রোল অন্য শিক্ষার্থীর আছে',
  'err.changed': 'এইমাত্র অন্য কেউ এটি বদলেছেন। ফিরে গিয়ে আবার খুলুন।', 'err.image': 'ছবিটি খোলা যায়নি। JPG বা PNG ছবি দিন।', 'err.fileType': 'ছবি অথবা PDF দিন।', 'err.fileSize': 'PDF ফাইলটি বেশি বড়। সর্বোচ্চ ৭০০ KB।',
  'set.students': 'শিক্ষার্থী', 'set.studentFiles': 'শিক্ষার্থীর কাগজপত্র', 'set.inUse': 'এখানে শিক্ষার্থী আছে। আগে তাদের সরিয়ে নিন, তারপর ডিলিট করুন।',
  'pro.title': 'পরের শ্রেণিতে তোলা', 'pro.help': 'টিক দেওয়া শিক্ষার্থীরা নতুন শ্রেণি ও রোল পাবে। টিক না দিলে কিছু বদলাবে না।', 'pro.from': 'এই শ্রেণি থেকে', 'pro.to': 'এই শ্রেণিতে', 'pro.toSession': 'নতুন শিক্ষাবর্ষ', 'pro.again': 'আবার একই শ্রেণি', 'pro.leave': 'পড়া শেষ, মাদ্রাসা ছেড়ে যাবে', 'pro.same': 'এরা এখনই এই শ্রেণি ও শিক্ষাবর্ষে আছে',
  'pro.noSession': 'আগে নতুন শিক্ষাবর্ষ যোগ করুন:', 'pro.newRoll': 'নতুন রোল', 'pro.rollTwice': 'এই রোল আরেকজনের আছে', 'pro.go': '{n} জনকে তুলুন', 'pro.goLeft': '{n} জনের পড়া শেষ', 'pro.ask': '{n} জনের তথ্য বদলাবে। ঠিক আছে?', 'pro.stay': 'জন আগের মতোই থাকবে।', 'pro.yes': 'হ্যাঁ, করুন', 'pro.done': 'জনকে নতুন শ্রেণিতে তোলা হয়েছে', 'pro.doneLeft': 'জনের পড়া শেষ হিসেবে লেখা হয়েছে',
  'card.count': 'টি কার্ড', 'card.pages': 'পাতা', 'card.print': 'প্রিন্ট বা PDF', 'card.wholeClass': 'পুরো শ্রেণির কার্ড', 'card.noPhoto': 'ছবি নেই', 'card.sample': 'কার্ডের নমুনা', 'card.help': 'প্রিন্টে Scale ১০০% রাখুন। দাগ ধরে কেটে মাঝখানে ভাঁজ করলে সামনে ও পেছনে মিলে যাবে। PDF চাইলে প্রিন্টারের জায়গায় Save as PDF বেছে নিন।', 'card.failed': 'ছবি লোড হয়নি। ইন্টারনেট দেখে আবার চেষ্টা করুন।',
  'card.blood': 'রক্ত', 'card.mobile': 'মোবাইল', 'card.valid': 'মেয়াদ', 'card.principal': 'মুহতামিম', 'card.found': 'কার্ডটি পেলে দয়া করে এই ঠিকানায় ফেরত দিন', 'f.logo': 'লোগো', 'f.signature': 'মুহতামিমের স্বাক্ষর',
  'xl.title': 'এক্সেল', 'xl.add': 'এক্সেল থেকে অনেক শিক্ষার্থী যোগ', 'xl.step1': 'খালি শিটটি নামিয়ে নিন।', 'xl.step2': 'এক্সেলে প্রতি সারিতে একজন শিক্ষার্থীর তথ্য লিখে সংরক্ষণ করুন। * চিহ্নের ঘরগুলো অবশ্যই পূরণ করবেন।', 'xl.step3': 'ফাইলটি এখানে দিন। যোগ করার আগে সব দেখে নিতে পারবেন।',
  'xl.empty': 'খালি শিট', 'xl.emptyName': 'শিক্ষার্থী যোগের শিট', 'xl.lists': 'তালিকা', 'xl.choose': 'ফাইল বেছে নিন', 'xl.other': 'অন্য ফাইল দিন', 'xl.save': 'এক্সেলে তালিকা ডাউনলোড',
  'xl.hint.roll': 'খালি রাখলে পরের রোল বসবে।', 'xl.hint.admitted': 'দিন/মাস/বছর। খালি রাখলে আজকের তারিখ বসবে।', 'xl.hint.date': 'দিন/মাস/বছর, যেমন 05/01/2015',
  'xl.good': 'জনকে যোগ করা যাবে', 'xl.already': 'জন আগে থেকেই আছে, বাদ যাবে', 'xl.bad': 'টি সারিতে ভুল আছে', 'xl.row': 'সারি', 'xl.badHelp': 'এক্সেলে ভুলগুলো ঠিক করে একই ফাইল আবার দিন। যাদের যোগ করা হয়েছে, তারা দ্বিতীয়বার যোগ হবে না।', 'xl.addThem': '{n} জনকে যোগ করুন',
  'xl.stay': 'শেষ না হওয়া পর্যন্ত এই পাতা খোলা রাখুন।', 'xl.added': 'জন শিক্ষার্থী যোগ হয়েছে', 'xl.missing': 'এই কলামগুলো পাওয়া যায়নি:', 'xl.nothing': 'ফাইলে কোনো শিক্ষার্থী নেই।',
  'xl.badDate': 'তারিখ দিন/মাস/বছর হিসেবে লিখুন, যেমন 05/01/2015', 'xl.badBlood': 'A+, B-, O+ এভাবে লিখুন', 'xl.yesNo': 'হ্যাঁ অথবা না লিখুন', 'xl.noClass': 'এই নামে কোনো চালু শ্রেণি সেটিংসে নেই', 'xl.noSession': 'এই নামে কোনো চালু শিক্ষাবর্ষ সেটিংসে নেই',
  'ui.yes': 'হ্যাঁ', 'ui.no': 'না', 'err.excel': 'ফাইলটি পড়া যায়নি। .xlsx ফাইল দিন।', 'err.excelSize': 'ফাইলটি বেশি বড়। কয়েক ভাগে দিন।',
  'stu.new': 'নতুন শিক্ষার্থী', 'stu.edit': 'শিক্ষার্থীর তথ্য সম্পাদনা', 'stu.more': 'আরও দেখুন', 'stu.empty': 'এখনো কোনো শিক্ষার্থী নেই', 'stu.emptyHelp': 'প্রথম শিক্ষার্থী যোগ করে শুরু করুন।', 'stu.setup': 'আগে শিক্ষাবর্ষ ও শ্রেণি যোগ করুন', 'stu.setupHelp': 'সেটিংস থেকে যোগ করা যাবে।', 'stu.missing': 'এই শিক্ষার্থী পাওয়া যায়নি',
  'stu.show': 'দেখান', 'stu.show.now': 'বর্তমান শিক্ষার্থী', 'stu.show.left': 'মাদ্রাসা ছেড়েছে', 'stu.left': 'ছেড়ে গেছে', 'stu.leftNow': 'মাদ্রাসা ছেড়ে গেছে', 'stu.noConsent': 'অভিভাবকের সম্মতি নেই',
  'stu.sec.identity': 'পরিচয়', 'stu.sec.guardian': 'অভিভাবক', 'stu.sec.admission': 'ভর্তি', 'stu.sec.files': 'কাগজপত্র', 'stu.filesHelp': 'যেমন জন্ম নিবন্ধন। শুধু অফিস ও অ্যাডমিন দেখতে পারেন।', 'stu.fileAdd': 'ছবি বা PDF যোগ', 'stu.fileNone': 'কোনো কাগজ যোগ করা হয়নি',
  'stu.photo': 'ছবি', 'stu.photoAdd': 'ছবি দিন', 'stu.photoChange': 'ছবি বদলান', 'stu.photoRemove': 'ছবি সরান', 'ui.back': 'ফিরে যান', 'ui.download': 'ডাউনলোড', 'ui.preparing': 'প্রস্তুত হচ্ছে…',
  'f.birthDate': 'জন্ম তারিখ', 'f.bloodGroup': 'রক্তের গ্রুপ', 'f.fatherName': 'পিতার নাম', 'f.motherName': 'মাতার নাম', 'f.guardianName': 'অভিভাবক, যদি পিতা না হন', 'f.mobile': 'মোবাইল নম্বর', 'f.session': 'শিক্ষাবর্ষ', 'f.admittedOn': 'ভর্তির তারিখ', 'f.residential': 'মাদ্রাসায় থাকে (আবাসিক)', 'f.consent': 'এই তথ্য রাখতে অভিভাবক সম্মতি দিয়েছেন', 'f.consentOn': 'অভিভাবকের সম্মতি', 'f.leftOn': 'ছেড়ে যাওয়ার তারিখ',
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
  'err.phone': 'Enter an 11-digit mobile number starting with 01', 'err.pick': 'Choose one', 'err.roll': 'Enter a number from 1 to 999', 'err.rollTaken': 'Another student in this class has this roll',
  'err.changed': 'Someone else changed this just now. Go back and open it again.', 'err.image': 'This picture could not be opened. Choose a JPG or PNG.', 'err.fileType': 'Choose a picture or a PDF.', 'err.fileSize': 'This PDF is too large. The limit is 700 KB.',
  'set.students': 'Student', 'set.studentFiles': 'Student document', 'set.inUse': 'Students are using this. Move them first, then delete it.',
  'pro.title': 'Move to the next class', 'pro.help': 'Ticked students get the new class and roll. The others are not changed.', 'pro.from': 'From class', 'pro.to': 'To class', 'pro.toSession': 'New session', 'pro.again': 'same class again', 'pro.leave': 'Finished, leaving the madrasa', 'pro.same': 'They are already in this class and session',
  'pro.noSession': 'First add the new session:', 'pro.newRoll': 'New roll', 'pro.rollTwice': 'Another student has this roll', 'pro.go': 'Move {n} students', 'pro.goLeft': 'Mark {n} as finished', 'pro.ask': 'This changes {n} students. Is that right?', 'pro.stay': 'will stay as they are.', 'pro.yes': 'Yes, do it', 'pro.done': 'students moved to the new class', 'pro.doneLeft': 'students marked as finished',
  'card.count': 'cards', 'card.pages': 'pages', 'card.print': 'Print or PDF', 'card.wholeClass': 'Cards for the whole class', 'card.noPhoto': 'No photo', 'card.sample': 'Card preview', 'card.help': 'Print at 100% scale. Cut along the marks and fold in the middle: the front and back then match. For a PDF, choose Save as PDF as the printer.', 'card.failed': 'The photos did not load. Check the internet and try again.',
  'card.blood': 'Blood', 'card.mobile': 'Mobile', 'card.valid': 'Valid until', 'card.principal': 'Principal', 'card.found': 'If found, please return this card to', 'f.logo': 'Logo', 'f.signature': "Principal's signature",
  'xl.title': 'Excel', 'xl.add': 'Add many students from Excel', 'xl.step1': 'Download the empty sheet.', 'xl.step2': 'In Excel, fill in one student per row and save it. Columns marked * must be filled in.', 'xl.step3': 'Choose the file here. You can check everything before it is added.',
  'xl.empty': 'Empty sheet', 'xl.emptyName': 'Add students', 'xl.lists': 'Lists', 'xl.choose': 'Choose the file', 'xl.other': 'Choose another file', 'xl.save': 'Download the list to Excel',
  'xl.hint.roll': 'Leave empty for the next free roll.', 'xl.hint.admitted': 'Day/month/year. Leave empty for today.', 'xl.hint.date': 'Day/month/year, such as 05/01/2015',
  'xl.good': 'can be added', 'xl.already': 'already in the list, will be left out', 'xl.bad': 'rows have mistakes', 'xl.row': 'Row', 'xl.badHelp': 'Correct these in Excel and choose the same file again. Students already added are not added twice.', 'xl.addThem': 'Add {n} students',
  'xl.stay': 'Keep this page open until it finishes.', 'xl.added': 'students added', 'xl.missing': 'These columns were not found:', 'xl.nothing': 'There are no students in this file.',
  'xl.badDate': 'Write the date as day/month/year, such as 05/01/2015', 'xl.badBlood': 'Write it like A+, B- or O+', 'xl.yesNo': 'Write yes or no', 'xl.noClass': 'No class in use has this name in Settings', 'xl.noSession': 'No session in use has this name in Settings',
  'ui.yes': 'Yes', 'ui.no': 'No', 'err.excel': 'This file could not be read. Choose an .xlsx file.', 'err.excelSize': 'This file is too large. Split it into parts.',
  'stu.new': 'New student', 'stu.edit': 'Edit student', 'stu.more': 'Show more', 'stu.empty': 'No students yet', 'stu.emptyHelp': 'Add the first student to begin.', 'stu.setup': 'First add a session and a class', 'stu.setupHelp': 'You can do this in Settings.', 'stu.missing': 'This student was not found',
  'stu.show': 'Show', 'stu.show.now': 'Current students', 'stu.show.left': 'Left the madrasa', 'stu.left': 'Left', 'stu.leftNow': 'Has left the madrasa', 'stu.noConsent': 'No guardian consent',
  'stu.sec.identity': 'Identity', 'stu.sec.guardian': 'Guardian', 'stu.sec.admission': 'Admission', 'stu.sec.files': 'Documents', 'stu.filesHelp': 'Such as a birth certificate. Only the office and admin can see these.', 'stu.fileAdd': 'Add picture or PDF', 'stu.fileNone': 'No documents added',
  'stu.photo': 'Photo', 'stu.photoAdd': 'Add photo', 'stu.photoChange': 'Change photo', 'stu.photoRemove': 'Remove photo', 'ui.back': 'Back', 'ui.download': 'Download', 'ui.preparing': 'Preparing…',
  'f.birthDate': 'Date of birth', 'f.bloodGroup': 'Blood group', 'f.fatherName': "Father's name", 'f.motherName': "Mother's name", 'f.guardianName': 'Guardian, if not the father', 'f.mobile': 'Mobile number', 'f.session': 'Session', 'f.admittedOn': 'Admission date', 'f.residential': 'Lives at the madrasa (residential)', 'f.consent': 'The guardian agreed to the madrasa keeping this information', 'f.consentOn': 'Guardian consent', 'f.leftOn': 'Left on',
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
    phone: (v: string) => f.phoneText(v, lang),
  }
}
