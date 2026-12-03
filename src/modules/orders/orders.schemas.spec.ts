import { parse } from '../../common/validation/parse.js';
import { entrySchema, orderSchema } from './orders.schemas.js';

it('reads the mileage with a thousands separator', () => {
  expect(parse(orderSchema, { complaint: 'Freio', mileageKm: '45.000' }).mileageKm).toBe(45000);
});

it.each(['', '45.5', '-1', '3000001'])('refuses the mileage %j', (mileageKm) => {
  expect(() => parse(orderSchema, { complaint: 'Freio', mileageKm })).toThrow(
    'Informe a quilometragem.',
  );
});

it('rejects a null byte', () => {
  expect(() => parse(orderSchema, { complaint: 'abc\u0000', mileageKm: '1' })).toThrow(
    'Texto inválido.',
  );
});

it('accepts a service without a description', () => {
  expect(parse(entrySchema, { title: 'Troca de óleo' }).description).toBe('');
});
