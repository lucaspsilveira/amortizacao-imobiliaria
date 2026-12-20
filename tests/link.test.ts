import { describe, expect, it } from 'vitest';
import { novaSimulacao } from '../src/core/defaults';
import { ehLink, gerarLink, lerLink } from '../src/storage/link';

const semIds = (v: unknown) => JSON.stringify(v, (k, x: unknown) => (['id', 'criadaEm', 'atualizadaEm'].includes(k) ? undefined : x));

describe('link de compartilhamento', () => {
  it('leva a simulação inteira, inclusive acentos', async () => {
    const s = novaSimulacao('Apartamento da Conceição 🏠');
    s.ajustes = { 5: { valor: 2500.5, modo: 'parcela' } };
    s.taxas = [{ id: 'a', descricao: 'Seguro', valor: 80, parcelas: '1-360' }];
    s.correcao = { tipo: 'personalizada', indice: 'TR', anual: 0, faixas: [{ id: 'b', parcelas: '1-12', mensal: 0.15 }] };
    const link = await gerarLink(s);
    expect(ehLink(link)).toBe(true);
    expect(link).toMatch(/^#s=1\.[A-Za-z0-9_-]+$/);
    const r = await lerLink(link);
    expect(r.ok && semIds(r.simulacoes[0])).toBe(semIds(s));
  });

  it('recusa link cortado, corrompido ou grande demais', async () => {
    const link = await gerarLink(novaSimulacao());
    const enorme = await gerarLink(novaSimulacao('x'.repeat(600_000)));
    for (const ruim of [link.slice(0, -10), '#s=1.abc', '#s=1.!!!', '#s=', enorme]) expect((await lerLink(ruim)).ok).toBe(false);
  });

  it('avisa quando o link é de uma versão mais nova', async () => {
    const r = await lerLink((await gerarLink(novaSimulacao())).replace('#s=1.', '#s=2.'));
    expect(!r.ok && r.erro).toMatch(/versão mais nova/);
  });

  it('valida os dados como na importação de arquivo', async () => {
    const s = novaSimulacao();
    s.taxa = -1;
    expect((await lerLink(await gerarLink(s))).ok).toBe(false);
  });
});
