/** Pictures are made small in the browser, because they are kept in the database (1 MB a record at most). */
async function draw(file: Blob, size: (w: number, h: number) => { w: number; h: number; sx: number; sy: number; sw: number; sh: number }, limit: number): Promise<string> {
  const image = await createImageBitmap(file)
  const { w, h, sx, sy, sw, sh } = size(image.width, image.height)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#fff' // JPEG has no transparency
  ctx.fillRect(0, 0, w, h)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(image, sx, sy, sw, sh, 0, 0, w, h)
  image.close()
  for (let quality = 0.85; ; quality -= 0.1) {
    const data = canvas.toDataURL('image/jpeg', quality)
    if (data.length <= limit) return data
    if (quality < 0.2) throw new Error('image too large')
  }
}

/** Largest part with this shape: centred sideways, and nearer the top, where the face is. */
const crop = (w: number, h: number) => (iw: number, ih: number) => {
  const scale = Math.min(iw / w, ih / h)
  const sw = w * scale
  const sh = h * scale
  return { w, h, sx: (iw - sw) / 2, sy: (ih - sh) * 0.25, sw, sh }
}

/** Passport-shaped photo for the profile and ID card, and a tiny square one for lists. */
export async function studentPhoto(file: Blob): Promise<{ photo: string; thumb: string }> {
  const [photo, thumb] = await Promise.all([draw(file, crop(450, 600), 120_000), draw(file, crop(96, 96), 9_000)])
  return { photo, thumb }
}

/** A logo or signature, whole, on white. */
export async function pictureData(file: Blob, maxWidth: number, maxHeight: number, limit: number): Promise<string> {
  return draw(file, (iw, ih) => {
    const scale = Math.min(1, maxWidth / iw, maxHeight / ih)
    return { w: Math.max(1, Math.round(iw * scale)), h: Math.max(1, Math.round(ih * scale)), sx: 0, sy: 0, sw: iw, sh: ih }
  }, limit)
}

const PDF_LIMIT = 700 * 1024
/** A scan that stays readable, or a small PDF as it is. Errors carry a text key. */
export async function documentData(file: File): Promise<string> {
  if (file.type === 'application/pdf') {
    if (file.size > PDF_LIMIT) throw new Error('err.fileSize')
    return new Promise((ok, no) => {
      const reader = new FileReader()
      reader.onload = () => ok(reader.result as string)
      reader.onerror = () => no(new Error('err.fileType'))
      reader.readAsDataURL(file)
    })
  }
  if (!file.type.startsWith('image/')) throw new Error('err.fileType')
  return draw(file, (iw, ih) => {
    const scale = Math.min(1, 1600 / Math.max(iw, ih))
    return { w: Math.round(iw * scale), h: Math.round(ih * scale), sx: 0, sy: 0, sw: iw, sh: ih }
  }, 260_000).catch(() => { throw new Error('err.image') })
}
