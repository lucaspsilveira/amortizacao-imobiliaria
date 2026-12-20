import { novaSimulacao, novoId } from '../core/defaults';
import type { Simulacao } from '../core/types';
import { ler, nomeLivre, serializar } from './file';

const CHAVE = 'simulador-amortizacao:biblioteca';
const CHAVE_ATUAL = 'simulador-amortizacao:atual';

/** Biblioteca de simulações guardada no próprio navegador. */
export class Biblioteca {
  private itens: Simulacao[] = [];
  private idAtual = '';
  /** false quando o navegador bloqueia ou esgota o armazenamento local. */
  persistente = true;
  /** true enquanto só existe o exemplo inicial de quem nunca salvou nada. */
  private intocada = false;

  constructor() {
    let guardado: string | null = null;
    let atual: string | null = null;
    try {
      guardado = localStorage.getItem(CHAVE);
      atual = localStorage.getItem(CHAVE_ATUAL);
    } catch {
      this.persistente = false;
    }
    if (guardado) {
      const r = ler(guardado, { conferir: false });
      if (r.ok) this.itens = r.simulacoes;
      if (!r.ok || r.avisos.length > 0) {
        // Preserva o conteúdo ilegível em vez de sobrescrevê-lo.
        try { localStorage.setItem(`${CHAVE}:recuperar`, guardado); } catch { /* sem espaço */ }
      }
    }
    if (this.itens.length === 0) this.itens = [novaSimulacao()];
    this.intocada = !guardado && this.persistente;
    const i = Number(atual);
    this.idAtual = (this.itens[Number.isInteger(i) ? i : 0] ?? this.itens[0]!).id;
  }

  get todas(): readonly Simulacao[] { return this.itens; }
  get atual(): Simulacao { return this.itens.find((s) => s.id === this.idAtual) ?? this.itens[0]!; }

  gravar(): void {
    this.intocada = false;
    try {
      localStorage.setItem(CHAVE, serializar(this.itens));
      localStorage.setItem(CHAVE_ATUAL, String(this.itens.indexOf(this.atual)));
      this.persistente = true;
    } catch {
      this.persistente = false;
    }
  }

  abrir(id: string): void { this.idAtual = id; this.gravar(); }

  criar(nome = 'Nova simulação'): Simulacao {
    const s = novaSimulacao(nomeLivre(nome, this.itens.map((x) => x.nome)));
    s.planos = [];
    return this.incluir(s);
  }

  duplicar(id: string): Simulacao {
    const o = this.itens.find((s) => s.id === id)!;
    const agora = new Date().toISOString();
    return this.incluir({
      ...structuredClone(o), id: novoId(), criadaEm: agora, atualizadaEm: agora,
      nome: nomeLivre(o.nome, this.itens.map((x) => x.nome)),
    });
  }

  /** Remove e devolve uma função que desfaz. */
  excluir(id: string): () => void {
    const i = this.itens.findIndex((s) => s.id === id);
    const [removida] = this.itens.splice(i, 1);
    const vazia = this.itens.length === 0 ? novaSimulacao() : null;
    if (vazia) this.itens.push(vazia);
    const era = this.idAtual;
    if (era === id) this.idAtual = this.itens[Math.min(i, this.itens.length - 1)]!.id;
    this.gravar();
    return () => {
      if (vazia) this.itens = this.itens.filter((s) => s !== vazia);
      this.itens.splice(i, 0, removida!);
      this.idAtual = era;
      this.gravar();
    };
  }

  /** Acrescenta sem tocar nas existentes e abre a primeira importada. */
  importar(novas: Simulacao[]): void {
    for (const s of novas) {
      s.nome = nomeLivre(s.nome, this.itens.map((x) => x.nome));
      this.itens.push(s);
    }
    this.idAtual = novas[0]!.id;
    this.gravar();
  }

  /**
   * Abre uma simulação recebida por link. Se ela já está na biblioteca, só a
   * seleciona (devolve false), para o mesmo link não criar cópias a cada visita.
   */
  receber(nova: Simulacao): boolean {
    const igual = this.itens.find((s) => conteudo(s) === conteudo(nova));
    if (igual) {
      this.abrir(igual.id);
      return false;
    }
    // Quem chega pela primeira vez não precisa ficar com o exemplo ao lado.
    if (this.intocada) this.itens = [];
    this.importar([nova]);
    return true;
  }

  private incluir(s: Simulacao): Simulacao {
    this.itens.push(s);
    this.idAtual = s.id;
    this.gravar();
    return s;
  }
}

/** Dados que definem a simulação, sem identificadores, datas e o "(2)" do nome. */
function conteudo(s: Simulacao): string {
  return JSON.stringify({ ...s, nome: s.nome.replace(/ \(\d+\)$/, '') },
    (chave, v: unknown) => (['id', 'criadaEm', 'atualizadaEm'].includes(chave) ? undefined : v));
}
