// Link de compartilhamento: a simulação vai compactada depois do "#", que o
// navegador não envia ao servidor. Formato: #s=<versão>.<deflate em base64url>
import type { Simulacao } from '../core/types';
import { FORMATO, VERSAO, ler, type Leitura } from './file';

const PREFIXO = '#s=';
/** Limite do conteúdo descompactado, para um link montado de má-fé não travar a página. */
const MAXIMO = 500_000;
const QUEBRADO: Leitura = { ok: false, erro: 'O link está incompleto ou corrompido. Peça para enviarem de novo.' };

export const ehLink = (hash: string): boolean => hash.startsWith(PREFIXO);

/** Devolve o trecho do endereço, a partir do "#". */
export async function gerarLink(s: Simulacao): Promise<string> {
  // Identificadores e datas são refeitos ao abrir; deixá-los de fora encurta o link.
  const json = JSON.stringify(s, (chave, v: unknown) => (['id', 'criadaEm', 'atualizadaEm'].includes(chave) ? undefined : v));
  const bytes = await passar(new TextEncoder().encode(json), new CompressionStream('deflate-raw'));
  const base64 = btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(''));
  return `${PREFIXO}${VERSAO}.${base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`;
}

/** Aplica as mesmas validações da importação de arquivo. */
export async function lerLink(hash: string): Promise<Leitura> {
  const partes = /^#s=(\d{1,3})\.([A-Za-z0-9_-]+)$/.exec(hash);
  if (!partes || hash.length > MAXIMO) return QUEBRADO;
  let simulacao: unknown;
  try {
    const binario = atob(partes[2]!.replace(/-/g, '+').replace(/_/g, '/'));
    const bytes = await passar(Uint8Array.from(binario, (c) => c.charCodeAt(0)), new DecompressionStream('deflate-raw'));
    simulacao = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return QUEBRADO;
  }
  return ler(JSON.stringify({ formato: FORMATO, versao: Number(partes[1]), simulacoes: [simulacao] }));
}

async function passar(entrada: Uint8Array<ArrayBuffer>, fluxo: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const leitor = new Blob([entrada]).stream().pipeThrough(fluxo).getReader();
  const pedacos: Uint8Array<ArrayBuffer>[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await leitor.read();
    if (done) break;
    total += value.length;
    if (total > MAXIMO) {
      await leitor.cancel();
      throw new Error('conteúdo grande demais');
    }
    pedacos.push(value);
  }
  return new Uint8Array(await new Blob(pedacos).arrayBuffer());
}
