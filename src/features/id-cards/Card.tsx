import { useMemo } from 'react'
import { encode } from 'uqr'
import type { ClassRoom, Profile, Session, Student, WithId } from '@/domain/schemas'
import { Star } from '@/ui/Logo'
import { useUi, type Key } from '@/ui/i18n'

// Sizes are in millimetres and points: this is a printed thing, 85.6 x 54 mm like a bank card.
// Colours are fixed, so a card looks the same in the dark theme.
export type CardData = { student: WithId<Student>; photo: string; profile?: Profile; classRoom?: ClassRoom; session?: Session }

function Code({ text }: { text: string }) {
  const { size, path } = useMemo(() => {
    const { data, size } = encode(text, { ecc: 'Q', border: 0 })
    return { size, path: data.flatMap((row, y) => row.flatMap((on, x) => (on ? [`M${x} ${y}h1v1h-1z`] : []))).join('') }
  }, [text])
  return <svg viewBox={`0 0 ${size} ${size}`} className="block h-[21mm] w-[21mm]" shapeRendering="crispEdges" role="img" aria-label={`QR ${text}`}><path d={path} fill="#000" /></svg>
}

const Rows = ({ rows }: { rows: [Key, string][] }) => {
  const { t } = useUi()
  return <dl className="space-y-[0.6mm] text-[7.6pt] leading-[1.25]">{rows.map(([k, v]) => v && <div key={k} className="flex gap-[1mm]"><dt className="w-[15mm] shrink-0 text-[#54685f]">{t(k)}</dt><dd className={`-mt-[0.6mm] line-clamp-4 pt-[0.6mm] min-w-0 flex-1 break-words font-semibold ${v.length > 60 ? 'text-[6.8pt]' : ''}`}>{v}</dd></div>)}</dl>
}
/** Long names get smaller letters instead of being cut. */
const fit = (text: string, sizes: [number, string][], smallest: string) => sizes.find(([max]) => text.length <= max)?.[1] ?? smallest

export function CardFront({ student: s, photo, profile, classRoom, session }: CardData) {
  const { t, d, lang } = useUi()
  const madrasa = (lang === 'en' && profile?.nameEn) || profile?.nameBn || t('app.name')
  const [name, other] = lang === 'en' && s.nameEn ? [s.nameEn, s.nameBn] : [s.nameBn, s.nameEn]
  return (
    <article className="id-card flex flex-col">
      <header className="flex h-[13.5mm] shrink-0 items-center gap-[2mm] border-b-[0.7mm] border-[#c9962f] bg-[#0a3d2e] px-[3mm] text-white">
        <span className="grid h-[10mm] w-[10mm] shrink-0 place-items-center overflow-hidden rounded-full bg-white">{profile?.logo ? <img src={profile.logo} alt="" className="h-[8.6mm] w-[8.6mm] object-contain" /> : <Star className="h-[8.4mm] w-[8.4mm] text-[#0d6b4e]" />}</span>
        <span className="min-w-0 flex-1"><span className={`-mt-[1mm] line-clamp-2 pt-[1mm] font-title font-bold leading-[1.2] ${fit(madrasa, [[28, 'text-[11pt]'], [44, 'text-[8.6pt]']], 'text-[7.4pt]')}`}>{madrasa}</span>{profile?.addressBn && madrasa.length <= 44 && <span className="block truncate text-[6.4pt] leading-[1.3] text-[#d6e8df]">{profile.addressBn}</span>}</span>
      </header>
      <div className="relative flex min-h-0 flex-1 gap-[3.5mm] px-[3mm] pt-[2.6mm]">
        <div className="w-[22mm] shrink-0 text-center">
          <span className="grid h-[28mm] w-[22mm] place-items-center overflow-hidden rounded-[1mm] border-[0.4mm] border-[#0d6b4e] bg-white text-[7pt] text-[#7b8a83]">{photo ? <img src={photo} alt="" className="h-full w-full object-cover" /> : t('stu.photo')}</span>
          <span className="mt-[1mm] block rounded-[0.8mm] bg-[#0d6b4e] py-[0.3mm] text-[8pt] font-bold leading-[1.4] tracking-wide text-white">{d(s.id)}</span>
        </div>
        <div className="relative flex min-w-0 flex-1 flex-col">
          <p className={`-mt-[1mm] line-clamp-3 break-words pt-[1mm] font-title font-bold leading-[1.25] text-[#0d6b4e] ${fit(name, [[22, 'text-[12pt]'], [36, 'text-[9.6pt]']], 'text-[8pt]')}`}>{name}</p>
          {other && <p className="mb-[1mm] truncate text-[7pt] leading-[1.35] text-[#54685f]">{other}</p>}
          <Rows rows={[['stu.class', classRoom?.name ?? '-'], ['stu.roll', d(s.roll)], ['f.session', session?.name ?? '-'], ['card.blood', s.bloodGroup]]} />
          <span className="absolute bottom-[1.6mm] right-0 w-[23mm] text-center text-[6.4pt] leading-[1.3]">{profile?.signature && <img src={profile.signature} alt="" className="mx-auto mb-[0.4mm] h-[6.2mm] max-w-full object-contain" />}<span className="block border-t-[0.2mm] border-[#14261f] pt-[0.3mm]">{t('card.principal')}</span></span>
        </div>
      </div>
    </article>
  )
}

export function CardBack({ student: s, profile, session }: CardData) {
  const { t, d, date, phone, lang } = useUi()
  const madrasa = (lang === 'en' && profile?.nameEn) || profile?.nameBn || t('app.name')
  return (
    <article className="id-card flex flex-col">
      <div className="relative flex min-h-0 flex-1 items-center gap-[4mm] px-[4mm]">
        <span aria-hidden className="absolute inset-0 overflow-hidden"><Star className="absolute -bottom-[7mm] -left-[6mm] h-[34mm] w-[34mm] text-[#0d6b4e] opacity-[0.06]" /></span>
        <div className="relative min-w-0 flex-1"><Rows rows={[['stu.guardian', s.guardianName || s.fatherName], ['card.mobile', phone(s.phone)], ['f.addressBn', s.address], ['card.valid', session ? date(session.endsOn) : '']]} /></div>
        <div className="shrink-0 text-center"><Code text={s.id} /><span className="mt-[0.8mm] block text-[8pt] font-bold leading-none tracking-wide">{d(s.id)}</span></div>
      </div>
      <footer className="shrink-0 border-t-[0.7mm] border-[#c9962f] bg-[#0a3d2e] px-[3mm] py-[1.6mm] text-center text-[6.8pt] leading-[1.4] text-[#d6e8df]"><p>{t('card.found')}</p><p className="line-clamp-2 font-semibold text-white">{[madrasa, profile?.addressBn, d(profile?.phone ?? '')].filter(Boolean).join(' · ')}</p></footer>
    </article>
  )
}
