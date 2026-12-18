# Melhorias futuras

Ideias deixadas de fora da primeira versão. A ordem dentro de cada grupo é uma sugestão de prioridade.

## Cálculo

- **Seguros MIP e DFI percentuais.** MIP como % do saldo devedor, com faixa de idade do comprador; DFI como % do valor do imóvel. Hoje entram como valor fixo em "Taxas e seguros".
- **CET (Custo Efetivo Total).** Taxa interna de retorno do fluxo completo: parcelas, seguros, tarifas e custos iniciais.
- **FGTS periódico.** Amortização a cada 24 meses, com o total separado dos recursos próprios. Antes de implementar, confirmar com a Caixa o intervalo mínimo e as condições de uso.
- **Taxa nominal.** Opção para informar a taxa nominal anual (dividida por 12), usada em alguns contratos.
- **Outros sistemas de amortização.**
  - SACRE: prestação recalculada a cada 12 meses.
  - SAM (misto): média entre SAC e Price.
  - Americano: só juros por mês e o principal no fim.
- **Fase de obra.** Meses iniciais só com juros e correção, para imóvel na planta.

## Comparações

- **Amortizar ou investir.** Comparar a economia com o rendimento líquido de aplicar o mesmo dinheiro, descontado o imposto de renda.
- **Portabilidade.** Simular a troca de banco com taxa menor, incluindo os custos da transferência.
- **Simulações salvas lado a lado.** Comparar duas ou mais simulações diferentes da biblioteca.
- **Correção pelo histórico real.** Aplicar a TR ou o IPCA de cada mês passado em contratos já em andamento.

## Exportação e uso

- Planilha (CSV ou Excel) com todas as parcelas.
- Link que abre a simulação pronta, com os dados no próprio endereço.
- Uso sem internet (PWA).
- Atualização automática da cópia local dos índices por GitHub Actions. Hoje é manual, com `npm run indices`.
