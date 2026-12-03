import { parseMoney } from './money.js';

it.each([
  ['1.234,56', 123456],
  ['320', 32000],
  ['45.5', 4550],
  ['1.234', 123400],
  ['R$ 10,00', 1000],
  ['0', 0],
  ['abc', null],
  ['', null],
  ['-5', null],
  ['1,234,5', null],
  ['1.234.56', null],
  ['12.34.56', null],
  ['1.2.3', null],
  ['12.34,00', null],
  ['1.234.567,89', 123456789],
])('parses %j', (input, cents) => {
  expect(parseMoney(input)).toBe(cents);
});
