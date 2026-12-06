export const roles = ['owner', 'mechanic', 'attendant', 'finance'] as const;

export type Role = (typeof roles)[number];

const grants = {
  'service.write': ['owner', 'mechanic'],
  'status.change': ['owner', 'mechanic', 'attendant'],
  'order.open': ['owner', 'mechanic', 'attendant'],
  'inspection.write': ['owner', 'mechanic', 'attendant'],
  'customers.write': ['owner', 'attendant'],
  'quote.write': ['owner', 'attendant', 'finance'],
  'cost.view': ['owner', 'finance'],
  'revenue.view': ['owner', 'finance'],
  'team.manage': ['owner'],
  'order.delete': ['owner'],
} satisfies Record<string, Role[]>;

export type Permission = keyof typeof grants;

export const can = (role: Role, permission: Permission) =>
  (grants[permission] as Role[]).includes(role);

export const permissionsOf = (role: Role) =>
  (Object.keys(grants) as Permission[]).filter((permission) => can(role, permission));
