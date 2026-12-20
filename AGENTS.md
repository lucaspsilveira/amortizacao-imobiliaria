# Instruções para agentes de IA

Simulador de amortização de financiamento imobiliário brasileiro (SAC e Price). Site estático, sem servidor, publicado no GitHub Pages: https://lucaspsilveira.github.io/amortizacao-imobiliaria/

A interface, o código (nomes e comentários), a documentação e os commits são em **português do Brasil**.

## Comandos

Exige Node.js 22.18 ou mais novo.

| Comando | O que faz |
|---|---|
| `npm install` | Instala as dependências |
| `npm run dev` | Servidor de desenvolvimento |
| `npm test` | Testes (Vitest, via `scripts/testar.mjs`) |
| `npm run typecheck` | Só a conferência de tipos |
| `npm run build` | Tipos + site em `dist/` |
| `npm run preview` | Serve o que está em `dist/` |
| `npm run indices` | Regrava `src/data/indices.json` com dados atuais do Banco Central |

Use `npm test`, não `npx vitest`: no Windows, um terminal aberto em `c:\` (minúsculo) faz o Vitest falhar com `reading 'config'`, e o script contorna isso.

Antes de dar uma mudança como pronta, rode `npm test` e `npm run build`. Mudanças de tela também precisam ser conferidas no navegador, incluindo largura de celular e tema escuro.

## Estrutura

TypeScript estrito, Vite, sem framework de interface. Dependências de execução: `chart.js`, `jspdf`, `jspdf-autotable` e a fonte Archivo.

| Caminho | Conteúdo |
|---|---|
| `src/core/` | Cálculo puro, sem DOM: `engine` (contrato), `plans` (amortizações programadas), `rates`, `compare`, `investir` (amortizar ou investir), `correcao` (valor avulso), `types`, `defaults` |
| `src/storage/` | `file` (formato JSON, importar e validar), `library` (localStorage), `link` (compartilhamento pela URL) |
| `src/data/` | `bcb-api` (chamadas), `bcb` (cache e cópia local), `indices.json` (gerado) |
| `src/ui/` | Páginas, formulário, tabela, gráficos e ajudantes (`dom`, `campos`, `fmt`) |
| `src/export/pdf.ts` | PDF, carregado só ao exportar |
| `src/main.ts` | Navegação sem recarregar (History API), ferramenta de cada página e tema |
| `seo/` | Uma página HTML por seção: títulos, descrições, textos fixos, sitemap e o plugin do Vite |
| `tests/` | Testes do cálculo, dos planos, da correção e dos arquivos |
| `docs/` | `REQUISITOS.md` e `MELHORIAS-FUTURAS.md` |

## Regra de cálculo

O padrão de correção é o https://simuladoramortizacao.com.br/. **Não mude a regra para "melhorar" o resultado** sem o dono do projeto pedir; o objetivo é o site ser referência do que está certo.

Para cada mês, em `src/core/engine.ts`:

1. `saldoCorrigido = saldo × (1 + correção)`. Correção anual vira mensal composta, arredondada a 6 casas no percentual.
2. `juros = saldoCorrigido × i`, com `i = (1 + anual)^(1/12) − 1`.
3. Amortização: SAC = `saldoCorrigido / n`; Price = `PMT(saldoCorrigido, n) − juros`. Depois, `n = n − 1`.
4. A amortização extra entra após a parcela:
   - **por parcela:** reduz o saldo e mantém `n`;
   - **por prazo:** `n` vira o inteiro que deixa a próxima prestação mais próxima da que seria cobrada sem o extra (`recalcularPrazo`).

O contrato é recalculado a cada amortização: o prazo é sempre inteiro e a parcela muda junto. Isso não é erro de arredondamento.

Planos no mesmo mês se somam. O ajuste digitado na tabela substitui os planos naquele mês. Faixas de correção sobrepostas: vale a última. Taxas e seguros sobrepostos se somam.

Os casos de referência estão em `tests/engine.test.ts` e conferem no centavo. Se um deles falhar, o erro está no código, não no valor esperado. Há **uma divergência proposital** (SAC com correção e extra mensal), explicada em `docs/REQUISITOS.md`.

Sistemas: só SAC e Price. Ideias novas vão para `docs/MELHORIAS-FUTURAS.md`, a menos que o pedido seja implementá-las.

## Cuidados no código

- **Campo novo em `Simulacao`:** leia-o também em `lerSimulacao` (`src/storage/file.ts`), com valor padrão. O leitor monta o objeto campo a campo, então o que faltar ali se perde ao recarregar a página ou importar.
- **Compatibilidade:** arquivos exportados, links compartilhados e dados já salvos no navegador precisam continuar abrindo. Mudança incompatível exige nova `VERSAO` e conversão. A importação nunca sobrescreve o que já existe.
- **DOM:** crie elementos com `h()` de `src/ui/dom.ts`. Não use `innerHTML` com dados (textos vêm de arquivos importados); a única exceção são os textos fixos de `seo/paginas.ts` na troca de página.
- **Números:** entrada e saída em formato brasileiro, pelas funções de `src/ui/fmt.ts`.
- **Percentuais:** `src/core/rates.ts` usa percentual (12 = 12%); `EntradaMotor` usa fração (0,01 = 1%).
- **Cores:** vêm das variáveis CSS de `src/style.css`, com versão clara e escura. Cada grandeza mantém sempre a mesma cor nos gráficos.
- **`src/data/bcb-api.ts`:** sem importações, porque o script de índices o executa direto no Node. Séries: TR 7811, IPCA 433, poupança 7828, Selic 432 (até 10 anos por consulta).
- **`src/data/indices.json`:** gerado por `npm run indices`; não edite à mão.
- **Páginas:** `index.html` é o molde. Nova seção, título, descrição ou texto fixo vão em `seo/paginas.ts`; o menu também sai dali. A metodologia é só HTML. No primeiro acesso o HTML vem pronto; nos cliques, `main.ts` redesenha com `corpo()` de `seo/gerar.ts`. Os exemplos numéricos desses textos vêm do motor: confira-os se o cálculo mudar.
- **Publicação:** `base: './'` deixa o site funcionar em qualquer subpasta. Links internos são relativos e começam com `./`. Só canônico, Open Graph e sitemap usam o endereço completo (`SITE`, em `seo/paginas.ts`).

## Publicação e Git

Todo push na `main` testa, compila e **publica o site** (`.github/workflows/deploy.yml`). Faça commit ou push só quando pedirem.

Para publicar de novo sem mudar o código, use **Run workflow** na aba Actions. "Re-run all jobs" duplica o artefato do Pages e a publicação falha.
