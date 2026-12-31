// What happens on the screen in each chapter. One `say` for each line of script.mjs.
import fs from 'node:fs'
import { wait } from './stage.mjs'

export function scenes(papers) {
  const sheet = (name, wide) => ({ file: `${papers}/${name}`, wide })
  // While the papers are still being made (FAST), one may be missing and an empty picture stands in; the film itself needs it.
  const picture = (name) => { const f = `${papers}/${name}.png`; return process.env.FAST && !fs.existsSync(f) ? 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7' : `data:image/png;base64,${fs.readFileSync(f).toString('base64')}` }
  const common = (s) => {
    const p = s.page, main = p.getByRole('main'), dialog = p.getByRole('dialog')
    const menu = (name) => p.getByRole('navigation').first().getByRole('link', { name, exact: true })
    const button = (name, root = main) => root.getByRole('button', { name }).first()
    const link = (name, root = main) => root.getByRole('link', { name }).first()
    const card = (title) => main.locator('section', { has: p.getByRole('heading', { name: title, exact: true }) }).first()
    const demo = () => p.getByRole('button', { name: 'নমুনা দেখুন' }).click()
    const go = async (path) => { await p.evaluate((x) => { location.hash = x }, path); await wait(900) }
    const close = async () => { await s.click(dialog.getByRole('button', { name: 'বন্ধ' }).last()) }
    return { p, main, dialog, menu, button, link, card, demo, go, close }
  }
  return {
    async intro(s, title) {
      const { demo, menu, p, main } = common(s)
      await demo(); await wait(1500)
      await s.film('title', ...title)
      await s.roll()
      await wait(900)
      await s.say(0)
      await s.film('untitle')
      await s.say(1, async () => { for (const x of ['শিক্ষার্থী', 'আইডি কার্ড', 'নোটিশ বোর্ড', 'ফি আদায়', 'অনুদান ও আয়', 'ব্যয়', 'রিপোর্ট']) await s.click(menu(x)); await s.scroll(420); await wait(300); await s.scroll(-420) })
      await s.say(2, async () => { await s.click(menu('ড্যাশবোর্ড')); await wait(500); await s.scroll(460); await wait(700); await s.scroll(-460); await s.click(p.getByRole('button', { name: 'সাইন আউট' }).first()) })
      await s.say(3, () => s.show(p.getByRole('button', { name: /Google/ }), 2600))
      await s.say(4, async () => { await wait(500); await s.click(p.getByRole('button', { name: 'নমুনা দেখুন' })); await wait(300); await s.scroll(380) })
      void main
    },
    async start(s, title) {
      const { demo, menu, p, button } = common(s)
      const google = p.getByRole('button', { name: /Google/ })
      await s.roll(title)
      await s.say(0, async () => { await wait(2200); await s.show(p.getByRole('heading', { level: 1 }), 2400) })
      await s.say(1, async () => { await s.to(google); await s.show(google, 3200) })
      await s.say(2, async () => {
        await wait(400)
        await s.film('board', `<div style="background:#fff;color:#1c2b25;width:520px;border-radius:22px;padding:34px;text-align:center;font-family:'Hind Siliguri'"><p style="font-size:44px;margin:0">🔒</p><h2 style="font-size:26px;font-weight:700;margin:8px 0">এই অ্যাকাউন্টের অনুমতি নেই</h2><p style="font-size:18px;color:#55655e;margin:0 0 14px">অ্যাডমিনকে বলুন সেটিংস থেকে এই ইমেইলটি স্টাফ তালিকায় যোগ করতে:</p><p data-spot="mail" style="font-size:20px;font-weight:600;background:#eef5f1;border-radius:12px;padding:10px;margin:0">apnar.email@example.com</p></div>`)
        await wait(2300); await s.showSpot('mail', 2600); await s.film('unpaper')
      })
      await demo(); await wait(900)
      await s.say(3, async () => { await s.show(p.getByRole('navigation').first(), 2200); await s.click(menu('শিক্ষার্থী')); await wait(700); await s.click(menu('ফি আদায়')) })
      await s.say(4, async () => { await p.context().setOffline(true); await wait(1500); await s.show(p.getByText(/^ইন্টারনেট নেই/).first(), 4200); await p.context().setOffline(false) })
      await s.say(5, async () => { await s.show(p.getByRole('button', { name: 'সাইন আউট' }).first(), 4000) })
      void button
    },
    async print(s, title) {
      const { demo, main, button, dialog, go, close } = common(s)
      await demo(); await wait(1500); await go('/fees/receipts')
      await main.getByRole('listitem').getByRole('button').first().click()
      await s.roll(title)
      const cell = 'display:flex;justify-content:space-between;align-items:center;margin-bottom:22px'
      const box = 'border:1.5px solid #9aa5a0;border-radius:8px;padding:9px 14px;width:210px;font-size:18px'
      await s.say(0, async () => {
        await s.click(dialog.getByRole('button', { name: 'প্রিন্ট বা PDF' }))
        await s.film('board', `<div style="background:#fff;color:#1f2723;width:1060px;height:600px;border-radius:16px;display:flex;overflow:hidden;font-family:'Hind Siliguri'"><div style="flex:1;background:#e6e9e7;display:grid;place-items:center"><img data-spot="paper" src="${picture('first-receipt-1')}" style="height:540px;box-shadow:0 6px 20px rgba(0,0,0,.25)"></div><div style="width:430px;padding:30px;display:flex;flex-direction:column"><h2 style="font-size:28px;font-weight:600;margin:0 0 30px">Print</h2><div style="${cell}"><span style="font-size:18px">Destination</span><span data-spot="where" style="${box}">আপনার প্রিন্টার</span></div><div style="${cell}"><span style="font-size:18px">Pages</span><span style="${box}">All</span></div><div style="${cell}"><span style="font-size:18px">Copies</span><span style="${box}">1</span></div><div style="margin-top:auto;display:flex;gap:12px;justify-content:flex-end"><span style="border:1.5px solid #9aa5a0;border-radius:99px;padding:9px 26px;font-size:18px">Cancel</span><span data-spot="go" style="background:#0b57d0;color:#fff;border-radius:99px;padding:9px 34px;font-size:18px">Print</span></div></div></div>`)
        await s.showSpot('paper', 2600)
      })
      await s.say(1, async () => { await wait(900); await s.point('where'); await s.showSpot('where', 2600); await s.point('go'); await s.showSpot('go', 900) })
      await s.say(2, async () => { await wait(900); await s.point('where', true); await s.film('text', 'where', 'Save as PDF'); await s.film('text', 'go', 'Save'); await s.showSpot('where', 2400); await s.point('go', true); await s.showSpot('go', 1200) })
      await s.film('unpaper')
      await s.say(3, async () => { await s.paper([sheet('first-receipt', true)], 5000) })
      void button; void close
    },
    async mistakes(s, title) {
      const { demo, main, button, link, dialog, go, p } = common(s)
      await demo(); await wait(1500); await go('/students/new')
      await s.roll(title)
      await s.say(0, async () => { await s.to(p.getByLabel('নাম (বাংলা)')); await s.scroll(420); await wait(400); await s.scroll(-420) })
      await s.say(1, async () => { await s.type(p.getByLabel('নাম (বাংলা)'), 'ওমর ফারুক'); await p.getByLabel('মোবাইল নম্বর').fill('01700'); await s.click(button('সংরক্ষণ')); await wait(500); await s.show(main.getByText('০১ দিয়ে শুরু ১১ সংখ্যার মোবাইল নম্বর দিন').first(), 2600) })
      await go('/students/260008'); await p.evaluate(() => scrollTo(0, 0))
      await s.say(2, async () => { await s.click(link('সম্পাদনা')); await wait(300); await s.type(p.getByLabel('মোবাইল নম্বর'), '01700000088'); await s.click(button('সংরক্ষণ')) })
      await wait(400); await p.evaluate(() => scrollTo(0, 0))
      await s.say(3, async () => { await wait(2200); await s.click(link('সম্পাদনা')); await wait(300); await s.click(p.getByLabel('মাদ্রাসা ছেড়ে গেছে')); await s.show(p.getByLabel('মাদ্রাসা ছেড়ে গেছে').locator('..'), 1500); await s.click(button('সংরক্ষণ')); await wait(300); await p.evaluate(() => scrollTo(0, 0)) })
      await go('/expenses')
      await s.say(4, async () => { await s.click(main.getByRole('listitem').getByRole('button').first(), 0.4); await wait(1200); await s.click(dialog.getByRole('button', { name: 'বাতিল করুন' })); await s.type(dialog.getByLabel('কারণ'), 'টাকার অঙ্ক ভুল ছিল', 60); await s.show(dialog.getByRole('button', { name: 'বাতিল করুন' }), 1500); await s.click(dialog.getByRole('button', { name: 'বাতিল করুন' })) })
    },
    async routine(s, title) {
      const { demo } = common(s)
      await demo(); await wait(1500)
      await s.roll(title)
      const row = (k, when, what) => `<div data-show="${k}" style="opacity:0;transform:translateY(16px);display:flex;gap:26px;align-items:center;background:#fff;border-radius:18px;padding:20px 28px;margin-bottom:16px"><span style="background:#0d6b4e;color:#fff;border-radius:12px;padding:8px 0;width:190px;text-align:center;font-size:23px;font-weight:600">${when}</span><span style="font-size:24px;color:#1c2b25">${what}</span></div>`
      await s.film('board', `<div style="width:1000px;font-family:'Hind Siliguri'"><h2 style="color:#fff;font:700 38px 'Noto Serif Bengali';text-align:center;margin:0 0 26px">কোন কাজ কখন</h2>${row('a', 'প্রতিদিন', 'ফি, অনুদান ও খরচ লিখুন')}${row('b', 'মাসের শুরুতে', 'বকেয়া স্লিপ প্রিন্ট করে হাতে দিন')}${row('c', 'মাস শেষে', 'হিসাব মিলিয়ে দেখুন, রিপোর্ট প্রিন্ট করুন')}${row('d', 'বছর শেষে', 'সবাইকে পরের শ্রেণিতে তুলুন')}</div>`)
      for (const [i, k] of ['a', 'b', 'c', 'd'].entries()) await s.say(i, async () => { await wait(i ? 300 : 2600); await s.film('show', k) })
    },
    async dashboard(s, title) {
      const { main, demo, card, dialog, close, p } = common(s)
      await demo(); await wait(1500)
      await s.roll(title)
      await s.say(0, async () => { for (const x of ['আজকের আয়', 'এ মাসের আয়', 'মোট বকেয়া', 'মোট শিক্ষার্থী']) await s.show(main.locator('.card', { has: p.getByText(x, { exact: true }) }).first(), 900) })
      await s.say(1, async () => { const b = await card('আয় ও ব্যয়').boundingBox(); for (const at of [0.42, 0.62, 0.8, 0.94]) { await s.film('move', b.x + b.width * at, b.y + 200); await p.mouse.move(b.x + b.width * at, b.y + 200); await wait(1300) } })
      await s.say(2, () => s.show(card('ফান্ডের স্থিতি'), 5500))
      await s.say(3, async () => { await s.scroll(420); await wait(500); await s.click(card('সাম্প্রতিক রসিদ').getByRole('button').nth(1), 0.4); await dialog.waitFor(); await wait(1800); await close() })
    },
    async students(s, title, { photo, scan }) {
      const { main, demo, menu, button, link, p } = common(s)
      await demo(); await wait(1500)
      await s.roll(title)
      const search = main.getByRole('searchbox')
      await s.say(0, async () => { await s.click(menu('শিক্ষার্থী')); await s.scroll(300); await wait(500); await s.scroll(-300) })
      await s.say(1, async () => { await s.type(search, 'উসমান', 160); await wait(900) })
      await s.say(2, async () => { await search.fill(''); await s.pick(main.getByLabel('শ্রেণি'), { label: 'হিফজুল কুরআন' }); await wait(900); await s.pick(main.getByLabel('দেখান'), 'residential') })
      await s.say(3, async () => { await s.click(link('নতুন শিক্ষার্থী')); await s.to(p.getByText('ছবি দিন')); await s.film('click'); await main.locator('input[type=file]').first().setInputFiles(photo); await wait(800) })
      await s.say(4, async () => { await s.type(p.getByLabel('নাম (বাংলা)'), 'ওমর ফারুক', 70); await p.getByLabel('নাম (ইংরেজি)').fill('Omar Faruk'); await p.getByLabel('জন্ম তারিখ').fill('2015-05-01'); await s.type(p.getByLabel('পিতার নাম'), 'আব্দুল করিম', 70); await s.type(p.getByLabel('মোবাইল নম্বর'), '01700000099', 60) })
      await s.say(5, async () => { await s.pick(p.getByLabel('শ্রেণি'), { label: 'নূরানী' }); await s.show(p.getByLabel('রোল'), 1500); await s.click(p.getByLabel('মাদ্রাসায় থাকে (আবাসিক)')); await s.click(p.getByLabel('এই তথ্য রাখতে অভিভাবক সম্মতি দিয়েছেন')) })
      await s.say(6, async () => { await s.click(button('সংরক্ষণ')); await p.evaluate(() => scrollTo(0, 0)); await wait(900); await s.show(main.getByText(/^আইডি ২/).first(), 1600) })
      await s.say(7, async () => { await wait(1500); await s.scroll(420); await wait(1500); await s.to(p.getByText('ছবি বা PDF যোগ').last()); await s.film('click'); await main.locator('input[type=file]').last().setInputFiles(scan); await wait(1500) })
      await s.say(8, async () => {
        await p.evaluate(() => { location.hash = '/students/260001' }); await wait(700); await p.evaluate(() => scrollTo(0, 0))
        await s.click(link('সম্পাদনা')); await wait(400)
        await s.click(p.getByLabel('মাদ্রাসায় থাকে (আবাসিক)')); await wait(300)
        await s.show(p.getByLabel('নতুন ফি কোন মাস থেকে?').locator('..').locator('..'), 3200)
        await s.click(button('সংরক্ষণ')); await wait(500)
      })
    },
    async excel(s, title, { book }) {
      const { main, demo, button, link, go, p } = common(s)
      await demo(); await wait(1500); await go('/students')
      await s.roll(title)
      await s.say(0, async () => { await wait(1200); await s.click(button('আরও')); await wait(700); await s.click(link('এক্সেল')) })
      await s.say(1, async () => { await s.show(button('খালি শিট'), 1800); await s.to(p.getByText('ফাইল বেছে নিন')); await s.film('click'); await main.locator('input[type=file]').setInputFiles(book); await wait(1200); await s.show(main.getByText(/^সারি /).first().locator('..'), 3000) })
      await s.say(2, async () => { await s.show(main.getByRole('heading', { name: 'এক্সেলে তালিকা ডাউনলোড' }).locator('..'), 1800) })
      await s.say(3, async () => { await go('/students'); await s.click(button('আরও')); await wait(400); await s.click(link('পরের শ্রেণিতে তোলা')); await wait(900); await s.click(main.getByRole('checkbox', { name: /হামযা রহমান/ })) })
      await s.say(4, async () => { await s.type(main.getByLabel('নতুন রোল: তালহা যুবায়ের'), '১২', 200); await s.pick(p.getByLabel('এই শ্রেণি থেকে'), 'c5'); await wait(500); await s.show(p.getByLabel('এই শ্রেণিতে'), 1700) })
    },
    async cards(s, title) {
      const { main, demo, menu, button, p } = common(s)
      await demo(); await wait(1500)
      await s.roll(title)
      await s.say(0, async () => { await s.click(menu('আইডি কার্ড')); await wait(900); await s.pick(main.getByLabel('শ্রেণি'), { label: 'শ্রেণি: হিফজুল কুরআন' }) })
      await s.say(1, async () => { await s.show(p.locator('.id-preview .id-card').first(), 5200); await s.show(p.locator('.id-preview .id-card').nth(1), 3600) })
      await s.say(2, async () => { await s.click(main.getByRole('checkbox', { name: 'ইবরাহীম খলিল' })); await wait(500); await s.click(button('প্রিন্ট বা PDF')); await wait(300); await s.paper([sheet('cards')], 4500) })
    },
    async fees(s, title) {
      const { main, demo, menu, button, dialog, close, go, p } = common(s)
      await demo(); await wait(1500)
      await s.roll(title)
      await s.say(0, async () => { await wait(1200); await s.click(menu('ফি আদায়')); for (const k of [0, 2, 4]) { await s.to(main.getByRole('listitem').nth(k), 0.75); await wait(350) }; await s.scroll(420); await wait(300); await s.scroll(-420) })
      await s.say(1, async () => { await s.type(main.getByRole('searchbox'), 'উসমান', 170); await wait(500); await s.show(main.getByRole('listitem').first(), 1500) })
      await s.say(2, async () => { await s.click(main.getByRole('listitem').first(), 0.4); await wait(1500); await s.click(main.getByRole('checkbox', { name: /পরীক্ষার ফি/ }).locator('..')) })
      await s.say(3, async () => { await s.type(main.getByLabel('কত টাকা দিলেন'), '৫০০০', 220); await wait(600); await s.show(main.locator('aside'), 2500) })
      await s.say(4, async () => { await s.click(main.getByText('বিকাশ', { exact: true })); await wait(300); await main.getByLabel(/লেনদেন নম্বর/).first().fill('BK7Q2M4X').catch(() => {}); await wait(300); await s.click(button(/জমা নিন/)) })
      await s.say(5, async () => { await dialog.waitFor(); await wait(4200); await s.click(dialog.getByRole('button', { name: 'প্রিন্ট বা PDF' })); await s.paper([sheet('fee-receipt', true)], 3600); await close() })
      await s.say(6, async () => { await go('/fees?student=260002'); await wait(400); await s.click(button(/আগামী মাসের ফিও নিন/)); await wait(1600) })
      await s.say(7, async () => { await go('/fees?student=260005'); await s.click(button(/^ছাড়: মাসিক বেতন, ডিসেম্বর/)); await s.type(dialog.getByLabel('কত টাকা ছাড়'), '৩০০', 200); await s.type(dialog.getByLabel('কারণ'), 'এতিম শিক্ষার্থী', 80); await s.click(dialog.getByText('আগামী সব মাসেও এই ছাড় থাকবে')); await s.click(dialog.getByRole('button', { name: 'সংরক্ষণ' })); await wait(700) })
    },
    async dues(s, title) {
      const { main, demo, link, button, dialog, go } = common(s)
      await demo(); await wait(1500); await go('/fees')
      await s.roll(title)
      await s.say(0, async () => { await s.click(main.getByRole('link', { name: 'বকেয়া', exact: true })); await wait(1600); await s.pick(main.getByLabel('শ্রেণি'), { label: 'হিফজুল কুরআন' }); await wait(700); await main.getByLabel('শ্রেণি').selectOption('') })
      await s.say(1, async () => { await s.click(button('সব স্লিপ প্রিন্ট')); await s.paper([sheet('slips')], 3200); await s.click(button(/^স্লিপ প্রিন্ট: /)); await wait(500) })
      await s.say(2, async () => { await s.click(main.getByRole('link', { name: 'রসিদ', exact: true })); await wait(700); await s.show(main.getByText(/নগদ ৳/).first(), 3500) })
      await s.say(3, async () => { await s.click(main.getByRole('listitem').getByRole('button').first(), 0.4); await wait(1200); await s.click(dialog.getByRole('button', { name: 'রসিদ বাতিল' })); await s.type(dialog.getByLabel('কারণ'), 'ভুল শিক্ষার্থীর নামে নেওয়া হয়েছে', 35); await s.click(dialog.getByRole('button', { name: 'রসিদ বাতিল' })); await wait(900); if (await dialog.count()) await s.click(dialog.getByRole('button', { name: 'বন্ধ' }).last()); await s.show(main.getByRole('listitem').first(), 1300) })
      await s.say(4, async () => { await s.click(button('হিসাব মিলিয়ে দেখুন')); await wait(2600); await s.show(dialog.getByText('সব হিসাব ঠিক আছে'), 1800) })
      void link
    },
    async donations(s, title) {
      const { main, demo, menu, button, dialog, close, go } = common(s)
      await demo(); await wait(1500)
      await s.roll(title)
      await s.say(0, async () => { await s.click(menu('অনুদান ও আয়')); await wait(800); await s.show(main.getByText(/নির্মাণ ফান্ড ৳/).first(), 2600) })
      await s.say(1, async () => { await s.click(main.getByRole('button', { name: 'অনুদান নিন' }).locator('visible=true').first()); await s.type(dialog.getByLabel('দাতা', { exact: true }), 'হাজী', 190); await wait(900); await s.click(dialog.getByRole('button', { name: /হাজী মোফাজ্জল/ })) })
      await s.say(2, async () => { await s.type(dialog.getByLabel('কত টাকা'), '২৫০০০', 170); await s.pick(dialog.getByLabel('ফান্ড'), { label: 'যাকাত ফান্ড' }); await wait(400); await s.click(dialog.getByRole('button', { name: /জমা নিন/ })) })
      await s.say(3, async () => { await wait(2600) })
      await close()
      await s.say(4, async () => { await s.click(main.getByRole('link', { name: 'দাতা', exact: true })); await wait(1100); await s.click(main.getByRole('link', { name: /আলহাজ্ব আব্দুস সালাম/ })); await wait(1300); await s.click(button('বিবরণী')); await s.paper([sheet('donor')], 2800) })
      await s.say(5, async () => { await s.click(main.getByRole('link', { name: 'অন্য আয়', exact: true })); await wait(900); await s.click(main.getByRole('button', { name: 'আয় লিখুন' }).locator('visible=true').first()); await s.pick(dialog.getByLabel('কিসের আয়'), { label: 'ভাড়া' }); await s.type(dialog.getByLabel('কত টাকা'), '১২০০০', 130) })
      void go
    },
    async expenses(s, title) {
      const { demo, menu, main, button, dialog, close } = common(s)
      await demo(); await wait(1500)
      await s.roll(title)
      await s.say(0, async () => { await s.click(menu('ব্যয়')) })
      await s.say(1, async () => { await s.click(button('ব্যয় লিখুন')); await s.pick(dialog.getByLabel('ব্যয়ের খাত'), { label: 'খাবার ও বাজার' }); await s.type(dialog.getByLabel('কত টাকা'), '৪৫০০', 170); await s.pick(dialog.getByLabel('ফান্ড'), { label: 'লিল্লাহ বোর্ডিং' }) })
      await s.say(2, async () => { await s.show(dialog.getByText(/এখন আছে/), 900); await s.type(dialog.getByLabel('কত টাকা'), '৯০০০০০', 60); await s.show(dialog.getByText(/এই ফান্ডে এত টাকা নেই/), 1100); await s.type(dialog.getByLabel('কত টাকা'), '৪৫০০', 50) })
      await s.say(3, async () => { await s.type(dialog.getByLabel('কাকে দেওয়া হলো'), 'নূর ট্রেডার্স', 30); await s.click(dialog.getByRole('button', { name: /ব্যয় সংরক্ষণ/ })); await wait(500); await s.click(dialog.getByRole('button', { name: 'প্রিন্ট বা PDF' })); await s.paper([sheet('voucher', true)], 1900); await close() })
      void main
    },
    async reports(s, title) {
      const { demo, menu, button, main, p } = common(s)
      await demo(); await wait(1500)
      await s.roll(title)
      await s.say(0, async () => { await s.click(menu('রিপোর্ট')); await wait(400); await s.scroll(360); await wait(300); await s.scroll(-360) })
      await s.say(1, async () => { await s.click(button('গত মাস')); await wait(900); await s.click(button('এ বছর')); await wait(600) })
      await s.say(2, async () => { await s.show(main.locator('section', { has: p.getByRole('columnheader', { name: 'ফান্ড' }) }).locator('visible=true').first(), 6000) })
      await s.say(3, async () => { await s.scroll(520); await wait(3200); await s.scroll(420); await wait(3000); await s.scroll(-940) })
      await s.say(4, async () => { await s.click(button('প্রিন্ট')); await s.paper([sheet('report')], 3400); await s.show(button('এক্সেল'), 900) })
    },
    async notices(s, title) {
      const { demo, menu, button, link, main, p } = common(s)
      await demo(); await wait(1500)
      await s.roll(title)
      await s.say(0, async () => { await s.click(menu('নোটিশ বোর্ড')); await s.click(link('নতুন নোটিশ')); await s.type(p.getByLabel('বিষয়'), 'মাসিক অভিভাবক সভা', 25); await s.click(p.getByLabel('নোটিশের লেখা'), 0.3); await s.keys(p.getByLabel('নোটিশের লেখা'), 'সম্মানিত অভিভাবকবৃন্দ,\nআগামী শুক্রবার বাদ আসর মাদ্রাসা মিলনায়তনে মাসিক অভিভাবক সভা অনুষ্ঠিত হবে। সবার উপস্থিতি একান্ত কাম্য।', 11) })
      await s.say(1, async () => { await s.show(p.getByRole('group', { name: 'হিজরি তারিখ' }), 4200) })
      await s.say(2, async () => { await s.show(button('খসড়া রাখুন'), 1300); await s.click(button('প্রকাশ করুন')); await wait(700); await p.evaluate(() => scrollTo(0, 0)) })
      await s.say(3, async () => { await wait(2600); await s.click(button('প্রিন্ট বা PDF')); await s.paper([sheet('notice')], 3300) })
      await s.say(4, async () => { await s.click(button('আর্কাইভ করুন')); await wait(1200); await s.click(menu('নোটিশ বোর্ড')); await wait(500); await s.click(main.getByRole('button', { name: /^আর্কাইভ/ })) })
      void main
    },
    async admin(s, title) {
      const { demo, menu, button, main, dialog, p, card } = common(s)
      await demo(); await wait(1500)
      await s.roll(title)
      const tab = (name) => main.getByRole('link', { name, exact: true })
      await s.say(0, async () => { await s.click(menu('সেটিংস')); await wait(300); for (const x of ['শিক্ষাবর্ষ', 'ফান্ড', 'ট্র্যাশ']) { await s.to(tab(x)); await wait(250) } })
      await s.say(1, async () => { await s.click(tab('মাদ্রাসার তথ্য')); await wait(1400); await s.show(main.getByRole('img', { name: 'লোগো' }).first(), 1500); await s.show(main.getByRole('img', { name: 'মুহতামিমের স্বাক্ষর' }).first(), 1500) })
      await p.evaluate(() => scrollTo({ top: 0, behavior: 'smooth' }))
      await s.say(2, async () => { await s.click(tab('শিক্ষাবর্ষ')); await wait(2500); await s.click(tab('শ্রেণি ও বিভাগ')); await wait(1200) })
      await s.say(3, async () => { await s.click(tab('ফির হার')); await wait(1200); await s.click(button('সম্পাদনা: মাসিক বেতন')); await wait(2200); await s.show(dialog.getByRole('group').last(), 2600) })
      await s.say(4, async () => { const x = dialog.getByRole('group').last().getByRole('textbox').nth(1); await s.type(x, '৬০০', 120); await s.show(dialog.getByText(/যারা এখনো টাকা দেয়নি/), 2000); await s.click(dialog.getByRole('button', { name: 'বাতিল' })) })
      await s.say(5, async () => { await s.click(tab('ফান্ড')); await wait(2300); await s.show(p.getByLabel('ফির টাকা কোন ফান্ডে'), 2800); await s.click(tab('ব্যয়ের খাত')); await wait(700) })
      await s.say(6, async () => { await s.click(tab('স্টাফ ও অনুমতি')); await wait(900); await s.click(button('নতুন যোগ')); await s.type(dialog.getByLabel('নাম'), 'মাওলানা ইউসুফ', 60); await s.type(dialog.getByLabel('Google ইমেইল'), 'yusuf@example.com', 45); await wait(300) })
      await s.say(7, async () => { const role = dialog.getByLabel('দায়িত্ব'); for (const [r, ms] of [['admin', 900], ['accountant', 1100], ['office', 1900], ['viewer', 1000]]) { await s.pick(role, r); await wait(ms) } await role.selectOption('accountant'); await s.click(dialog.getByRole('button', { name: 'সংরক্ষণ' })); await wait(500) })
      await s.say(8, async () => { await s.click(button('ডিলিট: মাওলানা ইউসুফ')); await s.click(dialog.getByRole('button', { name: 'ডিলিট' })); await wait(500); await s.click(tab('ট্র্যাশ')); await wait(1200); await s.click(button(/^ফেরত আনুন: মাওলানা ইউসুফ/)); await wait(600) })
      await s.say(9, async () => { await s.click(tab('কার্যক্রমের লগ')); await wait(700); await s.show(main.getByRole('listitem').filter({ hasText: 'ইউসুফ' }).first(), 3000) })
      await s.say(10, async () => { await p.evaluate(() => scrollTo({ top: 0, behavior: 'smooth' })); await wait(1800); for (const x of ['মাদ্রাসার তথ্য', 'শিক্ষাবর্ষ', 'শ্রেণি ও বিভাগ', 'ফান্ড', 'ফির হার']) await s.show(tab(x), 550); await s.show(menu('শিক্ষার্থী'), 900) })
      await s.say(11, async () => { await s.click(menu('অনুদান ও আয়')); await s.click(main.getByRole('link', { name: 'অন্য আয়', exact: true })); await s.click(main.getByRole('button', { name: 'আয় লিখুন' }).locator('visible=true').first()); await s.pick(dialog.getByLabel('কিসের আয়'), { label: 'শুরুর জমা' }) })
      void card
    },
    async phone(s, title) {
      const f = s.page.frameLocator('iframe'), nav = f.getByRole('navigation').last()
      const main = f.getByRole('main'), dialog = f.getByRole('dialog')
      await s.roll(title)
      await s.say(0, async () => { await wait(2200); await s.click(nav.getByRole('link', { name: 'শিক্ষার্থী' })); await wait(1300); await s.click(nav.getByRole('button', { name: 'আরও' })); await wait(900); await s.click(dialog.getByRole('button', { name: 'বন্ধ' }).first()) })
      await s.say(1, async () => { await s.click(nav.getByRole('link', { name: 'ফি' })); await s.type(main.getByRole('searchbox'), 'যাকারিয়া', 130); await wait(400); await s.click(main.getByRole('listitem').first(), 0.4); await wait(700); await s.click(main.getByRole('button', { name: /জমা নিন/ })); await wait(2200); await s.click(dialog.getByRole('button', { name: 'বন্ধ' }).last()) })
      await s.say(2, async () => { await s.click(nav.getByRole('link', { name: 'ড্যাশবোর্ড' })); await wait(300); await s.click(f.getByRole('button', { name: 'গাঢ় থিম' })); await wait(1300); await s.click(f.getByRole('button', { name: 'English' })); await wait(1600) })
    },
    async end(s, title) {
      const { demo } = common(s)
      await demo(); await wait(1500)
      await s.roll()
      await s.say(0, () => s.scroll(420))
      await s.film('title', ...title)
      await s.say(1, () => wait(1500))
      await wait(1500)
    },
  }
}
