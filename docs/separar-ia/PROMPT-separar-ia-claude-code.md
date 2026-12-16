# Banda Base — nova função: Separar faixas com IA (prompt para o Claude Code)

## Contexto
O **Banda Base** (app da banda da Base Jovem) **já está pronto, publicado na Hostinger e em uso**. Este pacote adiciona **uma função nova** ao app que já existe.

**Antes de qualquer coisa, leia o código atual.** Não recrie telas, não troque a stack e não mude o que já funciona.

Pontos para encontrar no código antes de começar:
- a tela do **Estúdio** e o player multitrack;
- a tabela de faixas (no prompt original era `tracks`) e o bucket de multitracks no Supabase Storage;
- o sistema de papéis (Líder/Diretor, Coordenador(a), Membro) e a tela Administrar → Permissões;
- o fluxo "Carregar multitrack (.zip)". A separação deve **gravar as faixas do mesmo jeito**, para o Estúdio não ver diferença.

Se algum nome for diferente do que está escrito aqui, **use o que já existe no código** e me diga o que adaptou.

## Arquivos deste pacote
- `design/BSeparar.dc.html` (celular), `design/BWSeparar.dc.html` (PC) e `design/BTSeparar.dc.html` (iPad): a tela nova, com as 4 etapas interativas.
- `design/BEstudio.dc.html`, `design/BWEstudio.dc.html` e `design/BTEstudio.dc.html`: o Estúdio com o botão novo "Separar faixas", que tem a etiqueta **LÍDER**. Só esse botão mudou nessas telas.
- `screenshots/`: prints das etapas.

Os `.dc.html` são **só referência visual** (formato de um editor de design); reescreva em React no padrão do projeto. As cores e a fonte são as que o app já usa.

## O que é a função
Um líder envia **um áudio já mixado** (MP3, WAV ou M4A). O app separa voz, bateria, baixo, guitarra, teclado e outros em faixas, como o Moises, e salva no Estúdio da música.

**Tudo roda no navegador do aparelho**, sem servidor de IA e sem API paga. A Hostinger só entrega os arquivos do site, incluindo os arquivos do modelo.

## Quem pode usar
- **Só Líder/Diretor e Coordenador(a).**
- **Membro:**
  - não vê o botão "Separar faixas" no Estúdio, nem no modo "Ver como membro";
  - não acessa a rota `/estudio/:musica/separar`. Se abrir o link, aparece "Só líderes podem separar faixas" com um botão para voltar.
- **A regra vale também no banco:**
  - RLS no Supabase: só esses papéis inserem faixas com `source = 'ai_split'`;
  - Storage: só esses papéis escrevem no caminho das faixas separadas.
- **Administrar → Permissões:** adicione a linha "Separar faixas com IA", marcada para Líder e Coordenador. Se já existir uma tabela de permissões por papel, use ela.

## Onde usar
- Feito para o **iPad, com o app instalado na Tela de Início (PWA)**, e para o computador.
- No celular a tela abre, mas mostra o aviso vermelho "Melhor no iPad ou no computador".

## As telas (siga os prints)
**No topo:** voltar, eyebrow "ESTÚDIO · SEPARAR FAIXAS" com a etiqueta âmbar "SÓ LÍDERES" e o nome da música. Logo abaixo, o indicador das etapas **1. Áudio · 2. Separando · 3. Ouvir · 4. Pronto**.

1. **Áudio:**
   - Área para soltar o arquivo (PC) ou "Escolher áudio" (iPad: abre o app Arquivos).
   - Cartão "A IA roda aqui no iPad: sem servidor e sem custo".
   - "Pra qual música?", com "+ Nova música" (a tela de nova música que já existe).
   - **Separar em:**
     - 2 faixas: voz e instrumental;
     - 4 faixas: voz, bateria, baixo e outros;
     - 6 faixas: voz, bateria, baixo, guitarra, teclado e outros (padrão).
   - **Extras:**
     - "Separar voz principal e backing";
     - "Criar click e guia";
     - qualidade "Rápida" ou "Alta qualidade".
   - Rodapé: "Só Líder/Diretor e Coordenador podem separar…".
2. **Separando:**
   - Barra de progresso com o progresso **real** e as fases: Baixando a IA (só na 1ª vez) → Lendo a música (tom e BPM) → Separando a voz → Separando os instrumentos → Enviando as faixas pra banda.
   - Tempo restante calculado pelo ritmo real.
   - Aviso âmbar: "Deixe esta tela aberta e o iPad na tomada. Quem está separando é o próprio iPad: se fechar o app, a separação para."
   - Ao lado, a música vira faixas coloridas conforme cada uma fica pronta.
3. **Ouvir:**
   - Play/pause e o comparador **Original × Separado**.
   - Por faixa: cor, nome, forma de onda com o cursor, M (silenciar), S (ouvir só ela) e o selo "limpa" ou "com vazamento".
   - "Separar de novo" (volta com Alta qualidade) e "Salvar N faixas no Estúdio".
4. **Pronto:** "N faixas no Estúdio", chips das faixas, "Outra música" e "Abrir no Estúdio". Click e Guia já vêm como "só fone".

## Como implementar a IA no navegador
- **Modelo:** use **demucs-onnx** (MIT), que exporta o Demucs v4 (Meta) para ONNX, rodando com **onnxruntime-web**.
  - 2 e 4 faixas: `htdemucs` (Alta qualidade: `htdemucs_ft`).
  - 6 faixas: `htdemucs_6s`.
  - No modo 2 faixas, some tudo que não é voz para formar o "Instrumental".
  - O guia de navegador do demucs-onnx (template Vite + React + TS) é o ponto de partida.
  - Se ficar lento demais no iPad, compare com `sevagh/free-music-demixer` (WASM, MIT) e `nikhilunni/demucs-rs` (WebGPU, Apache 2.0).
- **Aceleração:**
  - **WebGPU primeiro.** Se não houver, WASM com SIMD e threads; se não der, WASM com uma thread só (mais lento, mas funciona).
  - Mostre na tela, discretamente, qual modo está rodando.
- **Web Worker:** toda a inferência num worker, para a tela não travar.
  - Processe em pedaços de cerca de 10 s com sobreposição e una as bordas com crossfade.
  - O worker manda o progresso real para a tela.
- **Arquivos do modelo:**
  - Sirva os `.onnx` da própria hospedagem (por exemplo `/models/`), com `Content-Type: application/octet-stream` e cache longo no `.htaccess`.
  - Na primeira vez, baixe e guarde no **Cache Storage ou OPFS**, mostrando o tamanho e o progresso do download. Depois, use offline.
  - Baixe só o modelo da opção escolhida.
- **Headers de isolamento (cuidado com o resto do app):**
  - As threads do WASM exigem `crossOriginIsolated`, ou seja, `Cross-Origin-Opener-Policy: same-origin` e `Cross-Origin-Embedder-Policy`.
  - Aplicar isso no site todo **pode quebrar** áudios do Supabase Storage, fontes, embeds do YouTube e o login.
  - **Prefira** fazer a separação como uma entrada separada do Vite (por exemplo `separar.html`) e aplicar os headers **só nesse arquivo** pelo `.htaccess`, usando `COEP: credentialless`.
  - Se preferir não usar isolamento, rode em WebGPU, que não precisa dele, ou em WASM de uma thread.
  - **Teste o app inteiro depois** de mexer nos headers.
- **Tela ligada e segundo plano:**
  - Use a **Screen Wake Lock API** durante a separação.
  - Se o app for para segundo plano (o Safari suspende), pause, salve o progresso e, ao voltar, mostre "Continuar de onde parou".
- **Memória e limites:**
  - Decodifique com `decodeAudioData` e converta para 44,1 kHz estéreo.
  - Limite de 10 min por música no iPad.
  - Se faltar memória, mostre "Tente em 4 faixas ou na qualidade Rápida".
  - Libere os buffers de cada pedaço depois de usá-los.
- **Voz principal × backing:**
  - É uma segunda passada sobre a faixa de voz, com um modelo de karaokê em ONNX (por exemplo, um MDX "Karaoke" da família UVR).
  - Se não houver modelo compatível ou o iPad não aguentar, deixe a opção desligada com o rótulo "em breve", sem quebrar o resto.
- **Tom, BPM e click:**
  - BPM: detecção de batidas na faixa de bateria (`web-audio-beat-detector` ou `essentia.js`).
  - Tom: perfil de croma (`essentia.js` KeyExtractor). Preencha na música só se ela ainda não tiver tom e BPM cadastrados.
  - Click: gerado nas batidas detectadas com `OfflineAudioContext`.
  - Guia: por enquanto, só contagem antes de cada parte, se a estrutura da música estiver cadastrada.
- **Selo de qualidade:** energia de vazamento entre as faixas. Acima de um limite, o selo é "com vazamento".
- **Salvar:**
  - codifique cada faixa em MP3 de 320 kbps num worker (por exemplo lamejs);
  - suba para o mesmo bucket das multitracks com upload resumível — é a fase "Enviando as faixas pra banda";
  - grave na tabela de faixas com `source = 'ai_split'`, instrumento, cor, duração e `headphones_only = true` para Click e Guia.
- **Progresso salvo:** guarde os pedaços prontos no IndexedDB, para retomar se a separação for interrompida. Apague depois de salvar.

## Ordem de trabalho
1. **Me mostre o plano** em poucos tópicos: arquivos novos, o que muda no Estúdio, no Admin e no banco, e como vai tratar os headers.
2. Permissões: botão só para líderes, rota protegida, RLS e a linha em Administrar.
3. A tela com as 4 etapas, primeiro com **dados simulados**, para eu aprovar o visual no iPad.
4. A IA de verdade: o worker com demucs-onnx em 4 faixas, depois 6 faixas e depois Alta qualidade.
5. Tom, BPM, click e o selo de qualidade.
6. Voz principal × backing, se der certo no iPad.
7. Rode o build, teste o app inteiro (para conferir que os headers não quebraram nada) e me diga como publicar na Hostinger.

## Pronto quando
- Um Líder ou Coordenador, no iPad com o app instalado, envia uma música mixada, separa em 6 faixas no próprio aparelho, ouve, salva e abre no Estúdio com M/S funcionando.
- Um Membro não vê nem acessa a função, e o banco recusa a gravação se ele tentar.
- Fechar o app no meio não perde tudo: dá para continuar.
- O resto do app continua funcionando igual depois da mudança de headers.
- Acessibilidade:
  - todo botão de ícone tem `aria-label`;
  - as chaves usam `role="switch"`;
  - o progresso usa `aria-live`;
  - funciona com `prefers-reduced-motion`.
