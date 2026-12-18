import { beforeEach, describe, expect, it, vi } from 'vitest';
import { novaSimulacao, novoPlano } from '../src/core/defaults';
import type { Simulacao } from '../src/core/types';
import { ler, nomeLivre, serializar } from '../src/storage/file';
import { Biblioteca } from '../src/storage/library';
import { brl, lerNumero } from '../src/ui/fmt';

const completa = (): Simulacao => ({
  ...novaSimulacao('Apartamento'), sistema: 'PRICE', taxa: 0.95, baseTaxa: 'mensal', parcelas: 420, inicio: '2025-03',
  planos: [novoPlano(), { ...novoPlano(), recorrencia: 'lista', lista: '5,8,20-30', modo: 'parcela', ativo: false, fim: 90 }],
  ajustes: { '7': { valor: 1234.56, modo: 'parcela' } },
  taxas: [{ id: 'a', descricao: 'MIP <b>', valor: 88.9, parcelas: '1-420' }],
  correcao: { tipo: 'personalizada', indice: 'IPCA', anual: 4, faixas: [{ id: 'f', parcelas: '1-12', mensal: 0.4 }] },
});
/** Os ids são refeitos na importação; o resto precisa ser idêntico. */
const semIds = (s: Simulacao) => JSON.parse(JSON.stringify(s, (k, v) => (k === 'id' ? undefined : v)));

describe('exportar e importar', () => {
  it('devolve a mesma simulação', () => {
    const o = completa();
    const r = ler(serializar([o, novaSimulacao('Outra')]));
    if (!r.ok) throw new Error(r.erro);
    expect(r.avisos).toEqual([]);
    expect(semIds(r.simulacoes[0]!)).toEqual(semIds(o));
    expect(r.simulacoes[0]!.id).not.toBe(o.id);
  });

  const mexer = (f: (o: any) => void) => { const o = JSON.parse(serializar([completa()])); f(o); return JSON.stringify(o); };
  it.each([
    ['texto solto', 'isto não é json'], ['outro JSON', '{"a":1}'], ['lista', '[]'], ['nulo', 'null'],
    ['versão futura', mexer((o) => { o.versao = 99; })],
    ['sem simulações', mexer((o) => { o.simulacoes = []; })],
    ['valor como texto', mexer((o) => { o.simulacoes[0].valorFinanciado = '300000'; })],
    ['sistema desconhecido', mexer((o) => { o.simulacoes[0].sistema = 'SACRE'; })],
    ['prazo absurdo', mexer((o) => { o.simulacoes[0].parcelas = 1e9; })],
    ['data inválida', mexer((o) => { o.simulacoes[0].inicio = '2025-13'; })],
    ['intervalo inválido', mexer((o) => { o.simulacoes[0].taxas[0].parcelas = '9-1'; })],
    ['ajuste inválido', mexer((o) => { o.simulacoes[0].ajustes = { __proto__x: { valor: 1, modo: 'prazo' } }; })],
  ])('recusa %s com mensagem', (_n, t) => {
    const r = ler(t);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.erro.length).toBeGreaterThan(20);
  });

  it('aproveita as válidas e avisa sobre as demais', () => {
    const o = JSON.parse(serializar([completa(), novaSimulacao('Boa')]));
    o.simulacoes[0].taxa = null;
    const r = ler(JSON.stringify(o));
    if (!r.ok) throw new Error(r.erro);
    expect(r.simulacoes.map((s) => s.nome)).toEqual(['Boa']);
    expect(r.avisos[0]).toContain('Apartamento');
  });

  it('não repete nomes', () => {
    expect(nomeLivre('Casa', ['Casa', 'Casa (2)'])).toBe('Casa (3)');
    expect(nomeLivre('Casa (2)', ['Casa (2)', 'Casa'])).toBe('Casa (3)');
    expect(nomeLivre('Nova', [])).toBe('Nova');
  });
});

describe('biblioteca no navegador', () => {
  let dados: Map<string, string>;
  beforeEach(() => {
    dados = new Map();
    vi.stubGlobal('localStorage', { getItem: (k: string) => dados.get(k) ?? null, setItem: (k: string, v: string) => void dados.set(k, v) });
  });

  it('guarda, reabre na mesma simulação e preserva parâmetros incompletos', () => {
    const b = new Biblioteca();
    b.criar('Segunda').valorFinanciado = 0;
    b.gravar();
    const c = new Biblioteca();
    expect(c.todas).toHaveLength(2);
    expect(c.atual.nome).toBe('Segunda');
    expect(c.atual.valorFinanciado).toBe(0);
  });

  it('importar acrescenta sem alterar as existentes', () => {
    const b = new Biblioteca();
    const antes = JSON.stringify(b.todas[0]);
    b.importar([{ ...completa(), nome: b.todas[0]!.nome }]);
    expect(JSON.stringify(b.todas[0])).toBe(antes);
    expect(b.atual.nome).toBe('Minha simulação (2)');
  });

  it('excluir pode ser desfeito, inclusive a última', () => {
    const b = new Biblioteca();
    const id = b.atual.id;
    const desfazer = b.excluir(id);
    expect(b.todas).toHaveLength(1);
    expect(b.atual.id).not.toBe(id);
    desfazer();
    expect(b.todas.map((s) => s.id)).toEqual([id]);
  });

  it('não perde conteúdo ilegível nem quebra sem armazenamento', () => {
    dados.set('simulador-amortizacao:biblioteca', '{quebrado');
    new Biblioteca();
    expect(dados.get('simulador-amortizacao:biblioteca:recuperar')).toBe('{quebrado');
    vi.stubGlobal('localStorage', { getItem() { throw new Error('bloqueado'); }, setItem() { throw new Error('bloqueado'); } });
    const b = new Biblioteca();
    b.gravar();
    expect(b.persistente).toBe(false);
  });
});

describe('números em português', () => {
  it.each([
    ['300.000,50', true, 300000.5], ['R$ 1.200', true, 1200], ['1200', true, 1200], ['11.5', true, 11.5],
    ['0.165', false, 0.165], ['11,99 %', false, 11.99], ['-2,5', false, -2.5], ['12,', false, 12],
    ['', true, null], ['abc', true, null], ['1,2,3', true, null], ['1.2.3', true, null], ['1.23,4', true, null],
  ] as const)('%s', (t, milhar, v) => expect(lerNumero(t, milhar)).toBe(v));
  it('não mostra zero negativo', () => expect(brl(-0.001)).toBe('R$\u00a00,00'));
});
