// Regrava a cópia local usada quando o Banco Central está fora do ar.
// Uso: npm run indices
import { writeFileSync } from 'node:fs';
import { buscarSerie, buscarTaxasBancos } from '../src/data/bcb-api.ts';

const saida = { geradoEm: new Date().toISOString().slice(0, 10), series: {}, bancos: [] };
for (const nome of ['TR', 'IPCA', 'POUPANCA', 'SELIC']) {
  saida.series[nome] = await buscarSerie(nome, 10);
  console.log(nome, saida.series[nome].length, 'meses, último', saida.series[nome].at(-1));
}
saida.bancos = await buscarTaxasBancos(24);
console.log('bancos', saida.bancos.length, 'taxas, último mês', saida.bancos.at(-1).mes);
writeFileSync(new URL('../src/data/indices.json', import.meta.url), JSON.stringify(saida));
