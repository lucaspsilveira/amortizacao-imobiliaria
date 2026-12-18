import type { ExtraDoMes, PlanoExtra } from './types';

export type ResultadoLista = { ok: true; parcelas: number[] } | { ok: false; erro: string };

/** Lê "3,7,12-15,20" e devolve os números em ordem, sem repetição. */
export function lerLista(texto: string, maximo: number): ResultadoLista {
  const limpo = texto.replace(/\s+/g, '').replace(/;/g, ',');
  if (!limpo) return { ok: false, erro: 'Informe ao menos uma parcela, por exemplo 5,8,20-30.' };
  const conjunto = new Set<number>();
  for (const parte of limpo.split(',')) {
    if (!parte) continue;
    const m = /^(\d+)(?:[-–](\d+))?$/.exec(parte);
    if (!m) return { ok: false, erro: `Não entendi “${parte}”. Use números e intervalos, como 5,8,20-30.` };
    const de = Number(m[1]);
    const ate = m[2] === undefined ? de : Number(m[2]);
    if (de < 1) return { ok: false, erro: 'A primeira parcela é a número 1.' };
    if (ate < de) return { ok: false, erro: `O intervalo “${parte}” está invertido.` };
    if (de > maximo) return { ok: false, erro: `O contrato vai até a parcela ${maximo}.` };
    for (let k = de; k <= Math.min(ate, maximo); k++) conjunto.add(k);
  }
  if (conjunto.size === 0) return { ok: false, erro: 'Informe ao menos uma parcela.' };
  return { ok: true, parcelas: [...conjunto].sort((a, b) => a - b) };
}

/** Parcelas em que o plano acontece, dentro do prazo contratado. */
export function parcelasDoPlano(p: PlanoExtra, maximo: number): number[] {
  if (p.recorrencia === 'lista') {
    const r = lerLista(p.lista, maximo);
    return r.ok ? r.parcelas : [];
  }
  if (p.recorrencia === 'unica') return p.inicio >= 1 && p.inicio <= maximo ? [p.inicio] : [];
  const passo = p.recorrencia === 'mensal' ? 1 : p.recorrencia === 'anual' ? 12 : Math.max(1, Math.trunc(p.intervalo));
  const fim = Math.min(p.fim ?? maximo, maximo);
  const saida: number[] = [];
  for (let k = Math.max(1, p.inicio); k <= fim; k += passo) saida.push(k);
  return saida;
}

/** Soma os planos ativos por mês e aplica os ajustes feitos na tabela. */
export function montarExtras(
  planos: PlanoExtra[],
  ajustes: Record<string, { valor: number; modo: 'prazo' | 'parcela' }>,
  maximo: number,
): Map<number, ExtraDoMes> {
  const mapa = new Map<number, ExtraDoMes>();
  for (const p of planos) {
    if (!p.ativo || !(p.valor > 0)) continue;
    for (const k of parcelasDoPlano(p, maximo)) {
      const mes = mapa.get(k) ?? { prazo: 0, parcela: 0 };
      mes[p.modo] += p.valor;
      mapa.set(k, mes);
    }
  }
  for (const [chave, a] of Object.entries(ajustes)) {
    const k = Number(chave);
    if (k > maximo) continue;
    mapa.set(k, { prazo: a.modo === 'prazo' ? a.valor : 0, parcela: a.modo === 'parcela' ? a.valor : 0 });
  }
  return mapa;
}
