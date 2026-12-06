import { can, permissionsOf, roles, type Permission } from './permissions.js';

const matrix: Record<Permission, string[]> = {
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
};

it.each(Object.entries(matrix))('grants %s exactly to the agreed roles', (permission, allowed) => {
  expect(roles.filter((role) => can(role, permission as Permission))).toEqual(allowed);
});

it('lists the permissions of a role', () => {
  expect(permissionsOf('mechanic')).toEqual([
    'service.write',
    'status.change',
    'order.open',
    'inspection.write',
  ]);
});
