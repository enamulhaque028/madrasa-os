// Drawn pictures for the demo. No real person's photo is ever used; the students have no faces on purpose.
const svg = (w: number, h: number, body: string) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`)}`

const BACKS = ['#cfe3ec', '#dbe8d5', '#efe3cf', '#d9dcef']
const SKINS = ['#c98f63', '#b57b50', '#d9a679', '#a56c44']
const SHIRTS = ['#ffffff', '#e8eef5', '#f4efe2', '#dcebe3', '#e9e3f0']
const CAPS = ['#ffffff', '#f3f0e6', '#1f4d3d', '#ffffff', '#26364d']

/** A student in a cap, for the photo (450 x 600) and, cut square, for lists. */
function drawing(i: number, w: number, h: number, view: string) {
  const [back, skin, shirt, cap] = [BACKS[i % 4]!, SKINS[(i * 7 + 1) % 4]!, SHIRTS[(i * 3) % 5]!, CAPS[(i * 2) % 5]!]
  return svg(w, h, `<svg viewBox="${view}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice"><rect width="450" height="600" fill="${back}"/>`
    + `<path d="M30 600c0-120 70-165 150-180h90c80 15 150 60 150 180z" fill="${shirt}"/><path d="M182 340h86v78q-43 52-86 0z" fill="${skin}"/><path d="M182 372q43 34 86 0v18q-43 34-86 0z" fill="#000" opacity=".12"/>`
    + `<path d="M176 414l49 62 49-62 16 10-52 82h-26l-52-82z" fill="${shirt}" stroke="#b9c4c9" stroke-width="3"/><path d="M225 500v100" stroke="#b9c4c9" stroke-width="3"/>`
    + `<ellipse cx="128" cy="262" rx="15" ry="26" fill="${skin}"/><ellipse cx="322" cy="262" rx="15" ry="26" fill="${skin}"/><path d="M130 215c0-60 40-95 95-95s95 35 95 95v55c0 62-46 108-95 108s-95-46-95-108z" fill="${skin}"/>`
    + `<path d="M126 238c-4-22 0-40 6-50h186c6 10 10 28 6 50-8-22-18-30-30-32H156c-12 2-22 10-30 32z" fill="#231a16"/><path d="M124 200c0-72 42-108 101-108s101 36 101 108q-101-26-202 0z" fill="${cap}" stroke="#9aa8a4" stroke-width="2.5"/><path d="M124 200q101-26 202 0v-18q-101-26-202 0z" fill="#000" opacity=".1"/></svg>`)
}
export const samplePhoto = (i: number) => drawing(i, 450, 600, '0 0 450 600')
export const sampleThumb = (i: number) => drawing(i, 96, 96, '65 70 320 320')

export const SAMPLE_LOGO = svg(200, 200, '<circle cx="100" cy="100" r="97" fill="#0d6b4e"/><circle cx="100" cy="100" r="88" fill="none" stroke="#e2b95b" stroke-width="3"/>'
  + '<path d="M58 118c0-34 26-42 42-66 16 24 42 32 42 66z" fill="#fff"/><path d="M100 52V36" stroke="#e2b95b" stroke-width="4"/><circle cx="100" cy="33" r="5" fill="#e2b95b"/><path d="M36 146V84l8-14 8 14v62zM148 146V84l8-14 8 14v62z" fill="#fff"/><path d="M52 118h96v28H52z" fill="#fff"/><path d="M88 146v-16c0-9 12-10 12-18 0 8 12 9 12 18v16z" fill="#0d6b4e"/><path d="M46 154q54-14 54 2 0-16 54-2v12q-54-14-54 2 0-16-54-2z" fill="#e2b95b"/>')
export const SAMPLE_SIGNATURE = svg(300, 110, '<g fill="none" stroke="#1c2f6b" stroke-linecap="round" stroke-linejoin="round" stroke-width="4.5"><path d="M18 74c18-30 34-58 42-48 8 12-26 58-16 60 12 2 26-46 38-44 9 2-10 34 0 36 12 2 18-30 30-30 9 0-4 26 6 28 12 2 16-24 28-24 10 0 0 22 10 22 14 0 22-46 40-52 12-2 2 34-8 46-8 9-18 4-6-4 22-14 50-20 100-28"/><path d="M52 98c60-10 130-16 206-14" stroke-width="3"/></g>')
