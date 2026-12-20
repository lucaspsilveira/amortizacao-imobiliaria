import { agruparPorAno, type Analise } from '../core/compare';
import type { AjusteExtra, Linha, ModoExtra, Resultado, Simulacao } from '../core/types';
import { segmentos, selecao } from './campos';
import { h, trocar } from './dom';
import { brl, int, lerNumero, mesCurto, num, pct } from './fmt';

type Coluna = 'divida' | 'correcao' | 'taxaCorrecao' | 'dividaCorrigida' | 'juros' | 'amortizacao' | 'taxas' | 'parcela' | 'extra' | 'saldo';
// A ordem é a da tela: o que se consulta primeiro fica à esquerda, visível sem rolar.
const COLUNAS: [Coluna, string][] = [
  ['parcela', 'Parcela'], ['extra', 'Amortização extra'], ['saldo', 'Saldo devedor'],
  ['juros', 'Juros'], ['amortizacao', 'Amortização'], ['taxas', 'Taxas/seguros'],
  ['divida', 'Dívida'], ['correcao', 'Correção'], ['taxaCorrecao', 'Taxa de correção'], ['dividaCorrigida', 'Dívida corrigida'],
];
const CHAVE = 'simulador-amortizacao:colunas';
const PADRAO: Coluna[] = ['divida', 'juros', 'amortizacao', 'parcela', 'extra', 'saldo'];

function colunasSalvas(): Set<Coluna> | null {
  try {
    const v = JSON.parse(localStorage.getItem(CHAVE) ?? 'null');
    return Array.isArray(v) ? new Set(v.filter((x) => COLUNAS.some(([c]) => c === x))) : null;
  } catch { return null; }
}

export interface AcoesTabela {
  ajustar(k: number, a: AjusteExtra | null): void;
  limparAjustes(): void;
}

export class Tabela {
  readonly raiz = h('section', { class: 'cartao', 'aria-labelledby': 'tit-tabela' });
  private cenario: 'com' | 'sem' = 'com';
  private visao: 'mensal' | 'anual' = 'mensal';
  private colunas = colunasSalvas();
  private corpo = h('div', { class: 'rolagem', tabindex: '0', role: 'region', 'aria-label': 'Tabela de parcelas, com rolagem' });
  private nota = h('p', { class: 'nota' });
  private caixaColunas = h('div', { class: 'opcoes-colunas' });
  private s!: Simulacao;
  private a!: Analise;

  constructor(private acoes: AcoesTabela) {
    trocar(this.raiz,
      h('div', { class: 'cabeca' }, h('h2', { id: 'tit-tabela' }, 'Parcela por parcela'),
        h('div', { class: 'controles' },
          segmentos({ rotulo: 'Cenário', rotuloVisivel: false, valor: this.cenario, opcoes: [['com', 'Com extra'], ['sem', 'Sem extra']], aoMudar: (v) => { this.cenario = v; this.desenhar(); } }),
          segmentos({ rotulo: 'Visão', rotuloVisivel: false, valor: this.visao, opcoes: [['mensal', 'Mensal'], ['anual', 'Anual']], aoMudar: (v) => { this.visao = v; this.desenhar(); } }),
          h('details', { class: 'menu' }, h('summary', null, 'Colunas'), this.caixaColunas))),
      this.nota, this.corpo);
  }

  mostrar(s: Simulacao, a: Analise): void { this.s = s; this.a = a; this.desenhar(); }

  private visiveis(): Coluna[] {
    const r = this.a.base;
    // Sem escolha do usuário, colunas de correção e taxas aparecem só quando têm valor.
    const auto = new Set<Coluna>(PADRAO);
    if (r.totalCorrecao !== 0) { auto.add('correcao'); auto.add('dividaCorrigida'); }
    if (r.totalTaxas !== 0) auto.add('taxas');
    const usar = this.colunas ?? auto;
    return COLUNAS.map(([c]) => c).filter((c) => usar.has(c));
  }

  private desenhar(): void {
    const r = this.cenario === 'com' ? this.a.comExtra : this.a.base;
    const cols = this.visiveis();
    const usar = new Set(cols);
    trocar(this.caixaColunas, COLUNAS.map(([c, t]) => h('label', null,
      h('input', { type: 'checkbox', checked: usar.has(c), onchange: (e: Event) => {
        const marcado = (e.target as HTMLInputElement).checked;
        const n = new Set(this.visiveis());
        if (marcado) n.add(c); else n.delete(c);
        this.colunas = n;
        try { localStorage.setItem(CHAVE, JSON.stringify([...n])); } catch { /* sem armazenamento */ }
        this.desenhar();
      } }), t)));

    const ajustes = Object.keys(this.s.ajustes).length;
    const editavel = this.cenario === 'com' && this.visao === 'mensal' && usar.has('extra');
    trocar(this.nota,
      editavel && 'Clique em um valor da coluna “Amortização extra” para mudar só aquele mês.',
      editavel && ajustes > 0 && [' ', h('button', { type: 'button', class: 'link', onclick: () => this.acoes.limparAjustes() },
        `Desfazer ${ajustes === 1 ? 'o ajuste manual' : `os ${ajustes} ajustes manuais`}`)]);
    this.nota.hidden = !this.nota.hasChildNodes();

    const topo = this.corpo.scrollTop, esq = this.corpo.scrollLeft;
    trocar(this.corpo, this.visao === 'mensal' ? this.mensal(r, cols) : this.anual(r, cols));
    this.corpo.scrollTop = topo;
    this.corpo.scrollLeft = esq;
  }

  private cabecalho(primeira: string, cols: Coluna[]) {
    const nomes = new Map(COLUNAS);
    return h('thead', null, h('tr', null, h('th', { scope: 'col' }, primeira), cols.map((c) => h('th', { scope: 'col' }, nomes.get(c)))));
  }

  private rodape(r: Resultado, cols: Coluna[]) {
    const t: Partial<Record<Coluna, number>> = {
      correcao: r.totalCorrecao, juros: r.totalJuros, amortizacao: r.totalAmortizacao,
      taxas: r.totalTaxas, parcela: r.totalPago - r.totalExtra, extra: r.totalExtra,
    };
    return h('tfoot', null, h('tr', null, h('th', { scope: 'row' }, 'Total'), cols.map((c) => h('td', null, t[c] === undefined ? '' : brl(t[c]!)))));
  }

  private mensal(r: Resultado, cols: Coluna[]) {
    const celula = (l: Linha, c: Coluna) => {
      if (c === 'taxaCorrecao') return h('td', null, pct(l.taxaCorrecao * 100, 6));
      if (c === 'extra') return this.celulaExtra(l);
      return h('td', null, brl(l[c]));
    };
    return h('table', { class: 'parcelas' }, this.cabecalho('Parcela', cols),
      h('tbody', null, r.linhas.map((l) => h('tr', { 'data-k': l.k },
        h('th', { scope: 'row' }, h('span', { class: 'k' }, int(l.k)), ' ', mesCurto(this.s.inicio, l.k)),
        cols.map((c) => celula(l, c))))),
      this.rodape(r, cols));
  }

  private celulaExtra(l: Linha) {
    if (this.cenario === 'sem') return h('td', null, '–');
    // Na última parcela o saldo já está zerado: não há o que amortizar.
    if (l.saldo === 0 && l.extra === 0) return h('td', null, '–');
    const ajustada = this.s.ajustes[l.k] !== undefined;
    const modo = l.extraPrazo > 0 && l.extraParcela > 0 ? 'prazo e parcela' : l.extraPrazo > 0 ? 'prazo' : l.extraParcela > 0 ? 'parcela' : '';
    const td = h('td', { class: 'editavel' });
    const botao: HTMLButtonElement = h('button', {
      type: 'button', class: ajustada ? 'valor-extra ajustado' : 'valor-extra',
      'aria-label': `Amortização extra da parcela ${l.k}: ${brl(l.extra)}${modo ? `, por ${modo}` : ''}${ajustada ? ', ajustada manualmente' : ''}. Editar`,
      'aria-expanded': 'false', onclick: () => this.editar(botao, l),
    }, modo && h('span', { class: `marca marca-${modo === 'parcela' ? 'parcela' : 'prazo'}` }, modo), ajustada && h('span', { class: 'marca' }, 'ajuste'), brl(l.extra));
    td.append(botao);
    return td;
  }

  /** Abre o editor em uma linha própria, abaixo do mês clicado. */
  private editar(botao: HTMLButtonElement, l: Linha): void {
    const linha = botao.closest('tr')!;
    const aberto = this.corpo.querySelector('.linha-editor');
    if (aberto) {
      const mesmo = aberto.previousElementSibling === linha;
      aberto.previousElementSibling?.querySelector('.valor-extra')?.setAttribute('aria-expanded', 'false');
      aberto.remove();
      if (mesmo) return;
    }
    botao.setAttribute('aria-expanded', 'true');
    const atual = this.s.ajustes[l.k];
    let modo: ModoExtra = atual?.modo ?? (l.extraParcela > l.extraPrazo ? 'parcela' : 'prazo');
    const focar = () => this.corpo.querySelector<HTMLElement>(`tr[data-k="${l.k}"] .valor-extra`)?.focus({ preventScroll: true });
    const input = h('input', { type: 'text', inputmode: 'decimal', 'aria-label': `Valor extra após a parcela ${l.k}`, value: num(atual?.valor ?? l.extra) });
    const salvar = () => {
      const v = lerNumero(input.value, true);
      if (v === null || v < 0 || v > 1e9) { input.setAttribute('aria-invalid', 'true'); input.focus(); return; }
      this.acoes.ajustar(l.k, { valor: v, modo });
      focar();
    };
    const cancelar = () => { this.desenhar(); focar(); };
    const form = h('form', {
      class: 'editor', onsubmit: (e: Event) => { e.preventDefault(); salvar(); },
      onkeydown: (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); cancelar(); } },
    },
      h('strong', null, `Após a parcela ${l.k}, ${mesCurto(this.s.inicio, l.k)}`),
      input,
      selecao([['prazo', 'reduz prazo'], ['parcela', 'reduz parcela']] as const, modo, (v) => { modo = v; }, { 'aria-label': 'Efeito da amortização' }),
      h('button', { type: 'submit', class: 'botao mini' }, 'Aplicar'),
      atual && h('button', { type: 'button', class: 'botao mini claro', onclick: () => { this.acoes.ajustar(l.k, null); focar(); } }, 'Voltar ao plano'),
      h('button', { type: 'button', class: 'botao mini claro', onclick: cancelar }, 'Cancelar'));
    form.style.width = `${this.corpo.clientWidth}px`;
    linha.after(h('tr', { class: 'linha-editor' }, h('td', { colspan: linha.cells.length }, form)));
    input.focus();
    input.select();
  }

  private anual(r: Resultado, cols: Coluna[]) {
    return h('table', { class: 'parcelas' }, this.cabecalho('Ano', cols),
      h('tbody', null, agruparPorAno(r, this.s.inicio).map((a) => h('tr', null, h('th', { scope: 'row' }, a.ano),
        cols.map((c) => h('td', null, c === 'taxaCorrecao' || c === 'dividaCorrigida' ? '–' : brl(a[c])))))),
      this.rodape(r, cols));
  }
}
