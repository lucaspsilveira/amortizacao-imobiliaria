// Acesso direto às APIs públicas do Banco Central (ambas liberam CORS).
// Sem importações: este arquivo também é usado por scripts/atualizar-indices.mjs.

export type NomeSerie = 'TR' | 'IPCA' | 'POUPANCA' | 'SELIC';
/** [AAAA-MM, valor em %] em ordem crescente. */
export type Serie = [string, number][];

export const CODIGOS: Record<NomeSerie, number> = { TR: 7811, IPCA: 433, POUPANCA: 7828, SELIC: 432 };

export const BANCOS = [
  { nome: 'Caixa', busca: 'CAIXA ECONOMICA FEDERAL' },
  { nome: 'Itaú', busca: 'ITAÚ UNIBANCO S.A.' },
  { nome: 'Santander', busca: 'BCO SANTANDER (BRASIL) S.A.' },
  { nome: 'Banco do Brasil', busca: 'BCO DO BRASIL S.A.' },
  { nome: 'Bradesco', busca: 'BCO BRADESCO S.A.' },
] as const;

export const MODALIDADES = [
  { id: 'mercado-tr', nome: 'Taxas de mercado, TR', api: 'Financiamento imobiliário com taxas de mercado - Pós-fixado referenciado em TR' },
  { id: 'mercado-ipca', nome: 'Taxas de mercado, IPCA', api: 'Financiamento imobiliário com taxas de mercado - Pós-fixado referenciado em IPCA' },
  { id: 'mercado-pre', nome: 'Taxas de mercado, prefixado', api: 'Financiamento imobiliário com taxas de mercado - Prefixado' },
  { id: 'reguladas-tr', nome: 'Taxas reguladas, TR', api: 'Financiamento imobiliário com taxas reguladas - Pós-fixado referenciado em TR' },
  { id: 'reguladas-ipca', nome: 'Taxas reguladas, IPCA', api: 'Financiamento imobiliário com taxas reguladas - Pós-fixado referenciado em IPCA' },
  { id: 'reguladas-pre', nome: 'Taxas reguladas, prefixado', api: 'Financiamento imobiliário com taxas reguladas - Prefixado' },
] as const;

export interface TaxaBanco { mes: string; banco: string; modalidade: string; mensal: number; anual: number }

async function json(url: string): Promise<unknown> {
  const r = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error(`Banco Central respondeu ${r.status}`);
  return r.json();
}

const dataBr = (d: Date) =>
  `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;

/** Busca uma série mensal. Séries diárias são reduzidas a um valor por mês. */
export async function buscarSerie(nome: NomeSerie, anos: number): Promise<Serie> {
  const hoje = new Date();
  // A API recusa intervalos maiores que 10 anos em séries diárias.
  const de = new Date(hoje.getFullYear() - anos, hoje.getMonth() + 1, 1);
  const dados = await json(
    `https://api.bcb.gov.br/dados/serie/bcdata.sgs.${CODIGOS[nome]}/dados?formato=json&dataInicial=${dataBr(de)}&dataFinal=${dataBr(hoje)}`,
  );
  if (!Array.isArray(dados)) throw new Error('Resposta inesperada do Banco Central');
  const porMes = new Map<string, number>();
  for (const d of dados as { data: string; valor: string }[]) {
    const [, mes, ano] = d.data.split('/');
    const valor = Number(d.valor);
    if (!Number.isFinite(valor)) continue;
    const chave = `${ano}-${mes}`;
    // Séries diárias (Selic) ficam com o último valor do mês.
    porMes.set(chave, valor);
  }
  if (porMes.size === 0) throw new Error('O Banco Central não devolveu dados');
  return [...porMes].sort((a, b) => (a[0] < b[0] ? -1 : 1));
}

export async function buscarTaxasBancos(meses: number): Promise<TaxaBanco[]> {
  const hoje = new Date();
  const de = new Date(hoje.getFullYear(), hoje.getMonth() - meses, 1);
  const inicio = `${de.getFullYear()}-${String(de.getMonth() + 1).padStart(2, '0')}`;
  const filtro =
    `anoMes ge '${inicio}' and contains(Modalidade,'imobili') and (` +
    BANCOS.map((b) => `InstituicaoFinanceira eq '${b.busca}'`).join(' or ') + ')';
  const dados = (await json(
    'https://olinda.bcb.gov.br/olinda/servico/taxaJuros/versao/v2/odata/TaxasJurosMensalPorMes' +
      `?$format=json&$top=10000&$filter=${encodeURIComponent(filtro)}`,
  )) as { value?: { anoMes: string; Modalidade: string; InstituicaoFinanceira: string; TaxaJurosAoMes: number; TaxaJurosAoAno: number }[] };
  const saida: TaxaBanco[] = [];
  for (const v of dados.value ?? []) {
    const banco = BANCOS.find((b) => b.busca === v.InstituicaoFinanceira);
    const mod = MODALIDADES.find((m) => m.api === v.Modalidade);
    if (banco && mod) saida.push({ mes: v.anoMes, banco: banco.nome, modalidade: mod.id, mensal: v.TaxaJurosAoMes, anual: v.TaxaJurosAoAno });
  }
  if (saida.length === 0) throw new Error('O Banco Central não devolveu dados');
  return saida.sort((a, b) => (a.mes < b.mes ? -1 : a.mes > b.mes ? 1 : 0));
}
