import type { PlanoExtra, Simulacao } from './types';

export function novoId(): string {
  return crypto.randomUUID();
}

export function mesAtual(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function novoPlano(): PlanoExtra {
  return {
    id: novoId(), ativo: true, valor: 500, modo: 'prazo', recorrencia: 'mensal',
    inicio: 1, fim: null, intervalo: 6, lista: '',
  };
}

export function novaSimulacao(nome = 'Minha simulação'): Simulacao {
  const agora = new Date().toISOString();
  return {
    id: novoId(), nome, criadaEm: agora, atualizadaEm: agora,
    valorImovel: 400000, entrada: 100000, valorFinanciado: 300000,
    inicio: mesAtual(), sistema: 'SAC', taxa: 12, baseTaxa: 'anual', parcelas: 360,
    planos: [novoPlano()], ajustes: {}, taxas: [],
    correcao: { tipo: 'nenhuma', indice: 'TR', anual: 0, faixas: [] },
    investimento: { taxa: 10, imposto: 'regressivo', aliquota: 15 },
  };
}
