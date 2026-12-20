# Requisitos

## Objetivo

Simular financiamentos imobiliários brasileiros e medir o efeito de amortizações extras, em um site estático. A referência de funções e de cálculo é o simuladoramortizacao.com.br.

## Decisões

| Tema | Decisão |
|---|---|
| Regra de cálculo | A mesma do site de referência: o contrato é recalculado, com prazo inteiro, a cada amortização |
| Sistemas | SAC e Price |
| Recursos além da referência | Registrados em [MELHORIAS-FUTURAS.md](MELHORIAS-FUTURAS.md) |
| Tecnologia | Vite + TypeScript, sem framework e sem servidor |
| Dados do usuário | Ficam no navegador; levados a outro aparelho por arquivo JSON ou por link |

## Funcionais

1. Informar imóvel, entrada, valor financiado, mês da contratação, sistema, taxa (anual efetiva ou mensal) e prazo de 1 a 600 meses.
2. Programar amortizações: mensal, anual, a cada N meses, única ou em parcelas específicas, com início e fim, para reduzir prazo ou parcela.
3. Mudar o valor extra de um mês direto na tabela. O ajuste substitui os planos naquele mês; planos no mesmo mês se somam.
4. Aplicar correção anual (TR, IPCA, poupança ou outro) ou mensal por faixa de parcelas, com busca do acumulado de 12 meses.
   - Corrigir um valor avulso entre dois meses por IPCA, TR, poupança ou taxa própria (página Correção monetária).
5. Somar taxas e seguros fixos por faixa de parcelas.
6. Mostrar economia, prazo eliminado, resumo sem e com extra, comparação entre SAC e Price e gráficos.
7. Mostrar a tabela mensal e anual, com escolha de colunas.
8. Gerar PDF com tudo isso.
9. Salvar automaticamente, manter várias simulações, exportar e importar sem sobrescrever as existentes.
10. Consultar índices, juros por banco e Selic, e converter taxas.

## Não funcionais

- Funciona em qualquer subpasta do GitHub Pages.
- Se o Banco Central não responder, usa uma cópia local e mostra a data dela.
- Amortizar ou investir: mesmo gasto mensal nos dois caminhos, comparação no fim do contrato, rendimento anual fixo, imposto regressivo, isento ou alíquota informada.
- Nenhum dado da simulação sai do navegador, a não ser que a pessoa o exporte ou compartilhe. No link, os dados vão depois do `#`, que não é enviado ao servidor.
- Responsivo, com tema claro e escuro e uso por teclado.

## Casos de referência

Lidos no site de referência em 18/12/2026, com R$ 300.000, 12% a.a. e 360 meses. Estão em `tests/engine.test.ts` e conferem no centavo.

| Caso | Parcelas | Total pago | Juros |
|---|---:|---:|---:|
| Price | 360 | 1.060.176,11 | 760.176,11 |
| SAC | 360 | 813.818,14 | 513.818,14 |
| Price, R$ 500 por mês no prazo | 207 | 650.785,92 | 350.785,92 |
| SAC, R$ 500 por mês no prazo | 179 | 568.198,16 | 268.198,16 |
| SAC, correção de 2% a.a. | 360 | 1.043.445,38 | 633.383,12 |
| Price, correção de 2% a.a. | 360 | 1.449.127,40 | 979.006,54 |
| Price, correção de 2% a.a. e R$ 500 por mês no prazo | 217 | 793.647,04 | 420.565,80 |
| Price, R$ 50 mil na 12 (parcela) e R$ 20 mil na 24 (prazo) | 249 | 686.592,32 | 386.592,32 |

### Diferença proposital

Em SAC com correção de 2% a.a. e R$ 500 por mês, o site de referência termina na parcela 194 com R$ 454,71 ainda em aberto. Aqui a dívida sempre chega a zero: há uma parcela 195, de R$ 459,78, e o total é R$ 665.682,85. Até a parcela 194 os valores são iguais.
