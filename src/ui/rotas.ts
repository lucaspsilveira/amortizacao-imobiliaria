import { PAGINAS, type PaginaSeo } from '../../seo/paginas.ts';

/**
 * Qual página do site um caminho representa, ou null se não for uma delas.
 * `base` é o caminho da raiz do site, terminado em "/".
 */
export function paginaDoCaminho(caminho: string, base: string): PaginaSeo | null {
  if (!`${caminho}/`.startsWith(base)) return null;
  const rota = caminho.slice(base.length).replace(/index\.html$/, '').replace(/\/$/, '');
  return PAGINAS.find((p) => p.rota === rota) ?? null;
}
