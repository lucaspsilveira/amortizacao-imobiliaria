export type Sistema = 'SAC' | 'PRICE';
export type BaseTaxa = 'anual' | 'mensal';
/** prazo: elimina parcelas; parcela: mantém o prazo e reduz a prestação. */
export type ModoExtra = 'prazo' | 'parcela';
export type Recorrencia = 'unica' | 'mensal' | 'anual' | 'intervalo' | 'lista';

export interface PlanoExtra {
  id: string;
  ativo: boolean;
  valor: number;
  modo: ModoExtra;
  recorrencia: Recorrencia;
  /** Número da primeira parcela (1 = primeira). */
  inicio: number;
  /** Última parcela, ou null para seguir até a quitação. */
  fim: number | null;
  /** Meses entre amortizações, usado em "intervalo". */
  intervalo: number;
  /** Texto como "5,8,12,20-30", usado em "lista". */
  lista: string;
}

/** Valor digitado direto na tabela; substitui os planos naquele mês. */
export interface AjusteExtra {
  valor: number;
  modo: ModoExtra;
}

export interface RegraTaxa {
  id: string;
  descricao: string;
  valor: number;
  parcelas: string;
}

export interface FaixaCorrecao {
  id: string;
  parcelas: string;
  /** % ao mês. */
  mensal: number;
}

export interface Correcao {
  tipo: 'nenhuma' | 'anual' | 'personalizada';
  /** Nome do índice, só para exibição. */
  indice: string;
  /** % ao ano. */
  anual: number;
  faixas: FaixaCorrecao[];
}

/** Aplicação usada na comparação "amortizar ou investir". */
export interface Investimento {
  /** Rendimento em % ao ano, antes do imposto. */
  taxa: number;
  imposto: 'regressivo' | 'isento' | 'fixo';
  /** % sobre o rendimento, usada quando imposto é "fixo". */
  aliquota: number;
}

export interface Simulacao {
  id: string;
  nome: string;
  criadaEm: string;
  atualizadaEm: string;
  valorImovel: number;
  entrada: number;
  valorFinanciado: number;
  /** Mês da contratação, AAAA-MM. A parcela 1 vence no mês seguinte. */
  inicio: string;
  sistema: Sistema;
  /** % na base indicada por baseTaxa. */
  taxa: number;
  baseTaxa: BaseTaxa;
  parcelas: number;
  planos: PlanoExtra[];
  ajustes: Record<string, AjusteExtra>;
  taxas: RegraTaxa[];
  correcao: Correcao;
  investimento: Investimento;
}

export interface ExtraDoMes {
  prazo: number;
  parcela: number;
}

export interface EntradaMotor {
  principal: number;
  /** Taxa mensal em fração (0,01 = 1%). */
  taxaMensal: number;
  parcelas: number;
  sistema: Sistema;
  extra: (parcela: number) => ExtraDoMes;
  taxas: (parcela: number) => number;
  /** Correção mensal em fração. */
  correcao: (parcela: number) => number;
}

export interface Linha {
  k: number;
  /** Parcelas restantes no contrato antes deste pagamento. */
  prazoRestante: number;
  divida: number;
  taxaCorrecao: number;
  correcao: number;
  dividaCorrigida: number;
  juros: number;
  amortizacao: number;
  taxas: number;
  /** Juros + amortização + taxas. */
  parcela: number;
  extraPrazo: number;
  extraParcela: number;
  extra: number;
  saldo: number;
}

export interface Resultado {
  linhas: Linha[];
  quantidade: number;
  totalPago: number;
  totalJuros: number;
  totalCorrecao: number;
  totalTaxas: number;
  totalExtra: number;
  totalAmortizacao: number;
  primeiraParcela: number;
  ultimaParcela: number;
  maiorParcela: number;
}
