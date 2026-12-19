/** Correção de um valor avulso, mês a mês, por juros compostos. Meses no formato AAAA-MM. */

export interface MesCorrigido { mes: string; variacao: number; valor: number }
export interface Correcao {
  /** Valor ao fim do último mês. */
  corrigido: number;
  /** Variação acumulada no período, em %. */
  percentual: number;
  meses: MesCorrigido[];
}

const MES = /^\d{4}-(0[1-9]|1[0-2])$/;
export const mesValido = (m: string) => MES.test(m);

/** Todos os meses de `de` até `ate`, os dois incluídos. Vazio se a ordem estiver invertida. */
export function mesesEntre(de: string, ate: string): string[] {
  const n = (m: string) => Number(m.slice(0, 4)) * 12 + Number(m.slice(5)) - 1;
  const saida: string[] = [];
  for (let i = n(de); i <= n(ate); i++) saida.push(`${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`);
  return saida;
}

/** `variacao` devolve a correção do mês em %. */
export function corrigir(valor: number, meses: string[], variacao: (mes: string) => number): Correcao {
  let atual = valor, fator = 1;
  const linhas = meses.map((mes) => {
    const v = variacao(mes);
    atual *= 1 + v / 100;
    fator *= 1 + v / 100;
    return { mes, variacao: v, valor: atual };
  });
  return { corrigido: atual, percentual: (fator - 1) * 100, meses: linhas };
}
