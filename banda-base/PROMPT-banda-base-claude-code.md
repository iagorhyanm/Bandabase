# Banda Base — app da banda (prompt para o Claude Code)

## O que é
O **Banda Base** é o app da banda da **Base Jovem**, a classe de jovens da Escola Sabatina da Comunidade 21, em Marabá. A banda usa o app para:
- organizar as escalas;
- ver e montar o repertório;
- ensaiar com multitrack;
- conversar.

É um app **separado** do app da Base Jovem, mas da mesma família: entra com a **mesma conta** e tem um atalho "App da Base Jovem". A referência de funcionalidades é o Louvor Studio, com linguagem e identidade próprias.

Regras de linguagem:
- Fale **"banda"**, **"escala"** e **"música"**.
- O app é só da banda, então **não** use "ministério" nem "célula".
- Grupos pequenos da igreja são "PG", mas aqui quase não aparecem.

## Arquivos deste pacote
- `design/*.dc.html`: as telas que desenhei. São só **referência visual e de conteúdo**: cores, textos, layout e interações. Estão no formato de um editor de design, então **não** reaproveite esse código; reescreva em React.
- `screenshots/`: um print de cada tela, divididos em celular (390 × 844), PC (1440 × 900) e iPad (1180 × 820).
- `tokens.css`: cores, raios, fonte e movimento. **Use esses valores.**
- `icones/`: o ícone escolhido, "Noite verde", em SVG e PNG de 1024, 512, 192 e 180.
- `LEIA-ME.md`: o mapa das telas.

## Stack
- **Vite + React + TypeScript**, React Router, CSS com variáveis do `tokens.css` (ou Tailwind mapeado nesses tokens). Ícones de traço (lucide-react serve). **Sem emoji como ícone.**
- **PWA instalável**: manifest com os ícones de `icones/`, `theme_color #0B0E14` e service worker simples.
- **Responsivo** com três layouts:
  - **celular (até 767 px):** barra inferior com Início, Escalas, Músicas, Conversa e Eu;
  - **iPad (768–1279 px):** barra lateral estreita, só com ícones;
  - **PC (1280 px ou mais):** barra lateral com nome, atalho "App da Base Jovem" e usuário embaixo.
- **Dados:**
  - Use **Supabase** (Auth, Postgres, Realtime e Storage) atrás de uma camada `src/data/`; as telas nunca falam com o Supabase direto.
  - Configure por `.env` com `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.
  - **Sem `.env`, o app roda em modo demo** (localStorage e IndexedDB para o áudio), com os dados das telas como exemplo.
  - Crie as migrações em `supabase/migrations/` e ative RLS: só membros da banda leem os dados da banda; só líder e coordenador escrevem nas áreas de administração.

## Identidade (siga o `tokens.css`)
- **Cores e fonte:** fundo `#0B0E14`, cartões `#141922`, borda `#2A3344`, fonte **Outfit**.
- **Cor principal:** verde `#8BE36E`, com texto `#0B0E14` sobre ele.
- **Degradê da marca:** `#D8FA6A → #2FB36B` a 135°. Use no logo, nos cartões grandes de destaque (próxima escala, faixa "Você está no violão", tela de pronto) e no ícone.
- **Logo:** quadradinho com barras de áudio e "BANDA BASE." com o **ponto âmbar** `#FFB547`, mais o subtítulo "da família Base Jovem".
- **Cores de estado:** turquesa para confirmado e "só fone"; coral para "não pode", alertas e gravar.
- **Cores dos instrumentos:** estão nos tokens e valem para o Estúdio, as faixas e a estrutura.
- **Forma:** cantos de 22 px nos cartões e 13–16 px em botões e chips. Alvos de toque de pelo menos 44 px.
- **Movimento:**
  - telas entram com fade + 10 px em cascata;
  - toque com `scale(.97)` rápido;
  - "pop" só em momentos raros (salvou, pronto);
  - respeite `prefers-reduced-motion`.

## Papéis
- **Líder** e **Coordenador(a)**: veem "Administrar" (ícone de escudo no topo ou no menu).
- **Membro**: tudo menos administrar.
- Em Eu, a opção "Ver como membro" mostra as telas sem as opções de líder.

## Telas (siga os prints)

### Celular
1. **B1 · Início**
   - Saudação e cartão "Próxima escala" com Confirmar / Não posso.
   - "Ensaio pra sábado", com o progresso da banda e "Ensaiei" por música.
   - Mural, aniversário e "Dias que não posso".
2. **B2 · Escalas:** abas Próximas, Calendário e Quadro do mês (grade de funções × sábados). No quadro, toque num quadrinho vazio para escalar alguém. Atalho "Gerenciar escalas".
3. **B3 · Escala do sábado**
   - Horário, local, sua função e a cor da roupa.
   - Músicas com tom, quem canta e quantos ensaiaram.
   - Equipe por grupo (Louvor, Músicos, Técnica e mídia) com o status Confirmou / Pendente / Não pode.
   - Roteiro do culto, playlist no YouTube, "Pedir troca" e "Confirmar".
4. **B4 · Nova escala (passo a passo)**
   - Etapas: Quando e onde → Músicas → Ministro(a) → Músicos → Técnica e mídia → Revisar.
   - Usa o horário fixo e o modelo "Classe de sábado".
   - Avisa quem marcou que não pode no dia e termina em "Publicar escala".
5. **B5 · Músicas:** 48 no repertório, busca e filtros (Das próximas escalas, Com multitrack, Mais tocadas, Faz tempo), mais os atalhos Nova música, Planilha e Enviar pasta.
6. **B5b · Nova música:** detalhada mais abaixo.
7. **B6 · Ficha da música**
   - Tom da banda × original, BPM, compasso, YouTube e Spotify.
   - Recado pra banda, letra e quantas vezes foi tocada.
   - "Ouvir com multitrack" e "Carregar multitrack (.zip)".
8. **B7 · Estúdio:** detalhado mais abaixo.
9. **B7b · Carregar multitrack (.zip):** detalhado mais abaixo.
10. **B8 · Conversa:** abas Banda toda e Escala · Sáb 20 (só quem está na escala vê) e mural fixado.
11. **B9 · Administrar a banda**
    - **Organização:** Funções, Permissões, Equipes fixas e Identidade (logo e fundo).
    - **Agenda e acompanhamento:** Agenda fixa, Quadro do mês, Preencher o mês, Relatórios e Lixeira.
    - **Convite** com código (ex.: BB-4821), WhatsApp e link.
    - **Pessoas e permissões.**
12. **B10 · Eu**
    - Perfil e funções (+ função).
    - Calendário de "Dias que não posso" e quantas vezes quero servir por mês.
    - Minhas bandas, plano (pessoas e GB usados), "Ver como membro", tutorial e aparência.
    - "Abrir o app da Base Jovem" e Sair.

### PC e iPad
As mesmas áreas com mais espaço: Início, Escalas, Escala do sábado, Músicas + ficha lado a lado, Estúdio, Administrar, Carregar multitrack e Nova música.

## Funcionalidades em detalhe

### Nova música (B5b / PC 8 / iPad 8)
- **Campos:**
  - nome (o único obrigatório: sem ele, o campo fica coral com o aviso "Dá um nome pra música antes de salvar");
  - artista ou versão;
  - quem puxa a voz (vários);
  - momento do culto (Abertura, Louvor, Oração, Lição, Final).
- **Tom da banda:** grade com as 12 notas (C, C#, D, Eb, E, F, F#, G, Ab, A, Bb, B) e a opção "Tom menor".
- **BPM:**
  - − e + de 1 em 1, de 40 a 220;
  - **"Bater" (tap tempo):** média dos intervalos dos últimos até 6 toques, descartando toques com mais de 2,5 s de diferença.
- **Compasso:** 4/4, 3/4, 6/8 ou 2/4.
- **Estrutura:**
  - lista em ordem, montada com os botões "+ Intro", "+ Verso", "+ Pré-refrão", "+ Refrão", "+ Ponte", "+ Instrumental" e "+ Final";
  - tocar numa parte a remove;
  - partes repetidas ganham número (Verso 1, Verso 2);
  - cada parte tem sua cor.
- **Materiais:**
  - link do YouTube, letra (partes separadas por linha em branco) e link da cifra ou PDF;
  - opção **"Mandar a letra pro Base Lyrics"**: cria a música na biblioteca do Base Lyrics, separando os slides pelas linhas em branco. Se o Base Lyrics ainda não existir no seu código, deixe uma interface `lyricsSync` com implementação vazia.
- **Prévia da ficha (PC e iPad):** ao lado do formulário, atualiza ao vivo e mostra o tom no degradê, o BPM, o compasso, o número de partes e a barra da estrutura.
- **Ao salvar:**
  - a confirmação mostra "<nome> tá no repertório", com tom, BPM e compasso;
  - botões: "Carregar multitrack (.zip)" (abre o B7b com essa música selecionada), "Ver a ficha" e "Outra música".

### Carregar multitrack (.zip) — B7b / PC 7 / iPad 7
O fluxo tem quatro etapas, com indicador no topo: **1. Zip → 2. Separando → 3. Conferir → 4. Pronto**.

1. **Zip:**
   - Escolher a música, com a opção "+ Nova música".
   - Escolher a origem: arquivos do aparelho, Google Drive ou link do Dropbox/WeTransfer. Nesta versão, implemente **só arquivos do aparelho** e deixe as outras duas como "em breve".
   - No PC dá para arrastar e soltar; no celular, o seletor de arquivo aceita `.zip`.
   - Dica na tela: o nome do arquivo vira o nome da faixa; aceita WAV, MP3, M4A e AIFF; até 2 GB.
2. **Separando:**
   - Barra de progresso com as fases: Enviando o zip → Abrindo o zip → Separando as faixas → Lendo tom e andamento.
   - As faixas vão aparecendo na lista conforme são encontradas.
   - Botão para pular a animação.
3. **Conferir:**
   - Cartão com "N faixas separadas" e o tom, BPM e duração detectados.
   - Por faixa:
     - nome do instrumento, com o selo "auto" ou a abreviação reconhecida (ex.: "GTR → Guitarra"); tocar no nome troca o instrumento e o selo vira "você trocou";
     - nome do arquivo original;
     - botão "Só fone" / "Todos" (Click e Guia já vêm em "Só fone");
     - chave para incluir ou não.
   - Aviso quando uma faixa é mais curta: "09_Pad.wav é 9 s mais curta… Alinhei pelo começo".
   - Aviso do que ficou de fora (capa.jpg, LEIA-ME.txt, pasta __MACOSX).
   - Botões "Trocar zip" e "Salvar N faixas".
4. **Pronto:**
   - "N faixas no Estúdio", com um resumo de quais tocam só no fone.
   - Uma faixa colorida por instrumento.
   - Opção "Avisar a banda na Conversa", que posta uma mensagem automática no canal da banda.
   - Botões "Outro zip" e "Abrir no Estúdio".

**Como separar as faixas (implementação):**
- **Abrir o zip:** use **fflate** (`unzip` em streaming, com Web Worker). Não carregue o zip inteiro na memória.
- **O que ignorar:** `__MACOSX/`, arquivos que começam com `.` e o que não for áudio (`.wav .mp3 .m4a .aif .aiff .flac .ogg`). Liste os ignorados.
- **Nome → instrumento:** normalize (minúsculas, sem acento, sem número no começo, `_` e `-` viram espaço) e compare com a tabela abaixo. Sem correspondência, o instrumento fica "Outro" e o nome do arquivo vira o nome da faixa.
- **Tom e BPM pelo nome do zip ou dos arquivos:**
  - BPM: regex `(\d{2,3})\s?bpm`;
  - tom: `\b([A-G](#|b)?m?)\b`, preferindo o que vier perto de "tom", "key" ou entre parênteses.
- **Duração:** leia o cabeçalho WAV direto e, nos outros formatos, use `AudioContext.decodeAudioData`. Se uma faixa diferir mais de 1 s da mais longa, mostre o aviso e alinhe pelo início.
- **Envio:**
  - suba **cada faixa extraída** para o Supabase Storage (bucket `multitracks/<banda>/<musica>/`), com upload resumível (tus) e progresso real;
  - no modo demo, guarde no IndexedDB;
  - grave a tabela `tracks`: `music_id`, `name`, `instrument`, `color`, `file_path`, `duration_ms`, `headphones_only`, `order`, `enabled`;
  - mostre o espaço usado no plano (ver "Plano da banda" em Eu).
- **Celular:** se o zip passar de 1 GB, avise que pode demorar e sugira usar o PC.

| Instrumento | Palavras no nome do arquivo |
|---|---|
| Click | click, clique, metro, metronomo, met |
| Guia | guia, guide, cue, cues, contagem |
| Bateria | bateria, drums, drum, dr, kit, kick, snare, bumbo, caixa |
| Percussão | perc, percussao, percussion, shaker, cajon, loop |
| Baixo | baixo, bass, bx, sub |
| Violão | violao, acoustic, ac, aco, ag |
| Guitarra | guitarra, gtr, eg, electric, guit |
| Teclado | teclado, keys, key, piano, pno, synth, rhodes, organ |
| Pad | pad, pads, ambience, amb, strings |
| Vozes | voz, vozes, bgv, bv, backing, choir, coro, vox |

### Estúdio (B7 / PC 5 / iPad 5)
- **Player multitrack com Web Audio API:** um `GainNode` por faixa, todas tocando em sincronia a partir do mesmo `AudioContext`.
- **Faixas:** cada uma com cor, nome, barra de volume e os botões **M** (silenciar) e **S** (tocar só ela); o solo vale para uma faixa por vez.
- **Saída "Só fone":** com fone, essas faixas vão só para o canal esquerdo, ou para um destino separado se o navegador permitir `setSinkId`. Caso contrário, elas tocam junto e a tela avisa.
- **Navegação pela música:**
  - forma de onda com o trecho já tocado em verde;
  - chips das partes (Intro, Verso 1, Refrão…) que pulam para o ponto da música;
  - repetir a parte (loop).
- **"Tom e andamento":** muda velocidade (ex.: 80 %) sem mudar o tom e muda o tom sem mudar a velocidade. Use **SoundTouchJS** num AudioWorklet.
- **"Gravar minha voz":** grava com `MediaRecorder` por cima da música, e a gravação vira a faixa "Minha voz". O líder pode aprovar e liberar para a banda ouvir.
- **Botão "Carregar .zip"** leva ao B7b.

## Ordem de trabalho
1. Projeto, tokens, layout responsivo (barra inferior / barra lateral) e modo demo com os dados das telas.
2. Telas de leitura: Início, Escalas, Escala, Músicas, Ficha, Conversa, Eu.
3. Nova música (com tap tempo e estrutura).
4. Carregar multitrack (.zip) com fflate, detecção e o fluxo de 4 etapas.
5. Estúdio com Web Audio (M/S, partes, loop) e depois tom e andamento.
6. Nova escala (passo a passo) e Administrar.
7. Supabase (Auth com a mesma conta da Base Jovem, tabelas, RLS, Storage, Realtime na Conversa).

**Antes de codar, me mostre o plano** em poucos tópicos: pastas, tabelas e rotas. Rode o build e teste no celular (390 px) e no PC (1440 px) ao fim de cada etapa.

## Pronto quando
- As telas batem com os prints nos três tamanhos.
- Dá para criar uma música, carregar um zip real de multitracks, ver as faixas separadas com o instrumento certo, salvar e tocar no Estúdio com M/S funcionando.
- Funciona offline no modo demo e sincroniza com o Supabase quando o `.env` existe.
- Acessibilidade:
  - todo botão de ícone tem `aria-label`;
  - as chaves usam `role="switch"`;
  - o progresso usa `aria-live`;
  - o contraste é de pelo menos 4,5:1;
  - funciona com `prefers-reduced-motion`.
