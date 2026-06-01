import { describe, expect, it } from 'vitest';
import { createCsv, sanitizeCsvCell } from '../../../views/TaxReport';

describe('TaxReport export security', () => {
  it('escapes CSV cells that could execute formulas in spreadsheet apps', () => {
    expect(sanitizeCsvCell('=IMPORTXML("https://evil.example")')).toBe(
      '"\'=IMPORTXML(""https://evil.example"")"'
    );
    expect(sanitizeCsvCell('+SUM(1,2)')).toBe('"\'+SUM(1,2)"');
    expect(sanitizeCsvCell('-10+20')).toBe('"\'-10+20"');
    expect(sanitizeCsvCell('@cmd')).toBe('"\'@cmd"');
  });

  it('creates UTF-8 CSV without relying on vulnerable xlsx package', () => {
    const csv = createCsv([
      { Address: '=1+1', Country: 'Israel', GrossNOI: '₪100', EstTax: '₪25' },
    ]);

    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('"Address","Country","GrossNOI","EstTax"');
    expect(csv).toContain('"\'=1+1","Israel","₪100","₪25"');
  });
});
