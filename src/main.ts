import '@fontsource-variable/archivo/wght.css';
import './style.css';
import { Biblioteca } from './storage/library';
import { h, trocar } from './ui/dom';
import { destruirGraficos, redesenharGraficos } from './ui/graficos';
import { paginaConversor, paginaCorrecao, paginaJuros, paginaMetodologia } from './ui/paginas';
import { PaginaSimulador } from './ui/simulador';

const bib = new Biblioteca();
const conteudo = document.getElementById('conteudo')!;
const nav = document.getElementById('nav')!;

type Pagina = { raiz: HTMLElement; iniciar(): void; encerrar?(): void };
const ROTAS: { rota: string; nome: string; criar: () => Pagina }[] = [
  { rota: '/', nome: 'Simulador', criar: () => new PaginaSimulador(bib) },
  { rota: '/correcao', nome: 'Correção monetária', criar: paginaCorrecao },
  { rota: '/juros', nome: 'Juros dos bancos', criar: paginaJuros },
  { rota: '/conversor', nome: 'Conversor', criar: paginaConversor },
  { rota: '/metodologia', nome: 'Metodologia', criar: paginaMetodologia },
];

let pagina: Pagina | null = null;
function navegar(): void {
  const rota = location.hash.replace(/^#/, '') || '/';
  const r = ROTAS.find((x) => x.rota === rota) ?? ROTAS[0]!;
  pagina?.encerrar?.();
  destruirGraficos();
  trocar(nav, ROTAS.map((x) => h('a', { href: `#${x.rota}`, 'aria-current': x === r ? 'page' : undefined }, x.nome)));
  document.title = r.rota === '/' ? 'Simulador de amortização imobiliária' : `${r.nome} | Simulador de amortização imobiliária`;
  pagina = r.criar();
  trocar(conteudo, pagina.raiz);
  pagina.iniciar();
  window.scrollTo(0, 0);
}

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

window.addEventListener('hashchange', navegar);
window.addEventListener('pagehide', () => pagina?.encerrar?.());
navegar();
// A fonte muda a medida dos rótulos: redesenha quando ela chega.
void document.fonts.ready.then(redesenharGraficos);
