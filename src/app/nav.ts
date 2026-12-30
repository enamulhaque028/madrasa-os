import { BadgeDollarSign, BarChart3, HandCoins, IdCard, LayoutDashboard, Megaphone, ReceiptText, Settings, Users, type LucideIcon } from 'lucide-react'
import type { Key } from '@/ui/i18n'

export type NavItem = { path: string; label: Key; short?: Key; icon: LucideIcon; phase?: number }
export const NAV: { group: Key | null; items: NavItem[] }[] = [
  { group: null, items: [{ path: '/', label: 'nav.dashboard', icon: LayoutDashboard }] },
  { group: 'nav.group.people', items: [
    { path: '/students', label: 'nav.students', icon: Users, phase: 2 },
    { path: '/id-cards', label: 'nav.idCards', icon: IdCard, phase: 2 },
    { path: '/notices', label: 'nav.notices', icon: Megaphone, phase: 5 },
  ] },
  { group: 'nav.group.money', items: [
    { path: '/fees', label: 'nav.fees', icon: BadgeDollarSign, phase: 3 },
    { path: '/donations', label: 'nav.donations', short: 'nav.donations.short', icon: HandCoins, phase: 4 },
    { path: '/expenses', label: 'nav.expenses', icon: ReceiptText, phase: 4 },
    { path: '/reports', label: 'nav.reports', icon: BarChart3, phase: 4 },
  ] },
  { group: 'nav.group.system', items: [{ path: '/settings', label: 'nav.settings', icon: Settings }] },
]
export const PHONE_TABS = ['/', '/students', '/fees', '/donations']
export const ALL_ITEMS = NAV.flatMap((g) => g.items)
