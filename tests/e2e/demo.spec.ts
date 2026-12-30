import { expect, test, type Page } from '@playwright/test'

const PAGES = ['/', '/students', '/id-cards', '/notices', '/fees', '/donations', '/expenses', '/reports',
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
      if (['/', '/students', '/fees', '/settings/members'].includes(path)) await page.screenshot({ path: `test-results/shots/${info.project.name}-${lang}-${path.replace(/\W+/g, '_')}.png`, fullPage: path === '/' })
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

test('students can be searched and lead to the fee screen', async ({ page }) => {
  await go(page, '/students')
  await page.getByRole('searchbox').fill('২৬০০০৫')
  await expect(page.getByText('১ জন শিক্ষার্থী')).toBeVisible()
  await page.getByRole('searchbox').fill('zzz')
  await expect(page.getByText('কোনো শিক্ষার্থী পাওয়া যায়নি')).toBeVisible()
  await page.getByRole('searchbox').fill('উসমান')
  await page.getByRole('link', { name: '৳১১,০০০' }).filter({ visible: true }).click()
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
