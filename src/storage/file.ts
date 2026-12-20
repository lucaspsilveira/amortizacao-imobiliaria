import { novaSimulacao, novoId } from '../core/defaults';
import { validar } from '../core/compare';
import { lerLista } from '../core/plans';
import type { AjusteExtra, Correcao, FaixaCorrecao, PlanoExtra, RegraTaxa, Simulacao } from '../core/types';

export const FORMATO = 'simulador-amortizacao';
export const VERSAO = 1;

export interface Arquivo {
  formato: typeof FORMATO;
  versao: number;
  exportadoEm: string;
  simulacoes: Simulacao[];
}

export function serializar(simulacoes: Simulacao[]): string {
  const a: Arquivo = { formato: FORMATO, versao: VERSAO, exportadoEm: new Date().toISOString(), simulacoes };
  return JSON.stringify(a, null, 2);
}

export type Leitura = { ok: true; simulacoes: Simulacao[]; avisos: string[] } | { ok: false; erro: string };

type Obj = Record<string, unknown>;
const ehObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const lista = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

class Campo extends Error {}

function num(o: Obj, c: string, padrao?: number): number {
  const v = o[c];
  if (v === undefined && padrao !== undefined) return padrao;
  if (typeof v !== 'number' || !Number.isFinite(v)) throw new Campo(`o campo “${c}” deveria ser um número`);
  return v;
}
function positivo(o: Obj, c: string, padrao?: number): number {
  const v = num(o, c, padrao);
  if (v < 0) throw new Campo(`o campo “${c}” não pode ser negativo`);
  return v;
}
function inteiro(o: Obj, c: string, padrao?: number): number {
  const v = num(o, c, padrao);
  if (!Number.isInteger(v) || v < 1) throw new Campo(`o campo “${c}” deveria ser um número inteiro a partir de 1`);
  return v;
}
function txt(o: Obj, c: string, padrao?: string): string {
  const v = o[c];
  if (v === undefined && padrao !== undefined) return padrao;
  if (typeof v !== 'string') throw new Campo(`o campo “${c}” deveria ser um texto`);
  return v.slice(0, 2000);
}
function um<T extends string>(o: Obj, c: string, opcoes: readonly T[], padrao?: T): T {
  const v = o[c] ?? padrao;
  if (!opcoes.includes(v as T)) throw new Campo(`o campo “${c}” deveria ser ${opcoes.join(' ou ')}`);
  return v as T;
}
function parcelasTxt(o: Obj): string {
  const t = txt(o, 'parcelas');
  const r = lerLista(t, 600);
  if (!r.ok) throw new Campo(r.erro);
  return t;
}

function lerPlano(v: unknown): PlanoExtra {
  if (!ehObj(v)) throw new Campo('há uma amortização em formato inválido');
  const p: PlanoExtra = {
    id: novoId(),
    ativo: v.ativo !== false,
    valor: positivo(v, 'valor'),
    modo: um(v, 'modo', ['prazo', 'parcela'] as const),
    recorrencia: um(v, 'recorrencia', ['unica', 'mensal', 'anual', 'intervalo', 'lista'] as const),
    inicio: inteiro(v, 'inicio', 1),
    fim: v.fim == null ? null : inteiro(v, 'fim'),
    intervalo: inteiro(v, 'intervalo', 1),
    lista: txt(v, 'lista', ''),
  };
  if (p.recorrencia === 'lista') {
    const r = lerLista(p.lista, 600);
    if (!r.ok) throw new Campo(r.erro);
  }
  return p;
}

function lerSimulacao(v: unknown, conferir: boolean): Simulacao {
  if (!ehObj(v)) throw new Campo('o registro não é uma simulação');
  const base = novaSimulacao();

  const ajustes: Record<string, AjusteExtra> = {};
  if (ehObj(v.ajustes))
    for (const [k, a] of Object.entries(v.ajustes)) {
      if (!/^[1-9]\d{0,2}$/.test(k) || !ehObj(a)) throw new Campo('há um ajuste da tabela em formato inválido');
      ajustes[k] = { valor: positivo(a, 'valor'), modo: um(a, 'modo', ['prazo', 'parcela'] as const) };
    }

  const taxas = lista(v.taxas).map((t): RegraTaxa => {
    if (!ehObj(t)) throw new Campo('há uma taxa em formato inválido');
    return { id: novoId(), descricao: txt(t, 'descricao', ''), valor: positivo(t, 'valor'), parcelas: parcelasTxt(t) };
  });

  let correcao: Correcao = base.correcao;
  if (ehObj(v.correcao)) {
    const c = v.correcao;
    correcao = {
      tipo: um(c, 'tipo', ['nenhuma', 'anual', 'personalizada'] as const),
      indice: txt(c, 'indice', 'TR'),
      anual: num(c, 'anual', 0),
      faixas: lista(c.faixas).map((f): FaixaCorrecao => {
        if (!ehObj(f)) throw new Campo('há uma faixa de correção em formato inválido');
        const mensal = num(f, 'mensal');
        if (mensal <= -50 || mensal > 100) throw new Campo('há uma correção mensal fora do limite');
        return { id: novoId(), parcelas: parcelasTxt(f), mensal };
      }),
    };
  }

  let investimento = base.investimento;
  if (ehObj(v.investimento)) {
    const i = v.investimento;
    investimento = {
      taxa: positivo(i, 'taxa'),
      imposto: um(i, 'imposto', ['regressivo', 'isento', 'fixo'] as const),
      aliquota: positivo(i, 'aliquota'),
    };
    if (investimento.taxa > 100 || investimento.aliquota > 100) throw new Campo('há um dado da aplicação fora do limite');
  }

  const s: Simulacao = {
    id: novoId(),
    nome: txt(v, 'nome', 'Simulação importada').trim().slice(0, 80) || 'Simulação importada',
    criadaEm: txt(v, 'criadaEm', base.criadaEm),
    atualizadaEm: txt(v, 'atualizadaEm', base.atualizadaEm),
    valorImovel: positivo(v, 'valorImovel', 0),
    entrada: positivo(v, 'entrada', 0),
    valorFinanciado: positivo(v, 'valorFinanciado'),
    inicio: txt(v, 'inicio'),
    sistema: um(v, 'sistema', ['SAC', 'PRICE'] as const),
    taxa: positivo(v, 'taxa'),
    baseTaxa: um(v, 'baseTaxa', ['anual', 'mensal'] as const, 'anual'),
    parcelas: inteiro(v, 'parcelas'),
    planos: lista(v.planos).map(lerPlano),
    ajustes, taxas, correcao, investimento,
  };
  const erro = conferir ? Object.values(validar(s))[0] : undefined;
  if (erro) throw new Campo(erro);
  return s;
}

/** `conferir: false` aceita parâmetros ainda incompletos, como os do salvamento automático. */
export function ler(texto: string, { conferir = true } = {}): Leitura {
  let dados: unknown;
  try {
    dados = JSON.parse(texto);
  } catch {
    return { ok: false, erro: 'O arquivo não é um JSON válido. Ele pode estar incompleto ou corrompido.' };
  }
  if (!ehObj(dados) || dados.formato !== FORMATO)
    return { ok: false, erro: 'Este arquivo não foi exportado por este simulador.' };
  if (typeof dados.versao !== 'number' || dados.versao > VERSAO)
    return { ok: false, erro: 'O arquivo foi criado por uma versão mais nova do simulador. Atualize a página e tente de novo.' };
  const registros = lista(dados.simulacoes);
  if (registros.length === 0) return { ok: false, erro: 'O arquivo não contém nenhuma simulação.' };

  const simulacoes: Simulacao[] = [];
  const avisos: string[] = [];
  registros.forEach((r, i) => {
    try {
      simulacoes.push(lerSimulacao(r, conferir));
    } catch (e) {
      if (!(e instanceof Campo)) throw e;
      const nome = ehObj(r) && typeof r.nome === 'string' ? `“${r.nome.slice(0, 80)}”` : `número ${i + 1}`;
      avisos.push(`Simulação ${nome}: ${e.message}`);
    }
  });
  if (simulacoes.length === 0) return { ok: false, erro: `Nenhuma simulação pôde ser lida. ${avisos[0]}` };
  return { ok: true, simulacoes, avisos };
}

/** "Casa" vira "Casa (2)" quando o nome já existe. */
export function nomeLivre(nome: string, usados: Iterable<string>): string {
  const u = new Set(usados);
  if (!u.has(nome)) return nome;
  const raiz = nome.replace(/ \(\d+\)$/, '');
  let n = 2;
  while (u.has(`${raiz} (${n})`)) n++;
  return `${raiz} (${n})`;
}
