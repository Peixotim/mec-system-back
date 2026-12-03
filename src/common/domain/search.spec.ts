import { searchTerm } from './search.js';

it('ignores accents, case and punctuation', () => {
  expect(searchTerm(' João ABC-1D23 ')).toBe('joaoabc1d23');
});

it('leaves nothing that a LIKE pattern would read', () => {
  expect(searchTerm('50%_\\')).toBe('50');
});
