import { readFileSync } from 'node:fs'
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import { expect, test, type Page } from '@playwright/test'

const PAGES = ['/', '/students', '/students/new', '/students/excel', '/students/promote', '/students/260001', '/students/260001/edit', '/id-cards', '/notices', '/fees', '/donations', '/expenses', '/reports',
  ...['profile', 'sessions', 'classes', 'funds', 'expenseCategories', 'members', 'trash', 'audit'].map((t) => `/settings/${t}`)]
const go = (page: Page, path: string) => page.evaluate((p) => { location.hash = p }, path)

let problems: string[]
test.beforeEach(async ({ page }) => {
  problems = []
  page.on('pageerror', (e) => problems.push(e.message))
  page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()) })
  await page.goto('/')
  await page.getByRole('button', { name: 'নমুনা দেখুন' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('আসসালামু আলাইকুম')
})
test.afterEach(() => expect(problems).toEqual([]))

for (const lang of ['bn', 'en'] as const) {
  test(`every page fits the screen (${lang})`, async ({ page }, info) => {
    if (lang === 'en') await page.getByRole('button', { name: 'English' }).click()
    for (const path of PAGES) {
      await go(page, path)
      await expect(page).toHaveURL(new RegExp(`#${path}$`))
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
      const extra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      expect(extra, `${path} is wider than the screen`).toBeLessThanOrEqual(0)
      if (lang === 'en') expect(await page.locator('nav').allInnerTexts().then((x) => x.join(''))).not.toMatch(/[ঀ-৿]/)
      if (['/', '/students', '/students/new', '/students/excel', '/students/promote', '/id-cards', '/students/260001', '/fees', '/settings/members'].includes(path)) await page.screenshot({ path: `test-results/shots/${info.project.name}-${lang}-${path.replace(/\W+/g, '_')}.png`, fullPage: path === '/' || path === '/id-cards' || path.startsWith('/students/') })
    }
  })
}

test('a fund can be added, edited and found in the log', async ({ page }) => {
  await go(page, '/settings/funds')
  await page.getByRole('button', { name: 'নতুন যোগ' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: 'সংরক্ষণ' }).click()
  await expect(dialog.getByText('এটি পূরণ করুন')).toBeVisible()
  await expect(dialog.getByLabel('নাম')).toBeFocused()
  await dialog.getByLabel('নাম').fill('কুরবানি ফান্ড')
  await dialog.getByRole('button', { name: 'সংরক্ষণ' }).click()
  await expect(dialog).toBeHidden()
  await page.getByRole('button', { name: 'সম্পাদনা: কুরবানি ফান্ড' }).click()
  await dialog.getByLabel('চালু আছে').uncheck()
  await dialog.getByRole('button', { name: 'সংরক্ষণ' }).click()
  await expect(page.getByRole('listitem').filter({ hasText: 'কুরবানি ফান্ড' })).toContainText('বন্ধ')
  await go(page, '/settings/audit')
  await expect(page.getByText('কুরবানি ফান্ড')).toHaveCount(2)
})

test('staff rules: Bangla digits in order, no duplicate email, no self edit', async ({ page }) => {
  const dialog = page.getByRole('dialog')
  await go(page, '/settings/members')
  await expect(page.getByRole('button', { name: 'সম্পাদনা: নমুনা অ্যাডমিন' })).toHaveCount(0)
  await page.getByRole('button', { name: 'নতুন যোগ' }).click()
  await dialog.getByLabel('নাম').fill('নতুন')
  await dialog.getByLabel('Google ইমেইল').fill('Office@Example.com')
  await dialog.getByRole('button', { name: 'সংরক্ষণ' }).click()
  await expect(dialog.getByText('এই ইমেইল আগে থেকেই আছে')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await go(page, '/settings/classes')
  await page.getByRole('button', { name: 'নতুন যোগ' }).click()
  await dialog.getByLabel('নাম').fill('কাফিয়া')
  await dialog.getByLabel('বিভাগ').fill('কিতাব')
  await dialog.getByLabel('ক্রম').fill('৬')
  await dialog.getByRole('button', { name: 'সংরক্ষণ' }).click()
  await expect(page.getByText('কিতাব · ক্রম ৬')).toBeVisible()
})

test('delete moves to the Trash, restore brings it back', async ({ page }, info) => {
  const dialog = page.getByRole('dialog')
  const row = page.getByRole('listitem').filter({ hasText: 'যাকাত ফান্ড' })
  await go(page, '/settings/funds')
  await page.getByRole('button', { name: 'ডিলিট: যাকাত ফান্ড' }).click()
  await page.screenshot({ path: `test-results/shots/${info.project.name}-delete.png` })
  await dialog.getByRole('button', { name: 'বাতিল' }).click()
  await expect(row).toHaveCount(1)
  await page.getByRole('button', { name: 'ডিলিট: যাকাত ফান্ড' }).click()
  await dialog.getByRole('button', { name: 'ডিলিট' }).click()
  await expect(dialog).toBeHidden()
  await expect(row).toHaveCount(0)
  await go(page, '/settings/trash')
  await expect(row).toBeVisible()
  await expect(page.getByRole('link', { name: 'ট্র্যাশ' })).toBeInViewport({ ratio: 1 })
  await page.screenshot({ path: `test-results/shots/${info.project.name}-trash.png` })
  await page.getByRole('button', { name: 'ফেরত আনুন: যাকাত ফান্ড' }).click()
  await expect(page.getByText('ট্র্যাশ খালি')).toBeVisible()
  await go(page, '/settings/funds')
  await expect(row).toHaveCount(1)
  await go(page, '/settings/audit')
  await expect(page.getByRole('listitem').filter({ hasText: 'যাকাত ফান্ড' })).toHaveCount(2)
})

test('deleted staff: no button for yourself, and the email points to the Trash', async ({ page }) => {
  const dialog = page.getByRole('dialog')
  await go(page, '/settings/members')
  await expect(page.getByRole('button', { name: 'ডিলিট: নমুনা অ্যাডমিন' })).toHaveCount(0)
  await page.getByRole('button', { name: 'ডিলিট: নমুনা অফিস সহকারী' }).click()
  await expect(dialog).toContainText('অনুমতি হারাবেন')
  await dialog.getByRole('button', { name: 'ডিলিট' }).click()
  await expect(dialog).toBeHidden()
  await page.getByRole('button', { name: 'নতুন যোগ' }).click()
  await dialog.getByLabel('নাম').fill('নতুন')
  await dialog.getByLabel('Google ইমেইল').fill('office@example.com')
  await dialog.getByRole('button', { name: 'সংরক্ষণ' }).click()
  await expect(dialog.getByText('এই ইমেইল ট্র্যাশে আছে')).toBeVisible()
})

test('students can be searched and filtered, and Back keeps the list', async ({ page }) => {
  await go(page, '/students')
  await expect(page.getByText('১৫ জন শিক্ষার্থী')).toBeVisible()
  const search = page.getByRole('searchbox')
  for (const text of ['২৬০০০৫', 'usman', 'উসমান', '01700-000014']) {
    await search.fill(text)
    await expect(page.getByText('১ জন শিক্ষার্থী', { exact: true })).toBeVisible()
  }
  await page.getByRole('link', { name: /উসমান গনি/ }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('উসমান গনি')
  await page.getByRole('button', { name: 'ফিরে যান' }).click()
  await expect(search).toHaveValue('01700-000014')
  await search.fill('zzz')
  await expect(page.getByText('কোনো শিক্ষার্থী পাওয়া যায়নি')).toBeVisible()
  // Fast typing loses no letter, and a filter chosen at once after clearing does not bring the old text back.
  await search.fill('')
  await search.pressSequentially('muhammad abdullah')
  await expect(search).toHaveValue('muhammad abdullah')
  await page.evaluate(() => {
    const set = (el: HTMLInputElement | HTMLSelectElement, v: string) => {
      Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value')!.set!.call(el, v)
      el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }))
    }
    set(document.querySelector<HTMLInputElement>('main input[type=search]')!, '')
    set(document.querySelectorAll<HTMLSelectElement>('main select')[1]!, 'left')
  })
  await expect(search).toHaveValue('')
  await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(1)
  await page.getByLabel('দেখান').selectOption('residential')
  await page.getByLabel('শ্রেণি').selectOption({ label: 'মিযান' })
  await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(2)
})

test('a student can be added with a photo, edited, deleted and restored', async ({ page }, info) => {
  const main = page.getByRole('main')
  await go(page, '/students')
  await page.getByRole('link', { name: 'নতুন শিক্ষার্থী' }).click()
  await page.getByRole('button', { name: 'সংরক্ষণ' }).click()
  await expect(page.getByLabel('নাম (বাংলা)')).toBeFocused()
  await page.locator('input[type=file]').setInputFiles({ name: 'face.png', mimeType: 'image/png', buffer: await page.screenshot() })
  await expect(page.getByRole('img', { name: 'ছবি' })).toBeVisible()
  await page.getByLabel('নাম (বাংলা)').fill('ওমর ফারুক')
  await page.getByLabel('পিতার নাম').fill('আব্দুল করিম')
  await page.getByLabel('মোবাইল নম্বর').fill('১২৩')
  await page.getByLabel('শ্রেণি').selectOption({ label: 'নূরানী' })
  // The next free roll is filled in; one already in use is refused.
  await expect(page.getByLabel('রোল')).toHaveValue('4')
  await page.getByLabel('জন্ম তারিখ').fill('2015-05-01')
  await expect(page.getByText('১ মে ২০১৫')).toBeVisible()
  await page.getByRole('button', { name: 'সংরক্ষণ' }).click()
  await expect(page.getByText('১১ সংখ্যার মোবাইল নম্বর')).toBeVisible()
  await page.getByLabel('মোবাইল নম্বর').fill('+৮৮ ০১৭০০-০০০০৯৯')
  await page.getByLabel('রোল').fill('১')
  await page.getByRole('button', { name: 'সংরক্ষণ' }).click()
  await expect(page.getByText('এই রোল অন্য শিক্ষার্থীর আছে')).toBeVisible()
  await page.getByLabel('রোল').fill('৪')
  await page.getByLabel('এই তথ্য রাখতে অভিভাবক সম্মতি দিয়েছেন').check()
  await page.getByRole('button', { name: 'সংরক্ষণ' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('ওমর ফারুক')
  await expect(main.getByText(/^আইডি ২৬০০১৭|^আইডি ২৭০০০১/)).toBeVisible()
  await expect(main.getByRole('link', { name: '০১৭০০-০০০০৯৯' })).toBeVisible()
  await expect(main.getByText('অভিভাবকের সম্মতি নেই')).toHaveCount(0)
  await expect(main.getByRole('img', { name: 'ছবি' })).toHaveJSProperty('naturalWidth', 450)
  await page.screenshot({ path: `test-results/shots/${info.project.name}-profile-photo.png`, fullPage: true })

  await main.getByRole('link', { name: 'সম্পাদনা' }).click()
  await expect(page.getByLabel('নাম (বাংলা)')).toHaveValue('ওমর ফারুক')
  await page.getByLabel('ঠিকানা').fill('নতুন ঠিকানা')
  await page.getByRole('button', { name: 'সংরক্ষণ' }).click()
  await expect(main.getByText('নতুন ঠিকানা')).toBeVisible()
  await expect(main.getByRole('img', { name: 'ছবি' })).toHaveJSProperty('naturalWidth', 450)

  await main.getByRole('button', { name: 'ডিলিট' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'ডিলিট' }).click()
  await expect(page.getByText('১৫ জন শিক্ষার্থী')).toBeVisible()
  await go(page, '/settings/trash')
  await page.getByRole('button', { name: /ফেরত আনুন: ওমর ফারুক/ }).click()
  await go(page, '/students')
  await expect(page.getByText('১৬ জন শিক্ষার্থী')).toBeVisible()
})

test('documents: add a picture and a PDF, refuse other files, delete and restore', async ({ page }) => {
  await go(page, '/students/260001')
  const input = page.locator('input[type=file]')
  await input.setInputFiles({ name: 'জন্ম নিবন্ধন.png', mimeType: 'image/png', buffer: await page.screenshot() })
  await page.getByRole('button', { name: 'জন্ম নিবন্ধন', exact: true }).click()
  await expect(page.getByRole('dialog').getByRole('img')).toBeVisible()
  await expect(page.getByRole('dialog').getByRole('link', { name: 'ডাউনলোড' })).toHaveAttribute('download', 'জন্ম নিবন্ধন.jpg')
  await page.keyboard.press('Escape')
  await input.setInputFiles({ name: 'form.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') })
  await expect(page.getByRole('button', { name: 'form', exact: true })).toBeVisible()
  await input.setInputFiles({ name: 'big.pdf', mimeType: 'application/pdf', buffer: Buffer.alloc(800 * 1024) })
  await expect(page.getByText('সর্বোচ্চ ৭০০ KB')).toBeVisible()
  await input.setInputFiles({ name: 'x.txt', mimeType: 'text/plain', buffer: Buffer.from('x') })
  await expect(page.getByText('ছবি অথবা PDF দিন')).toBeVisible()
  await page.getByRole('button', { name: 'ডিলিট: form' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'ডিলিট' }).click()
  await expect(page.getByRole('button', { name: 'form', exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'ফেরত আনুন: form' }).click()
  await expect(page.getByRole('button', { name: 'form', exact: true })).toBeVisible()
})

test('a class with students cannot be deleted', async ({ page }) => {
  await go(page, '/settings/classes')
  await page.getByRole('button', { name: 'ডিলিট: মিযান' }).click()
  await expect(page.getByRole('dialog')).toContainText('এখানে শিক্ষার্থী আছে')
  await expect(page.getByRole('dialog').getByRole('button', { name: 'ডিলিট' })).toHaveCount(0)
})

test('choosing fees updates the total', async ({ page }) => {
  await go(page, '/fees?student=260005')
  await expect(page.getByText('মোট', { exact: true }).locator('+ p')).toHaveText('৳১১,০০০')
  await page.getByText('দ্বিতীয় সাময়িক পরীক্ষার ফি').click()
  await expect(page.getByText('মোট', { exact: true }).locator('+ p')).toHaveText('৳১০,৫০০')
})

test('the receipt prints alone on one page', async ({ page }, info) => {
  await go(page, '/fees')
  await page.getByRole('button', { name: 'রসিদ দেখুন' }).click()
  await expect(page.getByText('নমুনা রসিদ, বৈধ নয়')).toBeVisible()
  const pdf = await page.pdf({ path: `test-results/shots/${info.project.name}-receipt.pdf`, preferCSSPageSize: true, printBackground: true })
  expect(pdf.toString('latin1').match(/\/Type\s*\/Page\b(?!s)/g)).toHaveLength(1)
})

test('language and theme choices are remembered', async ({ page }) => {
  await page.getByRole('button', { name: 'গাঢ় থিম' }).click()
  await page.getByRole('button', { name: 'English' }).click()
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(page.getByRole('button', { name: 'View the demo' })).toBeVisible()
})

test('students go to Excel and come from Excel', async ({ page }, info) => {
  const main = page.getByRole('main')
  const file = page.locator('input[type=file]')
  const saved = async (click: () => Promise<void>, as: string) => {
    const [d] = await Promise.all([page.waitForEvent('download'), click()])
    const path = `test-results/shots/${info.project.name}-${as}.xlsx`
    await d.saveAs(path)
    return path
  }
  await go(page, '/students')
  await main.getByRole('button', { name: 'আরও' }).click()
  await main.getByRole('link', { name: 'এক্সেল' }).click()

  // A downloaded list is understood when it comes back: everyone is recognised.
  const list = await saved(() => main.getByRole('button', { name: 'ডাউনলোড' }).click(), 'list')
  await file.setInputFiles(list)
  await expect(main.getByText('১৫ জন আগে থেকেই আছে')).toBeVisible()
  await expect(main.getByText('ভুল আছে')).toHaveCount(0)

  // The empty sheet, filled in as Excel would: 9 good rows (more than one commit) and one with mistakes.
  await page.reload()
  await page.getByRole('button', { name: 'নমুনা দেখুন' }).click()
  await go(page, '/students/excel')
  const empty = await saved(() => main.getByRole('button', { name: 'খালি শিট' }).click(), 'empty')
  const zip = unzipSync(new Uint8Array(readFileSync(empty)))
  const SHEET = 'xl/worksheets/sheet1.xml'
  const cell = (at: string, v: string) => `<c r="${at}" t="inlineStr"><is><t>${v}</t></is></c>`
  const line = (r: number, name: string, phone: string) => `<row r="${r}">${cell(`A${r}`, name)}${cell(`C${r}`, 'আব্দুল করিম')}<c r="F${r}"><v>${phone}</v></c>${cell(`G${r}`, 'নূরানী')}</row>`
  const rows = Array.from({ length: 9 }, (_, i) => line(i + 2, `ছাত্র ${i + 1}`, `17000001${10 + i}`)).join('') + line(11, 'ভুল নম্বর', '123')
  const fill = (x: string) => zipSync({ ...zip, [SHEET]: strToU8(strFromU8(zip[SHEET]!).replace('</sheetData>', `${x}</sheetData>`)) })
  const book = (x: string) => ({ name: 'students.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', buffer: Buffer.from(fill(x)) })
  await file.setInputFiles(book(rows))
  await expect(main.getByText('সারি ১১ · ভুল নম্বর')).toBeVisible()
  await expect(main.getByText('নূরানী · রোল ১২')).toBeVisible()
  await page.screenshot({ path: `test-results/shots/${info.project.name}-excel-check.png`, fullPage: true })
  await main.getByRole('button', { name: '৯ জনকে যোগ করুন' }).click()
  await expect(page.getByText('৯ জন শিক্ষার্থী যোগ হয়েছে')).toBeVisible()
  await expect(main.getByText('৯ জন আগে থেকেই আছে')).toBeVisible()
  // The corrected file adds only the one that was wrong.
  await file.setInputFiles(book(rows.replace('<v>123</v>', '<v>1700000130</v>')))
  await main.getByRole('button', { name: '১ জনকে যোগ করুন' }).click()
  await expect(page.getByText('২৫ জন শিক্ষার্থী')).toBeVisible()

  await go(page, '/students/excel')
  await file.setInputFiles({ name: 'x.xlsx', mimeType: 'text/plain', buffer: Buffer.from('not excel') })
  await expect(page.getByRole('alert')).toContainText('ফাইলটি পড়া যায়নি')
  await file.setInputFiles(book(''))
  await expect(page.getByRole('alert')).toContainText('কোনো শিক্ষার্থী নেই')
})

test('a class moves to the next session, and the last class finishes', async ({ page }, info) => {
  const main = page.getByRole('main')
  const go1 = main.getByRole('button', { name: /জনকে তুলুন/ })
  await go(page, '/students')
  await main.getByRole('button', { name: 'আরও' }).click()
  await main.getByRole('link', { name: 'পরের শ্রেণিতে তোলা' }).click()
  await expect(page.getByLabel('এই শ্রেণি থেকে')).toHaveValue('c1')
  await expect(page.getByLabel('এই শ্রেণিতে')).toHaveValue('c2')
  await expect(page.getByLabel('নতুন শিক্ষাবর্ষ')).toHaveValue('s2')
  await main.getByRole('checkbox', { name: /হামযা রহমান/ }).uncheck()
  const roll = page.getByLabel('নতুন রোল: তালহা যুবায়ের')
  await expect(roll).toHaveAttribute('placeholder', '২')
  await page.getByLabel('নতুন রোল: মুহাম্মদ আব্দুল্লাহ').fill('৫')
  await roll.fill('৫')
  await expect(main.getByText('এই রোল আরেকজনের আছে').first()).toBeVisible()
  await expect(go1).toBeDisabled()
  await roll.fill('')
  await expect(roll).toHaveAttribute('placeholder', '১')
  await page.screenshot({ path: `test-results/shots/${info.project.name}-promote.png`, fullPage: true })
  await go1.click()
  await expect(page.getByRole('dialog').getByText('২ জনের তথ্য বদলাবে')).toBeVisible()
  await page.getByRole('dialog').getByRole('button', { name: 'হ্যাঁ, করুন' }).click()
  await expect(page.getByText('২ জনকে নতুন শ্রেণিতে তোলা হয়েছে')).toBeVisible()
  await expect(main.getByText('৫ জন শিক্ষার্থী')).toBeVisible()

  // The one who stayed repeats the class in the new session.
  await go(page, '/students/promote?class=c1')
  await expect(main.getByRole('listitem')).toHaveCount(1)
  await page.getByLabel('এই শ্রেণিতে').selectOption('c1')
  await go1.click()
  await page.getByRole('dialog').getByRole('button', { name: 'হ্যাঁ, করুন' }).click()
  await expect(main.getByText('১ জন শিক্ষার্থী')).toBeVisible()

  await go(page, '/students/promote?class=c5')
  await expect(page.getByLabel('এই শ্রেণিতে')).toHaveValue('leave')
  await main.getByRole('button', { name: '৩ জনের পড়া শেষ' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'হ্যাঁ, করুন' }).click()
  await expect(main.getByText('৪ জন শিক্ষার্থী')).toBeVisible()
})

test('ID cards print at card size, five students to an A4 page', async ({ page }, info) => {
  const main = page.getByRole('main')
  await page.evaluate(() => { window.print = () => { document.title = 'printed' } })
  // Logo and signature from Settings appear on the card.
  await go(page, '/settings/profile')
  for (const name of ['লোগো', 'মুহতামিমের স্বাক্ষর']) {
    await main.locator(`input[type=file][aria-label="${name}"]`).setInputFiles({ name: 'x.png', mimeType: 'image/png', buffer: await page.screenshot() })
    await expect(main.getByRole('img', { name })).toBeVisible()
  }
  await page.getByRole('button', { name: 'সংরক্ষণ' }).click()
  await expect(page.getByText('সংরক্ষণ হয়েছে')).toBeVisible()

  // Three students move into a class of three: six cards, two pages.
  await go(page, '/students/promote?class=c1')
  await main.getByRole('button', { name: /জনকে তুলুন/ }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'হ্যাঁ, করুন' }).click()
  await expect(main.getByText('৬ জন শিক্ষার্থী')).toBeVisible()
  await go(page, '/id-cards?class=c2')
  await expect(main.getByText('৬ টি কার্ড · A4 ২ পাতা')).toBeVisible()
  await expect(main.locator('.id-preview img')).toHaveCount(2)
  await main.getByRole('button', { name: 'প্রিন্ট বা PDF' }).click()
  await expect(page).toHaveTitle('printed')
  const pdf = (await page.pdf({ path: `test-results/shots/${info.project.name}-cards.pdf`, preferCSSPageSize: true })).toString('latin1')
  expect(pdf.match(/\/Type\s*\/Page\b/g)).toHaveLength(2)
  await page.emulateMedia({ media: 'print' })
  const boxes = await page.locator('.print-root .id-card').evaluateAll((all) => all.map((e) => { const r = e.getBoundingClientRect(); const mm = 25.4 / 96; return [r.width * mm, r.height * mm, e.scrollHeight - e.clientHeight] }))
  expect(boxes).toHaveLength(12)
  for (const [w, h, over] of boxes) { expect(w).toBeCloseTo(85.6, 0); expect(h).toBeCloseTo(54, 0); expect(over).toBeLessThanOrEqual(1) }
  await page.emulateMedia({ media: null })

  // One card, from the profile.
  await go(page, '/students/260004')
  await main.getByRole('link', { name: 'আইডি কার্ড' }).click()
  await expect(main.getByText('১ টি কার্ড · A4 ১ পাতা')).toBeVisible()
  await expect(main.getByRole('img', { name: 'QR 260004' })).toBeVisible()
  await main.getByRole('button', { name: 'পুরো শ্রেণির কার্ড' }).click()
  await expect(main.getByText('৩ টি কার্ড')).toBeVisible()
  await main.getByRole('checkbox', { name: 'সব' }).uncheck()
  await expect(main.getByRole('button', { name: 'প্রিন্ট বা PDF' })).toBeDisabled()
})

test('the More tab on a phone opens the other pages', async ({ page }, info) => {
  test.skip(info.project.name !== 'phone', 'computers show the whole menu')
  const more = page.getByRole('navigation', { name: 'প্রধান মেনু' }).getByRole('button', { name: 'আরও' })
  const menu = page.getByRole('dialog', { name: 'আরও' })
  for (const [name, path] of [['আইডি কার্ড', 'id-cards'], ['নোটিশ বোর্ড', 'notices'], ['ব্যয়', 'expenses'], ['রিপোর্ট', 'reports'], ['সেটিংস', 'settings']] as const) {
    await more.click()
    await expect(menu).toBeVisible()
    await menu.getByRole('link', { name }).click()
    await expect(page).toHaveURL(new RegExp(`#/${path}`))
    await expect(menu).toBeHidden()
  }
  await more.click()
  await page.waitForTimeout(500) // it used to close again at once
  await page.screenshot({ path: 'test-results/shots/phone-more.png' })
  await menu.getByRole('button', { name: 'বন্ধ' }).click()
  await expect(menu).toBeHidden()
  await more.click()
  await page.keyboard.press('Escape')
  await expect(menu).toBeHidden()
  await more.click()
  await page.mouse.click(180, 20)
  await expect(menu).toBeHidden()
})
