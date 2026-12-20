# Simulador de amortização imobiliária

Site estático para simular financiamentos imobiliários em SAC e Price, programar amortizações extras e comparar a economia. Exporta PDF e salva simulações em arquivo para continuar em outro aparelho.

## Rodar no computador

Precisa do Node.js 22.18 ou mais novo.

```bash
npm install
npm run dev
```

| Comando | O que faz |
|---|---|
| `npm run dev` | Abre o site em modo de desenvolvimento |
| `npm test` | Roda os testes, incluindo os casos do site de referência |
| `npm run build` | Confere os tipos e gera o site em `dist/` |
| `npm run preview` | Mostra o site gerado |
| `npm run indices` | Atualiza a cópia local de TR, IPCA, poupança, Selic e juros dos bancos |

## Publicar no GitHub Pages

1. Crie um repositório no GitHub e envie este projeto para a branch `main`.
2. No repositório, abra **Settings > Pages** e, em **Source**, escolha **GitHub Actions**.
3. A cada envio para a `main`, o workflow testa, compila e publica. O endereço aparece na aba **Actions**.

Se o primeiro envio aconteceu antes do passo 2, abra **Actions**, escolha o workflow e clique em **Run workflow**.

O nome do repositório pode ser qualquer um: os caminhos do site são relativos.

## Organização

| Pasta | Conteúdo |
|---|---|
| `src/core` | Cálculo, sem dependência de tela |
| `src/storage` | Salvamento no navegador, arquivos JSON e link de compartilhamento |
| `src/data` | Banco Central e cópia local |
| `src/ui` | Páginas, formulário, gráficos e tabela |
| `src/export` | PDF |
| `docs` | [Requisitos](docs/REQUISITOS.md) e [melhorias futuras](docs/MELHORIAS-FUTURAS.md) |

A regra de cálculo está explicada na página Metodologia do site e em `src/core/engine.ts`.

## Aviso

Simulação para estudo. Os valores do contrato dependem do banco, dos índices futuros e de regras próprias de arredondamento e cobrança.
