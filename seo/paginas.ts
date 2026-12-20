// Textos e metadados de cada página. São gravados no HTML durante o build,
// para o Google e as prévias de links lerem sem executar JavaScript.

/** Endereço publicado, usado no canônico, no Open Graph e no sitemap. */
export const SITE = 'https://lucaspsilveira.github.io/amortizacao-imobiliaria/';
export const NOME = 'Amortização imobiliária';

export interface PaginaSeo {
  /** Pasta no site; vazio é a página inicial. */
  rota: '' | 'correcao' | 'juros' | 'conversor' | 'metodologia';
  menu: string;
  titulo: string;
  descricao: string;
  h1: string;
  intro: string;
  /** Página estreita, como a tela desenhada pelo JavaScript. */
  estreita?: boolean;
  /** HTML fixo abaixo da ferramenta. Links internos começam com "./". */
  texto: string;
}

export const PAGINAS: PaginaSeo[] = [
  {
    rota: '',
    menu: 'Simulador',
    titulo: 'Simulador de financiamento imobiliário SAC e Price com amortização',
    descricao: 'Simule financiamentos imobiliários em SAC e Price com TR ou IPCA, programe amortizações extras, compare a economia e baixe o resultado em PDF.',
    h1: 'Simulador de amortização de financiamento imobiliário',
    intro: '',
    texto: `
<h2>Como funciona a amortização de um financiamento</h2>
<p>Cada parcela tem duas partes principais: os juros, que remuneram o banco, e a amortização, que de fato diminui a dívida. Amortizar além da parcela reduz o saldo devedor, e os juros dos meses seguintes passam a ser cobrados sobre um valor menor.</p>
<p>O simulador acima recalcula o contrato a cada amortização, mês a mês, com TR, IPCA ou a correção que você informar. As regras estão na página <a href="./metodologia/">Metodologia</a>.</p>
<h2>Amortizar ou investir?</h2>
<p>Com uma amortização extra programada, o resultado compara abater a dívida com aplicar o mesmo dinheiro. Os dois caminhos gastam o mesmo em cada mês: quem paga menos ao banco aplica a diferença. No fim do contrato, compara-se o que cada um juntou, já descontado o imposto de renda, e o rendimento em que os dois empatam. A conta não considera inflação, IOF nem mudanças no rendimento.</p>
<h2>SAC ou Price?</h2>
<p>No SAC a amortização é igual em todos os meses (sem correção monetária), e a parcela começa maior e vai caindo. Na Price a prestação é fixa (sem correção), começa menor, e a dívida diminui devagar nos primeiros anos.</p>
<p>Exemplo com R$ 300.000, 12% ao ano e 360 meses, sem correção, seguros ou taxas:</p>
<div class="rolagem-x"><table class="resumo">
<thead><tr><th scope="col">Sistema</th><th scope="col">Primeira parcela</th><th scope="col">Última parcela</th><th scope="col">Total pago</th></tr></thead>
<tbody>
<tr><th scope="row">SAC</th><td>R$ 3.679,97</td><td>R$ 841,24</td><td>R$ 813.818,14</td></tr>
<tr><th scope="row">Price</th><td>R$ 2.944,93</td><td>R$ 2.944,93</td><td>R$ 1.060.176,11</td></tr>
</tbody></table></div>
<h2>Reduzir o prazo ou a parcela?</h2>
<p>Ao amortizar, você escolhe entre encurtar o contrato ou pagar parcelas menores. No mesmo exemplo em SAC, com R$ 50.000 amortizados junto da 12ª parcela:</p>
<div class="rolagem-x"><table class="resumo">
<thead><tr><th scope="col">Escolha</th><th scope="col">Parcelas</th><th scope="col">Total pago, com os R$ 50.000</th></tr></thead>
<tbody>
<tr><th scope="row">Reduzir o prazo</th><td>196</td><td>R$ 544.288,97</td></tr>
<tr><th scope="row">Reduzir a parcela</th><td>360</td><td>R$ 731.028,42</td></tr>
</tbody></table></div>
<p>Reduzir o prazo costuma economizar mais, porque a dívida fica menos tempo rendendo juros. Reduzir a parcela alivia o orçamento do mês.</p>
<h2>Perguntas frequentes</h2>
<h3>Posso amortizar a qualquer momento?</h3>
<p>O Código de Defesa do Consumidor (art. 52, § 2º) garante a quitação antecipada, total ou parcial, com redução proporcional dos juros. Confira no contrato o valor mínimo e como fazer o pedido.</p>
<h3>Posso usar o FGTS para amortizar?</h3>
<p>Em geral sim, nos financiamentos que se enquadram nas regras do fundo, respeitando um intervalo de dois anos entre os usos. Confirme as condições com o banco.</p>
<h3>Por que o boleto é diferente da simulação?</h3>
<p>Bancos cobram seguros que variam com o saldo e a idade, podem usar outro arredondamento e aplicam o índice de correção do próprio mês, que ninguém conhece com antecedência.</p>`,
  },
  {
    rota: 'correcao',
    menu: 'Correção monetária',
    titulo: 'Correção monetária: TR, IPCA e poupança, com calculadora',
    descricao: 'Veja TR, IPCA e poupança no mês e em 12 meses, com histórico do Banco Central, e corrija um valor por um índice ou por uma taxa própria.',
    h1: 'Correção monetária',
    intro: 'TR, IPCA e poupança corrigem o saldo devedor da maioria dos contratos. Quanto maior o índice, mais a dívida cresce antes de cada parcela.',
    texto: `
<h2>O que é correção monetária no financiamento</h2>
<p>É o reajuste do saldo devedor por um índice, aplicado antes dos juros. Com correção, a dívida pode cair mais devagar do que a soma das amortizações, e até subir em alguns meses.</p>
<h2>TR, IPCA e poupança</h2>
<ul>
<li><strong>TR (Taxa Referencial):</strong> calculada pelo Banco Central. É o indexador mais comum no crédito imobiliário.</li>
<li><strong>IPCA:</strong> o índice oficial de inflação, medido pelo IBGE. Costuma vir com juros menores, mas faz o saldo variar mais.</li>
<li><strong>Poupança:</strong> o rendimento da caderneta, usado em alguns contratos.</li>
</ul>
<h2>Como corrigir um valor</h2>
<p>As variações mensais são compostas, não somadas: o valor é multiplicado por (1 + variação) em cada mês do período. A calculadora inclui o mês inicial e o final. Para ver o efeito em um contrato, use o <a href="./">simulador de financiamento</a>.</p>`,
  },
  {
    rota: 'juros',
    menu: 'Juros dos bancos',
    titulo: 'Juros de financiamento imobiliário por banco e taxa Selic',
    descricao: 'Compare as taxas médias de financiamento imobiliário de Caixa, Itaú, Santander, Banco do Brasil e Bradesco, com dados do Banco Central.',
    h1: 'Juros dos bancos',
    intro: 'Taxas médias de financiamento imobiliário de cinco grandes bancos e a Selic. Use como referência para negociar a sua.',
    texto: `
<h2>Como ler estas taxas</h2>
<p>São médias informadas pelos bancos ao Banco Central, sobre os contratos fechados no mês. Não são ofertas: a taxa proposta a você depende de renda, entrada, prazo e relacionamento com o banco.</p>
<p>Taxas reguladas seguem regras próprias, como as do Sistema Financeiro da Habitação; taxas de mercado são negociadas livremente. O indexador (TR, IPCA ou prefixado) muda o custo total, então compare sempre modalidades iguais.</p>
<p>Com a taxa da sua proposta em mãos, veja as parcelas no <a href="./">simulador de financiamento</a>.</p>`,
  },
  {
    rota: 'conversor',
    menu: 'Conversor',
    titulo: 'Conversor de taxa de juros anual e mensal (juros compostos)',
    descricao: 'Converta taxa de juros ao ano em taxa ao mês, e o contrário, por juros compostos.',
    h1: 'Conversor de taxas',
    intro: 'Converte juros compostos entre ano e mês. Dividir a taxa anual por 12 dá um resultado diferente.',
    estreita: true,
    texto: `
<h2>Fórmulas</h2>
<p class="formula">taxa mensal = (1 + taxa anual)^(1/12) − 1</p>
<p class="formula">taxa anual = (1 + taxa mensal)^12 − 1</p>
<p>Por exemplo, 12% ao ano equivalem a 0,9489% ao mês, e não a 1%. Já 1% ao mês equivale a 12,6825% ao ano. Nos contratos, confira se a taxa informada é a nominal ou a efetiva.</p>`,
  },
  {
    rota: 'metodologia',
    menu: 'Metodologia',
    titulo: 'Como é calculado o financiamento SAC e Price com amortização',
    descricao: 'As fórmulas do simulador, passo a passo: correção do saldo, juros, amortização SAC e Price e recálculo após amortização extra.',
    h1: 'Como o cálculo é feito',
    intro: 'As regras abaixo valem para cada mês do contrato, nesta ordem.',
    estreita: true,
    texto: `
<h2>1. Correção do saldo</h2>
<p>O índice (TR, IPCA ou outro) aumenta a dívida antes dos juros. A correção anual informada vira mensal por juros compostos, com seis casas decimais.</p>
<p class="formula">dívida corrigida = saldo × (1 + correção)</p>
<h2>2. Juros</h2>
<p>A taxa anual é tratada como efetiva e convertida para mensal.</p>
<p class="formula">taxa mensal = (1 + taxa anual)^(1/12) − 1</p>
<p class="formula">juros = dívida corrigida × taxa mensal</p>
<h2>3. Amortização e parcela</h2>
<p>No SAC, a amortização é a dívida dividida pelas parcelas que faltam. Na Price, a prestação é recalculada para quitar a dívida no prazo restante e a amortização é o que sobra depois dos juros.</p>
<p class="formula">SAC: amortização = dívida corrigida ÷ parcelas restantes</p>
<p class="formula">Price: prestação = dívida × i ÷ (1 − (1 + i)^−n)</p>
<p class="formula">parcela = juros + amortização + taxas e seguros</p>
<h2>4. Amortização extra</h2>
<p>Entra logo após o pagamento da parcela do mês, e o contrato é recalculado na hora.</p>
<ul>
<li><strong>Reduzir parcela:</strong> o número de parcelas continua igual e as próximas ficam menores.</li>
<li><strong>Reduzir prazo:</strong> o novo prazo é o número inteiro de parcelas que deixa a próxima prestação o mais perto possível da que seria cobrada sem a amortização extra. Como o prazo é inteiro, a prestação pode variar um pouco a cada recálculo.</li>
</ul>
<h2>O que é a economia</h2>
<p>É a diferença entre o total pago sem amortização extra e o total pago com ela, já contando o dinheiro das amortizações. Ela não considera quanto esse dinheiro renderia se fosse investido.</p>
<h2>Limites</h2>
<ul>
<li>Bancos podem usar taxa nominal, contar dias corridos ou arredondar de outra forma. Diferenças pequenas em relação ao boleto são esperadas.</li>
<li>A correção futura é uma estimativa: ninguém sabe qual será a TR ou o IPCA dos próximos anos.</li>
<li>Seguros entram como valor fixo. No contrato real, o MIP acompanha o saldo e a idade.</li>
</ul>
<h2>Seus dados</h2>
<p>As simulações ficam só neste navegador. Nada é enviado a servidores. Para levar a outro aparelho, use Exportar e depois Importar. Para mostrar a alguém, use Compartilhar: o link leva os dados da simulação dentro dele, e quem o tiver consegue vê-los.</p>`,
  },
];
