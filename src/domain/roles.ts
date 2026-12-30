// Who may do what. firestore.rules enforces the same table; change both together
// (tests/rules/rules.test.ts checks the rules side).
export const ROLES = ['admin', 'accountant', 'office', 'viewer'] as const
export type Role = (typeof ROLES)[number]

export type Permission =
  | 'settings.write'
  | 'members.manage'
  | 'audit.read'
  | 'records.delete'
  | 'students.write'
  | 'notices.write'
  | 'money.write'
  | 'money.cancel'
  | 'money.discount'

const GRANTS: Record<Role, readonly Permission[]> = {
  admin: ['settings.write', 'members.manage', 'audit.read', 'records.delete', 'students.write', 'notices.write', 'money.write', 'money.cancel', 'money.discount'],
  accountant: ['money.write'],
  office: ['students.write', 'notices.write'],
  viewer: [],
}

export const can = (role: Role, permission: Permission): boolean => GRANTS[role].includes(permission)
