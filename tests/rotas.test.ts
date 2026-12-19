import { describe, expect, it } from 'vitest';
import { paginaDoCaminho } from '../src/ui/rotas';

describe('paginaDoCaminho', () => {
  const base = '/meu-repo/';
  it.each([
    ['/meu-repo/', ''], ['/meu-repo', ''], ['/meu-repo/index.html', ''],
    ['/meu-repo/correcao/', 'correcao'], ['/meu-repo/correcao', 'correcao'], ['/meu-repo/juros/index.html', 'juros'],
  ])('%s', (caminho, rota) => expect(paginaDoCaminho(caminho, base)?.rota).toBe(rota));
  it.each(['/outro/', '/meu-repo/nada/', '/meu-repo/icone.svg', '/meu-repo-2/correcao/'])('ignora %s', (caminho) => {
    expect(paginaDoCaminho(caminho, base)).toBeNull();
  });
});
