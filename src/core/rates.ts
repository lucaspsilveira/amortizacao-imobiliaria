/** Todas as funções recebem e devolvem percentuais (12 = 12%). */
export function anualParaMensal(anual: number): number {
  return (Math.pow(1 + anual / 100, 1 / 12) - 1) * 100;
}

export function mensalParaAnual(mensal: number): number {
  return (Math.pow(1 + mensal / 100, 12) - 1) * 100;
}

/** Correção anual convertida para mensal, com 6 casas decimais no percentual. */
export function correcaoMensal(anual: number): number {
  return Math.round(anualParaMensal(anual) * 1e6) / 1e6;
}

/** Acumulado composto de uma sequência de variações mensais em %. */
export function acumular(mensais: number[]): number {
  return (mensais.reduce((f, v) => f * (1 + v / 100), 1) - 1) * 100;
}
