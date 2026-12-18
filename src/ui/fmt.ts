import { mesDaParcela } from '../core/compare';

const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const inteiroF = new Intl.NumberFormat('pt-BR');
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const MESES_LONGOS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

/** Evita "-R$ 0,00" vindo de resíduos de ponto flutuante. */
export const brl = (v: number) => moeda.format(Math.abs(v) < 0.005 ? 0 : v);
export const num = (v: number, casas = 2) =>
  v.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
export const pct = (v: number, casas = 2) => `${num(v, casas)}%`;
export const int = (v: number) => inteiroF.format(v);
export const plural = (n: number, um: string, varios: string) => `${int(n)} ${n === 1 ? um : varios}`;

/** Rótulo curto de eixo: 1.500, 12 mil, 1,2 mi. */
export function compacto(v: number): string {
  const a = Math.abs(v);
  if (a >= 1e6) return `${(v / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mi`;
  if (a >= 1e4) return `${(v / 1e3).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil`;
  return int(v);
}

export function mesCurto(inicio: string, k = 0): string {
  const { ano, mes } = mesDaParcela(inicio, k);
  return `${MESES[mes - 1]}/${ano}`;
}
export function mesLongo(inicio: string, k = 0): string {
  const { ano, mes } = mesDaParcela(inicio, k);
  return `${MESES_LONGOS[mes - 1]} de ${ano}`;
}
export function anosEMeses(n: number): string {
  const a = Math.floor(n / 12), m = n % 12;
  const pa = a ? plural(a, 'ano', 'anos') : '', pm = m ? plural(m, 'mês', 'meses') : '';
  return pa && pm ? `${pa} e ${pm}` : pa || pm || '0 meses';
}

/**
 * Lê um número digitado em português. Com `milhar`, "300.000" vale trezentos mil;
 * sem ele (taxas), o ponto sozinho é decimal: "0.165" vale 0,165.
 */
export function lerNumero(texto: string, milhar: boolean): number | null {
  let t = texto.replace(/R\$|%|\s/g, '');
  if (!t) return null;
  if (t.includes(',')) {
    if (!/^-?(\d+|\d{1,3}(\.\d{3})+)?,\d*$/.test(t)) return null;
    t = t.replace(/\./g, '').replace(',', '.');
  } else if (milhar && /^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
  if (!/^-?(\d+\.?\d*|\.\d+)$/.test(t)) return null;
  return Number(t);
}
