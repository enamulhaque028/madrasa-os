// node tools/video/sounds.mjs <folder>   makes the background music and the small sounds, from nothing but arithmetic, so nobody else's rights are involved
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
const dir = `${process.argv[2]}/sounds`
fs.mkdirSync(dir, { recursive: true })
const RATE = 48000
const save = (name, left, right, filter) => {
  const data = Buffer.alloc(left.length * 8)
  for (let i = 0; i < left.length; i++) { data.writeFloatLE(left[i], i * 8); data.writeFloatLE(right[i], i * 8 + 4) }
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-f', 'f32le', '-ar', String(RATE), '-ac', '2', '-i', '-', '-af', filter, '-c:a', 'pcm_s16le', `${dir}/${name}.wav`], { input: data, maxBuffer: 1e9 })
}
let seed = 7
const chance = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
const hz = (note) => 440 * 2 ** ((note - 69) / 12)

// Slow, warm chords in D with soft, piano-like notes. Everything wraps round the end, so it can be repeated without a seam.
const BAR = 6, chords = [[50, 57, 62, 66, 69], [47, 54, 62, 66, 69], [43, 55, 59, 62, 66], [45, 57, 61, 64, 69], [50, 57, 62, 66, 73], [47, 59, 62, 66, 69], [52, 55, 59, 62, 67], [45, 57, 59, 64, 69],
  // the second part
  [43, 55, 59, 62, 69], [45, 57, 61, 64, 71], [42, 57, 61, 64, 69], [47, 59, 62, 66, 73], [43, 55, 59, 62, 66], [50, 57, 62, 66, 69], [52, 55, 59, 62, 66], [45, 57, 61, 64, 69]]
const melody = [[0, 78], [2, 81], [4.5, 76], null, [0, 74], [3, 78], null, [1.5, 73], [0, 76], [3, 74], null, [0, 78], [2, 76], null, [0, 74], [3, 71],
  [0, 83], [2, 81], [0, 81], [3, 78], [1.5, 79], [0, 78], null, [0, 76], null, [0, 81], [2, 78], null, [0, 74], [3, 76], [0, 78], null]
const total = chords.length * 2 * BAR * RATE
const L = new Float32Array(total), R = new Float32Array(total)
const note = (start, seconds, f, gain, pan, shape, voices) => {
  const from = Math.round(start * RATE), n = Math.round(seconds * RATE)
  for (const [mult, amount, drift] of voices) {
    const step = (2 * Math.PI * f * mult * (1 + drift)) / RATE, phase = chance() * 6.28
    for (let i = 0; i < n; i++) {
      const v = Math.sin(phase + step * i) * amount * gain * shape(i / RATE, seconds, mult)
      const at = (from + i) % total
      L[at] += v * (1 - pan); R[at] += v * pan
    }
  }
}
const swell = (t, long) => Math.sin(Math.PI * Math.min(1, t / long)) ** 1.2
const pluck = (t, long, mult) => Math.min(1, t / 0.012) * Math.exp(-t * (0.9 + mult * 0.55)) * Math.min(1, (long - t) / 0.3)
for (let b = 0; b < chords.length * 2; b++) {
  const chord = chords[b % chords.length]
  chord.forEach((n, k) => note(b * BAR - 1.5 + (b ? 0 : total / RATE), BAR + 3, hz(n), k ? 0.05 : 0.075, 0.3 + 0.1 * k, swell, [[1, 1, 0.0011], [1, 1, -0.0013], [2, 0.16, 0.0007], [3, 0.05, 0]]))
  // A quiet broken chord flows underneath, a little uneven, as a hand would play it.
  if (b % 8 < 6) (b % 16 < 8 ? [0, 2, 3, 4, 3, 2] : [0, 3, 2, 4, 2, 3]).forEach((k, q) => note(b * BAR + q * (BAR / 6) + 0.02 * chance(), 3.2, hz(chord[k] + (k ? 0 : 12)), 0.03 + 0.008 * chance(), 0.35 + 0.3 * chance(), pluck, [[1, 1, 0], [2, 0.28, 0.0004], [3, 0.08, 0]]))
  const m = melody[b]
  if (m) note(b * BAR + m[0], 5, hz(m[1] - 12), 0.055, 0.42 + 0.16 * chance(), pluck, [[1, 1, 0], [2, 0.32, 0.0004], [3, 0.1, 0], [4, 0.03, 0]])
}
// Two rounds go through the echo and the second is kept, so the echo of the end is already there at the beginning.
const twice = (x) => { const y = new Float32Array(total * 2); y.set(x); y.set(x, total); return y }
save('music', twice(L), twice(R), `aecho=0.9:0.6:61|97|149|211:0.32|0.26|0.2|0.14,lowpass=f=3200,highpass=f=70,atrim=start=${total / RATE}:end=${(2 * total) / RATE},asetpts=PTS-STARTPTS,volume=-3dB`)

// A mouse button: two tiny, dull taps, down and up.
const tap = new Float32Array(RATE * 0.16)
for (const [at, g] of [[0.002, 1], [0.075, 0.45]]) for (let i = 0; i < RATE * 0.03; i++) { const t = i / RATE; tap[Math.round(at * RATE) + i] += g * Math.exp(-t * 330) * (0.5 * Math.sin(2 * Math.PI * 1150 * t) + 0.35 * Math.sin(2 * Math.PI * 420 * t) + 0.3 * (chance() * 2 - 1)) }
save('click', tap, tap, 'lowpass=f=3800,highpass=f=180')

// A breath of air when a new part begins.
const air = [0, 1].map(() => { const x = new Float32Array(RATE * 1.6); let a = 0, b = 0; for (let i = 0; i < x.length; i++) { const p = i / x.length, w = 0.015 + 0.05 * Math.sin(Math.PI * p); a += w * (chance() * 2 - 1 - a); b += w * (a - b); x[i] = b * 3.2 * Math.sin(Math.PI * p ** 0.75) ** 2 } return x })
save('air', air[0], air[1], 'highpass=f=550,highpass=f=550')
