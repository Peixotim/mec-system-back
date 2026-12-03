// The same simplification as searchTerm, applied by the database to a column.
// ponytail: scans the table; add a trigram index on this expression past tens of thousands of rows.
export const simplified = (column: string) =>
  `regexp_replace(lower(unaccent(${column})), '[^a-z0-9]', '', 'g')`;
