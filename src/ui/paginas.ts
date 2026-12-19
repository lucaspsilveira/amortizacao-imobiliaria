import { acumular, anualParaMensal, mensalParaAnual } from '../core/rates';
import { acumulado12, serie, taxasBancos, type Fonte } from '../data/bcb';
import { BANCOS, MODALIDADES, type NomeSerie, type Serie } from '../data/bcb-api';
import { calculadoraCorrecao } from './calculadora';
import { campoNumero, campoSelecao, segmentos } from './campos';
import { h, trocar } from './dom';
import { mesCurto, num, pct } from './fmt';
import { Grafico } from './graficos';

type Pagina = { raiz: HTMLElement; iniciar(): void };

const origem = (f: Fonte<unknown>, nome: string) =>
  h('p', { class: f.aoVivo ? 'nota' : 'nota alerta' }, f.aoVivo
    ? `Fonte: Banco Central do Brasil, ${nome}.`
    : `O Banco Central não respondeu. Mostrando a cópia de ${f.copiaDe!.split('-').reverse().join('/')} (${nome}).`);

const falha = (tentar: () => void) => [h('p', null, 'Não foi possível carregar os dados.'), h('button', { type: 'button', class: 'botao claro', onclick: tentar }, 'Tentar de novo')];

const cabecalho = (titulo: string, texto: string) => h('header', { class: 'abertura' }, h('h1', null, titulo), h('p', null, texto));

const JANELAS = [['12', '1 ano'], ['60', '5 anos'], ['120', '10 anos']] as const;

/** Tabela ano × mês, do ano mais recente para o mais antigo. */
function calendario(d: Serie, comAcumulado: boolean): HTMLElement {
  const anos = new Map<string, (number | undefined)[]>();
  for (const [m, v] of d) {
    const [a, mes] = m.split('-') as [string, string];
    if (!anos.has(a)) anos.set(a, Array(12).fill(undefined));
    anos.get(a)![Number(mes) - 1] = v;
  }
  const casas = comAcumulado ? 4 : 2;
  return h('div', { class: 'rolagem-x' }, h('table', { class: 'resumo calendario' },
    h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Ano'),
      ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'].map((m) => h('th', { scope: 'col' }, m)),
      comAcumulado && h('th', { scope: 'col' }, 'No ano'))),
    h('tbody', null, [...anos].reverse().map(([a, vs]) => h('tr', null, h('th', { scope: 'row' }, a),
      vs.map((v) => h('td', null, v === undefined ? '–' : num(v, casas))),
      comAcumulado && h('td', { class: 'forte' }, num(acumular(vs.filter((v) => v !== undefined)), 2)))))));
}

export function paginaCorrecao(): Pagina {
  const nomes = [['TR', 'TR'], ['IPCA', 'IPCA'], ['POUPANCA', 'Poupança']] as const;
  let atual: 'TR' | 'IPCA' | 'POUPANCA' = 'TR';
  let janela: '12' | '60' | '120' = '12';
  const quadros = h('div', { class: 'quadros' });
  const area = h('section', { class: 'cartao' });
  const g = new Grafico();

  const carregar = async () => {
    const pedido = atual;
    const rotulo = nomes.find(([c]) => c === pedido)![1];
    area.setAttribute('aria-busy', 'true');
    try {
      const f = await serie(pedido);
      if (pedido !== atual) return;
      const d = f.dados.slice(-Number(janela));
      trocar(area, h('h2', null, `${rotulo}, variação mensal (%)`), h('div', { class: 'tela' }, g.canvas), calendario(f.dados, true), origem(f, `série ${rotulo}`));
      g.mostrar({
        rotulos: d.map(([m]) => mesCurto(m)), series: [{ nome: rotulo, dados: d.map((x) => x[1]), cor: '--correcao' }],
        formatar: (v) => pct(v, 4), eixo: (v) => num(v, 2), descricao: `Variação mensal da ${rotulo}, de ${mesCurto(d[0]![0])} a ${mesCurto(d[d.length - 1]![0])}.`,
      });
    } catch { trocar(area, falha(() => void carregar())); } finally { area.removeAttribute('aria-busy'); }
  };
  const carregarQuadros = async () => {
    const partes = await Promise.all(nomes.map(async ([c, t]) => {
      try {
        const [f, a] = await Promise.all([serie(c), acumulado12(c)]);
        const ult = f.dados[f.dados.length - 1]!;
        const numero = (rotulo: string, valor: string, periodo: string) => h('div', null,
          h('p', { class: 'nota' }, rotulo), h('p', { class: 'quadro-valor' }, valor), h('p', { class: 'nota' }, periodo));
        return h('div', { class: 'quadro' }, h('h2', { class: 'quadro-rotulo' }, t), h('div', { class: 'quadro-numeros' },
          numero('No mês', pct(ult[1], 4), mesCurto(ult[0])),
          numero('Acumulado em 12 meses', pct(a.valor), `${mesCurto(a.de)} a ${mesCurto(a.ate)}`)));
      } catch { return h('div', { class: 'quadro' }, h('p', { class: 'quadro-rotulo' }, t), h('p', { class: 'nota' }, 'Indisponível')); }
    }));
    trocar(quadros, partes);
  };
  const calculadora = calculadoraCorrecao();
  const raiz = h('div', { class: 'pagina' },
    cabecalho('Correção monetária', 'TR, IPCA e poupança corrigem o saldo devedor da maioria dos contratos. Quanto maior o índice, mais a dívida cresce antes de cada parcela.'),
    quadros,
    calculadora.raiz,
    h('div', { class: 'filtros' },
      segmentos({ rotulo: 'Período', rotuloVisivel: false, valor: janela, opcoes: JANELAS, aoMudar: (v) => { janela = v; void carregar(); } }),
      segmentos({ rotulo: 'Índice', rotuloVisivel: false, valor: atual, opcoes: nomes, aoMudar: (v) => { atual = v; void carregar(); } })),
    area);
  return { raiz, iniciar() { trocar(area, h('p', { class: 'nota' }, 'Carregando do Banco Central…')); void carregarQuadros(); void carregar(); calculadora.iniciar(); } };
}

const CORES_BANCOS = ['--principal', '--juros', '--correcao', '--serie-4', '--serie-5'];

export function paginaJuros(): Pagina {
  let modalidade: string = MODALIDADES[0].id;
  let janela: '12' | '60' | '120' = '60';
  const area = h('section', { class: 'cartao' });
  const areaSelic = h('section', { class: 'cartao' });
  const g = new Grafico(), gs = new Grafico();

  const carregar = async () => {
    try {
      const f = await taxasBancos();
      const itens = f.dados.filter((t) => t.modalidade === modalidade);
      const meses = [...new Set(itens.map((t) => t.mes))].sort();
      const valor = new Map(itens.map((t) => [`${t.mes}|${t.banco}`, t]));
      const bancos = BANCOS.map((b, i) => ({ nome: b.nome, cor: CORES_BANCOS[i]! })).filter((b) => itens.some((t) => t.banco === b.nome));
      const titulo = MODALIDADES.find((m) => m.id === modalidade)!.nome;
      const ultimos = [...meses].reverse();
      trocar(area, h('h2', null, `${titulo}: juros médios ao ano (%)`),
        bancos.length === 0 ? h('p', { class: 'nota' }, 'Nenhum dos cinco bancos informou esta modalidade nos últimos 24 meses.') : [
          h('div', { class: 'tela' }, g.canvas),
          h('div', { class: 'rolagem-x' }, h('table', { class: 'resumo' },
            h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Mês'), bancos.map((b) => h('th', { scope: 'col' }, b.nome)))),
            h('tbody', null, ultimos.map((m) => h('tr', null, h('th', { scope: 'row' }, mesCurto(m)),
              bancos.map((b) => { const t = valor.get(`${m}|${b.nome}`); return h('td', null, t ? num(t.anual) : '–'); }))))))],
        origem(f, 'taxas médias informadas pelos bancos'));
      if (bancos.length) g.mostrar({
        rotulos: meses.map((m) => mesCurto(m)), zero: false,
        series: bancos.map((b) => ({ nome: b.nome, cor: b.cor, dados: meses.map((m) => valor.get(`${m}|${b.nome}`)?.anual ?? null) })),
        formatar: (v) => pct(v), eixo: (v) => num(v, 1), descricao: `Juros médios anuais de ${bancos.map((b) => b.nome).join(', ')}.`,
      });
    } catch { trocar(area, falha(() => void carregar())); }
  };
  const carregarSelic = async () => {
    try {
      const f = await serie('SELIC' satisfies NomeSerie);
      const d = f.dados.slice(-Number(janela));
      const ult = f.dados[f.dados.length - 1]!;
      trocar(areaSelic, h('div', { class: 'cabeca' }, h('h2', null, 'Meta da Selic (% ao ano)'),
        segmentos({ rotulo: 'Período da Selic', rotuloVisivel: false, valor: janela, opcoes: JANELAS, aoMudar: (v) => { janela = v; void carregarSelic(); } })),
        h('p', { class: 'nota' }, `Meta atual de ${pct(ult[1])} ao ano, equivalente a ${pct(anualParaMensal(ult[1]), 4)} ao mês.`),
        h('div', { class: 'tela' }, gs.canvas),
        h('details', null, h('summary', null, 'Ver tabela'), calendario(f.dados, false)), origem(f, 'meta da Selic no fim de cada mês'));
      gs.mostrar({ rotulos: d.map(([m]) => mesCurto(m)), series: [{ nome: 'Selic', dados: d.map((x) => x[1]), cor: '--principal' }], formatar: (v) => pct(v), eixo: (v) => num(v, 1), descricao: 'Meta da taxa Selic ao longo do tempo.' });
    } catch { trocar(areaSelic, falha(() => void carregarSelic())); }
  };
  const raiz = h('div', { class: 'pagina' },
    cabecalho('Juros dos bancos', 'Taxas médias de financiamento imobiliário de cinco grandes bancos e a Selic. Use como referência para negociar a sua.'),
    h('div', { class: 'filtros' }, campoSelecao({ rotulo: 'Modalidade', valor: modalidade, opcoes: MODALIDADES.map((m) => [m.id, m.nome] as const), aoMudar: (v) => { modalidade = v; void carregar(); } })),
    area, areaSelic);
  return { raiz, iniciar() { for (const x of [area, areaSelic]) trocar(x, h('p', { class: 'nota' }, 'Carregando do Banco Central…')); void carregar(); void carregarSelic(); } };
}

export function paginaConversor(): Pagina {
  let sentido: 'am' | 'ma' = 'am';
  let taxa = 12;
  const saida = h('p', { class: 'conversao', role: 'status' });
  const calcular = () => {
    const r = sentido === 'am' ? anualParaMensal(taxa) : mensalParaAnual(taxa);
    trocar(saida, h('span', null, `${num(taxa, 2)}% ${sentido === 'am' ? 'ao ano' : 'ao mês'} equivale a`), h('strong', null, `${num(r, 4)}%`), h('span', null, sentido === 'am' ? 'ao mês' : 'ao ano'));
  };
  calcular();
  const raiz = h('div', { class: 'pagina estreita' },
    cabecalho('Conversor de taxas', 'Converte juros compostos entre ano e mês. Dividir a taxa anual por 12 dá um resultado diferente.'),
    h('section', { class: 'cartao pilha' },
      segmentos({ rotulo: 'Converter', valor: sentido, opcoes: [['am', 'Anual para mensal'], ['ma', 'Mensal para anual']], aoMudar: (v) => { sentido = v; calcular(); } }),
      campoNumero({ rotulo: 'Taxa', tipo: 'percentual', valor: taxa, max: 1000, sufixo: '%', msgErro: 'Informe uma taxa entre 0% e 1.000%.', aoMudar: (v) => { taxa = v; calcular(); } }).raiz,
      saida));
  return { raiz, iniciar() {} };
}

export function paginaMetodologia(): Pagina {
  const f = (t: string) => h('p', { class: 'formula' }, t);
  const raiz = h('article', { class: 'pagina estreita texto' },
    cabecalho('Como o cálculo é feito', 'As regras abaixo valem para cada mês do contrato, nesta ordem.'),
    h('h2', null, '1. Correção do saldo'),
    h('p', null, 'O índice (TR, IPCA ou outro) aumenta a dívida antes dos juros. A correção anual informada vira mensal por juros compostos, com seis casas decimais.'),
    f('dívida corrigida = saldo × (1 + correção)'),
    h('h2', null, '2. Juros'),
    h('p', null, 'A taxa anual é tratada como efetiva e convertida para mensal.'),
    f('taxa mensal = (1 + taxa anual)^(1/12) − 1'), f('juros = dívida corrigida × taxa mensal'),
    h('h2', null, '3. Amortização e parcela'),
    h('p', null, 'No SAC, a amortização é a dívida dividida pelas parcelas que faltam. Na Price, a prestação é recalculada para quitar a dívida no prazo restante e a amortização é o que sobra depois dos juros.'),
    f('SAC: amortização = dívida corrigida ÷ parcelas restantes'),
    f('Price: prestação = dívida × i ÷ (1 − (1 + i)^−n)'), f('parcela = juros + amortização + taxas e seguros'),
    h('h2', null, '4. Amortização extra'),
    h('p', null, 'Entra logo após o pagamento da parcela do mês, e o contrato é recalculado na hora.'),
    h('ul', null,
      h('li', null, h('strong', null, 'Reduzir parcela: '), 'o número de parcelas continua igual e as próximas ficam menores.'),
      h('li', null, h('strong', null, 'Reduzir prazo: '), 'o novo prazo é o número inteiro de parcelas que deixa a próxima prestação o mais perto possível da que seria cobrada sem a amortização extra. Como o prazo é inteiro, a prestação pode variar um pouco a cada recálculo.')),
    h('h2', null, 'O que é a economia'),
    h('p', null, 'É a diferença entre o total pago sem amortização extra e o total pago com ela, já contando o dinheiro das amortizações. Ela não considera quanto esse dinheiro renderia se fosse investido.'),
    h('h2', null, 'Limites'),
    h('ul', null,
      h('li', null, 'Bancos podem usar taxa nominal, contar dias corridos ou arredondar de outra forma. Diferenças pequenas em relação ao boleto são esperadas.'),
      h('li', null, 'A correção futura é uma estimativa: ninguém sabe qual será a TR ou o IPCA dos próximos anos.'),
      h('li', null, 'Seguros entram como valor fixo. No contrato real, o MIP acompanha o saldo e a idade.')),
    h('h2', null, 'Seus dados'),
    h('p', null, 'As simulações ficam só neste navegador. Nada é enviado a servidores. Para levar a outro aparelho, use Exportar e depois Importar.'));
  return { raiz, iniciar() {} };
}
