import { parse } from '../../common/validation/parse.js';
import { customerSchema, customerUpdateSchema } from './customers.schemas.js';

const base = { name: 'Ana', phone: '31988887777' };

it('normalizes the form strings', () => {
  const value = { name: ' Ana ', phone: '(31) 98888-7777', accessCode: ' 123456 ' };
  expect(parse(customerSchema, value)).toEqual({ ...base, accessCode: '123456' });
});

it('draws a blank access code at random with six digits', () => {
  expect(parse(customerSchema, base).accessCode).toMatch(/^\d{6}$/);
  expect(parse(customerSchema, { ...base, accessCode: '  ' }).accessCode).toMatch(/^\d{6}$/);
});

it('keeps a chosen code and refuses anything else', () => {
  expect(parse(customerSchema, { ...base, accessCode: '004217' }).accessCode).toBe('004217');
  for (const accessCode of ['12345', '1234567', '12a456']) {
    expect(() => parse(customerSchema, { ...base, accessCode })).toThrow(
      'O código de acesso tem 6 números.',
    );
  }
});

it('tells an absent code from a blank one on update', () => {
  expect(parse(customerUpdateSchema, base).accessCode).toBeUndefined();
  expect(parse(customerUpdateSchema, { ...base, accessCode: '' }).accessCode).toMatch(/^\d{6}$/);
});

it.each([
  [{}, 'Informe o nome.'],
  [{ name: 5, phone: '31988887777' }, 'Informe o nome.'],
  [{ name: 'Ana' }, 'Informe o celular com DDD.'],
])('uses the field message for %j', (value, message) => {
  expect(() => parse(customerSchema, value)).toThrow(message);
});

it.each([null, undefined, 'text', []])('refuses %j in place of a form', (value) => {
  expect(() => parse(customerSchema, value)).toThrow('Pedido inválido.');
});
