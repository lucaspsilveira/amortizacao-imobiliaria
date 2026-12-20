import type { Analise, Cenario } from '../core/compare';
import type { Resultado, Simulacao } from '../core/types';
import { segmentos } from './campos';
import { h, trocar } from './dom';
import { anosEMeses, brl, int, mesCurto, mesLongo, pct, plural } from './fmt';
import { Grafico } from './graficos';
import { BlocoInvestimento } from './investimento';
import { graficoComposicao, graficoParcelas, graficoSaldo } from './series';
import { Tabela, type AcoesTabela } from './tabela';

export const nomeSistema = (s: string) => (s === 'SAC' ? 'SAC' : 'Price');
export const nomeCenario = (c: Cenario) =>
  c.modo === null ? 'Sem extra' : c.modo === 'prazo' ? 'Extra reduz prazo' : 'Extra reduz parcela';

/** Linhas do resumo, usadas na tela e no PDF. */
export function linhasResumo(s: Simulacao, a: Analise): { rotulo: string; sem: string; com: string; dif: string }[] {
  const { base: b, comExtra: c } = a;
  const dinheiro = (rotulo: string, f: (r: Resultado) => number) => {
    const x = f(b), y = f(c), d = y - x;
    const rel = x > 0 && Math.abs(d) >= 0.005 ? ` (${d > 0 ? '+' : '-'}${pct(Math.abs((d / x) * 100), 1)})` : '';
    return { rotulo, sem: brl(x), com: brl(y), dif: Math.abs(d) < 0.005 ? 'igual' : `${d > 0 ? '+' : '-'}${brl(Math.abs(d))}${rel}` };
  };
  const dq = c.quantidade - b.quantidade;
  return [
    dinheiro('Total pago', (r) => r.totalPago),
    dinheiro('Juros', (r) => r.totalJuros),
    dinheiro('Correção monetária', (r) => r.totalCorrecao),
    dinheiro('Taxas e seguros', (r) => r.totalTaxas),
    dinheiro('Amortizações extras', (r) => r.totalExtra),
    { rotulo: 'Parcelas', sem: int(b.quantidade), com: int(c.quantidade), dif: dq === 0 ? 'igual' : `-${int(Math.abs(dq))}` },
    { rotulo: 'Quitação', sem: mesCurto(s.inicio, b.quantidade), com: mesCurto(s.inicio, c.quantidade), dif: dq === 0 ? 'igual' : `${anosEMeses(Math.abs(dq))} antes` },
    dinheiro('Primeira parcela', (r) => r.primeiraParcela),
    dinheiro('Maior parcela', (r) => r.maiorParcela),
    dinheiro('Última parcela', (r) => r.ultimaParcela),
  ];
}

export class PainelResultado {
  readonly raiz = h('div', { class: 'resultado' });
  private manchete = h('section', { class: 'manchete', 'aria-label': 'Resultado' });
  private resumo = h('section', { class: 'cartao', 'aria-labelledby': 'tit-resumo' });
  // Recolhido por padrão; o elemento é o mesmo a cada recálculo, então continua aberto se o usuário abriu.
  private comparativo = h('details', { class: 'cartao recolhivel' });
  private investimento: BlocoInvestimento;
  private composicao = h('section', { class: 'cartao', 'aria-labelledby': 'tit-total' });
  private gSaldo = new Grafico();
  private gParcela = new Grafico();
  private gComp = new Grafico();
  private cenarioComp: 'com' | 'sem' = 'com';
  private controleComp = h('div');
  private tabela: Tabela;
  private dados: { s: Simulacao; a: Analise } | null = null;

  constructor(acoes: AcoesTabela & { salvar(): void }) {
    this.investimento = new BlocoInvestimento(() => acoes.salvar());
    this.tabela = new Tabela(acoes);
    const quadro = (titulo: string, g: Grafico, controle?: HTMLElement) =>
      h('section', { class: 'cartao' }, h('div', { class: 'cabeca' }, h('h2', null, titulo), controle), h('div', { class: 'tela' }, g.canvas));
    trocar(this.raiz, this.manchete, this.resumo, this.comparativo, this.investimento.raiz, this.composicao,
      h('div', { class: 'dupla' }, quadro('Saldo devedor', this.gSaldo), quadro('Valor da parcela', this.gParcela)),
      quadro('Do que é feita cada parcela', this.gComp, this.controleComp), this.tabela.raiz);
  }

  mostrar(s: Simulacao, a: Analise): void {
    this.dados = { s, a };
    this.desenharManchete(s, a);
    this.desenharResumo(s, a);
    this.desenharComparativo(s, a);
    this.investimento.mostrar(s, a);
    this.desenharComposicao(a);
    this.gSaldo.mostrar(graficoSaldo(s, a));
    this.gParcela.mostrar(graficoParcelas(s, a));
    trocar(this.controleComp, a.temExtra && segmentos({
      rotulo: 'Cenário do gráfico', rotuloVisivel: false, valor: this.cenarioComp, opcoes: [['com', 'Com extra'], ['sem', 'Sem extra']],
      aoMudar: (v) => { this.cenarioComp = v; this.desenharComp(); },
    }));
    this.desenharComp();
    this.tabela.mostrar(s, a);
  }

  private desenharComp(): void {
    const { s, a } = this.dados!;
    const com = a.temExtra && this.cenarioComp === 'com';
    this.gComp.mostrar(graficoComposicao(s, com ? a.comExtra : a.base, com ? 'com amortização extra' : 'sem amortização extra'));
  }

  private desenharManchete(s: Simulacao, a: Analise): void {
    const { base: b, comExtra: c } = a;
    const usado = (c.quantidade / b.quantidade) * 100;
    const regua = h('div', { class: 'regua', role: 'img', 'aria-label': `Contrato de ${b.quantidade} parcelas; quitação na parcela ${c.quantidade}.` },
      h('div', { class: 'regua-barra' },
        h('div', { class: 'regua-pago', style: { width: `${usado}%` } }),
        a.parcelasEliminadas > 0 && h('div', { class: 'regua-livre', style: { width: `${100 - usado}%` } })),
      h('div', { class: 'regua-datas' }, h('span', null, mesCurto(s.inicio)),
        a.parcelasEliminadas > 0 && usado > 18 && usado < 82 && h('span', { class: 'regua-fim', style: { left: `${usado}%` } }, mesCurto(s.inicio, c.quantidade)),
        h('span', null, mesCurto(s.inicio, b.quantidade))));

    if (!a.temExtra) {
      trocar(this.manchete,
        h('p', { class: 'manchete-rotulo' }, 'Total a pagar, sem amortização extra'),
        h('p', { class: 'manchete-valor' }, brl(b.totalPago)),
        h('p', { class: 'manchete-texto' }, `São ${plural(b.quantidade, 'parcela', 'parcelas')} até ${mesLongo(s.inicio, b.quantidade)}. Programe uma amortização extra para ver quanto dá para economizar.`),
        regua);
      return;
    }
    const prazo = a.parcelasEliminadas > 0
      ? `Você quita em ${mesLongo(s.inicio, c.quantidade)}, ${anosEMeses(a.parcelasEliminadas)} antes do previsto (${plural(a.parcelasEliminadas, 'parcela', 'parcelas')} a menos).`
      : `O prazo continua o mesmo, até ${mesLongo(s.inicio, c.quantidade)}, com parcelas menores.`;
    trocar(this.manchete,
      h('p', { class: 'manchete-rotulo' }, a.economia >= 0 ? 'Economia com as amortizações extras' : 'Custo adicional das amortizações extras'),
      h('p', { class: 'manchete-valor' }, brl(Math.abs(a.economia))),
      h('p', { class: 'manchete-texto' }, prazo, ` O total pago passa de ${brl(b.totalPago)} para ${brl(c.totalPago)}, já contando ${brl(c.totalExtra)} em amortizações.`),
      regua);
  }

  private desenharResumo(s: Simulacao, a: Analise): void {
    trocar(this.resumo, h('h2', { id: 'tit-resumo' }, a.temExtra ? 'Sem e com amortização extra' : 'Resumo do contrato'),
      h('div', { class: 'rolagem-x' }, h('table', { class: 'resumo' },
        h('thead', null, h('tr', null, h('th', { scope: 'col' }, nomeSistema(s.sistema)), h('th', { scope: 'col' }, 'Sem extra'),
          a.temExtra && [h('th', { scope: 'col' }, 'Com extra'), h('th', { scope: 'col' }, 'Diferença')])),
        h('tbody', null, linhasResumo(s, a).map((l) => h('tr', null, h('th', { scope: 'row' }, l.rotulo), h('td', null, l.sem),
          a.temExtra && [h('td', { class: 'forte' }, l.com), h('td', { class: 'dif' }, l.dif)]))))));
  }

  private desenharComparativo(s: Simulacao, a: Analise): void {
    const totais = a.cenarios.map((c) => c.resultado.totalPago);
    const menor = Math.min(...totais), maior = Math.max(...totais);
    const colunas = ['Cenário', 'Total pago', 'Juros', 'Parcelas', 'Primeira', 'Última', ...(a.temExtra ? ['Economia'] : [])];
    trocar(this.comparativo,
      h('summary', null, h('h2', null, 'SAC ou Price?'), h('span', { class: 'nota' }, 'Comparar os dois sistemas')),
      h('p', { class: 'nota' }, a.temExtra
        ? 'O mesmo contrato e as mesmas amortizações extras em cada combinação. A economia é contra o mesmo sistema sem extra.'
        : 'O mesmo contrato nos dois sistemas.'),
      h('div', { class: 'rolagem-x' }, h('table', { class: 'resumo comparativo' },
        h('thead', null, h('tr', null, colunas.map((t) => h('th', { scope: 'col' }, t)))),
        (['SAC', 'PRICE'] as const).map((sis) => {
          const grupo = a.cenarios.filter((c) => c.sistema === sis);
          const ref = grupo[0]!.resultado.totalPago;
          return h('tbody', null,
            h('tr', { class: 'grupo' }, h('th', { colspan: colunas.length, scope: 'colgroup' }, nomeSistema(sis), sis === s.sistema && h('span', { class: 'marca' }, 'seu contrato'))),
            grupo.map((c) => {
              const r = c.resultado;
              return h('tr', null,
                h('th', { scope: 'row' }, nomeCenario(c)),
                h('td', { class: 'com-barra' },
                  maior > menor && r.totalPago === menor && h('span', { class: 'marca marca-boa' }, 'menor total'), brl(r.totalPago),
                  h('i', { class: 'mini-barra', 'aria-hidden': 'true', style: { width: `${(r.totalPago / maior) * 100}%` } })),
                h('td', null, brl(r.totalJuros)), h('td', null, int(r.quantidade)),
                h('td', null, brl(r.primeiraParcela)), h('td', null, brl(r.ultimaParcela)),
                a.temExtra && h('td', null, c.modo === null ? '–' : brl(ref - r.totalPago)));
            }));
        }))));
  }

  private desenharComposicao(a: Analise): void {
    const partes = (r: Resultado) => [
      { nome: 'Valor financiado', cor: '--principal', v: r.totalPago - r.totalJuros - r.totalCorrecao - r.totalTaxas },
      { nome: 'Juros', cor: '--juros', v: r.totalJuros },
      { nome: 'Correção', cor: '--correcao', v: r.totalCorrecao },
      { nome: 'Taxas e seguros', cor: '--taxas', v: r.totalTaxas },
    ].filter((p) => p.v > 0.005);
    const maior = Math.max(a.base.totalPago, a.comExtra.totalPago);
    const barra = (nome: string, r: Resultado) => {
      const largura = (r.totalPago / maior) * 100;
      return h('div', { class: 'faixa' },
        h('div', { class: 'faixa-topo' }, h('span', null, nome), h('strong', null, brl(r.totalPago))),
        h('div', { class: 'faixa-barra', style: { width: `${largura}%` } }, partes(r).map((p) => {
          const fatia = (p.v / r.totalPago) * 100;
          const texto = `${p.nome}: ${brl(p.v)} (${pct(fatia, 1)})`;
          return h('div', { class: 'fatia', tabindex: '0', role: 'img', 'aria-label': texto, 'data-dica': texto, style: { 'flex-grow': p.v, background: `var(${p.cor})` } },
            (fatia * largura) / 100 > 9 && h('span', null, pct(fatia, 0)));
        })));
    };
    trocar(this.composicao, h('h2', { id: 'tit-total' }, 'Para onde vai o dinheiro'),
      h('ul', { class: 'legenda' }, partes(a.base).map((p) => h('li', null, h('i', { style: { background: `var(${p.cor})` } }), p.nome))),
      barra(a.temExtra ? 'Sem amortização extra' : 'Total pago', a.base),
      a.temExtra && barra('Com amortização extra', a.comExtra));
  }
}
