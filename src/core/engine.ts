import type { EntradaMotor, Linha, Resultado, Sistema } from './types';

/** Abaixo de meio centavo a dívida é considerada quitada. */
const QUITADO = 0.005;

/** Prestação Price (juros + amortização) para quitar `saldo` em `n` meses. */
export function pmt(saldo: number, i: number, n: number): number {
  if (i === 0) return saldo / n;
  return (saldo * i) / (1 - Math.pow(1 + i, -n));
}

/** Meses necessários para quitar `saldo` pagando `prestacao` (pode ser fracionário). */
export function nper(saldo: number, i: number, prestacao: number): number {
  if (i === 0) return saldo / prestacao;
  return -Math.log(1 - (saldo * i) / prestacao) / Math.log(1 + i);
}

/**
 * Recalcula o prazo do contrato após uma amortização "por prazo".
 *
 * O novo prazo é o número inteiro de parcelas que deixa a próxima prestação o
 * mais perto possível da que seria cobrada sem a amortização extra.
 *
 * @param antes saldo após a parcela, antes da amortização extra
 * @param depois saldo após a amortização extra
 * @param n parcelas que faltavam antes da amortização extra
 */
export function recalcularPrazo(
  sistema: Sistema, antes: number, depois: number, i: number, n: number,
): number {
  if (n <= 1) return 1;
  const real =
    sistema === 'SAC'
      ? depois / (antes / n + (antes - depois) * i)
      : nper(depois, i, pmt(antes, i, n));
  return Math.min(n, Math.max(1, Math.round(real)));
}

export function simular(e: EntradaMotor): Resultado {
  const i = e.taxaMensal;
  const linhas: Linha[] = [];
  let saldo = e.principal;
  let n = e.parcelas;
  let k = 0;

  while (saldo > QUITADO && n >= 1) {
    k++;
    const prazoRestante = n;
    const divida = saldo;
    const taxaCorrecao = e.correcao(k);
    const correcao = divida * taxaCorrecao;
    const dividaCorrigida = divida + correcao;
    const juros = dividaCorrigida * i;

    let amortizacao: number;
    if (n === 1) amortizacao = dividaCorrigida;
    else if (e.sistema === 'SAC') amortizacao = dividaCorrigida / n;
    else amortizacao = pmt(dividaCorrigida, i, n) - juros;

    n--;
    saldo = n === 0 ? 0 : dividaCorrigida - amortizacao;

    const pedido = saldo > QUITADO ? e.extra(k) : { prazo: 0, parcela: 0 };
    const extraPrazo = Math.min(Math.max(0, pedido.prazo), saldo);
    if (extraPrazo > 0) {
      const antes = saldo;
      saldo -= extraPrazo;
      if (saldo > QUITADO) n = recalcularPrazo(e.sistema, antes, saldo, i, n);
    }
    const extraParcela = Math.min(Math.max(0, pedido.parcela), saldo);
    saldo -= extraParcela;
    if (saldo <= QUITADO) saldo = 0;

    const taxas = e.taxas(k);
    linhas.push({
      k, prazoRestante, divida, taxaCorrecao, correcao, dividaCorrigida, juros, amortizacao, taxas,
      parcela: juros + amortizacao + taxas,
      extraPrazo, extraParcela, extra: extraPrazo + extraParcela, saldo,
    });
  }

  return resumir(linhas);
}

function resumir(linhas: Linha[]): Resultado {
  const soma = (f: (l: Linha) => number) => linhas.reduce((t, l) => t + f(l), 0);
  const totalExtra = soma((l) => l.extra);
  return {
    linhas,
    quantidade: linhas.length,
    totalPago: soma((l) => l.parcela) + totalExtra,
    totalJuros: soma((l) => l.juros),
    totalCorrecao: soma((l) => l.correcao),
    totalTaxas: soma((l) => l.taxas),
    totalExtra,
    totalAmortizacao: soma((l) => l.amortizacao),
    primeiraParcela: linhas[0]?.parcela ?? 0,
    ultimaParcela: linhas[linhas.length - 1]?.parcela ?? 0,
    maiorParcela: linhas.reduce((m, l) => Math.max(m, l.parcela), 0),
  };
}
