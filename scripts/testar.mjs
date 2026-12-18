// No Windows, o VSCode abre o terminal em "c:\" (minúsculo) e o Vitest carrega os
// próprios módulos duas vezes ("c:" e "C:"), falhando com "reading 'config'".
// Rodar a partir do caminho com a letra do disco em maiúscula evita isso.
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const raiz = path.resolve(import.meta.dirname, '..').replace(/^[a-z]:/, (d) => d.toUpperCase());
process.chdir(raiz);
const r = spawnSync(process.execPath, [path.join(raiz, 'node_modules/vitest/vitest.mjs'), 'run', ...process.argv.slice(2)], {
  cwd: raiz,
  stdio: 'inherit',
});
process.exit(r.status ?? 1);
