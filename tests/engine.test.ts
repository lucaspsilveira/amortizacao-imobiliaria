import { describe, expect, it } from 'vitest';
import { analisar, agruparPorAno, mesDaParcela } from '../src/core/compare';
import { novaSimulacao, novoPlano } from '../src/core/defaults';
import type { PlanoExtra, Simulacao } from '../src/core/types';

const plano = (p: Partial<PlanoExtra>): PlanoExtra => ({ ...novoPlano(), ...p });
const sim = (p: Partial<Simulacao>): Simulacao => ({ ...novaSimulacao(), inicio: '2026-12', planos: [], ...p });
const corr = (anual: number) => ({ tipo: 'anual' as const, indice: 'TR', anual, faixas: [] });
const c = (x: number) => Number(x.toFixed(2));
const mensal500 = [plano({ valor: 500, inicio: 1, fim: 359 })];

/** Valores lidos em simuladoramortizacao.com.br em 18/12/2026: 300 mil, 12% a.a., 360 meses. */
describe('casos do site de referência', () => {
  const casos: [string, Partial<Simulacao>, number, number, number, number, number, number][] = [
    ['Price sem extra', { sistema: 'PRICE' }, 360, 1060176.11, 760176.11, 0, 0, 2944.93],
    ['SAC sem extra', { sistema: 'SAC' }, 360, 813818.14, 513818.14, 0, 0, 841.24],
    ['Price com 500 por mês', { sistema: 'PRICE', planos: mensal500 }, 207, 650785.92, 350785.92, 0, 103000, 713.9],
    ['SAC com 500 por mês', { sistema: 'SAC', planos: mensal500 }, 179, 568198.16, 268198.16, 0, 89000, 735.29],
    ['SAC com correção', { sistema: 'SAC', correcao: corr(2) }, 360, 1043445.38, 633383.12, 110062.27, 0, 1523.79],
    ['Price com correção', { sistema: 'PRICE', correcao: corr(2) }, 360, 1449127.4, 979006.54, 170120.86, 0, 5334.34],
    ['Price com correção e 500 por mês', { sistema: 'PRICE', correcao: corr(2), planos: mensal500 }, 217, 793647.04, 420565.8, 73081.24, 108000, 1066.41],
    ['Price misto parcela e prazo', {
      sistema: 'PRICE',
      planos: [
        plano({ recorrencia: 'unica', inicio: 12, valor: 50000, modo: 'parcela' }),
        plano({ recorrencia: 'unica', inicio: 24, valor: 20000, modo: 'prazo' }),
      ],
    }, 249, 686592.32, 386592.32, 0, 70000, 2452.57],
  ];
  it.each(casos)('%s', (_n, p, qtd, total, juros, correcao, extra, ultima) => {
    const r = analisar(sim(p)).comExtra;
    expect(r.quantidade).toBe(qtd);
    expect(c(r.totalPago)).toBe(total);
    expect(c(r.totalJuros)).toBe(juros);
    expect(c(r.totalCorrecao)).toBe(correcao);
    expect(c(r.totalExtra)).toBe(extra);
    expect(c(r.ultimaParcela)).toBe(ultima);
  });

  it('SAC com correção e 500 por mês: igual até a 194 e cobra o saldo que o site deixa em aberto', () => {
    const r = analisar(sim({ sistema: 'SAC', correcao: corr(2), planos: mensal500 })).comExtra;
    const l194 = r.linhas[193]!;
    const ate194 = r.linhas.slice(0, 194).reduce((t, l) => t + l.parcela + l.extra, 0);
    expect(c(l194.saldo)).toBe(454.71);
    expect(c(ate194)).toBe(665223.07);
    expect(r.quantidade).toBe(195);
    expect(c(r.ultimaParcela)).toBe(459.78);
    expect(c(r.totalPago)).toBe(665682.85);
    expect(r.linhas[194]!.saldo).toBe(0);
  });
});

describe('propriedades do contrato', () => {
  const extras: PlanoExtra[][] = [
    [],
    [plano({ valor: 37.5 })],
    [plano({ valor: 800, modo: 'parcela' })],
    [plano({ valor: 15000, recorrencia: 'anual', inicio: 12 }), plano({ valor: 300, modo: 'parcela' })],
    [plano({ valor: 1e7, recorrencia: 'unica', inicio: 7 })],
  ];
  for (const sistema of ['SAC', 'PRICE'] as const)
    for (const taxa of [0, 0.5, 9.37, 45])
      for (const anual of [0, 4.5, -1])
        for (const parcelas of [1, 2, 47, 420])
          it(`${sistema} ${taxa}% correção ${anual}% ${parcelas}x quita e fecha as somas`, () => {
            for (const planos of extras) {
              const r = analisar(sim({ sistema, taxa, parcelas, correcao: corr(anual), planos })).comExtra;
              expect(r.linhas.at(-1)!.saldo).toBe(0);
              expect(r.quantidade).toBeLessThanOrEqual(parcelas);
              expect(r.totalAmortizacao + r.totalExtra).toBeCloseTo(300000 + r.totalCorrecao, 2);
              expect(r.totalPago).toBeCloseTo(300000 + r.totalCorrecao + r.totalJuros + r.totalTaxas, 2);
              expect(r.linhas.every((l) => l.saldo >= 0 && l.amortizacao > 0)).toBe(true);
            }
          });

  it('por parcela mantém o prazo e reduz a prestação', () => {
    const a = analisar(sim({ sistema: 'PRICE', planos: [plano({ recorrencia: 'unica', inicio: 10, valor: 50000, modo: 'parcela' })] }));
    expect(a.comExtra.quantidade).toBe(360);
    expect(a.comExtra.linhas[10]!.parcela).toBeLessThan(a.base.linhas[10]!.parcela);
  });

  it('taxas entram na parcela e somem com as parcelas eliminadas', () => {
    const taxas = [{ id: 'x', descricao: 'Seguro', valor: 100, parcelas: '1-360' }];
    const a = analisar(sim({ sistema: 'PRICE', planos: mensal500, taxas }));
    expect(a.base.totalTaxas).toBe(36000);
    expect(a.comExtra.totalTaxas).toBe(20700);
    expect(c(a.base.primeiraParcela)).toBe(3044.93);
  });

  it('ajuste na tabela substitui o plano naquele mês', () => {
    const a = analisar(sim({ planos: mensal500, ajustes: { '3': { valor: 0, modo: 'prazo' }, '5': { valor: 9000, modo: 'parcela' } } }));
    expect(a.comExtra.linhas[2]!.extra).toBe(0);
    expect(a.comExtra.linhas[4]!.extraParcela).toBe(9000);
    expect(a.comExtra.linhas[4]!.extraPrazo).toBe(0);
    expect(a.comExtra.linhas[5]!.extra).toBe(500);
  });

  it('correção personalizada usa a última faixa em sobreposição', () => {
    const correcao = { tipo: 'personalizada' as const, indice: 'TR', anual: 0, faixas: [
      { id: 'a', parcelas: '1-360', mensal: 0.1 }, { id: 'b', parcelas: '2', mensal: 0.5 }] };
    const r = analisar(sim({ correcao })).base;
    expect(r.linhas.slice(0, 3).map((l) => l.taxaCorrecao)).toEqual([0.001, 0.005, 0.001]);
  });

  it('compara seis cenários, ou dois sem extra', () => {
    expect(analisar(sim({ planos: mensal500 })).cenarios).toHaveLength(6);
    expect(analisar(sim({})).cenarios).toHaveLength(2);
  });
});

describe('datas e anos', () => {
  it('a parcela 1 vence no mês seguinte', () => {
    expect(mesDaParcela('2026-12', 1)).toEqual({ ano: 2027, mes: 1 });
    expect(mesDaParcela('2026-12', 207)).toEqual({ ano: 2044, mes: 3 });
    expect(mesDaParcela('2026-01', 11)).toEqual({ ano: 2026, mes: 12 });
  });
  it('visão anual soma o mesmo que a mensal', () => {
    const r = analisar(sim({ planos: mensal500, correcao: corr(3) })).comExtra;
    const anos = agruparPorAno(r, '2026-12');
    expect(anos[0]!.ano).toBe(2027);
    expect(anos.reduce((t, a) => t + a.juros, 0)).toBeCloseTo(r.totalJuros, 4);
    expect(anos.reduce((t, a) => t + a.parcelas, 0)).toBe(r.quantidade);
  });
});
