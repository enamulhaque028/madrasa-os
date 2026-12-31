// node tools/video/join.mjs <folder>   puts the filmed chapters, the voice and the sounds together, with subtitles and chapter marks
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import { CHAPTERS } from './script.mjs'
const [dir] = process.argv.slice(2)
const run = (...a) => execFileSync('ffmpeg', ['-y', '-v', 'error', ...a])
const stamp = (t) => { const ms = Math.round(t * 1000); const p = (n, w = 2) => String(n).padStart(w, '0'); return `${p(Math.floor(ms / 3.6e6))}:${p(Math.floor(ms / 6e4) % 60)}:${p(Math.floor(ms / 1000) % 60)},${p(ms % 1000, 3)}` }
let at = 0, n = 0, srt = '', meta = ';FFMETADATA1\ntitle=মাদ্রাসা ম্যানেজমেন্ট: ব্যবহার নির্দেশিকা\n'
const list = [], cues = []
for (const c of CHAPTERS) {
  const d = `${dir}/${c.id}`
  const cut = JSON.parse(fs.readFileSync(`${d}/cut.json`, 'utf8'))
  // Pictures come only when something changes; the film needs thirty a second.
  if (!fs.existsSync(`${d}/film.mp4`) || fs.statSync(`${d}/film.mp4`).mtimeMs < fs.statSync(`${d}/cut.json`).mtimeMs) run('-f', 'concat', '-safe', '0', '-i', `${d}/frames.txt`, '-vf', 'fps=30,scale=1920:1080:in_range=pc:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-tune', 'animation', '-t', String(cut.seconds), `${d}/film.mp4`)
  const seconds = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', `${d}/film.mp4`]))
  // Each line starts where it was said during filming.
  const mix = cut.sounds.map((s, i) => `[${i}:a]adelay=${Math.round(s.at * 1000)}:all=1[a${i}]`).join(';') + `;${cut.sounds.map((_, i) => `[a${i}]`).join('')}amix=inputs=${cut.sounds.length}:normalize=0,apad=whole_dur=${seconds},aformat=sample_rates=48000:channel_layouts=stereo[out]`
  run(...cut.sounds.flatMap((s) => ['-i', s.file]), '-filter_complex', mix, '-map', '[out]', '-t', String(seconds), `${d}/voice.wav`)
  for (const s of cut.sounds) {
    // Long lines are shown in two or three pieces, so each stays short on the screen.
    const text = c.lines[s.line]
    const pieces = text.match(/[^।,]+[।,]?\s*/g).reduce((all, x) => { if (all.length && (all.at(-1) + x).length <= 74) all[all.length - 1] += x; else all.push(x); return all }, [])
    let t = at + s.at
    for (const x of pieces) { const long = s.seconds * (x.length / text.length); srt += `${++n}\n${stamp(t)} --> ${stamp(t + long - 0.04)}\n${x.trim()}\n\n`; t += long }
  }
  meta += `[CHAPTER]\nTIMEBASE=1/1000\nSTART=${Math.round(at * 1000)}\nEND=${Math.round((at + seconds) * 1000)}\ntitle=${c.title}\n`
  console.log(stamp(at).slice(3, 8), c.title)
  // A breath of air opens each chapter. Clicks that follow each other very fast are heard once.
  cues.push({ sound: 'air', at })
  let before = -1
  for (const t of cut.clicks) { if (t - before > 0.4) cues.push({ sound: 'click', at: at + t }); before = t }
  at += seconds
  list.push(c.id)
}
fs.writeFileSync(`${dir}/subtitles.srt`, srt)
fs.writeFileSync(`${dir}/chapters.txt`, meta)
fs.writeFileSync(`${dir}/films.txt`, list.map((id) => `file '${id}/film.mp4'`).join('\n'))
fs.writeFileSync(`${dir}/voices.txt`, list.map((id) => `file '${id}/voice.wav'`).join('\n'))

// The small sounds, written into one long, otherwise silent file.
const LEVEL = { click: 0.14, air: 0.04 }
const pcm = Object.fromEntries(Object.keys(LEVEL).map((k) => [k, execFileSync('ffmpeg', ['-v', 'error', '-i', `${dir}/sounds/${k}.wav`, '-f', 's16le', '-ar', '48000', '-ac', '2', '-'], { maxBuffer: 1e9 })]))
const track = Buffer.alloc(Math.ceil(at * 48000) * 4)
for (const { sound, at: t } of cues) {
  const from = Math.round(t * 48000) * 4, data = pcm[sound]
  for (let i = 0; i < data.length && from + i < track.length - 1; i += 2) track.writeInt16LE(Math.max(-32768, Math.min(32767, track.readInt16LE(from + i) + Math.round(data.readInt16LE(i) * LEVEL[sound]))), from + i)
}
fs.writeFileSync(`${dir}/effects.pcm`, track)
run('-f', 'concat', '-i', `${dir}/voices.txt`, '-af', 'loudnorm=I=-16:TP=-1.5:LRA=9', '-ar', '48000', '-ac', '2', `${dir}/voice.wav`)

// The music stays far below the voice, sinks further while someone speaks, and comes and goes softly.
const mix = `[3:a]afade=t=in:d=3,afade=t=out:st=${at - 5}:d=5,volume=4dB[m];[1:a]asplit[v][key];[m][key]sidechaincompress=threshold=0.02:ratio=1.6:attack=250:release=1200:knee=6[low];[v][2:a][low]amix=inputs=3:normalize=0:duration=first,alimiter=limit=0.84:level=0[out]`
run('-f', 'concat', '-i', `${dir}/films.txt`, '-i', `${dir}/voice.wav`, '-f', 's16le', '-ar', '48000', '-ac', '2', '-i', `${dir}/effects.pcm`, '-stream_loop', '-1', '-t', String(at), '-i', `${dir}/sounds/music.wav`, '-i', `${dir}/subtitles.srt`, '-i', `${dir}/chapters.txt`,
  '-filter_complex', mix, '-map', '0:v', '-map', '[out]', '-map', '4:s', '-map_metadata', '5', '-map_chapters', '5', '-c:v', 'copy', '-ar', '48000', '-c:a', 'aac', '-b:a', '160k', '-c:s', 'mov_text', '-metadata:s:s:0', 'language=ben', '-metadata:s:a:0', 'language=ben', '-t', String(at), '-movflags', '+faststart', `${dir}/মাদ্রাসা-ম্যানেজমেন্ট-ভিডিও.mp4`)
fs.rmSync(`${dir}/effects.pcm`)
console.log('total', stamp(at))
