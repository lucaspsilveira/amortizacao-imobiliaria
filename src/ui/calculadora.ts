import { corrigir, mesesEntre, mesValido } from '../core/correcao';
import { anualParaMensal } from '../core/rates';
import { serie, type Fonte } from '../data/bcb';
import type { Serie } from '../data/bcb-api';
import { campoNumero, campoTexto, segmentos } from './campos';
import { h, trocar } from './dom';
import { brl, mesCurto, pct, plural } from './fmt';

type Indice = 'IPCA' | 'TR' | 'POUPANCA' | 'PROPRIA';
const INDICES = [['IPCA', 'IPCA'], ['TR', 'TR'], ['POUPANCA', 'Poupança'], ['PROPRIA', 'Taxa própria']] as const;
const LIMITE_MESES = 1200;

/** Formulário e resultado da correção de um valor por um índice ou por uma taxa escolhida. */
export function calculadoraCorrecao(): { raiz: HTMLElement; iniciar(): void } {
  const hoje = new Date();
  const iso = (recuo: number) => {
    const d = new Date(hoje.getFullYear(), hoje.getMonth() - recuo, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  };
  let valor = 100000, de = iso(12), ate = iso(1), indice: Indice = 'IPCA', taxa = 5, periodo: 'aa' | 'am' = 'aa';
  let pedido = 0;

  const saida = h('div', { class: 'resultado-correcao', 'aria-live': 'polite' });
  const destaque = (rotulo: string, numero: string, detalhe: string) => h('div', { class: 'destaque' },
    h('p', { class: 'destaque-rotulo' }, rotulo), h('p', { class: 'destaque-numero' }, numero), h('p', { class: 'nota' }, detalhe));
  const erro = (texto: string, ...extra: HTMLElement[]) => trocar(saida, h('p', { class: 'nota alerta' }, texto), extra);

  const calcular = async (): Promise<void> => {
    const meu = ++pedido;
    if (!mesValido(de) || !mesValido(ate)) return erro('Informe os meses no formato AAAA-MM.');
    if (de > ate) return erro('O mês inicial deve ser anterior ou igual ao mês final.');
    const meses = mesesEntre(de, ate);
    if (meses.length > LIMITE_MESES) return erro('O período máximo é de 100 anos.');

    let variacao: (m: string) => number, origem: string;
    let copia: string | undefined;
    if (indice === 'PROPRIA') {
      const mensal = periodo === 'aa' ? anualParaMensal(taxa) : taxa;
      variacao = () => mensal;
      origem = `Taxa de ${pct(taxa, 4)} ${periodo === 'aa' ? `ao ano (${pct(mensal, 4)} ao mês)` : 'ao mês'}.`;
    } else {
      const nome = INDICES.find(([c]) => c === indice)![1];
      trocar(saida, h('p', { class: 'nota' }, 'Carregando do Banco Central…'));
      let f: Fonte<Serie>;
      try { f = await serie(indice); } catch {
        if (meu === pedido) erro('Não foi possível carregar o índice.', h('button', { type: 'button', class: 'botao claro', onclick: () => void calcular() }, 'Tentar de novo'));
        return;
      }
      if (meu !== pedido) return;
      const valores = new Map(f.dados);
      if (meses.some((m) => !valores.has(m))) {
        return erro(`${nome}: há dados de ${mesCurto(f.dados[0]![0])} a ${mesCurto(f.dados[f.dados.length - 1]![0])}. Ajuste o período ou use uma taxa própria.`);
      }
      variacao = (m) => valores.get(m)!;
      origem = `${nome}, Banco Central do Brasil.`;
      if (!f.aoVivo) copia = f.copiaDe!.split('-').reverse().join('/');
    }

    const r = corrigir(valor, meses, variacao);
    trocar(saida,
      h('div', { class: 'destaques' },
        destaque('Valor corrigido', brl(r.corrigido), `${brl(valor)} em ${mesCurto(de)}`),
        destaque('Variação no período', pct(r.percentual, 4), `${mesCurto(de)} a ${mesCurto(ate)}, ${plural(meses.length, 'mês', 'meses')}`),
        destaque('Diferença', brl(r.corrigido - valor), 'valor corrigido menos o original')),
      h('p', { class: copia ? 'nota alerta' : 'nota' }, copia ? `O Banco Central não respondeu. Usando a cópia de ${copia}. ${origem}` : origem),
      h('details', null, h('summary', null, 'Ver mês a mês'),
        h('div', { class: 'rolagem-y' }, h('table', { class: 'resumo' },
          h('thead', null, h('tr', null, ['Mês', 'Correção', 'Valor'].map((t) => h('th', { scope: 'col' }, t)))),
          h('tbody', null, r.meses.map((m) => h('tr', null,
            h('th', { scope: 'row' }, mesCurto(m.mes)), h('td', null, pct(m.variacao, 4)), h('td', null, brl(m.valor)))))))));
  };
  const mudar = () => void calcular();

  const taxaPropria = h('div', { class: 'calculadora-campos', hidden: true },
    campoNumero({ rotulo: 'Taxa de correção', tipo: 'percentual', valor: taxa, min: -50, max: 1000, sufixo: '%', msgErro: 'Informe uma taxa entre -50% e 1.000%.', aoMudar: (v) => { taxa = v; mudar(); } }).raiz,
    segmentos({ rotulo: 'A taxa é', valor: periodo, opcoes: [['aa', 'Ao ano'], ['am', 'Ao mês']], aoMudar: (v) => { periodo = v; mudar(); } }));
  const data = (rotulo: string, v: string, aoMudar: (v: string) => void) => campoTexto({
    rotulo, valor: v, tipo: 'month', placeholder: 'AAAA-MM', aoMudar,
    validar: (t) => (mesValido(t) ? null : 'Use o formato AAAA-MM.'),
  });

  const raiz = h('section', { class: 'cartao pilha' },
    h('h2', null, 'Corrigir um valor'),
    h('div', { class: 'calculadora-campos' },
      campoNumero({ rotulo: 'Valor', tipo: 'moeda', valor, msgErro: 'Informe um valor de até R$ 1 bilhão.', aoMudar: (v) => { valor = v; mudar(); } }).raiz,
      data('Do mês', de, (v) => { de = v; mudar(); }),
      data('Até o mês', ate, (v) => { ate = v; mudar(); })),
    segmentos({ rotulo: 'Corrigir por', valor: indice, opcoes: INDICES, aoMudar: (v) => { indice = v; taxaPropria.hidden = v !== 'PROPRIA'; mudar(); } }),
    taxaPropria,
    h('p', { class: 'ajuda' }, 'A correção é composta mês a mês e inclui o mês inicial e o final.'),
    saida);
  return { raiz, iniciar: mudar };
}
