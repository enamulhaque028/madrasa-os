// Films a browser page: a visible cursor, highlights, title cards, and frames timed with the narration.
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import { chromium } from '@playwright/test'

// FAST=1 plays the scenes quickly, only to print the papers that the film shows afterwards.
const FAST = !!process.env.FAST
export const wait = (ms) => new Promise((go) => setTimeout(go, FAST ? Math.min(ms, 350) : ms))

/** Runs in the page: draws the cursor, clicks, highlights, title card and printed pages. */
const tools = () => {
  const make = (css, html = '') => { const d = document.createElement('div'); d.popover = 'manual'; d.style.cssText = `position:fixed;inset:auto;margin:0;padding:0;border:0;width:auto;height:auto;max-width:none;max-height:none;overflow:visible;background:none;color:inherit;pointer-events:none;${css}`; d.innerHTML = html; document.documentElement.append(d); d.showPopover(); return d }
  // An app window opened later would cover the cursor, so it is lifted above it again.
  const lift = () => { if (film.cursor?.isConnected && !film.card?.isConnected) { film.cursor.hidePopover(); film.cursor.showPopover() } }
  const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2)
  const run = (ms, f) => new Promise((ok) => { const t0 = performance.now(); const step = () => { const t = Math.min(1, (performance.now() - t0) / ms); f(ease(t)); t < 1 ? requestAnimationFrame(step) : ok() }; step() })
  const arrow = '<svg width="30" height="34" viewBox="0 0 30 34" style="filter:drop-shadow(0 2px 3px rgba(0,0,0,.35))"><path d="M3 2l20 18.5h-11l6 11-4.5 2.3-6-11.2L3 29z" fill="#111" stroke="#fff" stroke-width="2" stroke-linejoin="round"/></svg>'
  const film = {
    x: 900, y: 500,
    start(touch) { film.touch = touch; film.cursor = make('left:0;top:0;', touch ? '<div style="width:30px;height:30px;margin:-15px;border-radius:50%;background:rgba(13,107,78,.35);border:2px solid #0d6b4e"></div>' : arrow); film.cursor.style.opacity = film.card?.isConnected ? 0 : 1; film.put() },
    put() { film.cursor.style.transform = `translate(${film.x - (film.touch ? 0 : 3)}px,${film.y - (film.touch ? 0 : 2)}px)` },
    async move(x, y) { lift(); const [a, b] = [film.x, film.y]; const far = Math.hypot(x - a, y - b); if (far < 2) return; await run(Math.min(950, 330 + far * 0.7), (t) => { film.x = a + (x - a) * t; film.y = b + (y - b) * t; film.put() }) },
    async drift([dx, dy]) { if (film.touch || film.sheet?.isConnected || film.card?.isConnected) return; await film.move(Math.max(260, Math.min(1240, film.x + dx)), Math.max(60, Math.min(680, film.y + dy))) },
    click() { const c = make(`left:${film.x - 24}px;top:${film.y - 24}px;width:48px;height:48px;border-radius:50%;border:4px solid #e2a93b;`); void run(420, (t) => { c.style.transform = `scale(${0.3 + t})`; c.style.opacity = 1 - t }).then(() => c.remove()) },
    async mark(box) { lift(); const m = make(`left:${box.x - 6}px;top:${box.y - 6}px;width:${box.width + 12}px;height:${box.height + 12}px;border-radius:14px;border:3.5px solid #e2a93b;box-shadow:0 0 0 5px rgba(226,169,59,.22);opacity:0`); film.marks = [...(film.marks ?? []), m]; await run(250, (t) => { m.style.opacity = t }) },
    async unmark() { const all = film.marks ?? []; film.marks = []; await run(200, (t) => all.forEach((m) => { m.style.opacity = 1 - t })); all.forEach((m) => m.remove()) },
    async scroll(by) { const from = scrollY; await run(Math.min(1300, 500 + Math.abs(by)), (t) => scrollTo(0, from + by * t)) },
    title(n, title, sub) { if (film.cursor) film.cursor.style.opacity = 0; film.card = make('inset:0;width:100vw;height:100vh;display:grid;place-items:center;background:#0a3d2e;color:#fff;text-align:center', `<div><svg viewBox="0 0 100 100" width="92" height="92" style="margin:0 auto 22px"><g fill="none" stroke="#e2b95b" stroke-width="4"><rect x="22" y="22" width="56" height="56"/><rect x="22" y="22" width="56" height="56" transform="rotate(45 50 50)"/></g><circle cx="50" cy="50" r="9" fill="#e2b95b"/></svg>${n ? `<p style="color:#e2b95b;font:600 22px 'Hind Siliguri';margin:0 0 8px">পর্ব ${n}</p>` : ''}<h1 style="font:700 58px/1.35 'Noto Serif Bengali';margin:0">${title}</h1><p style="font:500 26px 'Hind Siliguri';margin:14px 0 0;color:#cfe3da">${sub}</p></div>`) },
    async untitle() { await run(500, (t) => { film.card.style.opacity = 1 - t }); film.card.remove(); film.card = null; if (film.cursor) film.cursor.style.opacity = 1 },
    async paper(images) { film.sheet = make('inset:0;width:100vw;height:100vh;background:rgba(8,30,23,.72);display:flex;gap:28px;justify-content:center;align-items:center;opacity:0', images.map((s) => `<img src="${s.src}" style="${s.wide ? 'width:78%' : 'height:92%'};background:#fff;box-shadow:0 18px 50px rgba(0,0,0,.45);border-radius:3px">`).join('')); await Promise.all([...film.sheet.querySelectorAll('img')].map((i) => i.decode())); await run(350, (t) => { film.sheet.style.opacity = t }); film.sheet.querySelectorAll('img').forEach((i) => i.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.07)' }], { duration: 9000, fill: 'forwards', easing: 'ease-in-out' })) },
    async unpaper() { await run(300, (t) => { film.sheet.style.opacity = 1 - t }); film.sheet.remove() },
    /** A picture made for the video: `spots` are parts that can be pointed at by name. */
    async board(html) { film.sheet = make('inset:0;width:100vw;height:100vh;background:rgba(8,30,23,.72);display:flex;justify-content:center;align-items:center;opacity:0', html); await Promise.all([...film.sheet.querySelectorAll('img')].map((i) => i.decode())); lift(); await run(350, (t) => { film.sheet.style.opacity = t }) },
    show(name) { film.sheet.querySelectorAll(`[data-show="${name}"]`).forEach((e) => { e.style.transition = 'opacity .45s, transform .45s'; e.style.opacity = 1; e.style.transform = 'none' }) },
    text(name, value) { film.sheet.querySelector(`[data-spot="${name}"]`).textContent = value },
    spot(name) { const b = film.sheet.querySelector(`[data-spot="${name}"]`).getBoundingClientRect(); return { x: b.x, y: b.y, width: b.width, height: b.height } },
    async fade() { const d = make('inset:0;width:100vw;height:100vh;background:#0a3d2e;opacity:0'); await run(500, (t) => { d.style.opacity = t }) },
  }
  window.film = film
}

export async function openStage({ base, out, voice, touch }) {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--force-device-scale-factor=1.5', '--hide-scrollbars', '--font-render-hinting=none'] })
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5, locale: 'bn-BD', timezoneId: 'Asia/Dhaka', colorScheme: 'light', acceptDownloads: true })
  const page = await context.newPage()
  await page.clock.setFixedTime('2026-12-31T06:00:00Z')
  await page.addInitScript(tools)
  await page.addInitScript(() => { window.print = () => {} })
  // The phone chapter shows the site inside a drawn phone.
  await page.route('**/phone-stage.html', (r) => r.fulfill({ contentType: 'text/html; charset=utf-8', body: `<body style="margin:0;height:100vh;display:flex;align-items:center;justify-content:center;gap:110px;background:#0a3d2e;color:#fff;font-family:'Hind Siliguri','Kohinoor Bangla'"><div style="width:380px"><p style="color:#e2b95b;font-size:22px;font-weight:600;margin:0">মোবাইলে</p><h1 style="font-size:46px;line-height:1.35;margin:8px 0">হাতের মুঠোয় পুরো মাদ্রাসা</h1><p style="font-size:21px;color:#cfe3da;line-height:1.7">একই ঠিকানা, একই তথ্য।</p></div><div style="background:#111;padding:12px;border-radius:44px;box-shadow:0 20px 60px rgba(0,0,0,.45)"><iframe src="./" style="width:330px;height:664px;border:0;border-radius:33px;background:#fff;display:block"></iframe></div>` }))
  await page.goto(base)
  await page.evaluate(() => document.fonts.ready)
  const clicks = []
  const film = (name, ...args) => { if (name === 'click') clicks.push(Date.now() / 1000); return page.evaluate(([n, a]) => window.film[n](...a), [name, args]) }

  fs.rmSync(out, { recursive: true, force: true })
  fs.mkdirSync(out, { recursive: true })
  const frames = [], sounds = []
  let last = Promise.resolve()
  const cdp = await context.newCDPSession(page)
  cdp.on('Page.screencastFrame', (f) => {
    const file = `${String(frames.length).padStart(6, '0')}.jpg`
    frames.push({ file, at: f.metadata.timestamp })
    last = fs.promises.writeFile(`${out}/${file}`, Buffer.from(f.data, 'base64'))
    cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {})
  })

  const box = async (target) => {
    await target.waitFor({ state: 'visible', timeout: 8000 })
    const b = await target.boundingBox()
    // Brings it well inside the picture, as a person scrolls.
    if (b.y < 90 || b.y + Math.min(b.height, 500) > 640) {
      const inPage = await target.evaluate((e) => !e.closest('[role=dialog]') && e.ownerDocument === document && document.documentElement.scrollHeight > innerHeight + 4)
      if (inPage) await film('scroll', b.y - 250)
      else await target.evaluate((e) => e.scrollIntoView({ behavior: 'smooth', block: 'center' }))
      await wait(inPage ? 100 : 650)
      return target.boundingBox()
    }
    return b
  }
  const stage = {
    page, film, touch,
    async to(target, spot = 0.5) { const b = await box(target); await film('move', b.x + Math.min(b.width * spot, b.width - 6), b.y + b.height / 2); await page.mouse.move(b.x + Math.min(b.width * spot, b.width - 6), b.y + b.height / 2); return b },
    async click(target, spot) { await stage.to(target, spot); await wait(120); await film('click'); await target.click({ timeout: 8000, ...(spot !== undefined && { position: await target.boundingBox().then((b) => ({ x: Math.min(b.width * spot, b.width - 6), y: b.height / 2 })) }) }); await wait(350) },
    async type(target, text, delay = 40) { await stage.click(target, 0.3); await target.fill(''); await stage.keys(target, text, delay); await wait(200) },
    /** Types inside the page, letter by letter, at a steady pace. */
    keys: (target, text, delay) => target.evaluate(async (e, [t, ms]) => { const set = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e), 'value').set; const parts = [...new Intl.Segmenter('bn').segment(t)].map((x) => x.segment); for (let i = 1; i <= parts.length; i++) { set.call(e, parts.slice(0, i).join('')); e.dispatchEvent(new Event('input', { bubbles: true })); await new Promise((r) => setTimeout(r, ms)) } }, [text, delay]),
    // The browser draws an open list outside the page, where it cannot be filmed, so the choice is made directly.
    async pick(target, option) { await stage.to(target, 0.6); await film('click'); await target.focus(); await wait(250); await target.selectOption(option); await wait(400) },
    async show(target, ms = 1500) { const b = await box(target); await film('mark', b); await wait(ms); await film('unmark') },
    async paper(papers, ms) {
      if (FAST) {
        await wait(350)
        await page.evaluate(() => document.querySelectorAll('[popover]').forEach((e) => { e.style.display = 'none' }))
        for (const x of papers) {
          await page.pdf({ path: `${x.file}.pdf`, preferCSSPageSize: true })
          execFileSync('swift', [new URL('pdf2png.swift', import.meta.url).pathname, `${x.file}.pdf`, x.file])
          if (x.wide) execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', `${x.file}-1.png`, '-vf', 'crop=iw:ih/2:0:0', `${x.file}-half.png`])
        }
        await page.evaluate(() => document.querySelectorAll('[popover]').forEach((e) => { e.style.display = '' }))
        return
      }
      const images = papers.map((x) => ({ wide: x.wide, src: `data:image/png;base64,${fs.readFileSync(`${x.file}-${x.wide ? 'half' : 1}.png`).toString('base64')}` }))
      await film('paper', images); await wait(ms); await film('unpaper')
    },
    scroll: (by) => film('scroll', by),
    async point(name, click) { const b = await film('spot', name); await film('move', b.x + b.width / 2, b.y + b.height / 2); if (click) await film('click'); await wait(300); return b },
    async showSpot(name, ms) { await film('mark', await film('spot', name)); await wait(ms); await film('unmark') },
    /** Says one line while `work` happens on the screen, and waits for whichever ends last. */
    async say(i, work = async () => {}) {
      if (!voice[i]) throw new Error(`no line ${i + 1}`)
      const { file, seconds } = voice[i]
      const at = Date.now() / 1000
      sounds.push({ file, at, seconds, line: i })
      await work()
      const rest = at + seconds + 0.7 - Date.now() / 1000
      if (rest < -1.2) console.log(`  ${out.split('/').pop()} line ${i + 1}: the screen took ${(-rest).toFixed(1)} s longer than the voice`)
      if (FAST) return
      // While the voice goes on, the hand on the mouse is never quite still.
      const until = Date.now() + rest * 1000
      for (let k = i; until - Date.now() > 1500; k++) {
        await wait(500)
        await film('drift', [[70, 26], [-46, 38], [52, -34], [-64, -22]][k % 4])
      }
      await wait(Math.max(0, until - Date.now()))
    },
    async roll(title) {
      if (title) await film('title', ...title)
      await film('start', touch)
      await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 95, maxWidth: 1920, maxHeight: 1080 })
      await wait(title ? 2100 : 300)
      if (title) await film('untitle')
      await wait(250)
    },
    async cut() {
      await film('fade')
      const end = Date.now() / 1000 + 0.25
      await wait(300)
      await cdp.send('Page.stopScreencast')
      await wait(200)
      await last
      await browser.close()
      if (FAST) return { seconds: 0, sounds: [] }
      const first = frames[0].at
      const kept = frames.filter((f) => f.at < end)
      const text = kept.map((f, i) => `file '${f.file}'\nduration ${Math.max(0.001, (kept[i + 1]?.at ?? end) - f.at).toFixed(4)}`).join('\n')
      fs.writeFileSync(`${out}/frames.txt`, `${text}\nfile '${kept.at(-1).file}'\n`)
      const gaps = kept.slice(1).map((f, i) => f.at - kept[i].at).filter((g) => g < 0.2)
      const cut = { rate: Math.round(gaps.length / gaps.reduce((a, g) => a + g, 0)), seconds: end - first, sounds: sounds.map((s) => ({ ...s, at: s.at - first })), clicks: clicks.map((t) => t - first) }
      fs.writeFileSync(`${out}/cut.json`, JSON.stringify(cut, null, 1))
      return cut
    },
  }
  return stage
}
