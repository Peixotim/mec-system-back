import { IdPipe } from './id.pipe.js';

it('keeps a well formed id', () => {
  const id = '0b8f6a4e-3c2d-4f1a-9b7e-5d6c8a9f0e1b';
  expect(new IdPipe().transform(id)).toBe(id);
});

it.each(['abc', '', "1' OR '1'='1"])('answers 404 to %j', (id) => {
  expect(() => new IdPipe().transform(id)).toThrow(
    expect.objectContaining({ message: 'Registro não encontrado.', status: 404 }),
  );
});
