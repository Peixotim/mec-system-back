import { normalizePhone } from './phone.js';

it('reduces the phone to area code and number', () => {
  expect(normalizePhone('+55 (31) 98888-7777')).toBe('31988887777');
  expect(normalizePhone('(31) 3333-4444')).toBe('3133334444');
  expect(normalizePhone('(55) 99999-1111')).toBe('55999991111');
  expect(normalizePhone('98888-7777')).toBeNull();
});
