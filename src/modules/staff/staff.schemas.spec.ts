import { parse } from '../../common/validation/parse.js';
import { staffSchema } from './staff.schemas.js';

const member = { name: 'Rafa', username: ' Rafa.N ', role: 'mechanic' };

it('lowercases the user and defaults the password to blank', () => {
  expect(parse(staffSchema, member)).toEqual({
    name: 'Rafa',
    username: 'rafa.n',
    role: 'mechanic',
    password: '',
  });
});

it.each([
  [{ username: 'ab' }, 'Usuário: de 3 a 30 letras, números ou ponto.'],
  [{ role: 'admin' }, 'Escolha o papel.'],
  [{ password: '12345' }, 'A senha precisa de 6 caracteres ou mais.'],
  [{ password: 'x'.repeat(101) }, 'Use no máximo 100 caracteres.'],
])('refuses %j', (change, message) => {
  expect(() => parse(staffSchema, { ...member, ...change })).toThrow(message);
});
