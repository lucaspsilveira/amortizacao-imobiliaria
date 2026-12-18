import { describe, expect, it } from 'vitest';
import { lerLista, parcelasDoPlano } from '../src/core/plans';
import { novoPlano } from '../src/core/defaults';
import { acumular, anualParaMensal, correcaoMensal, mensalParaAnual } from '../src/core/rates';

describe('lerLista', () => {
  it('combina números e intervalos', () => {
    expect(lerLista('3, 7,12-15,20,7', 360)).toEqual({ ok: true, parcelas: [3, 7, 12, 13, 14, 15, 20] });
  });
  it('corta no fim do contrato', () => {
    expect(lerLista('358-400', 360)).toEqual({ ok: true, parcelas: [358, 359, 360] });
  });
  it.each(['', '0', '5-3', 'a', '1,,x', '400', '-3', ','])('recusa “%s”', (t) => {
    expect(lerLista(t, 360).ok).toBe(false);
  });
});

describe('parcelasDoPlano', () => {
  const p = (x: object) => parcelasDoPlano({ ...novoPlano(), ...x }, 60);
  it('gera cada recorrência', () => {
    expect(p({ recorrencia: 'mensal', inicio: 3, fim: 5 })).toEqual([3, 4, 5]);
    expect(p({ recorrencia: 'anual', inicio: 12 })).toEqual([12, 24, 36, 48, 60]);
    expect(p({ recorrencia: 'intervalo', inicio: 24, intervalo: 24 })).toEqual([24, 48]);
    expect(p({ recorrencia: 'unica', inicio: 61 })).toEqual([]);
    expect(p({ recorrencia: 'lista', lista: '2,4-5' })).toEqual([2, 4, 5]);
  });
});

describe('taxas', () => {
  it('converte nos dois sentidos', () => {
    expect(anualParaMensal(12)).toBeCloseTo(0.948879, 6);
    expect(mensalParaAnual(1)).toBeCloseTo(12.682503, 6);
    expect(correcaoMensal(2)).toBe(0.165158);
    expect(acumular([1, 1])).toBeCloseTo(2.01, 10);
  });
});
