import { jsPDF } from 'jspdf';
import autoTable, { type UserOptions } from 'jspdf-autotable';
import type { Analise } from '../core/compare';
import type { Linha, PlanoExtra, Resultado, Simulacao } from '../core/types';
import { brl, int, mesCurto, mesLongo, pct, plural } from '../ui/fmt';
import { imagemDoGrafico, type DadosGrafico, type Paleta } from '../ui/graficos';
import { linhasResumo, nomeCenario, nomeSistema } from '../ui/resultado';
import { graficoComposicao, graficoParcelas, graficoSaldo } from '../ui/series';

/** O PDF é sempre claro, qualquer que seja o tema da tela. */
const CORES: Record<string, string> = {
  '--principal': '#257de0', '--juros': '#f47230', '--correcao': '#00b894', '--taxas': '#6a4ce2',
  '--cenario': '#008a17', '--referencia': '#8a9391', '--tinta': '#14211f', '--tinta-2': '#55625f',
  '--grade': '#e6eae9', '--eixo': '#c0c8c6', '--cartao': '#ffffff',
};
const paleta: Paleta = (t) => CORES[t]!;

const MARGEM = 14;
const LARGURA = 210 - MARGEM * 2;
const BASE = 297 - 16;
type Cor = [number, number, number];
const TINTA: Cor = [20, 33, 31];
const APOIO: Cor = [85, 98, 95];
const MARCA: Cor = [11, 79, 73];

function descreverPlano(p: PlanoExtra, s: Simulacao): string[] {
  const fim = p.fim === null ? 'até a quitação' : `até a parcela ${p.fim}`;
  const quando = {
    unica: `uma vez, após a parcela ${p.inicio} (${mesCurto(s.inicio, p.inicio)})`,
    mensal: `todo mês, da parcela ${p.inicio} ${fim}`,
    anual: `uma vez por ano, da parcela ${p.inicio} ${fim}`,
    intervalo: `a cada ${plural(p.intervalo, 'mês', 'meses')}, da parcela ${p.inicio} ${fim}`,
    lista: `após as parcelas ${p.lista}`,
  }[p.recorrencia];
  return [brl(p.valor), quando, p.modo === 'prazo' ? 'reduz o prazo' : 'reduz a parcela'];
}

function descreverCorrecao(s: Simulacao): string {
  const c = s.correcao;
  if (c.tipo === 'anual') return `${c.indice === 'Outro' ? 'Índice informado' : c.indice}, ${pct(c.anual)} ao ano (estimativa)`;
  if (c.tipo === 'personalizada' && c.faixas.length) return c.faixas.map((f) => `${pct(f.mensal, 4)} a.m. nas parcelas ${f.parcelas}`).join('; ');
  return 'Sem correção';
}

export function gerarPdf(s: Simulacao, a: Analise): Blob {
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  doc.setProperties({ title: s.nome, subject: 'Simulação de amortização de financiamento imobiliário' });
  let y = 18;

  const espaco = (altura: number) => { if (y + altura > BASE) { doc.addPage(); y = 18; } };
  const texto = (t: string, tam: number, cor: Cor, peso: 'normal' | 'bold' = 'normal') => {
    doc.setFont('helvetica', peso).setFontSize(tam).setTextColor(...cor);
    const linhas = doc.splitTextToSize(t, LARGURA) as string[];
    doc.text(linhas, MARGEM, y);
    y += linhas.length * tam * 0.42;
  };
  const titulo = (t: string, reserva = 30) => { espaco(reserva); y += 5; texto(t, 12, TINTA, 'bold'); y += 1; };
  const tabela = (o: UserOptions) => {
    autoTable(doc, {
      startY: y, margin: { left: MARGEM, right: MARGEM, top: 16, bottom: 16 }, theme: 'plain',
      styles: { font: 'helvetica', fontSize: 8.5, textColor: TINTA, cellPadding: { vertical: 1.3, horizontal: 1.5 }, lineColor: [226, 232, 230], lineWidth: { bottom: 0.15 } },
      headStyles: { fontStyle: 'bold', textColor: APOIO, lineColor: [150, 162, 159], lineWidth: { bottom: 0.3 } },
      ...o,
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 3;
  };
  /** Primeira coluna à esquerda e as demais à direita, inclusive no cabeçalho. */
  const numeros = (colunas: number): Pick<UserOptions, 'columnStyles' | 'didParseCell'> => ({
    columnStyles: Object.fromEntries(Array.from({ length: colunas - 1 }, (_, i) => [i + 1, { halign: 'right' as const }])),
    didParseCell: (d) => { if (d.section !== 'body' && d.column.index > 0) d.cell.styles.halign = 'right'; },
  });

  texto(s.nome, 17, TINTA, 'bold');
  y += 0.5;
  texto(`Simulação de financiamento imobiliário, gerada em ${new Date().toLocaleDateString('pt-BR')}`, 9, APOIO);
  y += 3;

  // Destaque
  const { base: b, comExtra: c } = a;
  doc.setFillColor(...MARCA).roundedRect(MARGEM, y, LARGURA, 27, 2, 2, 'F');
  doc.setTextColor(255, 255, 255).setFont('helvetica', 'normal').setFontSize(9);
  doc.text(a.temExtra ? (a.economia >= 0 ? 'Economia com as amortizações extras' : 'Custo adicional das amortizações extras') : 'Total a pagar', MARGEM + 5, y + 7);
  doc.setFont('helvetica', 'bold').setFontSize(19).text(brl(a.temExtra ? Math.abs(a.economia) : b.totalPago), MARGEM + 5, y + 15.5);
  doc.setFont('helvetica', 'normal').setFontSize(9);
  doc.text(!a.temExtra
    ? `${plural(b.quantidade, 'parcela', 'parcelas')}, até ${mesLongo(s.inicio, b.quantidade)}.`
    : a.parcelasEliminadas > 0
      ? `Quitação em ${mesLongo(s.inicio, c.quantidade)}, com ${plural(a.parcelasEliminadas, 'parcela', 'parcelas')} a menos.`
      : `Mesmo prazo, até ${mesLongo(s.inicio, c.quantidade)}, com parcelas menores.`, MARGEM + 5, y + 22.5);
  y += 30;

  titulo('Contrato');
  const dados: [string, string][] = [
    ...(s.valorImovel > 0 ? [['Valor do imóvel', brl(s.valorImovel)], ['Entrada', brl(s.entrada)]] as [string, string][] : []),
    ['Valor financiado', brl(s.valorFinanciado)], ['Sistema', nomeSistema(s.sistema)],
    ['Taxa de juros', `${s.taxa.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 6 })}% ${s.baseTaxa === 'anual' ? 'ao ano (efetiva)' : 'ao mês'}`],
    ['Prazo', `${int(s.parcelas)} meses`],
    ['Contratação', mesLongo(s.inicio)], ['Correção monetária', descreverCorrecao(s)],
    ...s.taxas.map((t): [string, string] => [t.descricao || 'Taxa ou seguro', `${brl(t.valor)} nas parcelas ${t.parcelas}`]),
  ];
  tabela({ body: dados, columnStyles: { 0: { textColor: APOIO, cellWidth: 48 } } });

  const planos = s.planos.filter((p) => p.ativo && p.valor > 0);
  const ajustes = Object.entries(s.ajustes).sort((x, z) => Number(x[0]) - Number(z[0]));
  if (planos.length || ajustes.length) {
    titulo('Amortizações programadas');
    tabela({
      head: [['Valor', 'Quando', 'Efeito']],
      body: [
        ...planos.map((p) => descreverPlano(p, s)),
        ...ajustes.map(([k, v]) => [brl(v.valor), `somente na parcela ${k} (ajuste manual)`, v.modo === 'prazo' ? 'reduz o prazo' : 'reduz a parcela']),
      ],
      columnStyles: { 0: { cellWidth: 35 }, 2: { cellWidth: 35 } },
    });
  }

  titulo(a.temExtra ? 'Sem e com amortização extra' : 'Resumo', 70);
  const resumo = linhasResumo(s, a);
  tabela(a.temExtra
    ? { head: [['', 'Sem extra', 'Com extra', 'Diferença']], body: resumo.map((l) => [l.rotulo, l.sem, l.com, l.dif]), ...numeros(4) }
    : { body: resumo.map((l) => [l.rotulo, l.sem]), ...numeros(2) });

  titulo('SAC e Price', 55);
  tabela({
    head: [['Cenário', 'Total pago', 'Juros', 'Parcelas', 'Primeira', 'Última', ...(a.temExtra ? ['Economia'] : [])]],
    body: a.cenarios.map((x) => {
      const r = x.resultado;
      const ref = a.cenarios.find((z) => z.sistema === x.sistema)!.resultado.totalPago;
      return [`${nomeSistema(x.sistema)}: ${nomeCenario(x).toLowerCase()}`, brl(r.totalPago), brl(r.totalJuros), int(r.quantidade), brl(r.primeiraParcela), brl(r.ultimaParcela),
        ...(a.temExtra ? [x.modo === null ? '-' : brl(ref - r.totalPago)] : [])];
    }),
    ...numeros(a.temExtra ? 7 : 6), styles: { font: 'helvetica', fontSize: 8, textColor: TINTA, cellPadding: { vertical: 1.3, horizontal: 1.2 }, lineColor: [226, 232, 230], lineWidth: { bottom: 0.15 } },
  });

  const grafico = (t: string, d: DadosGrafico) => {
    const altura = 55;
    titulo(t, altura + 14);
    doc.addImage(imagemDoGrafico(d, paleta, 720, Math.round((720 * altura) / LARGURA)), 'PNG', MARGEM, y, LARGURA, altura);
    y += altura + 2;
  };
  grafico('Saldo devedor', graficoSaldo(s, a));
  grafico('Valor da parcela', graficoParcelas(s, a));
  grafico(a.temExtra ? 'Composição das parcelas, com amortização extra' : 'Composição das parcelas', graficoComposicao(s, c, ''));

  doc.addPage();
  y = 13;
  titulo(a.temExtra ? 'Parcela por parcela, com amortização extra' : 'Parcela por parcela');
  parcelas(s, c, a.temExtra);

  function parcelas(sim: Simulacao, r: Resultado, extra: boolean): void {
    type Col = [string, (l: Linha) => string, string];
    const cols: Col[] = [
      ['Parcela', (l) => `${l.k}  ${mesCurto(sim.inicio, l.k)}`, 'Total'],
      ['Dívida', (l) => brl(l.divida), ''],
      ...(r.totalCorrecao !== 0 ? [['Correção', (l: Linha) => brl(l.correcao), brl(r.totalCorrecao)] as Col] : []),
      ['Juros', (l) => brl(l.juros), brl(r.totalJuros)],
      ['Amortização', (l) => brl(l.amortizacao), brl(r.totalAmortizacao)],
      ...(r.totalTaxas !== 0 ? [['Taxas', (l: Linha) => brl(l.taxas), brl(r.totalTaxas)] as Col] : []),
      ['Parcela', (l) => brl(l.parcela), brl(r.totalPago - r.totalExtra)],
      ...(extra ? [['Extra', (l: Linha) => (l.extra > 0 ? brl(l.extra) : '-'), brl(r.totalExtra)] as Col] : []),
      ['Saldo', (l) => brl(l.saldo), ''],
    ];
    tabela({
      head: [cols.map((x) => x[0])], body: r.linhas.map((l) => cols.map((x) => x[1](l))), foot: [cols.map((x) => x[2])], showFoot: 'lastPage',
      ...numeros(cols.length),
      styles: { font: 'helvetica', fontSize: 7.2, textColor: TINTA, cellPadding: { vertical: 0.75, horizontal: 1 }, lineColor: [236, 240, 239], lineWidth: { bottom: 0.1 } },
      footStyles: { fontStyle: 'bold', textColor: TINTA, lineColor: [150, 162, 159], lineWidth: { top: 0.3 } },
    });
  }

  espaco(12);
  texto('Simulação para estudo. Os valores do contrato dependem do banco, dos índices futuros e de regras próprias de arredondamento e cobrança.', 8, APOIO);

  const paginas = doc.getNumberOfPages();
  for (let p = 1; p <= paginas; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal').setFontSize(8).setTextColor(...APOIO);
    doc.text(doc.splitTextToSize(s.nome, LARGURA - 30)[0] as string, MARGEM, 290);
    doc.text(`${p} de ${paginas}`, 210 - MARGEM, 290, { align: 'right' });
  }
  return doc.output('blob');
}
