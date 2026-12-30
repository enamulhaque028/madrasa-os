import { describe, expect, it } from 'vitest'
import { dateText, groupBd, parseTaka, searchKey, taka, todayInDhaka } from '@/domain/format'
import { ROLES, can } from '@/domain/roles'
import { memberSchema, sessionSchema } from '@/domain/schemas'
import { createDemoSource } from '@/data/demo'

describe('amounts', () => {
  it('groups by lakh and crore', () => {
    expect([0, 999, 1000, 125000, 12345678].map(groupBd)).toEqual(['0', '999', '1,000', '1,25,000', '1,23,45,678'])
    expect(taka(-1500, 'bn')).toBe('-৳১,৫০০')
  })
  it('reads Bangla and English digits, and refuses anything unclear', () => {
    expect(parseTaka('১,২৫০')).toBe(1250)
    expect(parseTaka('৳ 1250')).toBe(1250)
    for (const bad of ['', '12.50', '-5', '1e3', 'abc']) expect(parseTaka(bad)).toBeNull()
  })
})

describe('dates', () => {
  it('formats without shifting the day', () => expect(dateText('2027-01-05', 'bn')).toBe('৫ জানুয়ারি ২০২৭'))
  it('uses the Bangladesh day', () => expect(todayInDhaka(new Date('2026-12-30T19:00:00Z'))).toBe('2026-12-31'))
})

describe('search', () => {
  it('treats both encodings of য় as the same letter', () => {
    expect(searchKey('আয়েশা')).toBe(searchKey('আ\u09AF\u09BCেশা'))
    expect(searchKey('আ\u09DFেশা')).toBe(searchKey('আ\u09AF\u09BCেশা'))
    expect(searchKey(' রোল  ১২ ')).toBe('রোল 12')
  })
})

describe('roles', () => {
  it('keeps money and settings apart', () => {
    expect(can('office', 'money.write')).toBe(false)
    expect(can('accountant', 'money.cancel')).toBe(false)
    expect(can('viewer', 'students.write')).toBe(false)
    expect(can('admin', 'members.manage')).toBe(true)
    expect(ROLES.filter((r) => can(r, 'records.delete'))).toEqual(['admin'])
  })
})

describe('schemas', () => {
  it('normalises staff email', () =>
    expect(memberSchema.parse({ email: ' Staff@Example.COM ', name: 'ক', role: 'office', active: true }).email).toBe('staff@example.com'))
  it('refuses a session that ends before it starts', () =>
    expect(sessionSchema.safeParse({ name: 'x', startsOn: '2027-01-01', endsOn: '2026-01-01', active: true }).success).toBe(false))
})

describe('demo source', () => {
  it('saves, notifies and logs', async () => {
    const s = createDemoSource()
    let names: string[] = []
    s.watch('funds', (rows) => (names = rows.map((r) => r.name)), () => {})
    await s.save('funds', null, { name: 'নতুন', restricted: false, active: true }, 'নতুন')
    expect(names).toContain('নতুন')
    expect((await s.recentAudit(5))[0]).toMatchObject({ action: 'create', summary: 'নতুন' })
  })
})
