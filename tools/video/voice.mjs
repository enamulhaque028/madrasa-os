// Cuts the recorded narration (voice/raw/<chapters>.wav) into one file per line, at the pauses between lines.
import fs from 'node:fs'
import { spawnSync } from 'node:child_process'
import { AGAIN, CHAPTERS, TAKES } from './script.mjs'
const dir = `${process.argv[2]}/voice`
const out = {}
fs.mkdirSync(`${dir}/lines`, { recursive: true })
const textOf = (id, i) => ({ id, i, text: CHAPTERS.find((c) => c.id === id).lines[i] })
for (const take of [...TAKES, ...Object.keys(AGAIN)]) {
  const again = AGAIN[take]
  const raw = `${dir}/raw/${again ? take : take.join('-')}.wav`
  const lines = again ? again.map(([id, i]) => textOf(id, i)) : take.flatMap((id) => CHAPTERS.find((c) => c.id === id).lines.map((_, i) => textOf(id, i)))
  if (!fs.existsSync(raw)) { console.log('missing', raw); if (!again) for (const id of take) out[id] = lines.filter((l) => l.id === id).map((l) => ({ file: '', seconds: l.text.length / 13.5 })); continue }
  const log = spawnSync('ffmpeg', ['-hide_banner', '-i', raw, '-af', 'silencedetect=noise=-40dB:d=0.1', '-f', 'null', '-']).stderr.toString()
  const total = Number(spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', raw]).stdout)
  const starts = [...log.matchAll(/silence_start: ([\d.]+)/g)].map((m) => Number(m[1]))
  const ends = [...log.matchAll(/silence_end: ([\d.]+)/g)].map((m) => Number(m[1]))
  const gaps = starts.map((s, k) => ({ s, e: ends[k] ?? total })).filter((g) => g.s > 0.4 && g.e < total - 0.3)
  // Speaking time grows with the text; short stops inside a line cost less than ones between lines.
  const size = (t) => t.length + 5 * (t.match(/[।,?]/g)?.length ?? 0)
  const whole = lines.reduce((a, l) => a + size(l.text), 0)
  const best = [new Map([[-1, { cost: 0, path: [] }]])]
  lines.forEach((l, n) => {
    const want = (size(l.text) / whole) * total
    const now = new Map()
    for (const [from, b] of best[n]) {
      const at = from < 0 ? 0 : gaps[from].e
      const ends = n === lines.length - 1 ? [gaps.length] : gaps.map((_, k) => k).filter((k) => k > from)
      for (const k of ends) {
        const stop = k === gaps.length ? total : gaps[k].s
        const pause = k === gaps.length ? 1 : gaps[k].e - gaps[k].s
        const cost = b.cost + ((stop - at - want) / (0.12 * want + 0.35)) ** 2 + 6 * Math.max(0, 1 - pause)
        if (!now.has(k) || now.get(k).cost > cost) now.set(k, { cost, path: [...b.path, [at, stop]] })
      }
    }
    best.push(now)
  })
  const { path, cost } = best.at(-1).get(gaps.length)
  console.log(String(take), total.toFixed(1), 's, fit', (cost / lines.length).toFixed(2))
  lines.forEach((l, n) => {
    const [a, b] = path[n]
    const file = `${dir}/lines/${l.id}-${l.i + 1}.wav`
    const from = Math.max(0, a - 0.06), long = Math.min(total, b + 0.16) - from
    // Cut after decoding: jumping ahead with -ss lands in the wrong place in these files.
    spawnSync('ffmpeg', ['-y', '-v', 'error', '-i', raw, '-af', `atrim=start=${from}:duration=${long},asetpts=PTS-STARTPTS,afade=t=in:d=0.03,afade=t=out:st=${long - 0.08}:d=0.08`, '-ar', '48000', file])
    ;(out[l.id] ??= [])[l.i] = { file, from, seconds: long, pace: +(l.text.length / long).toFixed(1) }
  })
}
fs.writeFileSync(`${dir}/voice.json`, JSON.stringify(out, null, 1))
for (const [id, l] of Object.entries(out)) console.log(id.padEnd(10), l.map((x) => `${x.seconds.toFixed(1)}(${x.pace ?? '-'})`).join(' '))
