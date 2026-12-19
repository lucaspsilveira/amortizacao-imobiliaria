import { describe, expect, it } from 'vitest';
import { corrigir, mesesEntre, mesValido } from '../src/core/correcao';

describe('mesesEntre', () => {
  it('inclui o mês inicial e o final, virando o ano', () => {
    expect(mesesEntre('2025-11', '2026-02')).toEqual(['2025-11', '2025-12', '2026-01', '2026-02']);
  });
  it('um único mês', () => expect(mesesEntre('2026-05', '2026-05')).toEqual(['2026-05']));
  it('ordem invertida não tem meses', () => expect(mesesEntre('2026-05', '2026-04')).toEqual([]));
  it('valida o formato', () => {
    expect(mesValido('2026-12')).toBe(true);
    for (const m of ['', '2026-13', '2026-1', '12/2026']) expect(mesValido(m)).toBe(false);
  });
});

describe('corrigir', () => {
  it('compõe as variações mês a mês', () => {
    const r = corrigir(1000, ['2026-01', '2026-02'], (m) => (m === '2026-01' ? 10 : -5));
    expect(r.corrigido).toBeCloseTo(1045, 8);
    expect(r.percentual).toBeCloseTo(4.5, 8);
    expect(r.meses.map((x) => Math.round(x.valor))).toEqual([1100, 1045]);
  });
  it('12 meses de 1% ao mês', () => {
    expect(corrigir(100000, mesesEntre('2026-01', '2026-12'), () => 1).corrigido).toBeCloseTo(112682.5, 2);
  });
});
