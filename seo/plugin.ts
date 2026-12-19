import type { Plugin } from 'vite';
import { montar, sitemap } from './gerar.ts';
import { PAGINAS } from './paginas.ts';

/** Gera um HTML por página e o sitemap. */
export function paginasEstaticas(): Plugin[] {
  return [
    {
      name: 'paginas-desenvolvimento',
      apply: 'serve',
      transformIndexHtml: {
        order: 'pre',
        handler(html, ctx) {
          const rota = (ctx.originalUrl ?? '/').split(/[?#]/)[0]!.split('/')[1] ?? '';
          return montar(html, PAGINAS.find((p) => p.rota === rota) ?? PAGINAS[0]!);
        },
      },
    },
    {
      name: 'paginas-build',
      apply: 'build',
      enforce: 'post',
      generateBundle(_, bundle) {
        const index = bundle['index.html'];
        if (index?.type !== 'asset') throw new Error('index.html não foi gerado');
        const molde = String(index.source);
        for (const p of PAGINAS) {
          if (p.rota) this.emitFile({ type: 'asset', fileName: `${p.rota}/index.html`, source: montar(molde, p) });
          else index.source = montar(molde, p);
        }
        this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemap() });
      },
    },
  ];
}
