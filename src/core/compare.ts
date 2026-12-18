import { simular } from './engine';
import { lerLista, montarExtras } from './plans';
import { anualParaMensal, correcaoMensal } from './rates';
import type { EntradaMotor, ExtraDoMes, ModoExtra, Resultado, Simulacao, Sistema } from './types';

const NADA: ExtraDoMes = { prazo: 0, parcela: 0 };

function entradaBase(s: Simulacao): EntradaMotor {
  const mensal = s.baseTaxa === 'anual' ? anualParaMensal(s.taxa) : s.taxa;

  const taxas = new Map<number, number>();
  for (const regra of s.taxas) {
    const r = lerLista(regra.parcelas, s.parcelas);
    if (r.ok) for (const k of r.parcelas) taxas.set(k, (taxas.get(k) ?? 0) + regra.valor);
  }

  let correcao: (k: number) => number = () => 0;
  if (s.correcao.tipo === 'anual') {
    const fixa = correcaoMensal(s.correcao.anual) / 100;
    correcao = () => fixa;
  } else if (s.correcao.tipo === 'personalizada') {
    const porMes = new Map<number, number>();
    // Em faixas sobrepostas vale a última da lista.
    for (const f of s.correcao.faixas) {
      const r = lerLista(f.parcelas, s.parcelas);
      if (r.ok) for (const k of r.parcelas) porMes.set(k, f.mensal / 100);
    }
    correcao = (k) => porMes.get(k) ?? 0;
  }

  return {
    principal: s.valorFinanciado,
    taxaMensal: mensal / 100,
    parcelas: s.parcelas,
    sistema: s.sistema,
    extra: () => NADA,
    taxas: (k) => taxas.get(k) ?? 0,
    correcao,
  };
}

export interface Cenario {
  sistema: Sistema;
  /** null = sem amortização extra. */
  modo: ModoExtra | null;
  resultado: Resultado;
}

export interface Analise {
  /** Contrato como assinado, sem nenhuma amortização extra. */
  base: Resultado;
  /** Com os planos e ajustes do usuário. */
  comExtra: Resultado;
  temExtra: boolean;
  economia: number;
  parcelasEliminadas: number;
  /** SAC e Price, cada um sem extra, por prazo e por parcela. */
  cenarios: Cenario[];
}

export function analisar(s: Simulacao): Analise {
  const entrada = entradaBase(s);
  const extras = montarExtras(s.planos, s.ajustes, s.parcelas);
  const temExtra = [...extras.values()].some((e) => e.prazo + e.parcela > 0);

  const base = simular(entrada);
  const comExtra = temExtra ? simular({ ...entrada, extra: (k) => extras.get(k) ?? NADA }) : base;

  const cenarios: Cenario[] = [];
  for (const sistema of ['SAC', 'PRICE'] as const) {
    cenarios.push({ sistema, modo: null, resultado: simular({ ...entrada, sistema }) });
    if (!temExtra) continue;
    for (const modo of ['prazo', 'parcela'] as const) {
      cenarios.push({
        sistema,
        modo,
        resultado: simular({
          ...entrada,
          sistema,
          extra: (k) => {
            const e = extras.get(k);
            if (!e) return NADA;
            const total = e.prazo + e.parcela;
            return modo === 'prazo' ? { prazo: total, parcela: 0 } : { prazo: 0, parcela: total };
          },
        }),
      });
    }
  }

  return {
    base,
    comExtra,
    temExtra,
    economia: base.totalPago - comExtra.totalPago,
    parcelasEliminadas: base.quantidade - comExtra.quantidade,
    cenarios,
  };
}

/** Confere os parâmetros; devolve mensagens por campo. */
export function validar(s: Simulacao): Partial<Record<'valorFinanciado' | 'taxa' | 'parcelas' | 'inicio' | 'correcao' | 'entrada', string>> {
  const erros: ReturnType<typeof validar> = {};
  if (!(s.valorFinanciado >= 1000 && s.valorFinanciado <= 1e9))
    erros.valorFinanciado = 'Informe um valor entre R$ 1.000 e R$ 1 bilhão.';
  if (!(s.taxa >= 0 && s.taxa <= 1000)) erros.taxa = 'Informe uma taxa entre 0% e 1.000%.';
  if (!(Number.isInteger(s.parcelas) && s.parcelas >= 1 && s.parcelas <= 600))
    erros.parcelas = 'Informe de 1 a 600 parcelas.';
  if (!/^(19|20|21)\d\d-(0[1-9]|1[0-2])$/.test(s.inicio)) erros.inicio = 'Informe o mês e o ano.';
  if (s.correcao.tipo === 'anual' && !(s.correcao.anual > -50 && s.correcao.anual <= 100))
    erros.correcao = 'Informe uma correção entre -50% e 100% ao ano.';
  if (s.entrada > 0 && s.valorImovel > 0 && s.entrada >= s.valorImovel)
    erros.entrada = 'A entrada precisa ser menor que o valor do imóvel.';
  return erros;
}

/** Mês da parcela k como {ano, mes 1-12}; k = 0 é o mês da contratação. */
export function mesDaParcela(inicio: string, k: number): { ano: number; mes: number } {
  const [a, m] = inicio.split('-').map(Number);
  const t = a! * 12 + (m! - 1) + k;
  return { ano: Math.floor(t / 12), mes: (t % 12) + 1 };
}

export interface LinhaAnual {
  ano: number;
  divida: number; correcao: number; juros: number; amortizacao: number;
  taxas: number; parcela: number; extra: number; saldo: number; parcelas: number;
}

export function agruparPorAno(r: Resultado, inicio: string): LinhaAnual[] {
  const anos: LinhaAnual[] = [];
  for (const l of r.linhas) {
    const { ano } = mesDaParcela(inicio, l.k);
    let a = anos[anos.length - 1];
    if (!a || a.ano !== ano) {
      a = { ano, divida: l.divida, correcao: 0, juros: 0, amortizacao: 0, taxas: 0, parcela: 0, extra: 0, saldo: 0, parcelas: 0 };
      anos.push(a);
    }
    a.correcao += l.correcao; a.juros += l.juros; a.amortizacao += l.amortizacao; a.taxas += l.taxas;
    a.parcela += l.parcela; a.extra += l.extra; a.saldo = l.saldo; a.parcelas++;
  }
  return anos;
}
