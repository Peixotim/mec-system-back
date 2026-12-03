import { vehicleStatus } from './vehicleStatus.js';

it.each([
  [[], 'noOrders'],
  [['finished', 'finished'], 'ready'],
  [['finished', 'open'], 'inService'],
  [['awaitingApproval'], 'inService'],
] as const)('reads %j as %s', (statuses, expected) => {
  expect(vehicleStatus([...statuses])).toBe(expected);
});
