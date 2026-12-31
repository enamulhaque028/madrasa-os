// node tools/video/record.mjs <site> <folder> [chapter ...]   films chapters into <folder>/<chapter>/
import fs from 'node:fs'
import { CHAPTERS } from './script.mjs'
import { openStage, wait } from './stage.mjs'
import { scenes } from './scenes.mjs'
const [base, folder, ...only] = process.argv.slice(2)
const voice = JSON.parse(fs.readFileSync(`${folder}/voice/voice.json`, 'utf8'))
const props = { photo: `${folder}/props/photo.png`, scan: `${folder}/props/জন্ম নিবন্ধন.png`, book: `${folder}/props/students.xlsx` }
const play = scenes(`${folder}/papers`)
const bn = (n) => String(n).replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[d])
let failed = 0
for (const [i, c] of CHAPTERS.entries()) {
  if (only.length && !only.includes(c.id)) continue
  const out = process.env.FAST ? `${folder}/fast-${c.id}` : `${folder}/${c.id}`
  const phone = c.id === 'phone'
  const stage = await openStage({ base: phone ? `${base}phone-stage.html` : base, out, voice: voice[c.id], touch: phone })
  try {
    if (phone) { const f = stage.page.frameLocator('iframe'); await f.getByRole('button', { name: 'নমুনা দেখুন' }).click(); await wait(1500) }
    await play[c.id](stage, [['intro', 'end'].includes(c.id) ? '' : bn(i), c.title, c.sub], props)
    const cut = await stage.cut()
    if (process.env.FAST) { fs.rmSync(out, { recursive: true, force: true }); console.log(`${c.id} played`); continue }
    console.log(`${c.id}: ${cut.seconds.toFixed(1)} s, ${cut.rate} pictures a second while moving`)
  } catch (err) {
    failed++
    console.error(`${c.id} FAILED: ${err.message.split('\n').slice(0, 4).join(' | ')}\n${err.stack.split('\n').find((l) => l.includes('scenes.mjs')) ?? ''}`)
    await stage.page.screenshot({ path: `${folder}/${c.id}-failed.png` }).catch(() => {})
    await stage.page.context().browser().close().catch(() => {})
  }
}
process.exit(failed ? 1 : 0)
