# Banda Base v2 — sistema da coordenação (prompt para o Claude Code)

## Contexto
Este projeto é o **Banda Base**, o app da banda da **Base Jovem** (classe de jovens da Escola Sabatina da Comunidade 21, em Marabá). A primeira versão **já está rodando na Hostinger**: um app em que cada músico fazia login, com escalas, repertório, Estúdio multitrack, Conversa e separação de faixas com IA.

**Vamos mudar o modelo.** Seria difícil fazer todo mundo da banda entrar num app. Então:
- **Só a coordenação usa o sistema**, com login. Hoje é a **Duda** (coordenadora da banda). Os diretores, **Camila** (diretora) e **Iago** (diretor associado), também podem entrar com o mesmo acesso.
- **A banda não tem login nem cadastro.** Recebe **links públicos**, digita o nome e responde.

Regras de linguagem: fale **"banda"**, **"escala"**, **"música"**, **"kit"** e **"ensaio"**. Não use "ministério" nem "célula".

## Arquivos desta pasta (`banda-base-coordenacao/`)
- `screenshots/`: celular (390 px), PC (1440 px) e links. **Siga os prints.**
- `design/*.dc.html`: as telas no formato de um editor de design. São só **referência** de textos, cores, layout e interações (o JavaScript delas mostra a lógica de exemplo, como a geração da escala). **Não** reaproveite esse código; escreva no stack do projeto.
- `tokens.css`: cores, raios, fonte e movimento. **Use esses valores.**
- `icones/`: o ícone do app.
- `LEIA-ME.md`: o mapa das telas.

## O que fazer com o código atual
1. **Leia o projeto antes de mudar** e reaproveite o que já funciona: stack, layout responsivo, tokens, Supabase, autenticação, upload para o Storage, cadastro de músicas.
2. **Remova** (rotas, menus, componentes e dependências que ficarem sem uso):
   - Separar faixas com IA (demucs/onnxruntime, modelos em `/models`, headers COOP/COEP que só existiam por isso);
   - Estúdio multitrack, Conversa, Eu, login de membro, "Ver como membro", convite por código.
   - Se o import de multitrack por **.zip** já funciona, pode manter como atalho "Adicionar várias partes (.zip)" dentro do Kit; se não, não precisa.
3. **Não apague dados** do banco sem me perguntar. Faça migrações novas que adaptam as tabelas (ex.: `members` vira `people`, sem ligação obrigatória com `auth.users`).
4. Cuidado com o `.htaccess` da Hostinger: mantenha o fallback da SPA para as rotas novas, incluindo os links públicos.

## Duas partes do app

### A. Sistema da coordenação (com login)
Layout responsivo:
- **celular:** barra inferior com **Início, Escala, Músicas, Ensaios, Pessoas**;
- **PC:** barra lateral de 264 px com o logo, as 5 áreas, o cartão **"Links ativos"** e o perfil embaixo (ex.: "Duda Ferreira · Coordenação da banda").

Só usuários com papel `diretor` ou `coordenador` entram. Os outros são barrados com uma mensagem simples.

**1. Início** (prints `1-inicio`)
- Saudação e cartão em degradê do próximo sábado: "7/8 confirmaram", quem falta, botão de lembrar no WhatsApp.
- Progresso da escala do mês ("11 de 14 responderam").
- Próximo ensaio, com link.
- Atalhos 2×2: Gerar escala, Nova música, Novo ensaio, Adicionar pessoa.
- "Copiar link" mostra um toast "Copiado".

**2. Escala do mês** (prints `2a`, `2b`, `2c`), em 3 etapas com indicador no topo e setas para trocar de mês:
1. **Disponibilidade**
   - Cartão do link do mês (ex.: `…/e/<token>`) com Copiar e "Mandar no grupo do WhatsApp" (`https://wa.me/?text=` com uma mensagem pronta e o link).
   - "Quem não pode": cada sábado com os avatares de quem marcou que não pode e "N podem".
   - "Ainda não responderam" com os nomes.
   - Botão **"Gerar escala com quem pode"**.
   - No PC: uma grade **pessoas × sábados** com um ícone onde a pessoa não pode.
2. **Montar**
   - Abas dos sábados com um ponto de status.
   - Lista de funções do sábado (Voz 1, Voz 2, Violão, Guitarra, Baixo, Teclado, Bateria, Som), com a cor da tag.
   - **Tocar no nome** abre os candidatos daquela função: só quem tem a tag e pode no dia, mostrando quantas vezes já está no mês. Trocar grava na hora.
   - Vaga sem ninguém: "Ninguém disponível", em coral.
   - "Gerar de novo" e **"Enviar pra banda"** (publica a escala; o link do mês passa a mostrar a escala).
   - No PC: uma tabela **funções × sábados**.
3. **Confirmações**
   - Contadores: confirmaram, não podem, sem resposta.
   - Cartão para cada recusa ("Lucas não pode no sábado 9 · 'Viagem com a família' · Violão") com o botão **Trocar**, que abre os candidatos.
   - Status por pessoa: Confirmou (turquesa/verde), Sem resposta (âmbar), Não pode (coral). No PC, o status aparece como um anel no avatar, com legenda.
   - "Lembrar quem não respondeu" no WhatsApp.

**Geração automática da escala** (está em `design/DEscala.dc.html`, função `autoEscala`):
- Para cada sábado, preencha **primeiro as funções com menos candidatos**.
- Candidato = tem a tag da função, **não marcou o sábado como indisponível** e ainda não está em outra função no mesmo sábado.
- Entre os candidatos, escolha **quem serve menos no mês** e, no empate, quem tem a tag como principal (a primeira tag da pessoa). Desempate final aleatório, para "Gerar de novo" variar.
- Respeite o limite de vezes por mês da pessoa, se tiver (campo opcional em Pessoas).
- Quem não respondeu a disponibilidade conta como disponível ("o resto a Duda conta que você pode").
- Faça essa função pura, num arquivo próprio, com testes.

**3. Músicas e kit** (prints `3a`, `3b`, `3c`; no PC, lista e kit lado a lado)
- **Músicas:** busca; filtros Todas / Com kit / Sem kit / Do ensaio; cada música com o tom num quadrado, artista, BPM e o selo "N partes" ou "Sem kit".
- **Nova música** (painel de baixo): nome (obrigatório), artista ou versão, tom (12 notas), BPM e compasso.
- **Kit da música:**
  - cabeçalho com tom, BPM, compasso e "N áudios separados";
  - **Partes do kit:** cada parte (Voz principal, Vozes de apoio, Melodia, Violão, Guitarra, Baixo, Teclado, Pad e piano, Bateria, Backing, Contagem e partes faladas…) com cor, play/pause e um medidor animado tocando; "Ouvir tudo";
  - **"Adicionar parte"**: sobe MP3, WAV ou M4A para o Storage (`kits/<musica>/`), escolhendo o nome da parte;
  - **Materiais:** cifra em PDF, letra e link de referência (YouTube);
  - **Link do kit** com Copiar e WhatsApp: abre sem cadastro.

**4. Ensaios (lote de ensaio)** (print `4-ensaio`)
- Data, hora e local (ex.: "Sex, 18 dez · 19h30 · Salão da Base · Comunidade 21").
- **Ordem das músicas** com subir/descer e "Adicionar ao ensaio" (painel com as músicas do repertório; atalho "Da escala do sábado 19").
- "Quem vai": quem marcou "Vou" no link.
- **O que a banda vê no link** (chaves): Ouvir os kits, Cifras e letras, Confirmar presença, Só quem está na escala.
- Link do ensaio com Copiar e WhatsApp.
- "Anteriores": os ensaios passados, com o número de músicas e quantos abriram.

**5. Pessoas** (prints `5a`, `5b`, `5c`), com 3 abas:
- **Pessoas:** busca, filtro por tag, lista com avatar, tags coloridas e "Nx no mês". **Adicionar pessoa:** nome completo ("o nome aparece igualzinho no link"), celular (opcional) e tags. Editar e remover.
- **Tags:** quem faz o quê (Voz, Violão, Guitarra, Baixo, Teclado, Bateria, Som, Mídia), cada uma com cor e as pessoas que a têm. "Nova tag". Uma pessoa pode ter várias tags; a primeira é a principal.
- **Link** (configurações):
  - **"Pedir os 4 últimos dígitos do celular"**: além do nome, evita alguém marcar pelo outro. **Vem desligado.** Ligado, só funciona para quem tem celular cadastrado; quem não tem passa só com o nome.
  - "Avisar quando alguém responder" (você recebe "Mariana marcou 2 sábados").
  - "Mostrar quem mais está no sábado" (a pessoa vê os colegas da escala).
  - **Prazo pra disponibilidade** (padrão: dia 20). Depois disso o link só mostra a escala.

As funções que entram na escala (Voz 1, Voz 2…) e a tag de cada uma ficam numa tabela `roles`, editável depois. Por agora, pode deixar fixas com seed.

### B. Links da banda (públicos, sem login)
Tela de celular, com o cabeçalho do logo e o chip "link da banda". Prints em `screenshots/links/`.

1. **Quem é você?** (`LEntrar`)
   - "Digita teu nome e toca nele. Não precisa de cadastro nem senha."
   - **Autocompletar:** a partir de 1 letra, mostra as pessoas cujo nome (ou sobrenome) começa com o que foi digitado, sem diferenciar acento e maiúscula, com a parte digitada em destaque. Ex.: "Ma" → Mariana, Marcos, Matheus.
   - Tocar no nome entra. Se o pedido dos 4 dígitos estiver ligado, pede os dígitos antes.
   - Guarde a pessoa escolhida no `localStorage` do link ("Não é você? Trocar").
2. **Disponibilidade** (`LDisponibilidade`), enquanto a escala do mês não foi enviada:
   - Calendário do mês; só os sábados são tocáveis. Tocar marca "não posso" (coral).
   - "Quer contar o motivo? (opcional)".
   - "Avisar a Duda" → tela "Pronto, a Duda recebeu!" com o resumo e "Mudar minha resposta" (vale até o prazo).
3. **Minha escala** (`LEscala`), depois que a Duda clicou em "Enviar pra banda". **É o mesmo link do mês.**
   - "Oi, Mariana! Você está em 3 sábados."
   - Cada sábado com a função, o horário ("9h · Classe de sábado · Comunidade 21") e, se ligado, os colegas.
   - Botões **"OK, vou"** e **"Não posso"** (pede o motivo); "Confirmar todos".
   - A resposta aparece na hora em Confirmações (use Realtime do Supabase, ou recarregue ao abrir a tela).
4. **Ensaio e kits** (`LEnsaio`), link do ensaio ou do kit:
   - Player da música com as **partes como chaves** (ligar e desligar cada uma), tocando em sincronia com a Web Audio API (um `GainNode` por parte, mesmo `AudioContext`).
   - Cifra (PDF), letra e vídeo; a ordem do ensaio; "Vou" se "Confirmar presença" estiver ligado.
   - Tocar sem baixar: carregue os áudios por URL assinada do Storage.

## Dados (Supabase)
Tabelas sugeridas (adapte ao que já existe):
- `people` (id, nome, celular_4 opcional, tags[] ordenadas, limite_mes opcional, ativo)
- `tags` (id, nome, cor) e `roles` (id, rótulo, tag_id, ordem)
- `months` (id, ano, mes, token, prazo, status: `coletando` | `enviada`)
- `unavailability` (month_id, person_id, data, motivo)
- `assignments` (month_id, data, role_id, person_id, status: `pendente` | `confirmou` | `nao_pode`, motivo)
- `songs` (nome, artista, tom, bpm, compasso, cifra_url, letra, referencia_url, token_kit)
- `kit_parts` (song_id, nome, cor, file_path, ordem)
- `rehearsals` (data_hora, local, token, opções do link) e `rehearsal_songs` (ordem)
- `rehearsal_attendance` (rehearsal_id, person_id)
- `settings` (pedir_4_digitos default false, avisar_respostas, mostrar_colegas, prazo_dia default 20)
- `staff` (user_id, papel: `diretor` | `coordenador`)

**Segurança dos links:**
- Os links usam um **token aleatório e longo** (ex.: 22 caracteres), não o id.
- **A banda não acessa as tabelas diretamente.** Tudo passa por **funções RPC `security definer`** (ou Edge Functions) que recebem o token e devolvem só o necessário:
  - `link_people(token)`: só os nomes (nunca o celular);
  - `link_enter(token, person_id, digitos?)`: confere os 4 dígitos quando ligado;
  - `link_set_unavailability`, `link_my_schedule`, `link_answer`, `link_rehearsal`.
- Confira prazo e status do mês no servidor. Limite de tentativas nos 4 dígitos.
- RLS: as tabelas só podem ser lidas e escritas por quem está em `staff`.

## Identidade (siga o `tokens.css`)
Noite verde: fundo `#0B0E14`, cartões `#141922`, borda `#232B3A`/`#2A3344`, texto secundário `#8C96A8`, verde `#8BE36E` (texto `#0B0E14` em cima), degradê `#D8FA6A → #2FB36B`, ponto âmbar `#FFB547` no "BANDA BASE.", turquesa `#4FD1C5`, coral `#FF7A59`, lilás `#B69CFF`, fonte **Outfit**. Ícones de traço, sem emoji. Alvos de toque de 44 px ou mais. Telas entram com fade + 10 px; toque com `scale(.97)`; respeite `prefers-reduced-motion`.

## Ordem de trabalho
1. Ler o projeto e me mostrar o plano: o que fica, o que sai, tabelas novas, rotas e RPCs.
2. Migrações + seed com os dados dos prints (modo demo, se o projeto já tiver).
3. Pessoas e tags.
4. Músicas e Kit (upload das partes) + link do kit.
5. Escala: disponibilidade → `autoEscala` (com testes) → Montar → Enviar → Confirmações.
6. Links públicos: Quem é você?, Disponibilidade, Minha escala.
7. Ensaios + link do ensaio com o player de partes.
8. Início, remoção do código antigo e revisão do `.htaccess`.

Rode o build e teste no celular (390 px) e no PC (1440 px) ao fim de cada etapa. Antes de subir para a Hostinger, me diga o que mudou no banco.
