const platePattern = /^[A-Z]{3}\d[A-Z0-9]\d{2}$/;

export function normalizePlate(input: string): string | null {
  const plate = input.replace(/[\s-]/g, '').toUpperCase();
  return platePattern.test(plate) ? plate : null;
}
