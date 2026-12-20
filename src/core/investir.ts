// Amortizar ou investir: os dois caminhos tiram o mesmo dinheiro do bolso em
// cada mês, e quem paga menos ao banco naquele mês aplica a diferença. No fim
// do contrato ninguém deve nada, e sobra comparar o que cada um juntou.
import { anualParaMensal } from './rates';
import type { Investimento, Linha, Resultado } from './types';

export interface Caminho {
  pago: number;
  aplicado: number;
  rendimento: number;
  imposto: number;
  /** Saldo líquido das aplicações no fim do contrato. */
  final: number;
  /** Aplicações líquidas menos a dívida, da contratação (índice 0) ao fim. */
  posicao: number[];
}

export interface AmortizarOuInvestir {
  amortizar: Caminho;
  investir: Caminho;
  /** Positivo quando investir termina com mais dinheiro. */
  diferenca: number;
}

/** Imposto de renda sobre o rendimento de uma aplicação feita há `meses` meses. */
export function aliquotaIr(inv: Investimento, meses: number): number {
  if (inv.imposto === 'isento') return 0;
  if (inv.imposto === 'fixo') return inv.aliquota / 100;
  // Tabela regressiva: até 180, 360 e 720 dias, e acima disso.
  return meses < 6 ? 0.225 : meses < 12 ? 0.2 : meses < 24 ? 0.175 : 0.15;
}

const saida = (l: Linha | undefined) => (l ? l.parcela + l.extra : 0);

/** `base` é o contrato sem extras (quem investe); `comExtra`, o de quem amortiza. */
export function amortizarOuInvestir(principal: number, base: Resultado, comExtra: Resultado, inv: Investimento): AmortizarOuInvestir {
  const meses = Math.max(base.linhas.length, comExtra.linhas.length);
  const i = anualParaMensal(inv.taxa) / 100;
  const orcamento = Array.from({ length: meses }, (_, m) => Math.max(saida(base.linhas[m]), saida(comExtra.linhas[m])));

  const caminho = (r: Resultado): Caminho => {
    const aportes = orcamento.map((o, m) => o - saida(r.linhas[m]));
    const resgate = (t: number) => {
      let bruto = 0, imposto = 0;
      for (let m = 0; m < t; m++) {
        const v = aportes[m]!;
        if (v <= 0) continue;
        const ganho = v * (Math.pow(1 + i, t - 1 - m) - 1);
        bruto += v + ganho;
        imposto += ganho * aliquotaIr(inv, t - 1 - m);
      }
      return { bruto, imposto };
    };
    const posicao = [-principal];
    for (let t = 1; t <= meses; t++) {
      const x = resgate(t);
      posicao.push(x.bruto - x.imposto - (r.linhas[t - 1]?.saldo ?? 0));
    }
    const fim = resgate(meses);
    const aplicado = aportes.reduce((s, v) => s + v, 0);
    return { pago: r.totalPago, aplicado, rendimento: fim.bruto - aplicado, imposto: fim.imposto, final: fim.bruto - fim.imposto, posicao };
  };

  const amortizar = caminho(comExtra), investir = caminho(base);
  return { amortizar, investir, diferenca: investir.final - amortizar.final };
}

/**
 * Rendimento anual (%), antes do imposto, em que os dois caminhos empatam.
 * null quando um deles ganha com qualquer rendimento de 0% a 100% ao ano.
 */
export function taxaDeEmpate(principal: number, base: Resultado, comExtra: Resultado, inv: Investimento): number | null {
  const diferenca = (taxa: number) => amortizarOuInvestir(principal, base, comExtra, { ...inv, taxa }).diferenca;
  let de = 0, ate = 100;
  if (diferenca(de) > 0 || diferenca(ate) < 0) return null;
  while (ate - de > 0.001) {
    const meio = (de + ate) / 2;
    if (diferenca(meio) < 0) de = meio; else ate = meio;
  }
  return (de + ate) / 2;
}
