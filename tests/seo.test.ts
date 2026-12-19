import { describe, expect, it } from 'vitest';
import molde from '../index.html?raw';
import { montar, sitemap } from '../seo/gerar';
import { PAGINAS, SITE } from '../seo/paginas';

describe('páginas geradas', () => {
  it('cada uma tem título e descrição próprios', () => {
    expect(new Set(PAGINAS.map((p) => p.titulo)).size).toBe(PAGINAS.length);
    expect(new Set(PAGINAS.map((p) => p.descricao)).size).toBe(PAGINAS.length);
    for (const p of PAGINAS) expect(p.descricao.length).toBeLessThanOrEqual(160);
  });
  it.each(PAGINAS)('monta “$menu”', (p) => {
    const html = montar(molde, p);
    expect(html).not.toMatch(/<!--(cabeca|menu|app|texto)-->/);
    expect(html.match(/<h1[ >]/g)).toHaveLength(1);
    expect(html).toContain(`data-rota="${p.rota}"`);
    expect(html).toContain(`<link rel="canonical" href="${SITE}${p.rota ? `${p.rota}/` : ''}" />`);
    expect(html.match(/name="description"/g)).toHaveLength(1);
    // Caminhos relativos sobem uma pasta nas páginas internas.
    if (p.rota) expect(html).not.toMatch(/(href|src)="\.\//);
  });
  it('o sitemap lista todas', () => {
    expect(sitemap().match(/<loc>/g)).toHaveLength(PAGINAS.length);
  });
});
