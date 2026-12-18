import {
  CategoryScale, Chart, Filler, Legend, LinearScale, LineController, LineElement, PointElement, Tooltip,
  type ChartConfiguration, type Plugin,
} from 'chart.js';
import { compacto } from './fmt';

Chart.register(CategoryScale, LinearScale, LineController, LineElement, PointElement, Tooltip, Legend, Filler);

export interface SerieGrafico {
  nome: string;
  dados: (number | null)[];
  /** Nome do token CSS, por exemplo "--principal". */
  cor: string;
}

export interface DadosGrafico {
  rotulos: string[];
  series: SerieGrafico[];
  /** Áreas empilhadas em vez de linhas. */
  empilhado?: boolean;
  formatar: (v: number) => string;
  eixo?: (v: number) => string;
  tituloDica?: (i: number) => string;
  descricao: string;
  /** Eixo começando em zero. Padrão: sim. */
  zero?: boolean;
}

export type Paleta = (token: string) => string;
export const paletaDaPagina: Paleta = (t) => getComputedStyle(document.documentElement).getPropertyValue(t).trim();

const comAlfa = (cor: string, a: number) => `${cor}${Math.round(a * 255).toString(16).padStart(2, '0')}`;

const guia: Plugin<'line'> = {
  id: 'guia',
  afterDatasetsDraw(c) {
    const x = c.tooltip?.getActiveElements()[0]?.element.x;
    if (x === undefined) return;
    c.ctx.save();
    c.ctx.strokeStyle = String(c.options.scales?.x?.ticks?.color ?? '#888');
    c.ctx.lineWidth = 1;
    c.ctx.beginPath();
    c.ctx.moveTo(x, c.chartArea.top);
    c.ctx.lineTo(x, c.chartArea.bottom);
    c.ctx.stroke();
    c.ctx.restore();
  },
};

export function configurar(d: DadosGrafico, cor: Paleta, estatico = false): ChartConfiguration<'line'> {
  const tinta = cor('--tinta-2'), grade = cor('--grade'), fundo = cor('--cartao'), forte = cor('--tinta');
  const fonte = { family: estatico ? 'Helvetica, Arial, sans-serif' : "'Archivo Variable', sans-serif", size: 12 };
  return {
    type: 'line',
    data: {
      labels: d.rotulos,
      datasets: d.series.map((s, i) => {
        const c = cor(s.cor);
        return {
          label: s.nome, data: s.dados, borderColor: d.empilhado ? fundo : c, borderWidth: 2,
          backgroundColor: d.empilhado ? c : comAlfa(c, 0.1),
          fill: d.empilhado ? (i === 0 ? 'origin' : '-1') : false,
          pointRadius: 0, pointHoverRadius: 5, pointHoverBackgroundColor: c,
          pointHoverBorderColor: fundo, pointHoverBorderWidth: 2,
          borderJoinStyle: 'round' as const, borderCapStyle: 'round' as const, spanGaps: false,
        };
      }),
    },
    options: {
      responsive: !estatico, maintainAspectRatio: false, animation: false,
      devicePixelRatio: estatico ? 1 : undefined,
      interaction: { mode: 'index', intersect: false },
      scales: {
        x: {
          grid: { display: false }, border: { color: cor('--eixo') },
          ticks: { color: tinta, font: fonte, maxRotation: 0, autoSkip: true, autoSkipPadding: 24 },
        },
        y: {
          stacked: !!d.empilhado, beginAtZero: d.zero !== false, border: { display: false },
          grid: { color: grade, lineWidth: 1 },
          ticks: { color: tinta, font: fonte, maxTicksLimit: 6, callback: (v) => (d.eixo ?? compacto)(Number(v)) },
        },
      },
      plugins: {
        legend: {
          display: d.series.length > 1, position: 'top', align: 'start', onClick: () => {},
          labels: {
            color: tinta, font: fonte, boxWidth: d.empilhado ? 10 : 16, boxHeight: d.empilhado ? 10 : 2, padding: 14,
            generateLabels: () => d.series.map((s, i) => ({
              text: s.nome, fillStyle: cor(s.cor), strokeStyle: cor(s.cor), lineWidth: 0, fontColor: tinta, datasetIndex: i, hidden: false,
            })),
          },
        },
        tooltip: {
          enabled: !estatico, backgroundColor: fundo, titleColor: tinta, bodyColor: forte, borderColor: cor('--eixo'), borderWidth: 1,
          padding: 10, cornerRadius: 6, titleFont: { ...fonte, weight: 'normal' }, bodyFont: { ...fonte, weight: 'bold' },
          boxWidth: 12, boxHeight: 2, boxPadding: 6,
          callbacks: {
            title: (it) => (it[0] ? (d.tituloDica?.(it[0].dataIndex) ?? it[0].label) : ''),
            label: (it) => `${d.formatar(Number(it.parsed.y))}  ${it.dataset.label}`,
            labelColor: (it) => {
              const c = cor(d.series[it.datasetIndex]!.cor);
              return { borderColor: c, backgroundColor: c };
            },
          },
        },
      },
    },
    plugins: estatico ? [] : [guia],
  };
}

/** Mantém um canvas sincronizado com os dados e com o tema. */
export class Grafico {
  readonly canvas = document.createElement('canvas');
  private chart: Chart<'line'> | null = null;
  private dados: DadosGrafico | null = null;

  constructor() {
    this.canvas.setAttribute('role', 'img');
    vivos.add(this);
  }

  mostrar(d: DadosGrafico): void {
    this.dados = d;
    this.canvas.setAttribute('aria-label', d.descricao);
    this.chart?.destroy();
    this.chart = new Chart(this.canvas, configurar(d, paletaDaPagina));
  }
  redesenhar(): void { if (this.dados) this.mostrar(this.dados); }
  destruir(): void { this.chart?.destroy(); this.chart = null; vivos.delete(this); }
}

const vivos = new Set<Grafico>();
export const redesenharGraficos = () => vivos.forEach((g) => g.redesenhar());
export const destruirGraficos = () => [...vivos].forEach((g) => g.destruir());

/** Desenha fora da tela e devolve um PNG, para o PDF. */
export function imagemDoGrafico(d: DadosGrafico, cor: Paleta, largura: number, altura: number): string {
  const canvas = document.createElement('canvas');
  canvas.width = largura;
  canvas.height = altura;
  const cfg = configurar(d, cor, true);
  cfg.options!.devicePixelRatio = 2;
  cfg.plugins = [{
    id: 'fundo',
    beforeDraw(c) {
      c.ctx.save();
      c.ctx.fillStyle = cor('--cartao');
      c.ctx.fillRect(0, 0, c.width, c.height);
      c.ctx.restore();
    },
  }];
  const chart = new Chart(canvas, cfg);
  const url = chart.toBase64Image('image/png');
  chart.destroy();
  return url;
}
