import { analisar, validar, type Analise } from '../core/compare';
import { novoId, novoPlano } from '../core/defaults';
import { lerLista, parcelasDoPlano } from '../core/plans';
import { anualParaMensal, correcaoMensal, mensalParaAnual } from '../core/rates';
import type { PlanoExtra, Simulacao } from '../core/types';
import { acumulado12 } from '../data/bcb';
import { ler, serializar } from '../storage/file';
import type { Biblioteca } from '../storage/library';
import { ehLink, gerarLink, lerLink } from '../storage/link';
import { campoNumero, campoSelecao, campoTexto, segmentos, selecao, type Campo } from './campos';
import { avisar, baixar, h, nomeArquivo, trocar } from './dom';
import { anosEMeses, brl, mesCurto, pct, plural } from './fmt';
import { PainelResultado } from './resultado';

const RECORRENCIAS = [
  ['mensal', 'Todo mês'], ['anual', 'Uma vez por ano'], ['intervalo', 'A cada N meses'], ['unica', 'Uma única vez'], ['lista', 'Parcelas específicas'],
] as const;
const validarLista = (v: string) => { const r = lerLista(v, 600); return r.ok ? null : r.erro; };

export class PaginaSimulador {
  readonly raiz = h('div', { class: 'simulador' });
  private barra = h('div', { class: 'barra' });
  private form = h('div', { class: 'formulario' });
  private erros = h('div', { class: 'cartao bloqueio', role: 'status', hidden: true });
  private painel: PainelResultado;
  private campos: Partial<Record<'valorImovel' | 'entrada' | 'valorFinanciado' | 'taxa' | 'parcelas', Campo>> = {};
  private notas: (() => void)[] = [];
  private espera = 0;
  private analise: Analise | null = null;
  /** Link pronto antes do clique: copiar e compartilhar só valem logo após o toque. */
  private link: Promise<string | null> | string | null = null;

  constructor(private bib: Biblioteca) {
    this.painel = new PainelResultado({
      salvar: () => this.mudou(),
      ajustar: (k, a) => {
        if (a) this.s.ajustes[k] = a; else delete this.s.ajustes[k];
        this.mudou(true);
      },
      limparAjustes: () => {
        const s = this.s, antes = s.ajustes;
        s.ajustes = {};
        this.mudou(true);
        avisar('Ajustes manuais removidos.', { rotulo: 'Desfazer', fazer: () => { s.ajustes = antes; this.mudou(true); } });
      },
    });
    trocar(this.raiz, h('h1', { class: 'so-leitor' }, 'Simulador de amortização de financiamento imobiliário'), this.barra,
      h('div', { class: 'colunas' }, this.form, h('div', { class: 'coluna-resultado' }, this.erros, this.painel.raiz)));
  }

  private get s(): Simulacao { return this.bib.atual; }

  /** Chamar só depois de inserir no documento: os gráficos medem o próprio tamanho. */
  iniciar(): void {
    this.recarregar();
    void this.abrirLink();
  }

  /** Abre a simulação que veio no endereço, se houver. */
  async abrirLink(): Promise<void> {
    const hash = location.hash;
    if (!ehLink(hash)) return;
    // Limpa antes de ler: recarregar a página não deve repetir a abertura.
    history.replaceState(null, '', location.pathname + location.search);
    const r = await lerLink(hash);
    if (!r.ok) return avisar(r.erro, undefined, true);
    this.encerrar();
    const nova = this.bib.receber(r.simulacoes[0]!);
    this.recarregar();
    avisar(nova ? 'Simulação recebida por link e adicionada às suas.' : 'Você já tinha essa simulação. Ela foi aberta.');
  }

  /** Grava alterações que ainda aguardam o intervalo de digitação. */
  encerrar(): void {
    if (!this.espera) return;
    clearTimeout(this.espera);
    this.espera = 0;
    this.bib.gravar();
  }

  private recarregar(): void { this.encerrar(); this.desenharBarra(); this.desenharForm(); this.calcular(); }

  private mudou(agora = false): void {
    this.s.atualizadaEm = new Date().toISOString();
    this.link = null;
    this.notas.forEach((f) => f());
    clearTimeout(this.espera);
    const fazer = () => {
      this.espera = 0;
      const tinha = this.bib.persistente;
      this.bib.gravar();
      if (tinha && !this.bib.persistente) avisar('O navegador não está permitindo salvar. Exporte a simulação para não perder os dados.', undefined, true);
      this.calcular();
    };
    if (agora) fazer(); else this.espera = window.setTimeout(fazer, 150);
  }

  private calcular(): void {
    const erros = validar(this.s);
    const lista = Object.values(erros);
    this.campos.valorFinanciado?.erro(erros.valorFinanciado);
    this.campos.entrada?.erro(erros.entrada);
    this.erros.hidden = lista.length === 0;
    this.painel.raiz.hidden = lista.length > 0;
    this.link = null;
    if (lista.length) {
      this.analise = null;
      trocar(this.erros, h('p', null, 'Ajuste os dados do contrato para ver o resultado.'), h('ul', null, lista.map((e) => h('li', null, e))));
      return;
    }
    this.analise = analisar(this.s);
    this.painel.mostrar(this.s, this.analise);
    this.prepararLink();
  }

  // ---------- Barra de simulações ----------

  private desenharBarra(): void {
    const s = this.s;
    const arquivo: HTMLInputElement = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async () => {
      const f = arquivo.files?.[0];
      if (f) await this.importar(f);
      arquivo.value = '';
    } });
    const menu = (rotulo: string, ...itens: HTMLElement[]) => {
      const d: HTMLDetailsElement = h('details', { class: 'menu', onclick: (e: Event) => { if ((e.target as Element).closest('button')) d.open = false; } },
        h('summary', null, rotulo), h('div', { class: 'itens' }, itens));
      return d;
    };
    const item = (t: string, f: () => void) => h('button', { type: 'button', onclick: f }, t);
    const pdf: HTMLButtonElement = h('button', { type: 'button', class: 'botao', onclick: () => void this.baixarPdf(pdf) }, 'Baixar PDF');
    const lista = this.bib.todas.length > 1
      ? selecao(this.bib.todas.map((x) => [x.id, x.nome] as const), s.id, (id) => { this.encerrar(); this.bib.abrir(id); this.recarregar(); }, { 'aria-label': 'Abrir outra simulação' })
      : null;
    const nome: HTMLInputElement = h('input', { type: 'text', value: s.nome, maxlength: 80, 'aria-label': 'Nome da simulação', class: 'nome',
      oninput: () => {
        const v = nome.value.trim();
        if (!v) return;
        s.nome = v;
        if (lista) lista.selectedOptions[0]!.textContent = v;
        this.mudou();
      },
      onblur: () => { nome.value = s.nome; },
      onkeydown: (e: KeyboardEvent) => { if (e.key === 'Enter') nome.blur(); } });
    trocar(this.barra, nome, lista,
      h('span', { class: 'estica' }),
      menu('Simulação',
        item('Nova', () => { this.encerrar(); this.bib.criar(); this.recarregar(); }),
        item('Duplicar', () => { this.encerrar(); this.bib.duplicar(s.id); this.recarregar(); avisar('Cópia criada e aberta.'); }),
        item('Excluir', () => {
          const desfazer = this.bib.excluir(s.id);
          this.recarregar();
          avisar(`“${s.nome}” foi excluída.`, { rotulo: 'Desfazer', fazer: () => { desfazer(); this.recarregar(); } });
        })),
      h('button', { type: 'button', class: 'botao claro', onclick: () => arquivo.click() }, 'Importar'),
      menu('Exportar',
        item('Esta simulação', () => this.exportar([s], s.nome)),
        item(`Todas (${this.bib.todas.length})`, () => this.exportar([...this.bib.todas], 'simulacoes'))),
      h('button', { type: 'button', class: 'botao claro', onclick: () => void this.compartilhar() }, 'Compartilhar'),
      pdf, arquivo);
  }

  private exportar(itens: Simulacao[], nome: string): void {
    baixar(new Blob([serializar(itens)], { type: 'application/json' }), `${nomeArquivo(nome)}.json`);
    avisar('Arquivo exportado. Use “Importar” para abrir em outro navegador ou computador.');
  }

  private prepararLink(): void {
    const pedido: Promise<string | null> = gerarLink(this.s).then(
      (trecho) => location.origin + location.pathname + trecho,
      (e) => { console.error(e); return null; });
    this.link = pedido;
    // Se os dados mudarem antes de ficar pronto, este link é descartado.
    void pedido.then((url) => { if (this.link === pedido) this.link = url; });
  }

  private async compartilhar(): Promise<void> {
    if (!this.analise) return avisar('Ajuste os dados do contrato antes de compartilhar.', undefined, true);
    if (typeof this.link !== 'string') this.prepararLink();
    const url = typeof this.link === 'string' ? this.link : await this.link;
    if (!url) return avisar('Este navegador não consegue gerar o link. Use “Exportar” e envie o arquivo.', undefined, true);

    const copiar = async () => {
      try {
        await navigator.clipboard.writeText(url);
        return true;
      } catch {
        return false;
      }
    };
    const copiado = 'Link copiado. Quem receber vê o nome e todos os dados desta simulação.';
    // A cópia começa antes: abrir o menu consome o toque.
    const copia = copiar();
    // No celular, abre também o menu de compartilhamento do aparelho.
    let enviado = false;
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      try {
        await navigator.share({ title: this.s.nome, url });
        enviado = true;
      } catch {
        // Menu fechado sem enviar, ou recusado pelo navegador: resta o link copiado.
      }
    }
    if (await copia) return avisar(copiado);
    if (enviado) return;
    // Alguns navegadores só copiam logo após um clique: oferece um novo.
    avisar('Link pronto.', { rotulo: 'Copiar', fazer: () => void copiar().then((ok) => {
      if (ok) avisar(copiado);
      else window.prompt('Copie o link:', url);
    }) });
  }

  private async importar(f: File): Promise<void> {
    if (f.size > 5e6) return avisar('O arquivo é grande demais para ser uma simulação.', undefined, true);
    const r = ler(await f.text());
    if (!r.ok) return avisar(r.erro, undefined, true);
    this.encerrar();
    this.bib.importar(r.simulacoes);
    this.recarregar();
    const ok = plural(r.simulacoes.length, 'simulação importada', 'simulações importadas');
    if (r.avisos.length) avisar(`${ok}. Ficaram de fora: ${r.avisos.join('; ')}.`, undefined, true);
    else avisar(`${ok}.`);
  }

  private async baixarPdf(botao: HTMLButtonElement): Promise<void> {
    if (!this.analise) return avisar('Ajuste os dados do contrato antes de gerar o PDF.', undefined, true);
    botao.disabled = true;
    botao.textContent = 'Gerando…';
    try {
      const { gerarPdf } = await import('../export/pdf');
      baixar(gerarPdf(this.s, analisar(this.s)), `${nomeArquivo(this.s.nome)}.pdf`);
    } catch (e) {
      console.error(e);
      avisar('Não foi possível gerar o PDF. Recarregue a página e tente de novo.', undefined, true);
    } finally {
      botao.disabled = false;
      botao.textContent = 'Baixar PDF';
    }
  }

  // ---------- Formulário ----------

  /** Texto de apoio que se atualiza a cada mudança. */
  private nota(f: () => string): HTMLElement {
    const p = h('p', { class: 'ajuda' });
    const atualizar = () => { p.textContent = f(); p.hidden = !p.textContent; };
    this.notas.push(atualizar);
    atualizar();
    return p;
  }

  private desenharForm(): void {
    this.notas = [];
    trocar(this.form, this.secContrato(), this.secExtras(), this.secCorrecao(), this.secTaxas());
  }

  private secContrato(): HTMLElement {
    const s = this.s, c = this.campos;
    c.valorImovel = campoNumero({ rotulo: 'Valor do imóvel', tipo: 'moeda', valor: s.valorImovel, aoMudar: (v) => {
      s.valorImovel = v;
      if (v > 0) { s.valorFinanciado = Math.max(0, v - s.entrada); c.valorFinanciado!.definir(s.valorFinanciado); }
      this.mudou();
    } });
    c.entrada = campoNumero({ rotulo: 'Entrada', tipo: 'moeda', valor: s.entrada, aoMudar: (v) => {
      s.entrada = v;
      if (s.valorImovel > 0) { s.valorFinanciado = Math.max(0, s.valorImovel - v); c.valorFinanciado!.definir(s.valorFinanciado); }
      this.mudou();
    } });
    c.valorFinanciado = campoNumero({ rotulo: 'Valor financiado', tipo: 'moeda', valor: s.valorFinanciado, aoMudar: (v) => {
      s.valorFinanciado = v;
      // Com o imóvel informado, a entrada acompanha. Financiar mais que o imóvel zera a entrada.
      if (s.valorImovel > 0) {
        s.entrada = Math.max(0, s.valorImovel - v);
        c.entrada!.definir(s.entrada);
      }
      this.mudou();
    } });
    c.taxa = campoNumero({
      rotulo: 'Taxa de juros', tipo: 'percentual', valor: s.taxa, max: 1000, msgErro: 'Informe uma taxa entre 0% e 1.000%.',
      aoMudar: (v) => { s.taxa = v; this.mudou(); },
      anexo: selecao([['anual', '% a.a.'], ['mensal', '% a.m.']] as const, s.baseTaxa, (v) => { s.baseTaxa = v; this.mudou(); }, { 'aria-label': 'Período da taxa' }),
    });
    c.parcelas = campoNumero({ rotulo: 'Parcelas', tipo: 'inteiro', valor: s.parcelas, min: 1, max: 600, msgErro: 'Informe de 1 a 600 parcelas.',
      aoMudar: (v) => { s.parcelas = v; this.mudou(); } });
    return h('section', { class: 'cartao' }, h('h2', null, 'Contrato'),
      segmentos({ rotulo: 'Sistema de amortização', valor: s.sistema, opcoes: [['SAC', 'SAC'], ['PRICE', 'Price']], aoMudar: (v) => { s.sistema = v; this.mudou(); } }),
      this.nota(() => (s.sistema === 'SAC' ? 'Amortização constante: a parcela começa maior e diminui com o tempo.' : (s.correcao.tipo === 'nenhuma' ? 'Parcela constante: começa menor, mas o total de juros é maior.' : 'A parcela começa menor e sobe só pela correção, mas o total de juros é maior.'))),
      h('div', { class: 'par' }, c.valorImovel.raiz, c.entrada.raiz),
      c.valorFinanciado.raiz,
      this.nota(() => (s.valorImovel > 0 && s.valorFinanciado > 0 ? `${pct((s.valorFinanciado / s.valorImovel) * 100, 1)} do valor do imóvel.` : '')),
      c.taxa.raiz,
      this.nota(() => (s.baseTaxa === 'anual' ? `Taxa efetiva, equivale a ${pct(anualParaMensal(s.taxa), 4)} ao mês.` : `Equivale a ${pct(mensalParaAnual(s.taxa))} ao ano.`)),
      h('div', { class: 'par par-data' }, c.parcelas.raiz,
        campoTexto({ rotulo: 'Contratação', tipo: 'month', valor: s.inicio, placeholder: 'AAAA-MM', aoMudar: (v) => { s.inicio = v; this.mudou(); },
          validar: (v) => (/^(19|20|21)\d\d-(0[1-9]|1[0-2])$/.test(v) ? null : 'Informe o mês e o ano.') })),
      this.nota(() => `${anosEMeses(s.parcelas)}. A primeira parcela vence em ${mesCurto(s.inicio, 1)}.`));
  }

  private secExtras(): HTMLElement {
    const s = this.s;
    const corpo = h('div', { class: 'lista' });
    const desenhar = (abrir?: string) => trocar(corpo,
      s.planos.length === 0 && h('p', { class: 'ajuda' }, 'Nenhuma amortização programada.'),
      s.planos.map((p) => this.cartaoPlano(p, p.id === abrir, () => desenhar())));
    desenhar();
    return h('section', { class: 'cartao' }, h('h2', null, 'Amortizações extras'),
      corpo,
      h('button', { type: 'button', class: 'botao claro largo', onclick: () => {
        const p = novoPlano();
        s.planos.push(p);
        desenhar(p.id);
        this.mudou();
      } }, 'Programar amortização'));
  }

  private cartaoPlano(p: PlanoExtra, aberto: boolean, redesenhar: () => void): HTMLElement {
    const s = this.s;
    const mudar = () => this.mudou();
    const quando = () => ({
      mensal: 'por mês', anual: 'por ano', unica: 'uma vez', lista: 'em parcelas específicas', intervalo: `a cada ${plural(p.intervalo, 'mês', 'meses')}`,
    })[p.recorrencia];
    const titulo = h('span', { class: 'plano-titulo' });
    const efeito = h('span', { class: 'plano-efeito' });
    const atualizar = () => {
      trocar(titulo, h('strong', null, brl(p.valor)), ` ${quando()}`);
      efeito.textContent = p.ativo ? (p.modo === 'prazo' ? 'reduz o prazo' : 'reduz a parcela') : 'fora do cálculo';
    };
    this.notas.push(atualizar);
    atualizar();

    const periodo = () => {
      if (p.recorrencia === 'lista')
        return campoTexto({ rotulo: 'Após as parcelas', valor: p.lista, placeholder: '5,8,12,20-30', validar: validarLista,
          ajuda: 'Separe com vírgula e use hífen para intervalos: 5,8,12,20-30.', aoMudar: (v) => { p.lista = v; mudar(); } });
      const inicio = campoNumero({ rotulo: p.recorrencia === 'unica' ? 'Após a parcela' : 'Da parcela', tipo: 'inteiro', valor: p.inicio, min: 1, max: 600,
        msgErro: 'Informe o número da parcela.', aoMudar: (v) => { p.inicio = v; mudar(); } }).raiz;
      if (p.recorrencia === 'unica') return inicio;
      const fim = campoTexto({ rotulo: 'Até a parcela', valor: p.fim === null ? '' : String(p.fim), placeholder: 'quitação',
        validar: (v) => (v.trim() === '' || (/^\d{1,3}$/.test(v.trim()) && Number(v) >= 1 && Number(v) <= 600) ? null : 'Informe um número ou deixe vazio.'),
        aoMudar: (v) => { p.fim = v.trim() === '' ? null : Number(v); mudar(); } });
      return [h('div', { class: 'par' }, inicio, fim),
        p.recorrencia === 'intervalo' && campoNumero({ rotulo: 'Intervalo', tipo: 'inteiro', valor: p.intervalo, min: 1, max: 600, sufixo: 'meses',
          msgErro: 'Informe o intervalo em meses.', aoMudar: (v) => { p.intervalo = v; mudar(); } }).raiz];
    };
    const areaPeriodo = h('div', { class: 'pilha' }, periodo());

    const cartao = h('details', { class: p.ativo ? 'plano' : 'plano inativo', open: aberto },
      h('summary', null, titulo, efeito),
      h('div', { class: 'plano-corpo' },
        campoNumero({ rotulo: 'Valor', tipo: 'moeda', valor: p.valor, aoMudar: (v) => { p.valor = v; mudar(); } }).raiz,
        campoSelecao({ rotulo: 'Frequência', valor: p.recorrencia, opcoes: RECORRENCIAS, aoMudar: (v) => {
          p.recorrencia = v;
          if (v === 'lista' && !p.lista) p.lista = String(p.inicio);
          trocar(areaPeriodo, periodo());
          mudar();
        } }),
        areaPeriodo,
        this.nota(() => {
          const ks = parcelasDoPlano(p, s.parcelas);
          if (ks.length === 0) return 'Nenhuma parcela do contrato entra neste período.';
          const de = mesCurto(s.inicio, ks[0]), ate = mesCurto(s.inicio, ks[ks.length - 1]);
          return ks.length === 1 ? `Em ${de}, junto com a parcela ${ks[0]}.` : `Até ${ks.length} amortizações, de ${de} a ${ate}, enquanto houver saldo.`;
        }),
        segmentos({ rotulo: 'Usar para', valor: p.modo, opcoes: [['prazo', 'Reduzir prazo'], ['parcela', 'Reduzir parcela']], aoMudar: (v) => { p.modo = v; mudar(); } }),
        h('div', { class: 'acoes' },
          h('label', { class: 'marcar' }, h('input', { type: 'checkbox', checked: p.ativo, onchange: (e: Event) => {
            p.ativo = (e.target as HTMLInputElement).checked;
            cartao.classList.toggle('inativo', !p.ativo);
            mudar();
          } }), 'Incluir no cálculo'),
          h('button', { type: 'button', class: 'link perigo', onclick: () => {
            const i = s.planos.indexOf(p);
            s.planos.splice(i, 1);
            redesenhar();
            mudar();
            avisar('Amortização removida.', { rotulo: 'Desfazer', fazer: () => { s.planos.splice(i, 0, p); redesenhar(); mudar(); } });
          } }, 'Remover'))));
    return cartao;
  }

  private secCorrecao(): HTMLElement {
    const s = this.s, c = s.correcao;
    const corpo = h('div', { class: 'pilha' });
    const desenhar = () => {
      if (c.tipo === 'nenhuma') trocar(corpo, h('p', { class: 'ajuda' }, 'O saldo devedor não é corrigido. Contratos atrelados à TR ou ao IPCA corrigem todo mês.'));
      else if (c.tipo === 'anual') trocar(corpo, this.correcaoAnual());
      else trocar(corpo,
        h('p', { class: 'ajuda' }, 'Defina a correção mensal por faixa de parcelas. Se duas faixas se cruzam, vale a de baixo.'),
        h('div', { class: 'lista' }, c.faixas.map((f) => h('div', { class: 'regra' },
          h('div', { class: 'par' }, this.campoFaixa(f),
            campoNumero({ rotulo: 'Correção', tipo: 'percentual', valor: f.mensal, min: -49, max: 100, sufixo: '% a.m.', aoMudar: (v) => { f.mensal = v; this.mudou(); } }).raiz),
          h('button', { type: 'button', class: 'link perigo', onclick: () => { c.faixas.splice(c.faixas.indexOf(f), 1); desenhar(); this.mudou(); } }, 'Remover faixa')))),
        h('button', { type: 'button', class: 'botao claro largo', onclick: () => {
          c.faixas.push({ id: novoId(), parcelas: `1-${s.parcelas}`, mensal: 0.15 });
          desenhar();
          this.mudou();
        } }, 'Adicionar faixa'));
    };
    desenhar();
    return h('section', { class: 'cartao' }, h('h2', null, 'Correção monetária'),
      segmentos({ rotulo: 'Tipo de correção', rotuloVisivel: false, valor: c.tipo, opcoes: [['nenhuma', 'Sem'], ['anual', 'TR / IPCA'], ['personalizada', 'Por faixa']],
        aoMudar: (v) => {
          c.tipo = v;
          desenhar();
          this.mudou();
          // Primeira vez: já preenche com o índice real em vez de deixar 0%.
          if (v === 'anual' && c.anual === 0) corpo.querySelector<HTMLButtonElement>('.buscar-indice')?.click();
        } }), corpo);
  }

  private correcaoAnual(): HTMLElement[] {
    const s = this.s, c = s.correcao;
    const campo = campoNumero({ rotulo: 'Correção estimada', tipo: 'percentual', valor: c.anual, min: -49, max: 100, sufixo: '% a.a.',
      msgErro: 'Informe uma correção entre -49% e 100% ao ano.', aoMudar: (v) => { c.anual = v; this.mudou(); } });
    const origem = h('p', { class: 'ajuda', role: 'status' });
    const nomes = { TR: 'TR', IPCA: 'IPCA', 'Poupança': 'POUPANCA' } as const;
    const botao: HTMLButtonElement = h('button', { type: 'button', class: 'link buscar-indice', onclick: async () => {
      const nome = c.indice as keyof typeof nomes;
      botao.disabled = true;
      origem.textContent = 'Consultando o Banco Central…';
      try {
        const r = await acumulado12(nomes[nome]);
        if (c.indice !== nome) return;
        c.anual = r.valor;
        campo.definir(r.valor);
        origem.textContent = `${nome} acumulada de ${mesCurto(r.de)} a ${mesCurto(r.ate)}: ${pct(r.valor)}. Fonte: Banco Central${r.aoVivo ? '' : ' (cópia local)'}.`;
        if (this.s === s) this.mudou();
      } catch {
        origem.textContent = 'Não foi possível obter o índice. Digite o valor.';
      } finally { botao.disabled = false; }
    } }, 'Usar o acumulado dos últimos 12 meses');
    botao.hidden = !(c.indice in nomes);
    return [
      campoSelecao({ rotulo: 'Índice', valor: c.indice in nomes ? c.indice : 'Outro', opcoes: [['TR', 'TR'], ['IPCA', 'IPCA'], ['Poupança', 'Poupança'], ['Outro', 'Outro']],
        aoMudar: (v) => { c.indice = v; botao.hidden = v === 'Outro'; origem.textContent = ''; this.mudou(); } }),
      campo.raiz, this.nota(() => `Equivale a ${pct(correcaoMensal(c.anual), 6)} ao mês sobre o saldo devedor.`), botao, origem];
  }

  private campoFaixa(f: { parcelas: string }): HTMLElement {
    return campoTexto({ rotulo: 'Parcelas', valor: f.parcelas, placeholder: '1-360', validar: validarLista, aoMudar: (v) => { f.parcelas = v; this.mudou(); } });
  }

  private secTaxas(): HTMLElement {
    const s = this.s;
    const corpo = h('div', { class: 'lista' });
    const desenhar = () => trocar(corpo, s.taxas.map((t) => h('div', { class: 'regra' },
      campoTexto({ rotulo: 'Descrição', valor: t.descricao, placeholder: 'Seguro, tarifa…', max: 60, aoMudar: (v) => { t.descricao = v; this.mudou(); } }),
      h('div', { class: 'par' }, this.campoFaixa(t),
        campoNumero({ rotulo: 'Valor mensal', tipo: 'moeda', valor: t.valor, aoMudar: (v) => { t.valor = v; this.mudou(); } }).raiz),
      h('button', { type: 'button', class: 'link perigo', onclick: () => { s.taxas.splice(s.taxas.indexOf(t), 1); desenhar(); this.mudou(); } }, 'Remover'))));
    desenhar();
    return h('section', { class: 'cartao' }, h('h2', null, 'Taxas e seguros'),
      h('p', { class: 'ajuda' }, 'Valores fixos somados à parcela, como MIP, DFI e tarifa de administração.'),
      corpo,
      h('button', { type: 'button', class: 'botao claro largo', onclick: () => {
        s.taxas.push({ id: novoId(), descricao: '', valor: 100, parcelas: `1-${s.parcelas}` });
        desenhar();
        this.mudou();
      } }, 'Adicionar taxa ou seguro'));
  }
}
