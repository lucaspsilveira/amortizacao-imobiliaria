import { h } from './dom';
import { lerNumero, num } from './fmt';

let seq = 0;
export const uid = (p = 'c') => `${p}${++seq}`;

export interface Campo { raiz: HTMLElement; definir(v: number): void; erro(msg?: string): void }

interface OpcoesNumero {
  rotulo: string;
  valor: number;
  tipo: 'moeda' | 'percentual' | 'inteiro';
  aoMudar: (v: number) => void;
  min?: number;
  max?: number;
  casas?: number;
  sufixo?: string;
  ajuda?: string;
  msgErro?: string;
  /** Sufixo interativo, como a escolha entre a.a. e a.m. */
  anexo?: HTMLElement;
}

/** Campo numérico em português: aceita digitação livre e formata ao sair. Só envia valores válidos. */
export function campoNumero(o: OpcoesNumero): Campo {
  const id = uid();
  const casas = o.casas ?? (o.tipo === 'inteiro' ? 0 : 2);
  const formatar = (v: number) =>
    o.tipo === 'inteiro' ? String(v)
      : o.tipo === 'moeda' ? num(v, 2)
        : v.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: 6 });
  let valor = o.valor;
  const msg = h('p', { class: 'msg-erro', id: `${id}e`, hidden: true });
  const mostrar = (t?: string) => {
    msg.hidden = !t;
    msg.textContent = t ?? '';
    if (t) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
  };
  const ler = () => {
    const v = lerNumero(input.value, o.tipo !== 'percentual');
    if (v === null || (o.tipo === 'inteiro' && !Number.isInteger(v)) || v < (o.min ?? 0) || v > (o.max ?? 1e9)) return null;
    return v;
  };
  const input = h('input', {
    id, type: 'text', inputmode: o.tipo === 'inteiro' ? 'numeric' : 'decimal', autocomplete: 'off',
    value: formatar(valor), 'aria-describedby': `${id}e${o.ajuda ? ` ${id}a` : ''}`,
    onfocus: () => input.select(),
    oninput: () => {
      const v = ler();
      if (v === null) return;
      mostrar();
      if (v !== valor) { valor = v; o.aoMudar(v); }
    },
    onblur: () => {
      if (ler() === null) mostrar(o.msgErro ?? 'Valor inválido.');
      else { mostrar(); input.value = formatar(valor); }
    },
    onkeydown: (e: KeyboardEvent) => { if (e.key === 'Enter') input.blur(); },
  });
  const raiz = h('div', { class: 'campo' },
    h('label', { for: id }, o.rotulo),
    h('div', { class: 'caixa' },
      o.tipo === 'moeda' && h('span', { class: 'afixo', 'aria-hidden': 'true' }, 'R$'),
      input,
      o.sufixo && h('span', { class: 'afixo', 'aria-hidden': 'true' }, o.sufixo),
      o.anexo),
    o.ajuda && h('p', { class: 'ajuda', id: `${id}a` }, o.ajuda),
    msg);
  return {
    raiz,
    definir(v) { valor = v; if (document.activeElement !== input) input.value = formatar(v); mostrar(); },
    erro: mostrar,
  };
}

export function campoTexto(o: {
  rotulo: string; valor: string; aoMudar: (v: string) => void; validar?: (v: string) => string | null;
  ajuda?: string; placeholder?: string; tipo?: 'text' | 'month'; max?: number;
}): HTMLElement {
  const id = uid();
  const msg = h('p', { class: 'msg-erro', id: `${id}e`, hidden: true });
  const conferir = (avisar: boolean) => {
    const erro = o.validar?.(input.value) ?? null;
    if (!erro) { msg.hidden = true; input.removeAttribute('aria-invalid'); }
    else if (avisar) { msg.hidden = false; msg.textContent = erro; input.setAttribute('aria-invalid', 'true'); }
    return !erro;
  };
  const input: HTMLInputElement = h('input', {
    id, type: o.tipo ?? 'text', value: o.valor, placeholder: o.placeholder, maxlength: o.max, autocomplete: 'off',
    'aria-describedby': `${id}e${o.ajuda ? ` ${id}a` : ''}`,
    oninput: () => { if (conferir(false)) o.aoMudar(input.value); },
    onblur: () => conferir(true),
  });
  return h('div', { class: 'campo' },
    h('label', { for: id }, o.rotulo), h('div', { class: 'caixa' }, input),
    o.ajuda && h('p', { class: 'ajuda', id: `${id}a` }, o.ajuda), msg);
}

export function campoSelecao<T extends string>(o: {
  rotulo: string; valor: T; opcoes: readonly (readonly [T, string])[]; aoMudar: (v: T) => void; ajuda?: string;
}): HTMLElement {
  const id = uid();
  return h('div', { class: 'campo' },
    h('label', { for: id }, o.rotulo),
    h('div', { class: 'caixa' }, selecao(o.opcoes, o.valor, o.aoMudar, { id })),
    o.ajuda && h('p', { class: 'ajuda' }, o.ajuda));
}

export function selecao<T extends string>(opcoes: readonly (readonly [T, string])[], valor: T, aoMudar: (v: T) => void, attrs: Record<string, unknown> = {}): HTMLSelectElement {
  const s: HTMLSelectElement = h('select', { ...attrs, onchange: () => aoMudar(s.value as T) },
    opcoes.map(([v, t]) => h('option', { value: v }, t)));
  s.value = valor;
  return s;
}

/** Escolha entre poucas opções, como botões lado a lado (rádios nativos). */
export function segmentos<T extends string>(o: {
  rotulo: string; valor: T; opcoes: readonly (readonly [T, string])[]; aoMudar: (v: T) => void; rotuloVisivel?: boolean;
}): HTMLElement {
  const nome = uid('s');
  return h('fieldset', { class: 'segmentos' },
    h('legend', { class: o.rotuloVisivel === false ? 'so-leitor' : '' }, o.rotulo),
    h('div', { class: 'trilho' }, o.opcoes.map(([v, t]) =>
      h('label', null,
        h('input', { type: 'radio', name: nome, value: v, checked: v === o.valor, onchange: () => o.aoMudar(v) }),
        h('span', null, t)))));
}
