# Contexto — Minhas Atividades (Controle de Minhas Atividades)

Site pessoal estático (GitHub Pages) publicado em https://douglassistemas2010.github.io/cvale/
Repositório próprio (`origin` = `github.com/douglassistemas2010/cvale.git`), independente do
monorepo `CVale_Desenv` — ver `README.md` para setup do Supabase.

Dados reais ficam no Supabase (schema `cvale`, tabela `cockpit_estado`, linha única `id=1`,
coluna `dados` em jsonb). `supabase/seed.sql` é só a carga inicial histórica — **não** é a fonte
de verdade atual; para ver os dados reais em produção é preciso consultar a API do Supabase
(`supabase-config.js` tem URL + anon key, leitura é pública).

**Os dois links usam o mesmo Supabase**: o espelho GHE (`cvale-org-cvale-c4c.pages.cvale.ghe.com`) só hospeda
as páginas; o `supabase-config.js` publicado lá aponta para o mesmo banco. Conferido em 18/12/2026.

## Revisão navegador × app do Windows: gravação com controle de versão (18/12/2026)

- **Bug corrigido — janela desatualizada apagava o que foi salvo em outro lugar**: a gravação era um `upsert`
  às cegas da lista inteira, e sem pendência a janela nunca voltava a ler o servidor. O evento `storage`
  (17/12) só cobre janelas do mesmo navegador e do mesmo endereço; outra máquina, outro navegador ou o link do
  GHE ficavam de fora. Agora `SupabaseRepo.salvar(…, base)` faz `update … eq('atualizado_em', base)`: se outro
  lugar gravou antes, devolve `conflito`, guarda a cópia como pendente com a base antiga e cai no popup
  "Duas versões diferentes" (que já existia). `verificarServidorAtualizado()` (ao focar a janela e a cada
  2 min) lê só o `atualizado_em` e recarrega do servidor quando mudou. `emEdicao()` evita trocar os dados
  durante edição ou gravação.
- **Bug corrigido — fechar/recarregar no meio da gravação perdia a edição**: a pendência agora é marcada
  **antes** do envio (`enviandoDesde` esconde a faixa por 30 s). Na reabertura, se o servidor já tem exatamente
  essa cópia (`jsonCanonico`, que ignora a ordem das chaves do jsonb), só limpa a marca, sem popup.
- **Login** em modal próprio (`#loginModal`, campo de senha mascarado e `autocomplete` para o gerenciador de
  senhas), no lugar de `window.prompt`, que mostrava a senha em texto aberto. Ctrl+Alt+L com o modal aberto
  não duplica eventos.
- **Planner** e **Pontos da Reunião** passam a recarregar quando a outra janela grava (mesmo problema de 17/12, que
  só tinha sido resolvido para as demandas).
- `supabase-js` com versão fixa (`@2.120.1`, antes `@2` mudava sozinho). `graficos.css`/`notas.css` com `?v=`.
  A recarga por versão nova não acontece com o popup de conflito aberto (`.confirm-modal.active`).
- **Validado** no Chromium (Playwright) com o Supabase simulado (todo tráfego para `supabase.co`
  interceptado, nada gravado no banco real): gravação normal com filtro de versão, recarga ao focar, conflito
  com as duas escolhas, reabertura com envio já concluído, Planner/Pontos entre duas janelas, modal de login no
  desktop e a 400 px. **Não validado**: login real (exige senha).
- **Pendências de segurança (não aplicadas; o usuário recusou a migração no banco nesta sessão)**:
  1. o cadastro público está **ligado** no Supabase Auth (`disable_signup=false`);
  2. a política `cockpit_estado_write_autenticado` é `using (true)`, então qualquer conta criada grava e apaga
     as demandas. Hoje só existe 1 usuário (o dono). Correção sugerida: desligar "Allow new users to sign up" e
     restringir a política a `auth.uid()` do dono;
  3. a tabela `planner_tarefas` **não existe** no banco (`planner.sql` nunca rodou): as tarefas do Planner
     ficam só no navegador. Antes de criar, trocar o `using (true)` do `planner.sql` pelo dono.
- Risco latente (não mexido): se o total cair abaixo de `MIN_DEMANDAS_SEGURO` (39), `salvarDados()` mistura o
  backup e demandas excluídas voltam. Hoje são 86.

## Data de abertura na linha da demanda (18/12/2026)

- Lista de Demandas: a data de abertura aparece miúda (`.num-abertura`, 0,68rem) na linha de referências sob o
  número da demanda (`.num-refs`, junto de Ticket/CSS). Sem coluna nova; não aumenta a linha, pois a célula do Prazo
  já tem 3 linhas. Tooltip mostra a data completa; o ano só aparece quando difere do atual. `app.js` + `lista-demandas.css`.
  **Não validado visualmente** (só `node --check`).

## Acompanhamento de demandas vencidas por e-mail — correção definitiva (18/12/2026, 4ª rodada)

- **Causa raiz (medida, não suposta)**, na estação do usuário (sem Outlook clássico; `mailto:` aberto pelo **novo Outlook**
  `Microsoft.OutlookForWindows 1.2026.1207`; leitura do rascunho por UI Automation no campo "Corpo da mensagem"):
  - O novo Outlook **preenche o corpo** do `mailto:` (testado até URL de 20 mil caracteres, com acentos e quebras). A
    hipótese anterior ("novo Outlook ignora o corpo") estava **errada**.
  - O link do Outlook na web (`/mail/deeplink/compose`) também preenche: URL de 14 mil caracteres chegou inteira.
  - O Edge/Chrome no Windows **descarta em silêncio** `mailto:` acima de 2048 caracteres (limite do Chromium para
    protocolo externo): com corpo maior, o Outlook abre sem nada.
  - A janela do app (`--app`) fica aberta o dia todo e o GitHub Pages manda `max-age=600`: as correções publicadas não
    chegavam e o usuário seguia com o JS antigo (o print anterior mostrava modal/assunto antigos; a 1ª versão abria só
    com Para + assunto).
- **Correção**: `montarMailto` usa `mailto:` só se a URL couber em 2000 caracteres; senão vai pelo Outlook na web
  (limite 12 mil), sem cortar demandas (tira descrições e só depois corta, com aviso). Padrão: Outlook na web.
  `index.html` ganhou checagem de versão: ao focar a janela (no máx. 1x/min, e a cada 10 min) busca o `index.html`
  publicado com `no-store` e, se houver `arquivo?v=` novo não carregado, recarrega (nunca com modal aberto; 1 recarga
  por versão, sem laço).
- **Assunto**: `GECLI | Acompanhamento de Demandas Vencidas - X Pendências` (singular "1 Pendência"). Palavra "cobrança"
  removida de assunto, botão ("Acompanhar vencidas"), modal ("Acompanhamento de demandas vencidas") e dicas.
- **Corpo** (texto simples): "Prezados, / Espero que estejam bem." → contexto gerado com a quantidade real e a data da
  posição → blocos numerados por demanda (nº, título, ticket, descrição quando acrescenta, frente, prioridade, situação,
  prazo previsto e dias vencidos) → pedido de atualização do andamento e nova previsão de regularização → "Equipe GECLI".
  A assinatura do próprio Outlook é acrescentada por ele depois. Textos padrão versionados (`versaoTextos: 2` no
  `localStorage`): textos gravados pelas versões antigas são trocados uma vez pelos novos.
- **Demandas em linhas tabuladas** (18/12/2026, `?v=20261218d`): o link (web ou `mailto:`) **só aceita texto simples**.
  Testado com UI Automation: HTML (`<table>`) aparece com as tags literais nos dois caminhos e `bodyType=HTML` não abre
  rascunho. Por isso o corpo traz o cabeçalho `Nº | Demanda | Título | Frente | Prioridade | Situação | Prazo previsto |
  Atraso` e uma linha por demanda (ticket entre parênteses quando difere do nº). Depois vem a seção "Detalhamento"
  (descrição/última interação) só das demandas que têm o que acrescentar. Alinhar colunas com espaços não funciona,
  porque o Outlook usa fonte proporcional. A tabela colorida continua indo para a área de transferência. Validado no
  Outlook na web real com as 6 vencidas: corpo completo, do cabeçalho à última linha e "Equipe GECLI".
- **Texto revisado** (18/12/2026, `?v=20261218e`, `versaoTextos: 3`): o contexto passa a ser gerado com os dados reais
  (data, quantidade, maior atraso e quantas passam de 7 dias), seguido de "Segue a relação, da mais atrasada para a
  mais recente". A coluna Prioridade só aparece quando há prioridades diferentes. "Detalhamento" virou
  "Observações" (uma linha por demanda). O pedido final virou lista (andamento atual e nova previsão de conclusão). O
  encerramento é "A equipe GECLI agradece a colaboração e permanece à disposição.", sem "Atenciosamente", porque a
  assinatura do Outlook já fecha o e-mail. Validado no Outlook na web real.
- Histórico das rodadas anteriores abaixo (mantido).

## Cobrança por e-mail das demandas vencidas (18/12/2026)

- Botão **Cobrar** no cabeçalho (`#btnCobrarEmail`): **abre o Outlook (`mailto:`) já com destinatários, assunto e corpo
  preenchidos** (texto simples, uma linha por demanda + "Contexto:" quando cabe; `mailto:` não aceita tabela) e, em
  paralelo, copia a **tabela formatada** (HTML) para a área de transferência: para trocar o texto pela tabela, Ctrl+A no
  corpo e Ctrl+V. (1ª tentativa, só com a tabela copiada e corpo vazio, foi rejeitada: "não carregou os dados no e-mail".)
  Assunto fixo: "Demandas Vencidas - GECLI". **Descoberta (18/12/2026, print do usuário)**: o "novo Outlook" abre o `mailto:`
  com Para/assunto mas **ignora o corpo**; por isso o padrão passou a ser o link de compose do **Outlook na web**
  (`https://outlook.office.com/mail/deeplink/compose?to=&subject=&body=`, limite 6000 caracteres), com caixa "Abrir no
  Outlook na web" no modal (desmarcar = `mailto:`, limite 1900, para o Outlook clássico). Link web **não validado no Outlook
  real** (só a URL gerada). Tira o contexto antes de cortar demandas; se cortar, avisa e a tabela completa fica copiada.
  Destinatários e mensagens ficam salvos nas opções da cobrança (modal de `cobranca-email.js`; o botão de ajustes
  `#btnCobrarOpcoes` foi removido da barra em 18/12/2026 a pedido do usuário — o listener segue tolerante a ele não existir). Sem assinatura no texto
  (o Outlook já anexa a padrão do usuário) e a mensagem final só fala em "concluída" (sem "cancelada"). A tabela tem
  colunas Nº | Demanda (título, ticket, contexto = descrição quando difere do título) | Frente | Prioridade | Status |
  Vencimento | Atraso, com linhas alternadas. O modal (`cobranca-email.js` + `cobranca-email.css`, carregados
  depois de `app.js`) segue para ajustes e monta o e-mail com todas as demandas vencidas (mesma régua de "atrasada" do app:
  `obterStatusSLA() === 'vencido'` — em aberto, não pausada, vencimento antes de hoje; ordem do maior atraso para o menor).
- **Decisões do usuário**: só vencidas (sem "vence em 1/2 dias"); e-mails de quem cobrar **digitados à mão** em "Para" (não
  existe e-mail no cadastro; `responsavel` continua texto livre e vazio em 28 das 43 abertas); sem cópia (CC); saída pelo
  **Outlook**, sem servidor.
- E-mail: assunto, mensagem inicial/final editáveis, faixa-resumo (quantidade, maior atraso, >7 dias), tabela com Nº, título,
  ticket (link da Central), descrição (opcional, ligada), última interação (opcional, desligada), frente, prioridade,
  status, vencimento e atraso; HTML com estilos inline (compatível com Outlook). Filtro por frente (chips) e caixas para
  tirar demandas. "Para", mensagens e opções ficam em `localStorage` (`cockpit_cobranca_email_v1`; "Para" por frente).
- Saídas do modal: **somente Abrir no Outlook** (mesma lógica do clique direto: tabela copiada + link de compose/`mailto:`);
  as saídas **.eml** e **Copiar** foram removidas a pedido (uso só pelo Outlook). O app não envia
  nada e não altera demandas nem histórico.
- Validado em Edge headless com dados reais (6 vencidas; clique direto gera `mailto:` de ~1,7 mil caracteres com as 6, destinatários salvos e fallback de limite com 36 demandas): modal nos temas claro e escuro, chips por frente, desmarcar item,
  HTML na área de transferência, aviso com "Para" vazio, sem erro de console. **Não validado**: abertura real do
  link do Outlook na web e do `mailto:` no Outlook desktop/novo Outlook (confirmar na primeira vez).
- Banner "Visão Funcional" (`.ui-hero`) removido do Dashboard (18/12/2026, a pedido); CSS/JS do hero ficaram, inofensivos.
- Possível evolução (não pedida): lembrete automático diário (n8n) e vencimentos próximos; exigiria campo de e-mail do
  responsável na demanda.

## Sincronização entre navegador e app do Windows (17/12/2026)

- **Causa**: navegador e atalho (`--app`, mesmo perfil `Default`) compartilham o localStorage, mas cada janela mantinha as
  demandas em memória; uma janela desatualizada regravava por cima da outra e o aviso "alterações não enviadas" só sumia
  ao recarregar. Além disso, alteração feita sem sessão de login (token expirado em 16/12 12:21, edição às 14:48) ficava
  pendente sem ação óbvia para enviar.
- **Correção** (`app.js`, `supabase-config.js`): `vigiarOutrasJanelas()` — evento `storage` recarrega demandas e aviso na
  outra janela (adiado enquanto o modal de demanda está aberto ou salvando); `CockpitAuth` dispara `cockpit-auth` ao
  logar/deslogar (inclusive login feito noutra janela) e o app envia a pendência na hora; o aviso ganhou o botão
  "Entrar e enviar" (`entrarEEnviar()`) quando falta sessão.
- Não validado em navegador real com duas janelas e login real (exige senha).

## Lista de Demandas repaginada — 2ª rodada (15/12/2026)

- **Barra de tempo do prazo** (item 3): linha fina sob a etiqueta do prazo com a parte do intervalo abertura → vencimento
  que já passou (verde/âmbar/vermelho, igual à etiqueta; atrasada = 100%). Só em aberto com as duas datas; percentual no
  `title`.
- **Demanda parada** (item 5): em aberto (nem concluída nem pausada) e sem movimento há **14 dias ou mais**
  (`DIAS_DEMANDA_PARADA`). Movimento = registro no `historico` (exceto "Priorização:", que é só reordenar) ou nota
  criada/editada; sem nenhum, vale a abertura. Aviso "parada há N dias" sob o título e chip "N paradas" no cabeçalho do
  grupo ("sem alertas" só sem atrasadas, críticas/alta e paradas). Helpers `infoDemandaParada` e `templateDemandaParada`.
  Obs.: o histórico só existe desde a aba Planner; demandas antigas sem registro contam a partir da última nota/abertura.
- **Controles no hover** (item 6): copiar e ▲/▼ (classe `.dm-acao`) ficam invisíveis até passar o mouse ou focar a linha
  (`:focus-within`, acessível por teclado); o número da priorização continua sempre visível. Em tela sem hover ficam visíveis.
- Validado com dados reais: 1366 claro e 1920 escuro, sem erro de console, sem rolagem horizontal, 40 barras, 8 paradas,
  controles com opacidade 0 → 1 no hover. Altura média da linha 64 → ~70px (barra + aviso de parada).

## Lista de Demandas repaginada — 1ª rodada (15/12/2026)

- Itens 1, 2, 4 e 7 da proposta aprovada pelo usuário; estilo em `lista-demandas.css` (carregado por último, forma igual
  nos dois temas, escuro só clareia o texto das etiquetas suaves). Helpers em `app.js`: `templatePrazoDemanda`,
  `templateTipoDemanda`, `CORES_PRIORIDADE` e `templateBadgePrioridade` (este vale também no Kanban e na Timeline).
- **Colunas (9)**: copiar, ID, Título, Priorização, Categoria, Status, Prioridade, Progresso, Prazo. Saiu a coluna Frente
  (repetia o cabeçalho do grupo); Abertura + Vencimento viraram **Prazo** (ordena pelo vencimento; a ordenação por abertura
  deixou de existir na tela). `colspan` 11 → 9; `nth-child` do `style.css` remapeado.
- **Título** em no máximo 2 linhas (texto completo no `title`); demais colunas `width: 1%` + `nowrap` e status em caixa
  normal, então o título absorve a sobra (1366px: 180 → 302px; 1920px: quase sempre 1 linha). Sem o placeholder de 28px
  na Priorização (o ✓ só aparece nas concluídas).
- **Prazo inteligente**: etiqueta "vence em N dias" (verde ≥ 3), "vence hoje/amanhã/em 2 dias" (âmbar — mesma régua do
  filtro "Vencendo"), "atrasada N dias" (vermelho cheio); "pausada", "sem prazo", "concluída". Embaixo, data curta (ano só
  se diferente do atual) + "aberta há N dias"; datas completas no `title`. Datas lidas como dia local (sem desvio de UTC).
- **Prioridade**: crítica vermelho e alta laranja-escuro `#c2410c` (fundo cheio, texto branco com contraste ≥ 4,5),
  média amarelo e baixa verde (fundo suave). **Categoria** neutra com ícone.
- **Cabeçalho do grupo**: chips de atrasadas e críticas/alta (mesma régua dos cards por frente) ou "sem alertas" e barra
  fina em aberto / em teste / concluídas com legenda.
- Validado em Edge headless com dados reais (83 demandas): 1366 e 1440 claro, 1920 escuro, sem erro de console e sem
  rolagem horizontal. 2ª rodada (itens 3, 5 e 6) entregue no mesmo dia — ver seção acima.

## Cards por frente com contexto (mini tendência, situação, alertas) (15/12/2026)

- Os 4 cards fixos do `index.html` (C4C/ESG/MKT/SAP, cores antigas, sem Dev Interno/Outro) viraram `#cardsTipoGrid`
  vazio, montado por `cards-frente.js` (`CockpitApp.prototype.renderizarCardsFrente`, chamado em `atualizarDashboard` no
  lugar dos ids `totalIncidentes/prog*/perc*`, que deixaram de existir). Um card por frente com demandas, na cor de
  `corDaFrente`, ordem C4C, SAP, ESG, Dev Interno, MKT, Outro; uma linha só em 1366px (6 × ~200px). Estilo em
  `cards-frente.css` (forma igual nos dois temas).
- Conteúdo: total + % do total; **mini tendência de 8 semanas** (em aberto no fim de cada semana, SVG que se desenha, ponto
  final pulsando); variação na semana (▲ âmbar = em aberto cresceu, ▼ verde = caiu); barra em aberto/em teste/concluídas
  + legenda; alertas (atrasadas, críticas/alta) ou "sem alertas"; fio de luz no topo que varre no hover.
- **Cuidado com dado ausente**: 32 das 40 concluídas não têm Data Conclusão nem mudança de status no histórico;
  `metricasDemanda` usa "hoje" nesse caso → elas pareciam abertas em todas as semanas e geravam quedas falsas (▼12/▼20).
  Agora ficam FORA da série (`conclusaoConhecida`), seguem no total/barra, e a dica do gráfico diz quantas ficaram de fora.
  Sugestão pendente: gravar Data Conclusão automaticamente ao mudar para "Concluído".
- Barra do tema escuro ganhou o mesmo desfoque do claro (texto do conteúdo aparecia "fantasma" atrás dela).
- Validado com dados reais nos dois temas (soma dos cards = 83 = total; sem sobreposição de rótulo e linha).

## Temas com a mesma forma: só as cores mudam (15/12/2026)

- Pedido do usuário: "o que muda é o tema apenas, não dados e tamanho". `ios-claro.css` foi reorganizado em
  A) FORMA sem prefixo de tema (barra flutuante que encolhe, `--ios-topo`, cabeçalho, botões/seletor/abas em pílula, logo
  40px, toast em pílula no topo, menus em mola, "afundar" ao clicar), B) COR do claro e C) COR do escuro (paleta "painel de
  palco" de `tema-escuro.css`: barra marinho com fio turquesa, cápsula e pastilha turquesa). `ios-claro.js` mede/compacta
  nos dois temas (luz do cursor continua só no claro).
- `tema-escuro.css` (sessão concorrente): removidos caixa alta/fonte/espaçamento das abas, títulos h3, KPIs do hero,
  `card-title`, `th`; raios próprios (hero, KPIs, cards, filtros, grupo da tabela); borda de 1px do hero virou contorno
  interno. Ganhou "REGRA 2" no cabeçalho do arquivo. **Ao mexer no escuro: só cor.**
- Verificado no navegador medindo 19 elementos nos dois temas (largura, altura, fonte, raio, caixa, espaçamento): 18
  idênticos; só a largura do logo difere (imagens diferentes, mesma altura 40px).

## App de desktop no Windows + gráficos com fonte menor e cores vibrantes (15/12/2026)

- **App instalável**: `manifest.webmanifest` (nome "Minhas Atividades — GECLI Funcional", `display: standalone`, cor
  `#0a6fb5`) + ícones em `icons/` (192, 512, maskable 512, apple-touch 180 e `minhas-atividades.ico` 16–256), gerados por
  `icons/gerar_icones.py` (Pillow: degradê marinho→azul→ciano, reflexo de vidro, raio âmbar do favicon). Ligados no `<head>`.
- **Atalhos do Windows**: `desktop/criar-atalho.ps1` cria "Minhas Atividades.lnk" na Área de Trabalho e no Menu Iniciar →
  `msedge.exe --app=https://douglassistemas2010.github.io/cvale/ --profile-directory=Default` com o `.ico` do projeto
  (janela própria, sem barra de endereço; mesmo perfil do Edge = mesma cópia local e sessão). Endereço escolhido porque é
  onde o Edge desta máquina guarda `demandas_v2` (o do GHE só tem tema/planner). Já executado nesta máquina (15/12).
  Para ícone próprio também na barra de tarefas: Edge → "…" → Aplicativos → "Instalar este site como aplicativo".
- **Gráficos** (`graficos.js`): fontes ~12% menores e pesos mais leves (500/600/700); `corVibrante(hex, claro)` substitui
  `corVivaClaro` e vale nos DOIS temas (saturação ×1,3+0,1; luminosidade 32–52% no claro, 45–62% no escuro). Obs.: essa
  mudança entrou no commit 480b268 da sessão concorrente do modo escuro (edição simultânea no mesmo arquivo).

## Modo escuro novo "painel de palco" (15/12/2026)

- Referência: telão da 19ª Convenção C.Vale. Marinho quase preto e liso, painéis planos com borda de 1px, acento único
  turquesa (`#2dd4bf`/`#5eead4`), pêssego (`#f6b48f`) só no número principal (Total e "Em aberto"), rótulos em caixa
  alta espaçada, abas em caixa alta com sublinhado turquesa (o `.tab-slider` vira sublinhado).
- **Só o escuro mudou**: tudo em `tema-escuro.css` (carregado por último, regras sob `body.theme-dark`) + bloco
  `THEMES.dark` do `app.js` + valores do lado escuro dos ternários de `graficos.js`. O claro foi comparado pixel a pixel
  antes/depois nas 6 abas: idêntico. Reverter = tirar o `<link>` de `tema-escuro.css` (os blocos escuros antigos de
  style/ui-moderno/vidro-ios/refino-ui continuam lá, só sobrescritos).
- Grupos da tela Demandas: barra vertical à esquerda na cor da frente (seletor `tr.group-header[data-frente=...]`).
- Pegadinha: a guarda de contraste (`contraste.js`) mede o gradiente azul de tamanho 0 da aba ativa; no escuro ele foi
  trocado por um gradiente escuro, senão a guarda escurecia o texto turquesa.
- Números dos cards são texto em gradiente (`--primary`→`--info`): no escuro, turquesa; o Total usa pêssego sólido.
- Mantido: o app continua abrindo sempre no claro (escuro vale só na sessão).
- Pendência anterior (não causada por esta mudança): no celular (~400px) as abas ficam cortadas em 40px no tema escuro.

## Cards de status do Dashboard numa linha só (15/12/2026)

- `#cardsStatusGrid` (refino-ui.css): `grid-auto-flow: column` + `grid-auto-columns: minmax(0,1fr)` — todos os status numa
  linha, qualquer quantidade. O card é container (`container-type: inline-size`): título, número, ícone e subtítulo encolhem
  em `cqi`; título nunca parte palavra (fonte encolhe); abaixo de 112px de card o ícone some. Telas < 900px: a linha rola na
  horizontal (mín. 120px/card, scroll-snap). Validado com dados reais: 1366px (10 cards de 118px, sem ícone, sem transbordo)
  e 1920px (com ícones).

## Tema claro estilo iOS + gráficos com cores vivas (15/12/2026)

- Novos `ios-claro.css` (visual, só `body.theme-light`) e `ios-claro.js` (estrutura/comportamento), carregados por último.
  `ios-claro.js` cria `.ios-barra` (cabeçalho + `#avisoSync` + abas) e `.ios-seg` (botões de aba); no tema escuro os dois
  são `display: contents` — **o tema escuro não muda** (conferido em tela).
- **Barra de vidro flutuante**: absoluta sobre `.content-area` (z-index 120: acima do conteúdo, abaixo do painel da
  Timeline 199, drawer do Planner 890 e modais 1000); o conteúdo passa desfocado por baixo. `--ios-topo` = altura da barra
  ABERTA (só cresce, salvo reinício: resize, tema, aviso de sync) e vira `padding-top` da área rolável — a barra encolher
  (`body.ios-compacto`, liga >48px / desliga <16px de rolagem) não faz o conteúdo pular. Cabeçalho claro com botões em pílula.
- **Papel de parede fixo** (`body.theme-light::before`, deriva lenta de 40s) no lugar das manchas que rolavam com o conteúdo.
- **Abas segmented control**: cápsula cinza + `.tab-slider` branco; o fundo-fantasma da aba ativa virou branco para a guarda
  de contraste manter o texto escuro. **Luz que segue o cursor** nos cartões via `--mx/--my` (só `style`, nunca classe — a
  guarda de contraste observa classes). Toque com leve "afundar". Menus com abertura em mola; **toast em pílula no topo**.
- Sem desfoque em `.btn`, `.badge`, `.frente-badge` e `.kanban-card` no claro (CPU). `prefers-reduced-transparency` →
  superfícies sólidas; `prefers-reduced-motion` → sem animação.
- `app.js atualizarBotoesTema`: no tema claro não pinta mais os ícones de tema de branco inline (sumiam na pastilha branca).
- **Gráficos (pedido do usuário: "mais vivos, com contraste no claro")**: `corVivaClaro()` em `graficos.js` — no tema claro
  sobe a saturação e limita a luminosidade a ≤ 50% (amarelo, azul-céu, verde-água deixam de ficar lavados); mantém o matiz.
  Reflexo branco das barras/rosca reduzido no claro. Aplicado em barras, roscas e linha do tempo.
- Testado no app com dados reais em 1440×900 (barra, compactação, abas, cores, tema escuro). Não testado: celular real.

## Relatório HTML v2: integridade, lista por frente, vidro e animações (15/12/2026)

- **Integridade (nunca faltar demanda)**: o arquivo sempre levou todas as demandas do app (`this.demandas`, 1:1), mas a
  lista escondia as concluídas por padrão. Agora: (1) "Mostrar concluídas" vem LIGADO; (2) `montarPayload` lança erro se
  `lista.length !== demandas.length` (nada é gerado); (3) payload `versao: 2` com `totalOrigem`; (4) a capa mostra a
  **Conferência** sistema × relatório × soma das frentes (verde se bate, vermelho se não); (5) após cada render a lista
  confere linhas desenhadas × filtradas (`#avisoLista`). Validado com dados reais: 83 = 83 (C4C 33, SAP 37, ESG 4, Dev 5,
  MKT 2, Outro 2).
- **Lista**: só por frente (sem subgrupo de categoria) — melhorias, incidentes etc. juntos, ordenados por **data de
  abertura** (padrão mais antigas primeiro; botão alterna; sem data vão ao fim). Nova coluna Abertura; categoria virou
  etiqueta colorida sob o título. Cada frente recolhe/expande no cabeçalho (animação `grid-template-rows`) e há
  "Recolher/Expandir frentes"; impressão abre tudo.
- **Visual**: minimalista em vidro (iOS): fundo com aurora animada, cartões `backdrop-filter`, Manrope + Instrument Serif,
  capa escura com luz animada e título com brilho, entrada em cascata (desfoque → nítido), números contando, roscas que
  se desenham (frente e categoria), barras que crescem, dica flutuante em vidro, hover realça fatia/legenda/linha/card.
  Respeita `prefers-reduced-motion`. A animação de entrada usa `animation ... backwards` (não transição) para o hover
  não herdar o atraso.
- **Marca**: "GECLI · Minhas Atividades" → **"GECLI - Funcional"** + nome do responsável (do cabeçalho do app; padrão
  "Douglas Araújo Gomes").

## Análises Visuais compactas — 6 gráficos numa tela (15/12/2026)

- `graficos.js`: `alturaAlvo()` = (altura da janela − ~200px de cabeçalho) ÷ 2 − ~75px, limitado a 190–320px. Todos os
  gráficos usam essa altura (768px de janela → ~210px; 1080p → ~300px). Barras: linhas de ~18px, só passam do alvo com
  muitos status (máx. 420px), fontes com piso legível (10,5/11px). Rosca: legenda sempre ao lado a partir de 330px de
  largura (antes 470px — em 3 colunas ela ia para baixo e o card passava de 600px), raio limitado pela altura-alvo e
  legenda compacta. Linha do tempo: altura-alvo.
- `refino-ui.css`: gap do bento 1rem, padding menor e título com altura fixa (subtítulo em linha própria) para os
  gráficos começarem alinhados. Validado com dados reais em 1366×768 e 1920×1000 (6 cards visíveis, todos com 280px
  em 768px).
- `index.html`: versões (`?v=20261215`) de style.css, refino-ui.css, app.js, relatorio-html.js e graficos.js atualizadas
  para o navegador não usar cópia antiga (style.css não tinha versão).

## Cores das frentes e badge de frente sólido (15/12/2026)

- `CORES_FRENTE` (`app.js`) definido pelo usuário: C4C azul-céu `#38bdf8`, SAP azul forte `#1d4ed8`, MKT amarelo
  `#facc15`, Dev Interno laranja `#f97316`, ESG verde `#15803d`, Outro cinza `#6b7280`. Mesmas cores em `COR_FRENTE`
  do relatório HTML. As variáveis `--frente-c4c-branco`/`--frente-outro-branco` (`style.css`) deixaram de ser usadas.
- `.frente-badge` (`style.css`) agora é sólido como o de status: fundo `--fc` e texto `--ft` (de `textoSobreCor`).

## Relatório HTML: margens laterais fluidas (15/12/2026)

- `.wrap` em `relatorio-html.js`: largura máxima 1280px → 1560px e margem lateral fixa de 24px → `clamp(16px, 3.2vw, 56px)`
  (variável `--gutter`). Em 1920px acabou a faixa vazia dos lados; em notebook (1366px) a margem passou a ~44px.
  Validado em screenshot com dados fictícios em 1366px, 1920px e celular (sem rolagem horizontal).

## Novo status "Ajuste Backlog" (15/12/2026)

- Incluído em `STATUS` (`app.js`), cor índigo `#6366f1`, ícone `list-restart` (cards) e 📋 (Excel), filtro de status e
  select do formulário (`index.html`). Conta no grupo "em andamento" da Reunião Semanal (`STATUS_GRUPO_ANDAMENTO`).
- Planner: sem mapeamento próprio, cai na coluna "A fazer" (padrão de `bucketDoStatus`). Relatório HTML e gráficos
  herdam `STATUS`/`CORES_STATUS` automaticamente.
- **Badge de status sólido** (mesmo dia): o estilo "vidro" (fundo translúcido + texto na própria cor) deixava
  ciano/azul/índigo indistinguíveis. Agora `.badge-status-glass` (`style.css`) usa fundo na cor cheia e texto com
  contraste calculado (`textoSobreCor` em `app.js`: branco se ≥ 4,5:1, senão grafite). Paleta `CORES_STATUS`
  refeita com matizes separados (Pendente amarelo vivo com texto escuro, Ajuste Backlog roxo `#7e22ce`, Análise
  Inicial ciano-petróleo, Andamento azul royal, Orçamentação marrom, Deploy verde-oliva etc.). Relatório HTML
  ganhou o mesmo selo sólido (`.pill-st` em `relatorio-html.js`). Validado em screenshot (tema claro e escuro).

## Dados divergentes entre rede C.Vale e casa — sincronização com pendências (07/12/2026)

- **Incidente**: em 07/12 o app mostrou 93 demandas (68 ativas) contra 82 (45 ativas) de 04/12. Na rede da
  C.Vale o Supabase não responde (`*.supabase.co` e/ou `cdn.jsdelivr.net`); a gravação falhava **em silêncio** e
  as alterações de 26/11 a 04/12 ficaram só no localStorage do Edge. Em casa (VPN com saída direta pelo Wi-Fi) o
  servidor respondeu com a versão antiga, que vencia a mescla; o app ainda trouxe de volta 11 demandas excluídas
  (vindas da cópia local) e **regravou tudo automaticamente na abertura**. Perdidos: 31 demandas alteradas
  (12 concluídas reabertas) e ~102 registros de histórico/notas de 26/11 a 30/11.
- **Correção** (`app.js`, `supabase-config.js`): estado `demandas_sync` no localStorage (`pendente`, `base` =
  `atualizado_em` da última sincronização, `alteradoEm`). Regras em `aplicarRetornoServidor()`:
  servidor fora → cópia local + faixa de aviso (`#avisoSync`); sem pendência → servidor vale inteiro (nada
  "ressuscita" do cache); pendência e servidor intacto → cópia local vale e é enviada; pendência e servidor
  alterado → popup de conflito (a versão descartada vai para o histórico de backups). A abertura **não regrava
  mais** sem pendência. Falha de gravação logado agora avisa e marca pendência; reenvio automático em `online`,
  ao voltar para a aba e a cada 2 min ("Tentar agora" na faixa). `supabase-config.js` não quebra mais se a CDN
  não carregar (cliente `null` → tratado como servidor fora).
- **Restauração**: Ctrl+Alt+B (modo edição) escolhe um `.json` de backup, mostra prévia, baixa a versão atual e
  grava. Backup de 04/12 (82 demandas) extraído do localStorage do Edge.
- Validado em Edge headless: abertura normal, Supabase bloqueado, CDN bloqueada, pendência com servidor
  intacto e conflito. Não validado: gravação real (exige login) e o teste dentro da rede C.Vale.
- **Pendente**: pedir ao TI liberação de `chnebivdbwabitgvmkat.supabase.co` e `cdn.jsdelivr.net` na rede C.Vale;
  sem isso, no escritório o app funciona só com a cópia local e sincroniza quando abrir fora.

## Relatório HTML compartilhável, correções de data e migração removida (02/12/2026)

- **Botão "Relatório HTML"** (`#btnExportHtml`, ao lado de Exportar): `exportarRelatorioHtml()` em `app.js` chama
  `RelatorioHtml.gerar()` (`relatorio-html.js`, carregado depois do `app.js`) e baixa `panorama_demandas_AAAA-MM-DD.html`.
  Arquivo único (~100 KB): CSS, JS, ícones SVG, gráficos e os dados (JSON escapado) ficam dentro dele; abre offline e sem
  login. O histórico de auditoria NÃO entra (deixa leve); notas/interações entram. A fonte Plus Jakarta Sans vem do
  Google Fonts só se houver internet (offline cai na Segoe UI).
- **Conteúdo**: KPIs (total, em aberto, em teste, atrasadas, críticas/alta, concluídas), gráficos (rosca por frente,
  status, categoria, prazo + prioridade), resumo por frente (card clicável filtra a lista) e **lista de demandas por
  frente → categoria** em linhas expansíveis. Filtros: busca sem acento, chips de frente/categoria, "Mostrar
  concluídas", expandir tudo, imprimir/PDF. Cada linha tem o nº e o botão **Central** que abrem o chamado em
  `suporte.cvale.com.br` (mesma regra de `urlCentralServicos`; sem nº válido mostra "sem chamado").
- **Datas no cabeçalho**: "Dados atualizados em" (`atualizado_em` do Supabase, lido em `SupabaseRepo.buscar()` e
  guardado em `dadosAtualizadoEm`; sem ele usa o registro mais recente do histórico/notas e rotula "Último registro em"),
  "Relatório gerado em" e a data de referência dos prazos (fotografia: não muda conforme o dia em que for aberto).
- **Visual**: segue o padrão oficial das apresentações C.Vale (capa navy com cards de vidro, kicker ciano, painéis
  arredondados, paleta navy/azul/ciano/dourado, Plus Jakarta Sans). Uso previsto só em desktop; o CSS tem ajustes
  para tela estreita, mas não foram validados.
- **Bug crítico removido**: `ajustarVencimentosAtrasados()` (migração pontual de 28/08/2026) rodava a cada login e
  regravava o vencimento de toda demanda atrasada para 21–25/09/2026, destruindo prazos reais. Foi removida. **Conferir
  no Supabase** se há vencimentos concentrados entre 21 e 25/09/2026 (não deu para verificar: Supabase inacessível
  do ambiente de desenvolvimento).
- **Data local**: novo helper `dataLocalISO()` substitui `toISOString().split('T')[0]` (UTC: depois das 21h a data virava
  o dia seguinte) em `Demanda.hoje()`, nome do Excel, data de abertura padrão e linha HOJE da Timeline.
- Ícones `lock`, `unlock` e `share` adicionados ao `ICONS`.
- **Não validado**: dados reais (teste feito com 6 demandas do localStorage), exportação Excel (depende da CDN).
- **Pendências sugeridas**: `CockpitAuth` usa `prompt`/`alert` nativos (contraria a regra de mensagens próprias);
  status padrão 'Novo' fora de `STATUS`; código morto (`concluirDemanda`, `reabrirDemanda`, `mudarStatusDemanda`,
  `atualizarProgresso`).

## Busca de demandas, abas do menu e rolagem horizontal (27/11/2026)

- **Busca** (`demandaCorrespondeBusca` em `app.js`, usada pelo filtro de Demandas e pelo da Timeline): cada
  palavra/número digitado (em qualquer ordem) precisa aparecer em algum campo — nº, Nº do ticket, Nº da CSS,
  título, descrição, frente, tipo, status, prioridade, solicitante, responsável, sistema e notas. Ignora acento
  e pontuação ("INC-1525930" = "1525930"). O Planner tem busca própria (não alterada). Campo de busca com
  Plus Jakarta Sans (`refino-ui.css`).
- **Abas do menu**: indicador deslizante (`.tab-slider`, criado em `refino-ui.js`) + ícone que "pula" + brilho
  + conteúdo da aba entra com fade/subida. A aba ativa mantém um `background-image` de tamanho 0 só para a
  guarda de contraste (`contraste.js`) enxergar fundo escuro e manter o texto branco.
- **Armadilha**: `classList.add` de classe que já existe AINDA gera registro de mutação — dentro de um
  `MutationObserver` que observa `class`, sempre guarde com `contains` (senão laço infinito e página travada).
- **Rolagem horizontal**: o marco de vencimento da Timeline passava ~4px da borda e criava barra horizontal
  (`.timeline-gantt { overflow-x: hidden }`); colunas do Planner de 272→232px (5 colunas cabem em 1366px).

## Performance — lentidão da página (27/11/2026)

Medido no navegador (60 demandas, ~5400 elementos no DOM): Dashboard parado rodava a ~1 fps.
- `graficos.js`: o loop `quadro()` lia `offsetParent`/`clientWidth`/`getComputedStyle` a cada quadro e `dimensionar()` regravava `style` toda vez → reflow forçado (1,7 s em 3 s). Agora: largura em cache (invalidada pelo `ResizeObserver`), `style` só é gravado se mudou, visibilidade via `IntersectionObserver` (`g.naTela`, com fallback a `offsetParent` até o 1º aviso). Resultado: ~33 fps.
- `contraste.js`: a passada caiu de 100–465 ms para ~20 ms (opacidade acumulada memoizada por passada, `TreeWalker` que poda subárvores `display:none`, atraso do debounce 80→150 ms).
- Não mexer: `ui-moderno.js` (observer leve, só enfileira varredura por rAF).

## Link do chamado na Central de Serviços (27/11/2026)

Sem API da Central (Freshservice) — só URL de acesso: `https://suporte.cvale.com.br/a/tickets/<nº>?current_tab=details`.
Ícone "abrir em nova aba" ao lado do número na tabela de Demandas e ao lado do campo "ID do chamado" no
modal (`urlCentralServicos`/`htmlLinkCentral` em `app.js`; estilo `.link-central` em `refino-ui.css`).
Só gera link para números de 5 a 9 dígitos (aceita `INC-`/`#`); números SAP/GECLI de 10 dígitos (8000…) não geram.
**Campos novos no modal (27/11/2026):** "Nº do ticket" (`numeroTicket`, com o ícone de
link) e "Nº da CSS" (`numeroCss`), na **primeira linha** do modal (Ticket | CSS | Categoria | Frente).
O campo "ID do chamado" saiu do modal: demanda **nova** usa o nº do ticket (ou o da CSS) como `numero`
(identidade); demanda **existente** mantém o `numero` original (não renomeia). Número repetido em demanda
nova é recusado com aviso. O link usa `numeroTicket` e, se vazio, o `numero` original. Na tabela, ticket e CSS
aparecem em linha pequena sob o número (só quando diferentes dele). Entram no
histórico de auditoria e no Excel (colunas "Nº Ticket" e "Nº CSS", antes de "Ordem Kanban").
**Status do ticket não é trazido automaticamente**: a página é cross-origin e exige login SSO (CORS bloqueia
leitura pelo navegador); só seria possível com API/chave do Freshservice no backend.

**Recuperação e importação (27/11/2026):** o botão "Importar" só aparece no modo edição (login; toggle em
`supabase-config.js`). A importação lê a 1ª aba do Excel por **nome de coluna** (ignora colunas desconhecidas),
por isso a ordem das colunas do export não afeta a importação.

## Exportar Excel e insights no modal da demanda (27/11/2026)

- **Export** (`exportarDemandas` em `app.js`): Nº Ticket e Nº CSS logo após o Título; colunas novas (link do
  ticket, dias em aberto, nº de interações, última interação, mudanças de status); abas extras "Interações" (notas)
  e "Histórico de alterações" (`historico`). `CAMPOS_DEMANDA` reordenado. O ExcelJS vem de CDN: a geração do
  arquivo não foi validada no agente (sem acesso à CDN); validado só por `node --check`.
- **Insights** (`atualizarInsightsModal`, `metricasDemanda` em `app.js`; CSS `.ins-*` no fim de `refino-ui.css`):
  na coluna esquerda do modal, abaixo de Abertura/Vencimento/Progresso — 4 KPIs (em aberto há / faltam ou
  atraso / interações / mudanças de status) e linha do tempo compacta (abertura, hoje, prazo, notas, mudanças de
  status). Atualiza ao alterar datas/status e ao gravar notas. Em janela baixa (≤790px de altura) a linha do
  tempo some; ≤660px some tudo (o modal não rola).

## Refino de UI, Insights/Reunião com panorama e status "Realizar Deploy" (26/11/2026)

Novos arquivos (carregados por último): `refino-ui.css`, `refino-ui.js`, `LOGO_padrao.png`.

- **Insights e Reunião Semanal**: painel de panorama (KPIs, gráfico "Frente de atuação", fluxo semanal,
  leitura automática, contexto/data) montado por `refino-ui.js`; Dashboard ganhou `canvas#chartFrente`
  (rosca de demandas abertas por frente, `desenharGraficoFrente` em `graficos.js`).
- **Toast de sucesso** novo (verde, elegante, `mostrarToast` em `app.js`, classes `.toast--*`).
- **Logo padrão C.Vale** colorida no tema claro (`LOGO_padrao.png`); tema escuro mantém a logo branca.
- Botões "Somente leitura" e "Importar" apenas **ocultos** (`oculto-ui`); login continua por Ctrl+Alt+L.
- **Renumeração de prioridade** ao priorizar, adicionar e concluir demandas.
- **Modal de demanda sem barra de rolagem**: campos escalam pela altura da tela (`--campo-h`, 38–54px),
  empilha abaixo de 1100px; histórico de interações mais largo (modal 1320px); campo ID do chamado
  com a mesma altura dos demais.
- **Progresso**: botão "▾" abre opções 0/25/50/75/100 ou digitação manual (`instalarPresetsProgresso`).
- **Novo status "Realizar Deploy"** (grupo de teste; bucket `teste` no Planner; cor #14b8a6).
- **Timeline**: percentual em pílula de alto contraste ao lado da barra (antes ilegível dentro da barra),
  separadores/zebra entre linhas, rótulo rico (nº, título com quebra, trecho da descrição, status, datas,
  prazo). **Tabela de Demandas**: separação elegante por linha, faixa lateral na cor do status, título
  com quebra de linha.
- Não testado: persistência no Supabase (app estava somente leitura no teste) e o tema escuro completo.

## Glass iOS, histórico de notas, modal grande, Reunião e Timeline (26/11/2026)

- **Glass iOS** em todas as abas: `vidro-ios.css` (cards, tabelas — linhas viram "tiras" de vidro —, kanban,
  filtros, Reunião, Insights, Planner, abas e modal). Vidro precisa de fundo colorido: há manchas
  (`::before` de `.tab-content`). Tema claro e escuro via variáveis `--vi-*`.
- **Observações viraram histórico de interações** (`notas.js` + `notas.css`): cada nota tem autor, data e
  hora, edição ("editado") e exclusão (confirmação inline); sempre há um cartão novo no topo para preencher
  e gravar (Ctrl+Enter). Modelo `Demanda.notas = [{id, autor, em, editadoEm, texto, legado}]`. O campo
  `observacoes` continua existindo como **texto derivado** das notas (Excel/exportação). O texto antigo é
  migrado como nota "Registro anterior" (sem data). Na demanda existente cada ação grava na hora
  (`aplicarNotasDemanda`, entra no histórico de auditoria como tipo `nota`); na demanda nova as notas ficam
  numa cópia de trabalho até Salvar. Texto digitado e não gravado vira nota ao salvar. Importação Excel: a
  observação só vira nota nova ("Importação Excel") se for diferente do texto já existente. Autor: o que
  estiver no campo "Por" (lembrado em `localStorage` `cockpit_autor_notas`); padrão = e-mail logado ou o
  nome do cabeçalho. A gaveta do Planner usa o mesmo componente.
- **Modal da demanda** maior (até 1180px, 2 colunas: campos à esquerda, histórico à direita); rótulo
  "ID do chamado". Salvar pelo modal agora também preenche/limpa `dataConclusao` conforme o status.
- **Reunião Semanal minimalista**: período em pílulas + botão "Filtros (n)" que abre o painel com os
  demais filtros; filtros ativos viram chips removíveis. "Pontos para a Reunião" agora é automático:
  coluna **Em teste / validação** (estado atual das demandas em `STATUS_GRUPO_TESTE`, independente do
  período), coluna **Concluídas no período** (marcadas como feitas, verde) e coluna **Anotações** (manuais,
  `localStorage` `cockpit_pontos_reuniao`).
- **Timeline** (`timeline-moderna.css`): linha HOJE em verde pulsando; ao abrir a aba as barras crescem da
  esquerda e a linha desce (classe `.anim`, só na abertura, via `_timelineAnimar`); barras em pílula, marcos
  discretos, `prefers-reduced-motion` respeitado.
- Validado no navegador (tema claro/escuro) com dados de teste. Não testado: gravação no Supabase (exige
  login) e rolagem do modal em telas pequenas.

## Exportação Excel formatada (24/11/2026)

`exportarDemandas()` em `app.js` agora usa **ExcelJS** (CDN no `index.html`; o SheetJS gratuito não
grava estilos). Aba "Demandas" (cabeçalho na linha 1, compatível com a importação): ícones + cores em
Tipo/Status/Prioridade, datas dd/mm/aaaa, barra de progresso, filtro, painel congelado, zebra e coluna
extra "Situação do prazo" (ignorada na importação). Aba "Resumo" com indicadores e contagens. A
importação continua com SheetJS e remove o emoji inicial de Tipo/Status/Prioridade.

**Ordem padrão do Excel (24/11/2026):** origem na ordem C4C, SD, ESG, Dev Interno, MKT (origens
desconhecidas depois, em ordem alfabética); dentro de cada origem, Concluídas por último e as demais
por "Ordem" crescente (vazia = fim). A lista em tela não muda — só a exportação usa a cópia ordenada.

## Gráficos do Dashboard — fontes dinâmicas (24/11/2026)

`graficos.js` calcula tamanhos de fonte a partir da largura/altura do canvas (maiores e com diferença por
card), sem truncar rótulos. Validado no navegador (cards Status, Tipo, SLA, Prioridades).

## Planner redesenhado — glass minimalista e edição completa (24/11/2026)

- Visual: superfícies glass espelhadas (`planner.css`), cor só nos sinalizadores de prazo
  (`.pl-sinal-atrasado|hoje|breve|em-dia|fim|sem`, com ícone Lucide) e nos ícones de prioridade
  Crítica/Alta. KPIs enxutos com ícone; dados principais (título, prazo, progresso) em destaque.
- Sinal de prazo: `sinalPrazo()`/`htmlSinalPrazo()` em `planner.js` (Atrasada Nd, Vence hoje, Vence em Nd,
  Em dia, Concluída, Sem prazo).
- Ao clicar num card de demanda abre o painel lateral com os mesmos campos da edição da tabela: Título,
  Número, Categoria, Frente (origem), Priorização (ordem), Status, Prioridade, Abertura, Vencimento,
  Progresso e Observações. `aplicarEdicaoDemanda()` grava na demanda original, e Dashboard, tabela,
  Timeline e Reunião refletem a mudança; cada alteração entra no histórico (`registrarMudancasHistorico`).
  Número duplicado é recusado com aviso; Título vazio é revertido; Status "Concluído" leva o progresso a 100%.
- Validado no navegador (tema claro e escuro) com dados de teste; gravação no Supabase não foi testada
  (exige login).

## Sessão de 03/08/2026

**1. Comparação Demandas Gecli.xlsx × dados do Cockpit (só entendimento, sem aplicar ainda)**
Comparei `C:\CVale_Desenv\Demandas Gecli.xlsx` (45 linhas) com o Supabase ao vivo (54 demandas,
atualizado pela última vez em 10/07/2026). Achados que ficaram em aberto:
- 13 números só na planilha (candidatos a criar no Cockpit)
- 22 números só no Cockpit (não estão na planilha)
- 2 casos de renumeração provável: mesma demanda, número antigo (SAP) no Cockpit vs número novo
  (Central de Serviços/GECLI, formato `8000xxxxxx`) na planilha — **8000076228 ↔ 1319742** e
  **8000076229 ↔ 1305004**. Precisa confirmar com o usuário antes de tratar como item novo.
- 7 demandas em ambos com status/observação divergente (planilha mais atualizada em alguns casos)
- Planilha tem 2 campos que o Cockpit não guarda hoje: "Priorização" (ranking manual 1–13 ou
  "Projeto", preenchido em 17 linhas) e "Data Prevista entrega" (2 linhas).
- **Import/sincronização ainda não foi implementada** — ficou só o diagnóstico, aguardando decisão
  do usuário sobre os pontos acima.

**2. Melhorias aplicadas no `index.html` (commit `1c6a4df`, já no GitHub)**
- Tabela de Demandas agrupa por frente (C4C, SAP, ESG, MKT, Dev Interno...) com as linhas
  encolhidas por padrão — clicar no cabeçalho do grupo expande/recolhe. Estado persistido em
  `localStorage` (`cockpit_frentes_expandidas`).
- Flag "Mostrar concluídos" no cabeçalho da coluna Status (oculta status Concluído por padrão).
  Persistida em `localStorage` (`cockpit_mostrar_concluidos`).
- Busca por texto (`normalizarTexto`) agora ignora acentuação e pontuação.
- Modal de criar/editar demanda fecha e atualiza a tela imediatamente ao salvar (otimista) em vez
  de esperar a gravação no Supabase — corrige lentidão percebida e casos em que salvava mas o
  modal não fechava (era corrida de duplo clique, sem trava). Botão "Salvar" agora trava e mostra
  "Salvando..." enquanto a gravação em segundo plano acontece.
- Removido o botão flutuante de compartilhar (Teams/Email) — não funcionava e foi descartado
  (função `gerarTabelaCompartilhamento` e afins removidas por serem código morto).

## Sessão de 03/08/2026 (2) — bug do Dashboard não atualizar sozinho

**Causa raiz encontrada:** ao arrastar um card no Kanban para outra coluna (mudando o status),
os handlers `drop` e `dragend` (`index.html` ~linha 4725 e ~4771) atualizavam `demanda.status` e
chamavam `salvarDados()`, mas nunca chamavam `atualizarDashboard()`. Todo o resto do app segue o
padrão `this.renderizar()` (que sempre chama `atualizarDashboard()` internamente) depois de
qualquer mutação — só o Kanban ficava de fora. Resultado: os cards/gráficos do Dashboard só
refletiam a mudança de status depois que o usuário trocava de aba manualmente.

**Correção aplicada:** adicionado `this.atualizarDashboard()` nos dois handlers (`drop` e
`dragend`) do Kanban, logo após `sincronizarOrdemKanban()`. Mudança cirúrgica (7 linhas), sem
alterar comportamento de mais nada.

**Achados de estrutura (não aplicados ainda, aguardando decisão do usuário):**
- Código morto confirmado (grep no arquivo inteiro, sem nenhuma outra referência): métodos
  `concluirDemanda`, `reabrirDemanda`, `mudarStatusDemanda` e `atualizarProgresso`
  (`index.html` ~linhas 3761–3803) não são chamados por nenhum botão/evento — só `excluirDemanda`
  continua em uso. Prováveis sobras de uma versão anterior da UI (ações inline por linha) que foi
  substituída pelo modal + Kanban.
- Padrão de atualização de tela inconsistente entre as ações: `salvarDemanda` (modal) é otimista
  (renderiza antes de aguardar o Supabase); já `excluirDemanda`/`concluirDemanda`/
  `mudarStatusDemanda` fazem `await salvarDados()` **antes** de re-renderizar — se a rede estiver
  lenta, a tela demora a refletir a ação. Podia padronizar tudo para o modelo otimista.
- No Kanban, um drag-and-drop entre colunas dispara `salvarDados()` duas vezes (uma no `drop`,
  outra no `dragend` logo em seguida) — grava no Supabase duas vezes à toa a cada arraste.
- Estrutura geral (arquivo único `index.html` de ~5300 linhas, sem build step) é intencional —
  ver `README.md`: site estático pensado para GitHub Pages sem pipeline. Não é um problema a
  corrigir, só uma escolha consciente de simplicidade.

## Sessão de 03/08/2026 (3) — aplicados todos os achados de estrutura da sessão anterior

Usuário pediu para aplicar tudo que tinha sido levantado como achado. Tudo abaixo foi feito,
testado num Chrome real via Playwright (com rede do Supabase bloqueada de propósito, pra testar
com dados determinísticos) e publicado.

- **P0 — XSS corrigido.** Título, número, responsável, status, prioridade e tipo de demanda iam
  direto pro `innerHTML` sem escapar (tabela, Kanban, Insights, cards do Dashboard) — como a
  leitura do site é pública, um desses campos com `<script>`/`<img onerror>` executaria pra
  qualquer visitante. Adicionadas `escapeHtml()` e `escapeAttrJs()` (essa segunda pensa na pegadinha
  de atributos `onclick="...('${valor}')"`: o navegador decodifica entidades HTML do atributo
  *antes* de interpretar o JS dentro dele, então só `escapeHtml` sozinho não bastava — precisa
  escapar pro JS primeiro, HTML depois). Aplicado em ~15 pontos. Testado injetando
  `<img src=x onerror=alert(1)>` como título: confirmado neutralizado na tabela e no Kanban.
- **P1 — código morto removido.** `concluirDemanda`, `reabrirDemanda`, `mudarStatusDemanda`,
  `atualizarProgresso` (nenhum tinha botão/evento chamando) e `baixarHTML` (sobra do botão de
  compartilhar já removido antes).
- **P1 — duplicação extraída.** `templateBadgePrioridade()`, `templateBarraProgresso()` e
  `progressoExibido()` — badge de prioridade e barra de progresso estavam com o mesmo HTML escrito
  2-3 vezes (tabela, card do Kanban, cards de status do Dashboard).
- **P2 — persistência isolada.** Criado `SupabaseRepo` (`buscar()`/`salvar()`) — antes
  `carregarDados()` e `salvarDados()` falavam direto com `supabaseClient`/tabela/colunas; agora só
  o `SupabaseRepo` conhece esse detalhe.
- **P2 — renderização otimista padronizada.** `excluirDemanda` e `importarDemandas` agora
  atualizam a tela antes de aguardar o Supabase (mesmo padrão que já existia em `salvarDemanda`).
- **P3 — index.html dividido em 3 arquivos.** CSS foi para `style.css` (2080 linhas), JS para
  `app.js` (2822 linhas), `index.html` ficou só com a estrutura (444 linhas). Continua sem build
  step — só `<link>`/`<script src>` normais, GitHub Pages serve os 3 direto. `README.md`
  atualizado com a nova estrutura de arquivos.

**Achado durante os testes (não é regressão, é comportamento correto):** o Kanban dispara
`salvarDados()` duas vezes por arraste entre colunas (uma no `drop`, outra no `dragend` logo
depois) — decidiu-se não mexer nisso agora porque `salvarDados()` já é idempotente (grava o array
inteiro) e o ganho de remover a segunda chamada é pequeno perto do risco de mexer no fluxo de
drag-and-drop de novo.

## Sessão de 03/08/2026 (4) — KPI "Total" não deve contar Concluído

Card "Total" do Dashboard (`gerarCardsStatus()`, `app.js`) contava todas as demandas, inclusive
Concluído — usuário pediu pra representar volume de trabalho em aberto, não histórico acumulado.
Agora `totalAtivas = this.demandas.filter(d => d.status !== 'Concluído').length` só nesse card;
subtítulo virou "Demandas ativas (exclui concluídas)". Os cards de status individuais (inclusive o
próprio card "Concluído") continuam calculando "% do total" sobre o total geral (todas as
demandas) — não mudei essa base pra não alterar o significado dos outros percentuais, só o número
do KPI "Total" em si. Testado no Chrome (Playwright): 4 demandas seed (2 ativas + 2 concluídas) →
Total mostrou 2, card Concluído continuou mostrando 2 (50% do total geral).

## Sessão de 04/08/2026 — atualização de status/observações do time de TI

Usuário enviou print de planilha ("Status TI 03/08") com observações e status atualizados de 11
demandas SAP/Melhoria. Atualizado direto no Supabase (`cvale.cockpit_estado`, via MCP com acesso
de management, que ignora a RLS de escrita — não foi usado o fluxo normal de login do app) porque
o HTML não guarda dado estático: `SEED_DEMANDAS` em `app.js` está vazio, a tela sempre lê ao vivo
do banco. Atualizar o banco já é suficiente para refletir no site.

Demandas atualizadas (campo `observacoes`; `status` só quando mudou):
- `8000072355` (Cálculo de Deslocamento) — obs: "Chamado encerrado em 17/07" (status seguiu Em
  Andamento, mesmo a obs indicando encerramento — não reinterpretei, só registrei o que a planilha
  trouxe)
- `1007058` (BTP Manutenções de Carteiras) — obs longa existente preservada, nova atualização
  anexada ao final com separador `---` e prefixo `Atualização TI (03/08/2026):`
- `8000072077` (Estrutura de territórios SAP) — obs preenchida (estava vazia)
- `8000067078` (Transação de conferência de propriedades SA) — obs preenchida
- `8000074115` (antigo `1318118` no banco, Planejamento e Metas Recebimento de Grãos DICOR) —
  **terceiro caso de renumeração confirmado** (mesmo padrão dos 2 já documentados acima: número
  Central de Serviços novo no print substituindo o número antigo no Cockpit). Usuário confirmou em
  05/08/2026 e o campo `numero` foi atualizado de `1318118` para `8000074115` — passa a casar
  direto por número, sem precisar de título. Status mudou Pendente → Em Andamento; obs longa
  preservada + atualização anexada.
- `8000070643` (Transferência de carteira PJ) — obs preenchida
- `1305004` (Integração Compliance ESG Farm Guard) — status Pendente → Em Análise Inicial; obs
  longa preservada + atualização anexada
- `1319452` (Ajustes GROUNDMAN_CONSRELAT) — status Pendente → Em Orçamentação; obs anexada
- `8000064293` (ZSD0254 Ajuste de Regra Visitas sem Apon) — obs preenchida
- `8000068428` (Dados propriedades CONSRELAT) — obs preenchida
- `8000071559` (Planejamento de insumos conglomerado) — obs preenchida

Não mexi no ranking/priorização (`numeroOrdem`, coluna "Prioridade" 1º–11º do print) nem no campo
`numero` do caso de renumeração — usuário só pediu observações e status.

## 13/08/2026 — Fix: seleção de texto (drag) abria o modal de edição sem querer

Usuário reportou (com print): ao clicar, arrastar e soltar pra selecionar/copiar texto de uma
célula da tabela de Demandas (ex.: título "1273034 - Cálculo de Deslocamento"), o mouseup no fim
do arraste era interpretado como clique na linha e o modal de editar demanda abria sozinho, mesmo
sem intenção de abrir nada.

**Causa:** a `<tr class="group-item">` usa `onclick="app.editarDemanda(...)"` (`app.js` ~linha
1526) — o evento `click` nativo do navegador dispara no `mouseup` independente de ter havido
seleção de texto no meio do gesto (mousedown → arrastar → mouseup no mesmo elemento conta como
clique).

**Fix:** no início de `editarDemanda(numero)` (`app.js` linha 1194), checa
`window.getSelection().toString()` — se houver texto selecionado no momento do clique, a função
retorna sem abrir o modal. Um clique normal (sem arrastar) já limpa qualquer seleção anterior no
próprio `mousedown`, então essa checagem só pega o caso real de "acabei de selecionar texto".
Mudança de 4 linhas, sem tocar em mais nada.

## 13/08/2026 (2) — Verde neon: demanda Concluída (tabela) + botões "Salvar" e "Nova Demanda"

Pedido do usuário, a partir do mesmo print da tabela de Demandas.

- **Tabela de Demandas:** quando `status === 'Concluído'`, o número (ID) e o título da demanda
  passam a ser renderizados em verde neon (`#10b981` + `text-shadow` de glow), reaproveitando a
  mesma paleta já usada no ícone de status Concluído da linha. Implementado em
  `app.js` (`renderizarTabelaDemandas`, variável `corNumeroTitulo` calculada a partir de
  `isConcluido` — antes só controlava o ícone, agora também controla a cor das duas células).
- **Botões "Nova Demanda" (topo) e "Salvar" (rodapé do modal):** nova classe `.btn-neon-green` em
  `style.css` (mesmo gradiente/glow `#10b981`→`#059669`), aplicada nos dois botões em `index.html`
  no lugar de `btn-primary`. O botão "OK" genérico do modal de confirmação (`mostrarConfirmacao`,
  usado por outras ações não relacionadas a salvar/criar) continua com `btn-primary` — não foi
  tocado, para não mudar a cor de confirmações genéricas (ex.: excluir) que não pediram o destaque.
- Testado com Playwright (Chrome real, servindo os 3 arquivos localmente, API real do Supabase
  bloqueada por rota pra manter dados determinísticos — cuidado: bloquear qualquer URL contendo
  "supabase" também derruba a lib `supabase-js` do CDN e quebra a inicialização do app; o bloqueio
  certo é só no host do projeto, `chnebivdbwabitgvmkat.supabase.co`). Confirmado visualmente: linha
  Concluída com número/título em verde neon e ícone de check já existente, botão "Nova Demanda" e
  botão "Salvar" do modal ambos verde neon.

## Pendências

- Decidir com o usuário como tratar a comparação XLSX × Cockpit (ponto 1 da sessão de 03/08 acima)
  antes de importar/sincronizar qualquer dado.

## 10/08/2026 — Rebrand "Cockpit Minhas Atividades" → "Minhas Atividades" + espelho no GHE

- Removida a palavra "Cockpit" do nome exibido: título da aba, cabeçalho, README, comentários de
  config e o título deste `contexto.md`. Identificadores internos (`CockpitApp`, `CockpitAuth`) não
  foram tocados — são só nomes de código, sem exposição na UI.
- Publicado um espelho deste projeto (histórico completo via `git subtree add`) na subpasta
  `MinhasAtividades/` do repositório `cvale-org/cvale-c4c` no GitHub Enterprise corporativo, com
  GitHub Pages ativo em `https://cvale-org-cvale-c4c.pages.cvale.ghe.com/` (exige login corporativo,
  repo privado). É snapshot pontual, não sincronização — este repositório (remoto
  `github.com/douglassistemas2010/cvale`) continua sendo a fonte de trabalho ativa; repetir o
  processo manualmente se pedirem para atualizar o espelho do GHE. Detalhe completo do método em
  `ESTRUTURA_PASTAS.md` §14 (raiz do workspace).

## 10/08/2026 — Bug de mesclagem: fonte com mais itens "vencia", congelando status antigos

- Usuário reportou números de demandas diferentes entre o site pessoal (GitHub Pages) e o espelho
  no GHE. Investigado comparando as fontes item a item (não só contagem):
  - Supabase (consultado direto via REST): 54 demandas, fonte confiável — 0 registros existem só
    lá que não apareçam em algum lugar do navegador do usuário.
  - Backup local (`localStorage`) do navegador usado no site pessoal: 61 itens — 7 só existem ali
    (trabalho ativo, nenhum concluído) e 22 dos que existem nos dois lados tinham status
    divergente, quase sempre com o Supabase mais avançado/reaberto que o cache local congelado.
  - Causa: `carregarDados()` (`app.js`) escolhia como base a fonte com **mais** itens (Servidor vs
    localStorage vs SEED) em vez de confiar sempre no Supabase. Um backup local desatualizado, por
    acumular itens/status antigos nunca limpos, ficava maior que o banco atual e "vencia" — e o
    `salvarDados()` automático no fim da função ainda reescrevia esse estado velho de volta no
    Supabase quando o usuário estava logado.
- **Fix** (commit `7a9c712`): Supabase agora sempre vence para qualquer registro que exista nele;
  localStorage/SEED só contribuem registros que o Supabase não tem. Efeito colateral desejado: os
  7 órfãos ativos voltam a aparecer mesclados e, no próximo salvamento com login feito nesse mesmo
  navegador, são persistidos de volta no Supabase — usuário confirmou que é isso que quer (readicionar
  os 7, não descartar).
- Publicado no site pessoal (`git push origin main`) e replicado no espelho GHE
  (`git subtree pull` + `git subtree split` + push dos dois branches, `gh-pages-minhas-atividades`
  reconstruído do zero).
- **Pendência resolvida em 11/08/2026, por outro caminho:** o login do app (Authentication → Users)
  parou de aceitar a senha do usuário ("Invalid login credentials"), então os 7 órfãos não foram
  resgatados pelo fluxo normal (login + `salvarDados()` automático). Em vez de depender disso,
  extraídos os 7 registros completos de um export `.xlsx` feito pelo usuário no navegador com o
  backup local, comparados item a item contra o Supabase (via REST, chave anon, só leitura) para
  garantir que nenhum dos 7 já existia lá, e inseridos direto via `UPDATE ... SET dados = dados ||
  ...` no SQL Editor do Supabase (conta de admin do projeto, separada do login do app — não afetada
  pelo problema de senha). Confirmado por leitura direta do Supabase: **54 → 61, 0 duplicados**, os
  7 números presentes. Payload passado em base64 (`convert_from(decode(...,'base64'),'UTF8')`) por
  segurança — a primeira tentativa colando o JSON puro quebrou porque aspas tipográficas (`" "`,
  dentro do texto de uma observação copiada de um sistema de chamados) foram alteradas na cópia
  para o editor.
- **Pendência real, ainda em aberto:** o login do app (usado para "Modo edição") continua não
  aceitando a senha do usuário. Resolver em `Authentication → Users` no Supabase (reset de senha ou
  recriar o usuário) quando o usuário quiser voltar a editar demandas direto pela tela, em vez de
  precisar do SQL Editor.

## 11/08/2026 — Ícone de copiar linha na tabela de Demandas

Pedido do usuário: um jeito rápido de colar uma demanda em Teams/e-mail sem digitar número e
título/descrição na mão.

- Nova coluna (primeira, antes de "ID Demanda") em `index.html` só com um botão de ícone por
  linha (ícone `copy`, já existia em `ICONS` no `app.js` mas não estava em uso em lugar nenhum).
- Novo método `copiarLinhaDemanda(numero)` em `app.js`: monta texto `numero - título` e, se o
  campo `descricao` da demanda estiver preenchido, anexa numa segunda linha; copia via
  `navigator.clipboard.writeText` (com fallback `execCommand('copy')` para contexto não-seguro);
  mostra toast de confirmação. Botão tem `event.stopPropagation()` pra não abrir o modal de editar
  ao clicar (a linha inteira já é clicável pra isso).
- `colspan` das linhas de cabeçalho de grupo (frente) e do empty-state passou de 11 para 12 pra
  acompanhar a coluna nova.
- Testado com Playwright (Chrome real, servindo os arquivos localmente): injetei uma demanda fake
  em memória (o Supabase real deu 401 nesse ambiente de teste, sem relação com a mudança), cliquei
  no botão e confirmei o texto exato copiado para a área de transferência e o toast de confirmação.
  Print da coluna renderizada também conferido visualmente.

## 11/08/2026 (2) — Três ajustes finos na tabela de Demandas (a partir de print anotado do usuário)

- **Espaço vazio depois do ícone de copiar:** coluna tinha `width: 40px` no `<th>` mas mantinha o
  padding padrão de 1rem (16px) dos dois lados, sobrando espaço. Reduzido pra `padding: 1rem 0.5rem`
  no `<th>` e no `<td>` do botão (`index.html` + `app.js`), coluna mais enxuta.
- **Cabeçalho "Priorização" desalinhado dos dados:** o conteúdo da célula (▲ / nº / ▼ / ícone de
  status) é centralizado (`justify-content: center`), mas o cabeçalho estava alinhado à esquerda
  (padrão do `<th>`) — numa coluna mais larga que o texto "Priorização", os dois ficavam em pontos
  diferentes. Cabeçalho passou a centralizar também (`text-align: center` no `<th>` +
  `justify-content: center` no `<span>` interno).
- **Coluna "Ações" (lixeira) removida da tabela.** Ganha espaço horizontal na grid. A exclusão de
  demanda não sumiu — virou um botão "Excluir" (vermelho) no cabeçalho do modal de editar
  (`index.html`, ao lado de Cancelar/Salvar/X, empurrado pra esquerda com `margin-right: auto` pra
  ficar visualmente separado das ações normais). Só aparece editando uma demanda existente — some em
  "Nova Demanda" (`abrirModalNova()` esconde, `editarDemanda()` mostra e liga o `onclick`).
  `excluirDemanda()` passou a retornar `true`/`false` (antes não retornava nada) pra o botão do modal
  saber se deve fechar o modal (só fecha se a exclusão foi confirmada e concluída).
- `colspan` do cabeçalho de grupo e do empty-state voltou de 12 para 11 (perdeu a coluna Ações).
- Testado com Playwright: conferido visualmente lado a lado com o print original do usuário (coluna
  copiar enxuta, cabeçalho Priorização centralizado sobre os dados, coluna Ações ausente) e
  confirmado por automação que o botão Excluir aparece só no modal de edição, não em Nova Demanda.

## 13/08/2026 — Pasta renomeada: `controle_demandas_atividades` → `Controle de Minhas Atividades`

- A pedido do usuário, a pasta física deste projeto foi renomeada para
  `Controle de Minhas Atividades`, alinhando o nome da pasta ao nome exibido do produto ("Minhas
  Atividades", já rebatizado em 10/08/2026 — ver histórico em `ESTRUTURA_PASTAS.md` §14). Nome
  funcional, técnico e exibido não mudaram, só a pasta no disco.
- **Execução não foi trivial:** a pasta original estava com um handle aberto por algum processo
  (provavelmente indexação/antivírus do Windows, não uma janela do VSCode — o usuário já tinha
  fechado o que estava usando), e nem `Move-Item`/`mv`/`ren` conseguiram renomear diretamente
  (erro consistente "processo não pode acessar o arquivo"). Contorno: `robocopy /E /COPYALL` para
  copiar todo o conteúdo (incluindo `.git`, histórico e remote preservados — 108 diretórios, 160
  arquivos, 0 falhas) para a pasta com o nome novo. Verificado `git status`/`git log`/`git remote -v`
  na cópia: tudo íntegro.
- **Pendência:** a pasta antiga `controle_demandas_atividades/` continua no disco (não foi possível
  apagar, mesmo bloqueio de handle). Precisa ser removida manualmente depois que o processo que
  está com o handle aberto for identificado/fechado (reiniciar a máquina resolve com certeza, se
  nada mais funcionar). Até lá, **usar sempre a pasta nova** (`Controle de Minhas Atividades/`) como
  fonte de trabalho — a antiga é um resquício órfão, sem git remoto ativo sendo usado a partir dela.
- Referências textuais internas atualizadas: título deste `contexto.md` e o exemplo `cd` no
  `README.md`. `ESTRUTURA_PASTAS.md` (mapa, registro mestre e histórico de decisões) atualizado na
  mesma sessão.

## 13/08/2026 (2) — Aba "Kanban" removida, entra "Reunião Semanal" (Fase 1)

- A pedido do usuário: aba Kanban (não usada) removida e substituída por **Reunião
  Semanal** — visão executiva das demandas pra apresentar na reunião semanal, sem
  cadastro paralelo (deriva tudo de `this.demandas`). Pedido veio como spec grande
  dividida em 3 fases pelo próprio usuário; **esta entrega é só a Fase 1
  (essencial)** — Fases 2 (evolução semanal, backlog, aging, pontos de atenção) e 3
  (insights automáticos, gargalos) ficam pra depois, como o pedido original já previa
  ("construir base confiável antes de evoluir").
- **Antes de codar**, análise do código existente (via plan mode) mapeou: mecanismo de
  troca de aba (`trocarAba()`/`renderizarConteudoAba()`), o padrão de aba 100%
  JS-renderizada já usado pela aba Insights (`renderizarInsights()` injeta seu próprio
  `<style>` + HTML a cada render), o padrão de drill-down já existente
  (`filtrarPorStatus()`, clique num card do Dashboard abre a aba Demandas já
  filtrada) e confirmou que não há lib de gráfico no projeto — tudo é CSS/HTML na mão.
  Duas decisões de negócio foram confirmadas com o usuário antes de implementar: (1)
  agrupamento dos 11 status reais em 3 baldes pros KPIs — **Em andamento** = Pendente,
  Em Análise Inicial, Em Orçamentação, Em Andamento, Aguardando CSS, Aguardando
  Retorno TI, Pausado; **Em teste/validação** = Em Testes Integrados, Testes Com Erros,
  Enviar a Produção; **Atrasada** = não concluída com `obterStatusSLA() === 'vencido'`
  (não depende do status); (2) semana de calendário segunda a domingo.
- **Implementado:**
  - `renderizarKanban()`/`getKanbanCardAfterElement()`/`sincronizarOrdemKanban()`
    removidos de `app.js`; botão e `#tab-kanban`/`#kanbanBoard` removidos do
    `index.html`. Cruft órfão **não removido de propósito** (risco desnecessário
    mexer em schema/payload do Supabase por limpeza cosmética):
    `KANBAN_ORDER_KEY`/`obterOrdemKanban`/`salvarOrdemKanban` (localStorage),
    `kanbanOrderSalva`/coluna `kanban_order` no Supabase, campo
    `Demanda.ordemKanban`. Candidato a limpeza futura, não agora.
  - Nova `renderizarReuniaoSemanal()` (padrão idêntico ao da Insights: container
    próprio `#reuniaoContainer`, `<style>` scoped com prefixo `.reu-*` pra nunca
    depender da aba Insights já ter sido visitada antes). KPIs: Total, Em andamento,
    Em teste/validação, Concluídas no período, Atrasadas. **Os KPIs de estado atual
    (Total/Em andamento/Em teste/Atrasadas) são sempre a fotografia de agora,
    independente do filtro de período** — só "Concluídas" e a seção de entregas são
    de fato filtradas por período. Isso não estava 100% explícito no pedido original
    (que pedia "os filtros atualizam todos os indicadores") — decisão de engenharia
    registrada no plano, revisão bem-vinda depois de usar a tela de verdade.
  - Filtro de período com presets (Semana atual/Semana anterior/Mês atual/
    Personalizado com 2 campos de data) + filtros por Frente, Status, Responsável,
    Prioridade, Sistema e Tipo — dropdowns próprios (`data-reu-filter`, religados a
    cada render via `wireFiltrosReuniao()`), **não reaproveita
    `inicializarCustomSelects()` global** pra não duplicar listener nos dropdowns da
    aba Demandas (que continuam no DOM mesmo com a aba escondida).
  - Visão por Frente: barra por frente (`d.origem`) com % concluída/ativa +
    contagem total/andamento/teste/concluída/atrasada.
  - Drill-down: clicar em "Em andamento"/"Em teste/validação" abre a aba Demandas
    filtrada por um **grupo** de status — como o dropdown de Status da aba Demandas
    só aceita um valor único, foi criado um filtro à parte
    (`this.filtroGrupoStatus`, consumido em `filtrarDemandas()`), limpo
    automaticamente assim que o usuário mexe manualmente em qualquer filtro da aba
    Demandas. "Concluídas" e "Atrasadas" reaproveitam os filtros de Status/SLA que
    já existiam. `filtrarPorStatus()` (usado pelo Dashboard) ganhou um pequeno
    helper novo (`ativarAbaSemResetarFiltros()`) em vez de duplicar a troca de aba
    inline — **não** foi trocado para chamar `trocarAba()` porque essa função reseta
    os filtros de Demandas ao entrar na aba, o que apagaria o filtro que acabou de
    ser aplicado.
  - `responsavel`/`origem`/`sistema` são texto livre sem normalização (confirmado:
    nem existe campo de `responsavel` no modal de cadastro, só chega via importação
    Excel/JSON) — os dropdowns desses filtros são construídos a partir dos valores
    distintos que já existem nos dados, sem lista fixa.
- **Bug real achado e corrigido durante o teste**: com 7 filtros (a aba Demandas só
  tem 5), a barra quebra linha em telas menores e um dropdown aberto ficava coberto
  por um filtro da linha seguinte — `style.css` dá o mesmo `z-index: 30` pra
  `.custom-select` aberto ou fechado. Corrigido com `.reu .custom-select.open {
  z-index: 60; }` escopado só pra esta aba (não mexe no `style.css` global). Também
  corrigido um layout onde os 5 números de estatística por frente (total/andamento/
  teste/concluída/atrasada) invadiam visualmente a barra por falta de espaço numa
  coluna de largura fixa — números movidos pra uma linha própria abaixo da barra.
- **Testado com Playwright** (Chromium headless, dados reais do Supabase — sem
  login, modo leitura): as 4 abas corretas (Kanban sumiu), KPIs plausíveis (62
  total / 43 andamento / 1 teste / 33 atrasadas no momento do teste), campos de
  data do período personalizado aparecem, clique em "Em andamento" abre Demandas
  já filtrado (confirmado calculando o total de demandas do grupo direto no DOM),
  clique em "Atrasadas" aplica `#filterSLA = vencido` corretamente, Dashboard/
  Demandas/Insights continuam funcionando sem erro, tema claro conferido
  visualmente (contraste ok). Único erro de console foi um 401 do Supabase — já
  documentado em sessão anterior como comportamento esperado neste ambiente de
  teste sem login, sem relação com esta mudança.
- **Pendente pra próxima sessão (Fase 2)**: evolução semanal, comparação com
  semana anterior, backlog, aging, pontos de atenção, próximos passos. Limitação
  real a trazer de volta pra discussão nessa fase: não existe histórico de mudança
  de status (sem tabela de auditoria) — "está em teste há X dias" só pode ser
  aproximado por `dataAbertura` (idade total), não pelo tempo real na etapa atual.

## 13/08/2026 (3) — Ajustes na Reunião Semanal a partir de print do usuário

A pedido do usuário, em cima do que foi entregue no item anterior (mesmo dia):

- **Filtro de período simplificado**: dropdown "Semana atual/Semana anterior/Mês
  atual/Personalizado" virou só **Semana anterior / Mês** (removidos "Semana
  atual" e "Personalizado" — junto foram os campos de data e o código de
  wiring deles). Padrão passou de `semana_atual` pra `semana_anterior`
  (`this.filtroReuniao` no construtor). Confirmado com o usuário antes de
  mexer: os outros 6 filtros (Frente/Status/Responsável/Prioridade/Sistema/
  Tipo) **não** foram removidos, só o de período.
- **KPIs agora seguem o período selecionado** — isso inverte a decisão de
  design registrada na entrega anterior (que deixava Total/Em andamento/Em
  teste/Atrasadas sempre como "fotografia de agora", independente do
  período). Agora esses 4 KPIs filtram por `dataAbertura` dentro do período
  escolhido, junto com os outros 6 filtros. **"Concluídas no período"
  continua com regra própria** (filtra por `dataConclusao`, não
  `dataAbertura` — uma demanda concluída essa semana pode ter sido aberta
  há meses, e isso precisa continuar contando). Por isso o cálculo interno
  passou a ter duas bases: `baseEstado` (só os 6 filtros, sem período — usada
  só por "Concluídas") e `baseFiltrada` (`baseEstado` + `dataAbertura` dentro
  do período — usada pelos outros 4 KPIs e pela Visão por Frente).
- **Visão por Frente virou gráfico de colunas verticais ("torres")**, no
  lugar das barras horizontais. Cada torre = altura proporcional ao total de
  demandas da frente (dentro do período selecionado), empilhada em 3
  segmentos (teste azul-escuro, andamento na cor da frente, concluída
  verde — mutuamente exclusivos, então a soma bate com a altura); atrasadas
  é um subconjunto de "andamento"/"teste" e por isso **não** entra como
  segmento empilhado (dobraria a contagem) — aparece como legenda em
  vermelho abaixo da torre. Layout usa uma "zona de altura fixa" por coluna
  (`.reu-torre-barwrap`, 180px) pra que os rótulos de frente de todas as
  colunas fiquem alinhados na mesma linha embaixo, independente da altura de
  cada torre.
- **Painel "Insights" novo**, adicionado abaixo da Visão por Frente — frases
  curtas derivadas só dos números já calculados (concentração na frente
  principal se ≥30%, contagem de atrasadas, % de conclusão do período,
  demandas em teste aguardando avanço). **Não é** o "Insights automáticos"
  completo da Fase 3 do pedido original (que envolve comparação com período
  anterior, tendências, gargalos) — é uma versão simples só com o que já
  estava calculado nesta tela, sem inventar dado novo nem fazer comparação
  histórica ainda.
- Testado de novo com Playwright: dropdown de período só com as 2 opções
  esperadas, KPIs mudam de fato entre "Semana anterior" (5 demandas) e "Mês"
  (6 demandas) nos dados reais do Supabase, torres renderizam (1 frente — só
  C4C teve demanda aberta na semana anterior no momento do teste), insights
  batem com os números mostrados, drill-down continua funcionando, tema
  claro conferido visualmente (torre escurece sozinha em C4C, igual ao badge
  já fazia). Único console error continua sendo o 401 do Supabase já
  documentado (ambiente de teste sem login).

## 13/08/2026 (4) — Pontos para a Reunião + torres clicáveis (modal de demandas)

A pedido do usuário, dois itens adicionados na Reunião Semanal em cima do que já existia:

- **Bloco "Pontos para a Reunião"**: painel novo ao lado da Visão por Frente
  (`.reu-split`, grid 2 colunas — `1.4fr / 1fr`, colapsa pra 1 coluna em
  telas ≤900px), pra anotar tópicos rápidos antes/durante a reunião em
  formato de lista numerada (adicionar + remover, sem edição inline). Só
  `localStorage` (`cockpit_pontos_reuniao`), **não** vai pro Supabase — é
  anotação pessoal do navegador, não dado de negócio. `app.pontosReuniao`
  (array `{id, texto}`), métodos `adicionarPontoReuniao`/
  `removerPontoReuniao`/`submeterPontoReuniao` (`app.js`). Texto escapado
  com `escapeHtml` (mesma disciplina de XSS do resto do app, já que a
  leitura do site é pública).
- **Torres da Visão por Frente ficaram clicáveis**: clicar numa coluna abre
  um modal listando exatamente as demandas que compõem aquela torre (mesmo
  conjunto — filtros de estado + período — que soma o `total` exibido em
  cima da barra). Implementado guardando `this.reuniaoFrentesDemandas`
  (mapa `frente → Demanda[]`) no mesmo loop que já calculava os totais por
  frente em `renderizarReuniaoSemanal()`, pra não duplicar a lógica de
  filtro. Modal novo (`#modalTorreDemandas`, `index.html`), CSS estático em
  `style.css` (`.modal-torre-*`, reaproveita `.modal`/`.modal-content`/
  `.modal-header` globais — funciona nos dois temas sem CSS extra). Clicar
  num item do modal fecha o modal da torre e abre `editarDemanda()`
  diretamente (não depende da aba Demandas estar ativa) — dá pra ver/editar
  a demanda sem sair da Reunião Semanal.
  - **Decisão consciente**: não foi criado um drill-down alternativo
    "navegar até a aba Demandas filtrando por frente" (a aba Demandas não
    tem filtro de Frente nem de período hoje — só tipo/status/prioridade/
    SLA/busca). O modal sozinho já cobre "ver as demandas que contam na
    torre" com 100% de fidelidade ao filtro/período da tela; abrir a
    demanda direto do modal cobre o caso de precisar editar. Considerado
    escopo suficiente pro pedido.
- Testado com Playwright (Chrome real, dados injetados em memória — rede do
  Supabase bloqueada só no host do projeto, igual às sessões anteriores):
  adicionar/remover pontos funciona e persiste após reload (`localStorage`
  confirmado diretamente), clique na torre C4C abriu o modal com as 3
  demandas certas (`1000000001/02/03`), clique num item fechou o modal da
  torre e abriu "Editar 1000000001" corretamente, layout em split conferido
  visualmente nos dois temas (claro e escuro), demanda Concluída dentro do
  modal manteve o verde neon já usado na tabela.

## 28/08/2026 — Linha "hoje" amarelo neon na Timeline + migração de vencimentos atrasados

A pedido do usuário, dois ajustes na aba **Timeline**:

- **Linha vertical do dia atual em amarelo neon.** A timeline já tinha a linha (`.timeline-today-line`,
  `renderizarTimeline()` em `app.js`), mas em vermelho (`#ef4444`) — trocada para amarelo neon
  (`#eeff00`) com `box-shadow` de glow, tanto na linha quanto no rótulo "HOJE" (`style.css`).
- **Vencimentos atrasados reagendados para a última semana de setembro/2026.** Novo método
  `ajustarVencimentosAtrasados()` (`app.js`), chamado uma vez em `inicializar()` logo depois do
  primeiro `renderizar()`. Encontra demandas com `vencimento` no passado e `status !== 'Concluído'`
  e reatribui `vencimento` para um dia entre 21/09 e 25/09/2026 (seg a sex).
  - **Achado importante antes de implementar:** conferido ao vivo no Supabase (leitura pública,
    anon key) que o critério pedido pelo usuário — "complexidade" — está com **quase 100% das
    demandas atrasadas em `complexidade = "Média"`** (37 de 37 vencidas). Usar só esse campo faria
    quase todas caírem exatamente no mesmo dia, sem a variação pedida. Solução: complexidade
    continua sendo o critério primário (peso maior), mas `prioridade` (que tem variação real —
    Baixa/Média/Alta/Crítica) entra como desempate — score = peso(complexidade)×10 + peso(prioridade),
    ordenado e distribuído nos 5 dias úteis da última semana de setembro. Simulado localmente contra
    o dado real das 37 demandas atrasadas: distribuição ficou 8/7/8/7/7 entre os 5 dias — variação
    real conseguida.
  - **Só roda em modo edição (usuário logado)**, porque a escrita no Supabase exige autenticação
    (RLS — ver `supabase/schema.sql`). Não tenho como logar como o dono do site nem acesso a um MCP
    de Supabase neste ambiente, então não apliquei a migração diretamente no banco — ela dispara
    sozinha (client-side) na próxima vez que o usuário abrir o site já autenticado em "Modo edição".
    Depois de corrigidas, as datas deixam de estar no passado, então a checagem para de encontrar
    candidatos sozinha (sem precisar de flag de controle extra).
  - **Atenção**: `contexto.md` de 11/08/2026 registra que o login do app ("Modo edição") estava com
    problema ("Invalid login credentials"). Se ainda estiver quebrado, a migração automática não vai
    disparar — nesse caso avisar para resolver o login primeiro (Supabase → Authentication → Users)
    ou pedir ajuda para aplicar via SQL Editor (conta admin do projeto, fora do RLS do app).
  - Não testado em navegador real nesta sessão (sem acesso a browser/Playwright disponível) — a
    lógica foi validada replicando o algoritmo em PowerShell contra o dado real do Supabase (leitura),
    conferindo contagens e distribuição por dia antes de aplicar no `app.js`.
- **Publicado nos três lugares:** `git push origin main` (site pessoal), `git push ghe
  HEAD:gh-pages-minhas-atividades` (Pages corporativo, fast-forward direto — esse branch espelha o
  histórico deste repositório 1:1) e sync da subpasta `MinhasAtividades/` em `cvale-org/cvale-c4c`
  (`main`) via clone de staging temporário fora do workspace + `git subtree pull --prefix=MinhasAtividades
  ... --squash`. Esse último estava **5 commits atrasado** (não recebia sync desde a Fase 1 da
  Reunião Semanal, 13/08) — o merge teve conflito mecânico em `index.html`/`contexto.md` (lado GHE
  simplesmente não tinha o conteúdo novo, sem edição paralela real), resolvido aceitando sempre o
  lado recebido (`git checkout --theirs`) e conferido arquivo a arquivo (`Compare-Object`) que ficou
  idêntico ao repositório pessoal antes do push. Staging apagado ao final.

## Sessão de 26/10/2026 — tema igual ao dos treinamentos

Visual alinhado ao padrão de C4C/Treinamento (Plus Jakarta Sans; navy #003a5c/#00294a, azul #005a9c, ciano #00a9dc, dourado #f5c242, papel #f4f8fc). Cabeçalho com barra azul→ciano, abas e kickers em ciano, cards em vidro (escuro) ou brancos (claro) com cantos 24px. Mudanças: bloco 'TEMA TREINAMENTO C.VALE' no fim de `style.css`, paletas em `THEMES` (`app.js`) e fonte no `index.html`. Os dois temas (claro/escuro) foram mantidos; as cores das frentes (C4C/ESG/MKT/SAP) não mudaram.

## Sessão de 26/10/2026 (2) — correção de textos transparentes / baixo contraste

Auditoria WCAG AA (4.5:1 texto normal, 3:1 grande) em todas as abas, nos dois temas: havia ~15 falhas por aba (cores neon inline sobre vidro azul-marinho, cinzas secundários, textos com opacity .5/.7, texto branco na ponta ciano do cabeçalho). Correção:

- `contraste.js` (novo, carregado após `app.js`): guarda de contraste em tempo de execução. A cada renderização recalcula a cor efetiva do fundo e, se o texto ficar abaixo de AA, clareia/escurece a cor (marca `data-cg`). Não altera as cores das frentes no código, só corrige o que não é legível.
- `style.css`: cabeçalho com gradiente mais escuro e borda ciano de 3px; botão verde neon mais escuro; gradiente do valor dos cards (tema claro) em azul-marinho; `::placeholder` legível nos dois temas (o guard não enxerga placeholder); ícone de busca acima do input; no tema claro, filtros/seletores em branco e logo sobre faixa azul (logo é branco).
- Resultado: 0 falhas na auditoria (5 abas x 2 temas).

## Sessão de 26/10/2026 (3) — colunas/grids estourando a tela

- Tabela de Demandas: `.table-container` tinha `overflow:hidden` e cortava as colunas Abertura/Vencimento abaixo de ~1300px. Agora `overflow-x:auto` (rolagem como último recurso), Título como coluna flexível (quebra linha, mín. 180px), cabeçalhos e badge de Status quebram linha, paddings menores até 1400px. Em 1280px as 11 colunas cabem sem rolagem.
- `.card-subtitle` deixou de cortar com reticências (quebra linha).
- Grids `1fr` trocados por `minmax(0,1fr)` (tipo-cards, cards, charts, form-row) para o conteúdo não esticar a trilha.
- Mobile (<=768px): `.header-actions` e `.timeline-period-nav` quebram linha (antes passavam de 390px).
- Validado em 1536/1366/1280/1024/390px nas 5 abas: sem overflow horizontal da página. Overrides ficam no bloco final de `style.css`.

## Sessão de 26/10/2026 (4) — tema claro como padrão

`carregarTema()` (`app.js`) agora sempre abre em tema claro, ignorando o `localStorage['tema']` salvo. O botão de tema continua funcionando durante a sessão (e ainda grava a escolha, mas ela não é lida na próxima abertura).

## Sessão de 03/11/2026 — abertura rápida e tema claro sem piscar

- Causa da lentidão: inicializar() esperava sessão + leitura do Supabase + gravação (upsert) antes de desenhar qualquer coisa, e o tema só era aplicado depois disso (tela aparecia escura por alguns segundos). Também carregava o SheetJS (cdnjs) de forma bloqueante.
- Agora: tema claro (sem toast) e dados do cache local (localStorage + SEED) aparecem na hora; sincronizarComServidor() consulta sessão e Supabase em paralelo e re-renderiza ao chegar (Supabase continua vencendo na mesclagem — mesclarFontes()). Somente leitura não tenta mais gravar no servidor a cada abertura (sem requisição 401 nem aviso). <body class="theme-light"> + fundo claro inline no index.html; SheetJS com sync.
- Login: a leitura é pública e já abre sem login. O modo edição segue exigindo e-mail/senha do Supabase (a sessão fica salva no navegador); não foi embutida credencial no código por ser site público.
- Não testado em navegador real nesta sessão (só 
ode --check).

## Sessão de 03/11/2026 (2) — ajustes visuais

- Card "Testes Integrados": sem borda azul inline (layout igual aos demais); só o brilho (box-shadow) pulsa (cardTestePulse).
- Cores de origem: ESG #16a34a (verde mais escuro) e MKT #7a1fff (roxo mais forte), no app.js (CORES_FRENTE) e nos cards "Distribuição por Tipo".
- Gráficos: coresTextoGrafico() detecta o tema por body.theme-light (a detecção anterior por --bg-primary nunca batia e deixava o texto branco no tema claro). Troca de tema redesenha os gráficos. paddingLeft das barras 185 para não cortar "Em Testes Integrados".
- Reunião Semanal: removido o painel "Visão por Frente"; painel de pontos ocupa a largura toda e ficou maior. Código das torres/modal mantido sem uso visível.
- Validado no navegador (dados injetados): legendas legíveis nos temas claro e escuro, rótulo sem corte, card sem borda azul e pulsando, Reunião sem Visão por Frente.

## Sessão de 12/11/2026 — layout modernizado, sem controles nativos do navegador

- Regra do usuário: nada nativo do navegador na tela; tudo estilizado por CSS da página, com layout semelhante ao Treinamento Prático C4C.
- Arquivos novos: `ui-moderno.css` (camada carregada depois do `style.css`) e `ui-moderno.js` (carregado depois do `contraste.js`). `index.html` só ganhou os dois links e o hero do Dashboard (`.ui-hero`, KPIs `heroAbertas/heroCriticas/heroAtrasadas/heroConcluidas`, preenchidos a partir de `app.demandas`).
- `ui-moderno.js` troca, de forma progressiva e sincronizada (o elemento nativo fica escondido no DOM, o `app.js` não muda): `<select>` → menu próprio; `input[type=date]` → calendário pt-BR próprio (dd/mm/aaaa, Hoje/Limpar); `input[type=number]` → botões − / +; `title=` → dica própria. Menus/calendário ficam fixados no `<body>` (não são cortados pelo modal); Esc fecha só o popup. Um MutationObserver aprimora controles criados depois (filtros da Timeline).
- `ui-moderno.css`: abas em pílula, kicker "C.VALE | GECLI" nos títulos, hero navy com anéis e KPIs em vidro, modais com faixa azul→ciano e cantos de 32px, checkbox próprio (`appearance:none`), confirmação e toasts alinhados. O hero tem `background-color` opaco de propósito: o `contraste.js` mede o fundo real e clareava/escurecia o texto quando o gradiente tinha ponto transparente.
- `app.js`: o `confirm()` nativo de `importarDemandas` virou `mostrarConfirmacao()` (modal próprio).
- Validado no navegador com dados injetados, temas claro e escuro: hero, modal Nova Demanda, menu de select, calendário, botões do número, Esc fechando só o popup. Erros de console só de recursos externos (CDN/fonte offline).

## Sessão de 13/11/2026 — nova aba "Planner" (cards, histórico auditável, tarefas pessoais)

- Pedido: numa única tela, controlar as atividades já cadastradas como um planner de cards interativos (clicar edita; histórico dentro da demanda com data/hora como tag de auditoria) e criar tarefas pessoais, que não dependem de ninguém e têm categorias próprias.
- Arquivos novos: `planner.js` (estende `CockpitApp` por prototype; carregado depois do `app.js`), `planner.css` (carregado depois do `ui-moderno.css`) e `supabase/planner.sql` (tabela privada das tarefas pessoais).
- Colunas: A fazer, Em andamento, Aguardando/Pausado, Em testes, Concluído (últimos 7 dias; checkbox "Todos os concluídos"). Visões: por status (arrastar e soltar) e por prazo. Filtros: busca, escopo (Tudo / Demandas / Minhas tarefas) e frente/categoria. Ordenação dentro da coluna: prioridade → prazo → título (sem reordenação manual).
- Arrastar uma demanda ajusta o `status` (Pendente / Em Andamento / Aguardando Retorno TI / Em Testes Integrados / Concluído); em celular o campo Status/Etapa da gaveta faz o mesmo. Tarefas pessoais não vão para "Em testes". `dataConclusao` agora é preenchida pelo Planner ao concluir.
- Gaveta lateral (`#plDrawer`, anexada ao `body`): edita campos, registra nota (Ctrl+Enter), checklist (tarefa pessoal), copia o histórico e exclui tarefa pessoal (com confirmação).
- Histórico: campo `historico` em cada demanda (`{id, em (ISO), tipo: criacao|campo|nota|..., texto}`), append-only, sem autor. Tag exibida em dd/mm/aaaa hh:mm:ss. Mudanças feitas no Planner e pelo modal de edição ("(cadastro)") geram registro automático. `Demanda` passou a declarar `historico` no constructor (senão o campo era descartado ao recarregar).
- Tarefas pessoais: `localStorage` (`planner_tarefas_v1`, preferências em `planner_prefs_v1`) + tabela privada `cvale.planner_tarefas` (RLS, só usuário autenticado) sincronizada quando há login (modo edição); conflito = last-write-wins por `atualizado_em`. Sem login ficam só no navegador (aviso na barra de filtros).
- Privacidade: o histórico das demandas vai dentro de `cockpit_estado`, que tem leitura pública — não registrar dados sensíveis nele. Tarefas pessoais ficam na tabela privada.
- Pendência do usuário: rodar `supabase/planner.sql` no SQL Editor do Supabase (e conferir se o schema `cvale` está exposto na API).
- Validado no navegador (dados injetados, sem Supabase): criação por quick-add, arrastar demanda e tarefa, histórico automático e nota, persistência após recarregar, temas claro/escuro, celular 390px sem rolagem horizontal. Não validado: sincronização com o Supabase real e sessão autenticada.

## Sessão de 13/11/2026 (2) — gráficos do Dashboard em 3D com efeitos do Treinamento C4C

- Arquivos novos: `graficos.js` (carregado depois do `planner.js`) e `graficos.css`. `graficos.js` sobrescreve `desenharGraficoStatus/Tipo/SLA/Prioridade` de `CockpitApp`; as funções antigas `desenharGraficoBarras/Pizza` e `redesenhar*` seguem no `app.js`, porém sem uso (candidatas a remoção).
- Visual: barras com profundidade 3D, brilho de vidro e pulso elétrico correndo pela barra; rosca 3D com espessura, reflexo de espelho no piso, pulso elétrico na borda e ondas de energia na base; cartões com borda de pulso elétrico orbitando, varredura de reflexo e respiração do brilho. Tudo respeita `prefers-reduced-motion`.
- Rótulos: toda barra/fatia mostra valor + percentual; legenda com valor e %; eixo X com números; tooltip no hover (inclusive pela legenda). Canvas agora é nítido em telas HiDPI e ocupa a largura do cartão (antes: 450x280 fixo esticado por CSS).
- Correções de dados: (1) a pizza somava `total + 1` (`reduce(..., 1)`), então as fatias nunca fechavam 360° e o hover ficava deslocado; (2) status/tipo fora das listas viravam `NaN` — agora entram em "Outros"; (3) "Prioridades" contava todas as demandas e os cards de "Nível de Criticidade" só as ativas (sem Concluído/Pausado) — o gráfico passou a usar as ativas e o título indica isso; (4) "Conformidade de SLA" só considera demandas ativas com prazo (título indica); (5) sem dados exibe estado vazio.
- Validado no navegador (dados injetados, tema escuro e claro, layout lado a lado e empilhado): sem erros de console. Não validado: `prefers-reduced-motion` e toque em celular real.

## Sessão de 26/11/2026 — modal sem travar, filtros e gráficos

- Bug: o botão do modal de demanda ficava preso em Salvando... (desabilitado) porque era liberado só depois do wait salvarDados() (rede/Supabase). Agora salvarDemanda libera o botão logo após fechar o modal e renderizar (
estaurarBotaoSalvar(), também chamado ao abrir nova/editar) e a persistência roda em segundo plano, em fila (ilaPersistencia).
- Filtros da aba Demandas (.custom-select) ganharam o mesmo visual dos campos do modal (ui-moderno.css: cantos 14px, chevron em máscara CSS, menu 18px).
- graficos.css: removida a varredura de reflexo (::after/gf-varredura) que cruzava o fundo dos cartões de gráfico; pulso na borda e respiração do brilho foram mantidos.
- Validado no navegador: botão volta a Salvar mesmo com a gravação pendurada; filtro aberto no tema claro. Tema escuro dos filtros não validado.
