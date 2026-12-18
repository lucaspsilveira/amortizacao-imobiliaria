import { acumular } from '../core/rates';
import { buscarSerie, buscarTaxasBancos, type NomeSerie, type Serie, type TaxaBanco } from './bcb-api';

export interface Fonte<T> {
  dados: T;
  /** false quando veio da cópia local porque o Banco Central não respondeu. */
  aoVivo: boolean;
  /** AAAA-MM-DD da cópia local. */
  copiaDe?: string;
}

interface Copia { geradoEm: string; series: Record<NomeSerie, Serie>; bancos: TaxaBanco[] }
const copia = async () => (await import('./indices.json')).default as unknown as Copia;

const memoria = new Map<string, Promise<Fonte<unknown>>>();
function uma<T>(chave: string, f: () => Promise<Fonte<T>>): Promise<Fonte<T>> {
  let p = memoria.get(chave) as Promise<Fonte<T>> | undefined;
  if (!p) {
    p = f();
    memoria.set(chave, p);
    // Se caiu na cópia local, a próxima visita tenta de novo.
    void p.then((r) => { if (!r.aoVivo) memoria.delete(chave); }, () => memoria.delete(chave));
  }
  return p;
}

/** Até 10 anos de valores mensais. */
export function serie(nome: NomeSerie): Promise<Fonte<Serie>> {
  return uma(nome, async () => {
    try {
      return { dados: await buscarSerie(nome, 10), aoVivo: true };
    } catch {
      const c = await copia();
      return { dados: c.series[nome], aoVivo: false, copiaDe: c.geradoEm };
    }
  });
}

export function taxasBancos(): Promise<Fonte<TaxaBanco[]>> {
  return uma('bancos', async () => {
    try {
      return { dados: await buscarTaxasBancos(24), aoVivo: true };
    } catch {
      const c = await copia();
      return { dados: c.bancos, aoVivo: false, copiaDe: c.geradoEm };
    }
  });
}

export interface Acumulado { valor: number; de: string; ate: string; aoVivo: boolean }

export async function acumulado12(nome: 'TR' | 'IPCA' | 'POUPANCA'): Promise<Acumulado> {
  const f = await serie(nome);
  const ultimos = f.dados.slice(-12);
  return {
    valor: Math.round(acumular(ultimos.map((x) => x[1])) * 100) / 100,
    de: ultimos[0]![0], ate: ultimos[ultimos.length - 1]![0], aoVivo: f.aoVivo,
  };
}
