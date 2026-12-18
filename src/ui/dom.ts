type Filho = Node | string | number | null | undefined | false | Filho[];
type Attrs = Record<string, unknown>;

/** Cria elementos. `on*` vira evento, `class` e atributos são aplicados; textos entram como texto. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs?: Attrs | null, ...filhos: Filho[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs ?? {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v as EventListener);
    else if (k === 'value' && 'value' in el) (el as unknown as { value: unknown }).value = v;
    else if (k === 'checked') (el as unknown as HTMLInputElement).checked = !!v;
    else if (k === 'style' && typeof v === 'object') for (const [p, x] of Object.entries(v as object)) el.style.setProperty(p, String(x));
    else el.setAttribute(k, v === true ? '' : String(v));
  }
  por(el, filhos);
  return el;
}

function por(el: Node, filhos: Filho[]): void {
  for (const f of filhos) {
    if (f === null || f === undefined || f === false) continue;
    if (Array.isArray(f)) por(el, f);
    else el.appendChild(f instanceof Node ? f : document.createTextNode(String(f)));
  }
}

export function trocar(el: Element, ...filhos: Filho[]): void {
  el.replaceChildren();
  por(el, filhos);
}

export function baixar(conteudo: Blob, nome: string): void {
  const url = URL.createObjectURL(conteudo);
  const a = h('a', { href: url, download: nome });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export function nomeArquivo(texto: string): string {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'simulacao';
}

let temporizador = 0;
export function avisar(texto: string, acao?: { rotulo: string; fazer: () => void }, erro = false): void {
  const caixa = document.getElementById('avisos')!;
  clearTimeout(temporizador);
  const fechar = () => trocar(caixa);
  trocar(caixa, h('div', { class: erro ? 'aviso aviso-erro' : 'aviso' },
    h('span', null, texto),
    acao && h('button', { type: 'button', class: 'link', onclick: () => { fechar(); acao.fazer(); } }, acao.rotulo),
    h('button', { type: 'button', class: 'icone', 'aria-label': 'Fechar aviso', onclick: fechar }, '×')));
  temporizador = window.setTimeout(fechar, erro || acao ? 10000 : 5000);
}
