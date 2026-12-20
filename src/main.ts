import { corpo, endereco } from '../seo/gerar.ts';
import type { PaginaSeo } from '../seo/paginas.ts';
import { Biblioteca } from './storage/library';
import { trocar } from './ui/dom';
import { destruirGraficos, redesenharGraficos } from './ui/graficos';
import { paginaConversor, paginaCorrecao, paginaJuros } from './ui/paginas';
import { paginaDoCaminho } from './ui/rotas';
import { PaginaSimulador } from './ui/simulador';

// Cada página tem seu próprio HTML (ver seo/). Depois do primeiro acesso,
// a troca é feita aqui, sem recarregar, mantendo os mesmos endereços.
const inicial = document.documentElement.dataset.rota ?? '';
const raizDoSite = new URL(inicial ? '../' : './', location.href);

// Links relativos passariam a apontar para outro lugar quando o endereço mudasse.
for (const el of document.querySelectorAll<HTMLAnchorElement | HTMLLinkElement>('a[href^="."], link[rel="icon"]')) el.href = el.href;

type Pagina = { raiz: HTMLElement; iniciar(): void; encerrar?(): void; abrirLink?(): Promise<void> };
let biblioteca: Biblioteca | null = null;
// A metodologia não está aqui: ela é só texto, já presente no HTML.
const FERRAMENTAS: Record<string, () => Pagina> = {
  '': () => new PaginaSimulador((biblioteca ??= new Biblioteca())),
  correcao: paginaCorrecao,
  juros: paginaJuros,
  conversor: paginaConversor,
};

const app = document.getElementById('app')!;
const texto = document.getElementById('texto')!;
let atual = inicial;
let pagina: Pagina | null = null;

function ligar(): void {
  pagina = FERRAMENTAS[atual]?.() ?? null;
  if (!pagina) return;
  trocar(app, pagina.raiz);
  pagina.iniciar();
}

function mostrar(p: PaginaSeo): void {
  pagina?.encerrar?.();
  destruirGraficos();
  atual = p.rota;
  const partes = corpo(p);
  // innerHTML só com os textos fixos de seo/paginas.ts, nunca com dados do usuário.
  app.innerHTML = partes.app;
  texto.innerHTML = partes.texto.replace(/href="\.\//g, () => `href="${raizDoSite.href}`);

  document.documentElement.dataset.rota = p.rota;
  document.title = p.titulo;
  document.querySelector('meta[name="description"]')?.setAttribute('content', p.descricao);
  document.querySelector('link[rel="canonical"]')?.setAttribute('href', endereco(p));
  const destino = new URL(p.rota ? `${p.rota}/` : './', raizDoSite).href;
  for (const a of document.querySelectorAll<HTMLAnchorElement>('#nav a')) {
    if (a.href === destino) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  }
  ligar();
}

document.addEventListener('click', (e) => {
  // Cliques com tecla ou outro botão continuam abrindo nova aba, como em qualquer site.
  if (e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
  const a = (e.target as Element).closest('a');
  if (!a || a.target || a.hasAttribute('download')) return;
  const url = new URL(a.href, location.href);
  if (url.origin !== location.origin || url.hash || url.search) return;
  const p = paginaDoCaminho(url.pathname, raizDoSite.pathname);
  if (!p) return;
  e.preventDefault();
  if (p.rota !== atual) {
    history.pushState(null, '', url);
    mostrar(p);
    document.getElementById('conteudo')!.focus({ preventScroll: true });
  }
  window.scrollTo(0, 0);
});

// Voltar e avançar do navegador.
window.addEventListener('popstate', () => {
  const p = paginaDoCaminho(location.pathname, raizDoSite.pathname);
  if (p && p.rota !== atual) mostrar(p);
});

// Link de compartilhamento colado em uma aba que já está no simulador.
window.addEventListener('hashchange', () => void pagina?.abrirLink?.());

// Endereços antigos, como "#/correcao".
const antiga = /^#\/([a-z]*)$/.exec(location.hash)?.[1];
const destinoAntigo = antiga ? paginaDoCaminho(raizDoSite.pathname + antiga, raizDoSite.pathname) : null;
if (destinoAntigo) {
  history.replaceState(null, '', new URL(`${destinoAntigo.rota}/`, raizDoSite));
  mostrar(destinoAntigo);
} else ligar();

// ---------- Tema ----------
const CHAVE_TEMA = 'simulador-amortizacao:tema';
const escuroDoSistema = matchMedia('(prefers-color-scheme: dark)');
const botaoTema = document.getElementById('tema') as HTMLButtonElement;
const iconeLua = document.getElementById('icone-lua')!;
const iconeSol = document.getElementById('icone-sol')!;
const escuro = () => {
  const t = document.documentElement.dataset.theme;
  return t ? t === 'dark' : escuroDoSistema.matches;
};
function atualizarBotaoTema(): void {
  const temaEscuro = escuro();
  const rotulo = temaEscuro ? 'Ativar tema claro' : 'Ativar tema escuro';
  iconeLua.toggleAttribute('hidden', temaEscuro);
  iconeSol.toggleAttribute('hidden', !temaEscuro);
  botaoTema.setAttribute('aria-label', rotulo);
  botaoTema.title = rotulo;
}
botaoTema.addEventListener('click', () => {
  const novo = escuro() ? 'light' : 'dark';
  document.documentElement.dataset.theme = novo;
  try { localStorage.setItem(CHAVE_TEMA, novo); } catch { /* sem armazenamento */ }
  atualizarBotaoTema();
  redesenharGraficos();
});
escuroDoSistema.addEventListener('change', () => { atualizarBotaoTema(); redesenharGraficos(); });
atualizarBotaoTema();

// Fecha menus ao clicar fora ou apertar Esc.
const menusAbertos = () => document.querySelectorAll<HTMLDetailsElement>('details.menu[open]');
document.addEventListener('click', (e) => menusAbertos().forEach((d) => { if (!d.contains(e.target as Node)) d.open = false; }));
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') menusAbertos().forEach((d) => { d.open = false; d.querySelector('summary')?.focus(); });
});

window.addEventListener('pagehide', () => pagina?.encerrar?.());
// A fonte muda a medida dos rótulos: redesenha quando ela chega.
void document.fonts.ready.then(redesenharGraficos);
