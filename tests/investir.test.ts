import { describe, expect, it } from 'vitest';
import { analisar } from '../src/core/compare';
import { novaSimulacao } from '../src/core/defaults';
import { aliquotaIr, amortizarOuInvestir, taxaDeEmpate } from '../src/core/investir';
import { anualParaMensal, correcaoMensal, mensalParaAnual } from '../src/core/rates';
import type { Investimento, Simulacao } from '../src/core/types';
import { ler, serializar } from '../src/storage/file';

const isento = (taxa: number): Investimento => ({ taxa, imposto: 'isento', aliquota: 0 });
const contrato = (mudar: (s: Simulacao) => void = () => {}) => {
  const s = novaSimulacao();
  mudar(s);
  const a = analisar(s);
  return { p: s.valorFinanciado, base: a.base, com: a.comExtra };
};

describe('amortizar ou investir', () => {
  // Sem imposto, render o mesmo que a dívida custa tem de dar empate.
  for (const sistema of ['SAC', 'PRICE'] as const)
    for (const modo of ['prazo', 'parcela'] as const) {
      it(`empata com o juro do contrato (${sistema}, reduz ${modo})`, () => {
        const c = contrato((s) => { s.sistema = sistema; s.planos[0]!.modo = modo; });
        expect(amortizarOuInvestir(c.p, c.base, c.com, isento(12)).diferenca).toBeCloseTo(0, 2);
        expect(taxaDeEmpate(c.p, c.base, c.com, isento(0))).toBeCloseTo(12, 2);
      });
    }

  it('com correção, o empate soma juro e correção', () => {
    const c = contrato((s) => { s.correcao = { tipo: 'anual', indice: 'TR', anual: 2, faixas: [] }; });
    const mensal = (1 + anualParaMensal(12) / 100) * (1 + correcaoMensal(2) / 100) - 1;
    expect(taxaDeEmpate(c.p, c.base, c.com, isento(0))).toBeCloseTo(mensalParaAnual(mensal * 100), 2);
  });

  it('os dois caminhos gastam o mesmo e terminam sem dívida', () => {
    const c = contrato();
    const { amortizar: a, investir: i } = amortizarOuInvestir(c.p, c.base, c.com, isento(10));
    expect(a.pago + a.aplicado).toBeCloseTo(i.pago + i.aplicado, 4);
    expect(a.posicao.at(-1)).toBeCloseTo(a.final, 4);
    expect(i.posicao.at(-1)).toBeCloseTo(i.final, 4);
    expect(a.posicao[0]).toBe(-c.p);
  });

  it('o imposto pesa contra investir e eleva o empate', () => {
    const c = contrato();
    const ir: Investimento = { taxa: 12, imposto: 'regressivo', aliquota: 0 };
    expect(amortizarOuInvestir(c.p, c.base, c.com, ir).diferenca).toBeLessThan(0);
    expect(taxaDeEmpate(c.p, c.base, c.com, ir)!).toBeGreaterThan(12);
  });

  it('segue a tabela regressiva', () => {
    const ir: Investimento = { taxa: 10, imposto: 'regressivo', aliquota: 0 };
    expect([0, 5, 6, 11, 12, 23, 24].map((m) => aliquotaIr(ir, m))).toEqual([0.225, 0.225, 0.2, 0.2, 0.175, 0.175, 0.15]);
  });

  it('a aplicação é salva no arquivo, e arquivos antigos recebem o padrão', () => {
    const s = novaSimulacao();
    s.investimento = { taxa: 13.5, imposto: 'fixo', aliquota: 17 };
    const r = ler(serializar([s]));
    expect(r.ok && r.simulacoes[0]!.investimento).toEqual(s.investimento);
    const antigo = ler(serializar([{ ...s, investimento: undefined as never }]));
    expect(antigo.ok && antigo.simulacoes[0]!.investimento).toEqual(novaSimulacao().investimento);
  });
});
