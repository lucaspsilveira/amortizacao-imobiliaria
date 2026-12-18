import type { Analise } from '../core/compare';
import type { Resultado, Simulacao } from '../core/types';
import type { DadosGrafico } from './graficos';
import { brl, mesCurto } from './fmt';

/** Os mesmos gráficos alimentam a tela e o PDF. */
export function graficoComposicao(s: Simulacao, r: Resultado, nome: string): DadosGrafico {
  const series = [
    { nome: 'Amortização', dados: r.linhas.map((l) => l.amortizacao), cor: '--principal' },
    { nome: 'Juros', dados: r.linhas.map((l) => l.juros), cor: '--juros' },
  ];
  if (r.totalTaxas > 0) series.push({ nome: 'Taxas e seguros', dados: r.linhas.map((l) => l.taxas), cor: '--taxas' });
  return {
    rotulos: r.linhas.map((l) => mesCurto(s.inicio, l.k)), series, empilhado: true, formatar: brl,
    tituloDica: (i) => `Parcela ${i + 1}, ${mesCurto(s.inicio, i + 1)}: ${brl(r.linhas[i]!.parcela)}`,
    descricao: `Composição de cada parcela ${nome}. A primeira é ${brl(r.primeiraParcela)} e a última ${brl(r.ultimaParcela)}.`,
  };
}

function duasLinhas(s: Simulacao, a: Analise, de: (r: Resultado) => number[], desvio: number, descricao: string): DadosGrafico {
  const base = de(a.base);
  const com = de(a.comExtra);
  const series = [{ nome: 'Sem amortização extra', dados: base as (number | null)[], cor: '--referencia' }];
  if (a.temExtra)
    series.push({ nome: 'Com amortização extra', dados: base.map((_, i) => com[i] ?? null), cor: '--cenario' });
  return {
    rotulos: base.map((_, i) => mesCurto(s.inicio, i + desvio)), series, formatar: brl,
    tituloDica: (i) => (i + desvio === 0 ? `Contratação, ${mesCurto(s.inicio)}` : `Parcela ${i + desvio}, ${mesCurto(s.inicio, i + desvio)}`),
    descricao,
  };
}

export const graficoParcelas = (s: Simulacao, a: Analise) =>
  duasLinhas(s, a, (r) => r.linhas.map((l) => l.parcela), 1, 'Valor da parcela mês a mês, sem e com amortização extra.');

export const graficoSaldo = (s: Simulacao, a: Analise) =>
  duasLinhas(s, a, (r) => [s.valorFinanciado, ...r.linhas.map((l) => l.saldo)], 0, 'Saldo devedor mês a mês, sem e com amortização extra.');
