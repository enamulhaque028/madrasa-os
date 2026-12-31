// node tools/guide/make.mjs <site> <folder>   takes the pictures from the demo and prints the Bangla guide as a PDF
import fs from 'node:fs'
import { pathToFileURL } from 'node:url'
import { chromium } from '@playwright/test'
import { SECTIONS } from './content.mjs'
const [base, out] = process.argv.slice(2)
const shots = `${out}/guide-shots`
fs.mkdirSync(shots, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome' })
const open = async (phone) => {
  const page = await browser.newPage({ viewport: phone ? { width: 390, height: 780 } : { width: 1180, height: 820 }, deviceScaleFactor: 1.6, locale: 'bn-BD', timezoneId: 'Asia/Dhaka' })
  await page.clock.setFixedTime('2026-12-31T06:00:00Z')
  await page.goto(base)
  return page
}
const page = await open()
const main = page.getByRole('main'), dialog = page.getByRole('dialog')
const button = (name, root = main) => root.getByRole('button', { name }).locator('visible=true').first()
const save = async (name, p = page) => { await p.mouse.move(0, 0); await p.waitForTimeout(450); await p.screenshot({ path: `${shots}/${name}.jpg`, type: 'jpeg', quality: 86 }) }
const shot = async (name, path, act = async () => {}) => {
  await page.keyboard.press('Escape')
  await page.evaluate((p) => { location.hash = p; scrollTo(0, 0) }, path)
  await page.waitForTimeout(700)
  await act()
  await save(name)
  if (await dialog.count()) await page.keyboard.press('Escape')
}
if (!process.argv.includes('--keep-shots')) {
  await save('login')
  await button('নমুনা দেখুন', page).click()
  await shot('dashboard', '/')
  await shot('students', '/students')
  await shot('student-new', '/students/new', async () => { await page.getByLabel('নাম (বাংলা)').fill('ওমর ফারুক'); await page.getByLabel('পিতার নাম').fill('আব্দুল করিম'); await page.getByLabel('মোবাইল নম্বর').fill('01700000099') })
  await shot('student-profile', '/students/260001')
  await shot('excel', '/students/excel')
  await shot('promote', '/students/promote')
  await shot('cards', '/id-cards?class=c3')
  await shot('collect', '/fees?student=260005')
  await shot('discount', '/fees?student=260005', async () => { await button(/^ছাড়: মাসিক বেতন, ডিসেম্বর/).click(); await dialog.getByLabel('কত টাকা ছাড়').fill('৩০০'); await dialog.getByLabel('কারণ').fill('এতিম শিক্ষার্থী') })
  await shot('dues', '/fees/dues')
  await shot('receipts', '/fees/receipts')
  await shot('donation', '/donations', async () => { await button('অনুদান নিন').click(); await dialog.getByLabel('দাতা', { exact: true }).fill('হাজী') })
  await shot('donor', '/donations/donors/d1')
  await shot('expense', '/expenses', async () => { await button('ব্যয় লিখুন').click(); await dialog.getByLabel('কত টাকা').fill('৪৫০০') })
  await shot('report', '/reports')
  await shot('notice-new', '/notices/new', async () => { await page.getByLabel('বিষয়').fill('মাসিক অভিভাবক সভা') })
  await shot('notice', '/notices/n3')
  await shot('settings', '/settings')
  await shot('fee-plan', '/settings/feePlans', async () => { await button('সম্পাদনা: মাসিক বেতন').click() })
  await shot('staff', '/settings/members')
  // Some work first, so that the activity log has something to show.
  await shot('done', '/fees?student=260005', async () => {
    await button(/^ছাড়: মাসিক বেতন, ডিসেম্বর/).click(); await dialog.getByLabel('কত টাকা ছাড়').fill('৩০০'); await dialog.getByLabel('কারণ').fill('এতিম শিক্ষার্থী')
    await button('সংরক্ষণ', dialog).click(); await dialog.waitFor({ state: 'hidden' })
    await button(/জমা নিন/).click(); await dialog.waitFor()
  })
  await shot('done', '/students/260001/edit', async () => { await page.getByLabel('নাম (ইংরেজি)').fill('Muhammad Abdullah Al Mamun'); await button('সংরক্ষণ').click() })
  await shot('audit', '/settings/audit')
  fs.rmSync(`${shots}/done.jpg`)
  const phone = await open(true)
  await button('নমুনা দেখুন', phone).click()
  await save('phone', phone)
}
const bn = (n) => String(n).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[d])
const rich = (t) => t.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
const font = (pack, weight, set) => { const f = `node_modules/@fontsource/${pack}/files/${pack}-${set}-${weight}-normal.woff2`; return fs.existsSync(f) ? `@font-face{font-family:'${pack}';font-weight:${weight};src:url(${pathToFileURL(f)});${set === 'bengali' ? 'unicode-range:U+0951-0952,U+0964-0965,U+0980-09FE,U+200C-200D,U+20B9,U+25CC' : ''}}` : '' }
const fonts = [['hind-siliguri', 400], ['hind-siliguri', 600], ['hind-siliguri', 700], ['noto-serif-bengali', 700]].flatMap(([p, w]) => ['latin', 'bengali'].map((s) => font(p, w, s))).join('')
const star = '<svg viewBox="0 0 100 100" class="star"><g fill="none" stroke="#e2b95b" stroke-width="4"><rect x="22" y="22" width="56" height="56"/><rect x="22" y="22" width="56" height="56" transform="rotate(45 50 50)"/></g><circle cx="50" cy="50" r="9" fill="#e2b95b"/></svg>'
const table = (t) => `<table><thead><tr>${t.head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${t.rows.map((r) => `<tr>${r.map((c, i) => `<td${i ? '' : ' class="key"'}>${rich(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`
const part = (p) => `<article class="${p.phone ? 'phone' : ''}">${p.head ? `<h3>${p.head}</h3>` : ''}<div class="body">${p.shot ? `<img class="${p.shot}" src="${pathToFileURL(`${shots}/${p.shot}.jpg`)}">` : ''}<div>${p.steps ? `<ol>${p.steps.map((s, i) => `<li><i>${bn(i + 1)}</i><span>${rich(s)}</span></li>`).join('')}</ol>` : ''}${p.table ? table(p.table) : ''}${p.tip ? `<p class="tip"><b>মনে রাখুন:</b> ${rich(p.tip)}</p>` : ''}</div></div></article>`
const html = `<!doctype html><html lang="bn"><meta charset="utf-8"><title>মাদ্রাসা ম্যানেজমেন্ট: ব্যবহার নির্দেশিকা</title><style>${fonts}
@page{size:A4;margin:16mm 15mm 17mm;@bottom-center{content:counter(page,bengali);font:400 9.5pt 'hind-siliguri';color:#7a8a83}}@page cover{margin:0;@bottom-center{content:none}}
*{box-sizing:border-box;margin:0;padding:0}body{font:400 11.5pt/1.65 'hind-siliguri';color:#1c2b25;-webkit-print-color-adjust:exact}b{font-weight:600}
.cover{page:cover;height:296.9mm;background:#0a3d2e;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;break-after:page}.cover .star{width:34mm}.cover h1{font:700 36pt/1.4 'noto-serif-bengali';margin-top:8mm}.cover h2{font-weight:400;font-size:18pt;color:#e2b95b}.cover p{margin-top:16mm;font-size:12.5pt;color:#cfe3da;line-height:1.8}
.toc{break-after:page}.toc h2,section h2{font:700 21pt/1.4 'noto-serif-bengali';color:#0d6b4e}.toc a{display:flex;gap:5mm;align-items:center;padding:3mm 0;border-bottom:1px solid #dbe6e0;color:inherit;text-decoration:none;font-size:13pt;font-weight:600}.toc a i,section h2 i{font-style:normal;color:#b98324}.toc a i{width:9mm}
section{break-before:page}.toc+section{break-before:auto}section>.lead{color:#55655e;font-size:12.5pt;margin:1mm 0 5mm;padding-bottom:4mm;border-bottom:2px solid #e2b95b}
article{margin-bottom:8mm;break-inside:avoid}h3{font-size:14.5pt;font-weight:700;margin-bottom:2.5mm}
img{width:100%;border:1px solid #cddad3;border-radius:3mm;margin-bottom:4mm;display:block}
img.login{height:92mm;object-fit:cover}.phone .body{display:grid;grid-template-columns:50mm 1fr;gap:8mm;align-items:center}.phone img{max-height:none;border-radius:5mm;margin:0}
ol{list-style:none}li{display:flex;gap:3.5mm;margin-bottom:1.9mm}li i{flex:none;font-style:normal;width:6.6mm;height:6.6mm;border-radius:50%;background:#0d6b4e;color:#fff;font-weight:600;font-size:10pt;display:grid;place-items:center;margin-top:.4mm}
.tip{background:#fdf5e3;border-left:3px solid #e2b95b;border-radius:2mm;padding:2.6mm 4mm;margin-top:3mm;break-inside:avoid}
table{width:100%;border-collapse:collapse;margin-top:3mm}th{background:#0d6b4e;color:#fff;text-align:left;font-weight:600}th,td{padding:2.6mm 4mm;border:1px solid #cddad3;vertical-align:top}.key{font-weight:600;width:33%;background:#f3f8f5}
</style><body><div class="cover">${star}<h1>মাদ্রাসা ম্যানেজমেন্ট</h1><h2>সহজ ব্যবহার নির্দেশিকা</h2><p>শিক্ষার্থী · আইডি কার্ড · ফি · অনুদান · ব্যয় · রিপোর্ট · নোটিশ<br>ছবিতে দেখানো সব নাম ও টাকার অঙ্ক কাল্পনিক</p></div>
<div class="toc"><h2>সূচিপত্র</h2>${SECTIONS.map((s, i) => `<a href="#s${i}"><i>${bn(i + 1)}</i>${s.title}</a>`).join('')}</div>
${SECTIONS.map((s, i) => `<section id="s${i}"><h2><i>${bn(i + 1)}.</i> ${s.title}</h2><p class="lead">${s.intro}</p>${s.parts.map(part).join('')}</section>`).join('')}</body></html>`
fs.writeFileSync(`${out}/guide.html`, html)
const paper = await browser.newPage()
await paper.goto(pathToFileURL(`${out}/guide.html`).href)
await paper.evaluate(() => document.fonts.ready)
await paper.pdf({ path: `${out}/ব্যবহার-নির্দেশিকা.pdf`, preferCSSPageSize: true, printBackground: true, outline: true, tagged: true })
await browser.close()
