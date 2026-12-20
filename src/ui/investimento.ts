import { amortizarOuInvestir, taxaDeEmpate } from '../core/investir';
import type { Analise } from '../core/compare';
import type { Simulacao } from '../core/types';
import { campoNumero, campoSelecao } from './campos';
import { h, trocar } from './dom';
import { brl, mesCurto, pct } from './fmt';
import { Grafico } from './graficos';

/** Bloco recolhível "Amortizar ou investir?" do resultado. */
export class BlocoInvestimento {
  // Os campos só são recriados ao trocar de simulação, para não perder o foco durante a digitação.
  readonly raiz = h('details', { class: 'cartao recolhivel', ontoggle: () => this.desenhar() });
  private campos = h('div', { class: 'par aplicacao' });
  private saida = h('div', { class: 'pilha' });
  private grafico = new Grafico();
  private dados: { s: Simulacao; a: Analise } | null = null;

  constructor(private mudou: () => void) {
    trocar(this.raiz,
      h('summary', null, h('h2', null, 'Amortizar ou investir?'), h('span', { class: 'nota' }, 'Comparar com aplicar o dinheiro')),
      h('div', { class: 'pilha' },
        h('p', { class: 'nota' }, 'Os dois caminhos gastam o mesmo em cada mês. Quem amortiza abate a dívida e, quando passa a pagar menos, aplica a diferença. Quem investe paga o contrato como assinado e aplica o valor das amortizações.'),
        this.campos, this.saida));
  }

  mostrar(s: Simulacao, a: Analise): void {
    const outra = this.dados?.s !== s;
    this.dados = { s, a };
    this.raiz.hidden = !a.temExtra;
    if (outra) this.desenharCampos(s);
    this.desenhar();
  }

  private desenharCampos(s: Simulacao): void {
    const inv = s.investimento;
    const aliquota = campoNumero({ rotulo: 'Alíquota', tipo: 'percentual', valor: inv.aliquota, max: 100, sufixo: '%',
      msgErro: 'Informe de 0% a 100%.', aoMudar: (v) => { inv.aliquota = v; this.mudou(); } }).raiz;
    aliquota.hidden = inv.imposto !== 'fixo';
    trocar(this.campos,
      campoNumero({ rotulo: 'Rendimento da aplicação', tipo: 'percentual', valor: inv.taxa, max: 100, sufixo: '% a.a.',
        msgErro: 'Informe de 0% a 100% ao ano.', aoMudar: (v) => { inv.taxa = v; this.mudou(); } }).raiz,
      campoSelecao({ rotulo: 'Imposto de renda', valor: inv.imposto,
        opcoes: [['regressivo', 'Renda fixa (22,5% a 15%)'], ['isento', 'Isento (LCI, poupança)'], ['fixo', 'Outra alíquota']],
        aoMudar: (v) => { inv.imposto = v; aliquota.hidden = v !== 'fixo'; this.mudou(); } }),
      aliquota);
  }

  /** A conta só é feita com o bloco aberto. */
  private desenhar(): void {
    if (!this.dados || !this.raiz.open || this.raiz.hidden) return;
    const { s, a } = this.dados;
    const r = amortizarOuInvestir(s.valorFinanciado, a.base, a.comExtra, s.investimento);
    const empate = taxaDeEmpate(s.valorFinanciado, a.base, a.comExtra, s.investimento);
    const { amortizar: am, investir: iv, diferenca: d } = r;
    const conclusao = Math.abs(d) < 1
      ? 'No cenário informado, os dois caminhos terminam empatados.'
      : `No cenário informado, ${d > 0 ? 'investir' : 'amortizar'} termina com ${brl(Math.abs(d))} a mais.`;
    const linhas: [string, number, number][] = [
      ['Pago ao financiamento', am.pago, iv.pago],
      ['Total que você aplicou', am.aplicado, iv.aplicado],
      ['Total saído do bolso', am.pago + am.aplicado, iv.pago + iv.aplicado],
      ['Rendimento das aplicações', am.rendimento, iv.rendimento],
      ['Imposto de renda', am.imposto, iv.imposto],
      ['Dinheiro aplicado que sobra no fim', am.final, iv.final],
    ];
    const suposicao = a.comExtra.quantidade < a.base.quantidade
      ? `Amortizando, você quita em ${mesCurto(s.inicio, a.comExtra.quantidade)}. A partir daí, a conta supõe que você aplica todo mês o que ainda pagaria ao banco.`
      : 'Amortizando, as parcelas ficam menores. A conta supõe que você aplica todo mês o que deixa de pagar ao banco.';
    trocar(this.saida,
      h('p', { role: 'status' }, h('strong', null, conclusao), ' ',
        empate === null ? 'Não há empate com rendimentos de 0% a 100% ao ano.' : `Os dois empatam com um rendimento de ${pct(empate)} ao ano, antes do imposto.`),
      h('p', { class: 'nota' }, suposicao),
      h('div', { class: 'rolagem-x' }, h('table', { class: 'resumo aplicacoes' },
        h('thead', null, h('tr', null, h('td'), h('th', { scope: 'col' }, 'Amortizar'), h('th', { scope: 'col' }, 'Investir'))),
        h('tbody', null, linhas.map(([rotulo, x, y]) => h('tr', null, h('th', { scope: 'row' }, rotulo), h('td', null, brl(x)), h('td', null, brl(y))))))),
      h('h3', null, 'Aplicações menos a dívida'),
      h('div', { class: 'tela' }, this.grafico.canvas),
      h('p', { class: 'nota' }, `Valores do futuro, sem descontar a inflação. O rendimento pode mudar ao longo dos anos. O dinheiro aplicado pode ser resgatado numa emergência, o amortizado não, e o FGTS só serve para amortizar. É uma comparação do cenário informado, não uma recomendação.`));
    this.grafico.mostrar({
      rotulos: am.posicao.map((_, k) => mesCurto(s.inicio, k)),
      series: [
        { nome: 'Amortizar', dados: am.posicao, cor: '--cenario' },
        { nome: 'Investir', dados: iv.posicao, cor: '--serie-4' },
      ],
      formatar: brl,
      descricao: `Aplicações líquidas menos a dívida, mês a mês. No fim, ${brl(am.final)} amortizando e ${brl(iv.final)} investindo.`,
    });
  }
}
