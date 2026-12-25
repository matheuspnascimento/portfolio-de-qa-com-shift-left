// Parte descritiva do relatório. Números de execução NÃO entram aqui: são lidos dos resultados.
// Exceção: PIPELINE e WORKERS são medições históricas, com data e origem.

export const STAGES = [
  {
    title: 'Requisitos testáveis',
    result: 'requisitos',
    why: 'Defeito de requisito é o mais barato de corrigir se for achado antes do código.',
    how: [
      'Cada regra foi quebrada em critérios numerados (CA01.1, CA01.2…), com valores exatos e o código de erro esperado.',
      'Ambiguidades foram resolvidas por escrito. “Bloqueia na 3ª falha” não diz o que a 3ª tentativa responde; o critério diz: 401, e só a 4ª recebe 423.',
      'Escrever os testes revelou novas dúvidas, como a resposta quando o administrador tenta pagar o pedido de outra pessoa. As decisões voltaram para o documento.',
    ],
  },
  {
    title: 'Contratos antes do código',
    result: 'OpenAPI e seletores definidos antes da aplicação',
    why: 'Com o contrato pronto, os testes podem ser escritos ao mesmo tempo que o produto.',
    how: [
      'O arquivo openapi.yaml define rotas, formatos e códigos de erro. É o mesmo arquivo usado na validação automática das respostas.',
      'O contrato de interface define os atributos data-testid. Por isso o redesenho completo da tela não quebrou nenhum seletor.',
      'As suítes de API, Cypress e Playwright foram escritas sem consultar o código da aplicação.',
    ],
  },
  {
    title: 'Análise estática',
    result: 'Sem métrica própria: qualquer erro reprova a pipeline',
    why: 'É a verificação mais rápida, então roda primeiro.',
    how: [
      'ESLint nos três projetos JavaScript, com regras próprias para Cypress e Playwright.',
      'As respostas simuladas do Cypress são validadas contra o OpenAPI. Se a API mudar e a simulação não, esta etapa falha.',
    ],
    command: 'npm run lint && npm run test:fixtures',
  },
  {
    title: 'Testes unitários e de contrato',
    result: 'unit',
    why: 'Regras de cálculo e de estado devem falhar em milissegundos, sem subir tela nem servidor externo.',
    how: [
      'Valor-limite: nome com 2, 3, 60 e 61 caracteres; quantidade 0, 1, 10 e 11; frete em R$ 199,99 e R$ 200,00.',
      'Tabela de decisão para cupons, cruzando código, validade e subtotal.',
      'Transição de estados do pedido, testando também todas as transições proibidas.',
      'Relógio injetado: a validade do cupom é testada sem depender da data real.',
      'Os testes de contrato chamam a API em memória e conferem cada resposta com o OpenAPI.',
    ],
    command: 'npm run test:unit',
  },
  {
    title: 'Testes de mutação',
    result: 'mutacao',
    why: 'Responde à pergunta que a cobertura não responde: se o código quebrar, alguém percebe?',
    how: [
      'O Stryker altera as regras de negócio, por exemplo trocando >= por >, e roda os testes unitários contra cada alteração.',
      'A pipeline reprova abaixo de 80%.',
    ],
    command: 'npm run test:mutation',
  },
  {
    title: 'Testes de API',
    result: 'api',
    why: 'É a camada mais baixa em que autorização, efeitos colaterais e concorrência aparecem de verdade.',
    how: [
      'Cada teste cria o próprio usuário e o próprio produto, o que permite rodar quatro em paralelo.',
      'Depois da ação, o recurso é relido: não basta o status 200, o estoque precisa ter mudado.',
      'Dois compradores disputam a última unidade ao mesmo tempo: exatamente um recebe 201 e o outro 409.',
      'Segurança: pedido alheio responde 404, o token morre no logout e nenhuma resposta contém senha.',
    ],
    example: {
      caption: 'Limite do frete grátis, de CupomFreteTest.java',
      code: `@DisplayName("[CA06.1] limite do frete grátis considera o desconto")
void shippingBoundary(int subtotal, String coupon, int discount, int shipping, int total) {
    Shopper user = withSubtotal(subtotal);
    if (!coupon.isEmpty()) {
        cart(user.cart().applyCoupon(coupon));
    }
    Cart cart = cartOf(user);
    assertThat(List.of(cart.subtotalCents(), cart.discountCents(), cart.shippingCents(), cart.totalCents()))
            .containsExactly(subtotal, discount, shipping, total);
}`,
    },
    command: 'npm run test:api',
  },
  {
    title: 'Testes de interface isolada',
    result: 'cypress',
    why: 'Erro 500, queda de rede e carregamento lento são difíceis de provocar com um servidor real.',
    how: [
      'cy.intercept simula a API e controla quando a resposta chega, sem espera por tempo fixo.',
      'Também confere o que a tela envia: quantidade, cupom, filtros e token.',
      'Um teste roda sem simulação, contra a API real, para denunciar divergência.',
    ],
    command: 'npm run test:cypress',
  },
  {
    title: 'Testes ponta a ponta',
    result: 'e2e',
    why: 'Confirmam que as partes funcionam juntas. São os mais caros, então cobrem jornadas críticas, não cada variação de regra.',
    how: [
      'O estado é preparado pela API e a verificação é feita pela tela, o que deixa o teste curto.',
      'Dois navegadores independentes no mesmo teste reproduzem a disputa por estoque.',
      'O axe verifica as regras WCAG 2.1 A e AA automatizáveis em cada tela.',
      'Um produto com HTML malicioso no nome confirma que o conteúdo é exibido como texto.',
      'Cada teste roda em Chromium desktop e em celular emulado, por isso o total conta cada um duas vezes: são 33 testes distintos.',
    ],
    command: 'npm run test:e2e',
  },
  {
    title: 'Rastreabilidade e pipeline',
    result: 'matriz',
    why: 'Garante que nenhum critério fique sem teste sem que alguém perceba.',
    how: [
      'Todo título de teste começa com o ID do critério, e um script monta a matriz a partir deles.',
      'O portão de qualidade só aprova se todas as etapas anteriores passarem.',
      'Em pull request o E2E roda só o conjunto crítico; na main, a regressão; à noite, também Firefox e WebKit.',
    ],
    command: 'npm run matrix:check',
  },
];

export const DEFECTS = [
  {
    title: 'Botão com nome diferente do texto visível',
    found: 'Playwright com axe, critério CA09.1, já na primeira execução.',
    cause: 'O nome lido por leitores de tela não trazia o texto do botão na mesma sequência, o que viola a WCAG 2.5.3 e atrapalha quem usa comando de voz.',
    fix: 'O nome acessível passou a começar pelo texto visível.',
    lesson: 'Verificação automática de acessibilidade encontra o que a revisão visual não mostra.',
  },
  {
    title: 'Catálogo pedia a mesma lista duas vezes',
    found: 'Dois testes de busca do Cypress falharam, porque receberam a requisição duplicada em vez da busca.',
    cause: 'A tela chamava GET /products uma vez para a lista e outra só para montar as categorias.',
    fix: 'As categorias passaram a sair da própria listagem.',
    lesson: 'Parecia problema do teste. Investigar antes de “consertar o teste” revelou o desperdício no produto.',
  },
  {
    title: 'Contraste insuficiente por 150 ms',
    found: 'Falha intermitente do Playwright na tela de login, em uma de várias execuções.',
    cause: 'Quando o botão era reabilitado, o texto ficava branco na hora, mas o fundo ainda saía do cinza em uma transição de cor.',
    fix: 'A transição de cor foi removida. O arquivo de acessibilidade foi repetido 8 vezes, com 96 execuções sem falha.',
    lesson: 'Falha intermitente nem sempre é teste ruim. Aumentar as tentativas teria escondido um defeito real.',
  },
  {
    title: 'Aviso de sucesso continuava na página seguinte',
    found: 'Observação das capturas de tela. Nenhum teste automatizado apontou.',
    cause: 'O aviso “Produto adicionado ao carrinho” só sumia por tempo, não ao navegar.',
    fix: 'O aviso é limpo quando a pessoa muda de página.',
    lesson: 'Automação não substitui olhar para o produto. Este caso ainda merece um teste próprio.',
  },
];

export const PIPELINE = {
  url: 'https://github.com/matheuspnascimento/portfolio-de-qa-com-shift-left/actions/runs/51710876017',
  jobs: [
    { name: 'Estática', start: 0, seconds: 14 },
    { name: 'Unitários', start: 1, seconds: 21 },
    { name: 'Mutação', start: 28, seconds: 132 },
    { name: 'API', start: 29, seconds: 37 },
    { name: 'Cypress', start: 31, seconds: 49 },
    { name: 'Playwright', start: 85, seconds: 48 },
    { name: 'Portão', start: 173, seconds: 3 },
  ],
};

export const WORKERS = {
  rows: [
    { workers: 1, seconds: 34.3 },
    { workers: 2, seconds: 19.0 },
    { workers: 4, seconds: 14.3 },
  ],
  note: 'Medido em 25/12/2026, uma execução de cada, com os mesmos 66 testes. A disputa por CPU é a explicação provável, não comprovada.',
};

export const LIMITS = [
  { title: 'Firefox e WebKit não estão nestes números.', text: 'Eles rodam só na regressão noturna do GitHub Actions.' },
  { title: 'Acessibilidade automática é parcial.', text: 'O axe não avalia, por exemplo, se a ordem de leitura faz sentido. Falta teste com leitor de tela.' },
  { title: 'Não houve teste de carga nem de invasão.', text: 'As verificações de segurança cobrem autorização, sessão e XSS básico.' },
  { title: 'Os dados ficam em memória.', text: 'A disputa por estoque foi testada em um único processo. Com banco de dados e várias instâncias, seria preciso transação e novos testes.' },
  { title: 'Ter teste não é provar ausência de defeito.', text: 'A tabela de critérios mostra que há teste associado, não que todo caso possível foi verificado.' },
  { title: 'Os tempos dependem da máquina.', text: 'As suítes rodaram em paralelo entre si, então o tempo médio serve para comparar camadas, não como referência absoluta.' },
];
