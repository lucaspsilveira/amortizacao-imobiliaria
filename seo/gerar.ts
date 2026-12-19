import { NOME, PAGINAS, SITE, type PaginaSeo } from './paginas.ts';

const atributo = (t: string) => t.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
export const endereco = (p: PaginaSeo) => `${SITE}${p.rota ? `${p.rota}/` : ''}`;

function cabeca(p: PaginaSeo): string {
  const meta = (attr: 'name' | 'property', chave: string, valor: string) => `<meta ${attr}="${chave}" content="${atributo(valor)}" />`;
  const linhas = [
    meta('name', 'description', p.descricao),
    `<link rel="canonical" href="${endereco(p)}" />`,
    meta('property', 'og:type', 'website'),
    meta('property', 'og:locale', 'pt_BR'),
    meta('property', 'og:site_name', NOME),
    meta('property', 'og:title', p.titulo),
    meta('property', 'og:description', p.descricao),
    meta('property', 'og:url', endereco(p)),
    meta('property', 'og:image', `${SITE}compartilhar.png`),
    meta('property', 'og:image:width', '1200'),
    meta('property', 'og:image:height', '630'),
    meta('name', 'twitter:card', 'summary_large_image'),
  ];
  const dados = {
    '@context': 'https://schema.org',
    '@type': p.rota ? 'WebPage' : 'WebApplication',
    name: p.rota ? p.titulo : NOME,
    url: endereco(p),
    description: p.descricao,
    inLanguage: 'pt-BR',
    ...(p.rota ? {} : {
      applicationCategory: 'FinanceApplication',
      operatingSystem: 'Any',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'BRL' },
    }),
  };
  linhas.push(`<script type="application/ld+json">${JSON.stringify(dados).replace(/</g, '\\u003c')}</script>`);
  return linhas.join('\n    ');
}

/** O que fica na área principal: o começo da ferramenta e o texto fixo abaixo dela. */
export function corpo(p: PaginaSeo): { app: string; texto: string } {
  // O que aparece até o JavaScript desenhar a ferramenta, com as mesmas classes para a tela não pular.
  const abertura = !p.rota
    ? `<h1 class="so-leitor">${p.h1}</h1>`
    : `<header class="abertura"><h1>${p.h1}</h1><p>${p.intro}</p></header>`;
  const classe = `pagina${p.estreita ? ' estreita' : ''}`;
  // Na metodologia o texto é a própria página.
  const soTexto = p.rota === 'metodologia';
  const app = soTexto ? '' : p.rota ? `<div class="${classe}">${abertura}</div>` : abertura;
  const texto = soTexto
    ? `<article class="${classe} texto">${abertura}${p.texto}</article>`
    : `<section class="pagina estreita texto explicacao">${p.texto}\n</section>`;
  return { app, texto };
}

/** Monta o HTML de uma página a partir do index.html, que serve de molde. */
export function montar(molde: string, p: PaginaSeo): string {
  const menu = PAGINAS.map((x) =>
    `<a href="./${x.rota ? `${x.rota}/` : ''}"${x.rota === p.rota ? ' aria-current="page"' : ''}>${x.menu}</a>`).join('');
  const { app, texto } = corpo(p);

  const partes: Record<string, string> = { cabeca: cabeca(p), menu, app, texto };
  const html = molde
    .replace('<html lang="pt-BR"', () => `<html lang="pt-BR" data-rota="${p.rota}"`)
    .replace(/<title>[\s\S]*?<\/title>/, () => `<title>${atributo(p.titulo)}</title>`)
    .replace(/<!--(cabeca|menu|app|texto)-->/g, (_, nome: string) => partes[nome]!);
  // As páginas internas ficam uma pasta abaixo.
  return p.rota ? html.replace(/(href|src)="\.\//g, '$1="../') : html;
}

export function sitemap(): string {
  const urls = PAGINAS.map((p) => `  <url><loc>${endereco(p)}</loc></url>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}
