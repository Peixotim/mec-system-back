const wholeNumber = /^(\d+|\d{1,3}(\.\d{3})+)$/;

export function parseWhole(input: string): number | null {
  return wholeNumber.test(input) ? Number(input.replace(/\./g, '')) : null;
}
