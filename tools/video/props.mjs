// Makes the invented files that the video "uploads": a drawn photo, a sample paper and an Excel list.
import fs from 'node:fs'
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import { chromium } from '@playwright/test'
const [base, out] = process.argv.slice(2)
fs.mkdirSync(out, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 600, height: 760 } })
await page.setContent('<body style="margin:0;background:#cfe0ee"><svg viewBox="0 0 300 380" width="600" height="760"><path d="M30 380c0-90 50-120 120-120s120 30 120 120z" fill="#f7f7f2"/><path d="M125 235h50v45q-25 22-50 0z" fill="#c98f68"/><ellipse cx="150" cy="180" rx="58" ry="70" fill="#d9a27a"/><path d="M90 160q0-85 60-85t60 85q-60-28-120 0z" fill="#fff" stroke="#ddd" stroke-width="3"/><path d="M150 285v95" stroke="#ccc" stroke-width="3"/></svg>')
await page.screenshot({ path: `${out}/photo.png` })
await page.setContent('<body style="margin:0;padding:70px 50px;font:22px/2.1 \'Kohinoor Bangla\';text-align:center;border:12px double #2c6b52;height:590px"><h1 style="font-size:36px;margin:0">জন্ম নিবন্ধন সনদ</h1><p style="color:#b33">নমুনা, আসল কাগজ নয়</p><p>নাম: ওমর ফারুক<br>পিতা: আব্দুল করিম<br>জন্ম তারিখ: ০১/০৫/২০১৫<br>নিবন্ধন নম্বর: ০০০০ নমুনা ০০০০</p>')
await page.screenshot({ path: `${out}/জন্ম নিবন্ধন.png` })
await page.goto(base)
await page.getByRole('button', { name: 'নমুনা দেখুন' }).click()
await page.evaluate(() => { location.hash = '/students/excel' })
const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /খালি শিট/ }).click()])
const zip = unzipSync(new Uint8Array(fs.readFileSync(await file.path())))
const SHEET = 'xl/worksheets/sheet1.xml'
const cell = (at, text) => `<c r="${at}" t="inlineStr"><is><t>${text}</t></is></c>`
const line = (r, name, father, phone, group) => `<row r="${r}">${cell(`A${r}`, name)}${cell(`C${r}`, father)}<c r="F${r}"><v>${phone}</v></c>${cell(`G${r}`, group)}</row>`
const rows = [['মুহাম্মদ আনাস', 'আব্দুর রহিম', '1700000121', 'নূরানী'], ['সাজিদ হাসান', 'মাহবুব আলম', '1700000122', 'নাযেরা'], ['রাফি আহমদ', 'জহির উদ্দিন', '17000', 'নূরানী'], ['তানভীর ইসলাম', 'শফিকুল ইসলাম', '1700000124', 'নূরানী']].map((x, i) => line(i + 2, ...x)).join('')
fs.writeFileSync(`${out}/students.xlsx`, zipSync({ ...zip, [SHEET]: strToU8(strFromU8(zip[SHEET]).replace('</sheetData>', `${rows}</sheetData>`)) }))
await browser.close()
