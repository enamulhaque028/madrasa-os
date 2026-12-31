import { banglaText, hijriText } from '@/domain/calendars'
import { toEnDigits } from '@/domain/format'
import type { Notice, Profile } from '@/domain/schemas'
import { useUi } from '@/ui/i18n'

/** A notice on the madrasa's letterhead: the same on screen and paper. A long one goes on to the next page. */
export function NoticePaper({ notice: n, profile }: { notice: Notice; profile?: Profile }) {
  const { t, d, date, phone, lang } = useUi()
  const place = [profile?.addressBn, profile?.phone && `${t('f.phone')}: ${phone(profile.phone)}`, profile?.email].filter(Boolean).join(' · ')
  const facts = [profile?.established && `${t('f.established')}: ${d(toEnDigits(profile.established))}`, profile?.registrationNo && `${t('f.registrationNo')}: ${d(toEnDigits(profile.registrationNo))}`].filter(Boolean).join(' · ')
  return (
    <article className="bg-white text-[16px] leading-[1.75] text-[#14261f]">
      <header className="text-center">
        <p className="font-title text-[13px] text-[#54685f]">{t('not.bismihi')}</p>
        <div className="mt-1 flex items-center gap-4">
          {profile?.logo && <img src={profile.logo} alt="" className="h-20 w-20 shrink-0 object-contain max-sm:h-12 max-sm:w-12 print:h-20 print:w-20" />}
          <div className="min-w-0 flex-1 break-words">
            <p className="font-title text-[28px] font-bold leading-snug text-[#0d6b4e] max-sm:text-xl print:text-[28px]">{profile?.nameBn || t('app.name')}</p>
            {profile?.nameEn && <p className="text-[15px] font-semibold leading-snug max-sm:text-[13px] print:text-[15px]">{profile.nameEn}</p>}
            {place && <p className="text-[13px] leading-snug">{place}</p>}
            {facts && <p className="text-[13px] leading-snug text-[#54685f]">{facts}</p>}
          </div>
          {/* As wide as the logo, so that the name stays in the middle. */}
          {profile?.logo && <span className="w-20 shrink-0 max-sm:hidden print:block" />}
        </div>
        <div className="mt-3 border-t-[3px] border-[#0d6b4e]"><div className="mt-[2px] border-t border-[#c9962f]" /></div>
      </header>
      <div className="mt-3 flex items-start justify-between gap-4 text-[14px] leading-relaxed">
        <p><span className="text-[#54685f]">{t('not.number')}: </span><b>{n.number ? d(n.number) : t('not.state.draft')}</b></p>
        <dl className="whitespace-nowrap text-right">
          <div><dt className="inline text-[#54685f]">{t('fee.date')}: </dt><dd className="inline font-semibold">{date(n.on)}{lang === 'bn' && ' খ্রি.'}</dd></div>
          <div><dt className="sr-only">{t('not.bangla')}</dt><dd>{banglaText(n.on, lang)} {t('not.bangla')}</dd></div>
          <div><dt className="sr-only">{t('not.hijri')}</dt><dd>{hijriText(n.on, n.hijriShift, lang)} {t('not.hijri')}</dd></div>
        </dl>
      </div>
      <p className="mt-6 text-center"><span className="inline-block rounded-full bg-[#0d6b4e] px-7 py-1 font-title text-lg font-bold leading-normal text-white">{t('not.heading')}</span></p>
      <h2 className="mt-4 break-words text-center font-title text-xl font-bold leading-relaxed">{t('not.subject')}: {n.title}</h2>
      <p className="mt-5 whitespace-pre-line break-words [orphans:3] [widows:3]">{n.body}</p>
      <footer className="mt-20 flex break-inside-avoid justify-end">
        <div className="min-w-[180px] max-w-[60%] text-center leading-snug"><p className="border-t border-[#14261f] px-4 pt-1.5 font-semibold">{n.signedBy || t('not.signature')}</p><p className="text-[14px]">{profile?.nameBn}</p></div>
      </footer>
    </article>
  )
}
