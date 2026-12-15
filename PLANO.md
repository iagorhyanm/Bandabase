# Banda Base · plano

App da banda da Base Jovem. Tudo na **Hostinger**, no mesmo modelo do app da Base Jovem (repositório `Base-`). **Sem Supabase.**

## Hospedagem
- **App:** `banda.bylab21.com` (confirmado) (site Vite, saída `dist`, variável `VITE_API_URL`).
- **Servidor:** `api-banda.bylab21.com` (site Node.js, entrada `server/index.js`, sem framework).
- **Banco:** o MySQL da Base Jovem. O servidor da banda só **lê** as contas (`devices`) e as sessões (`sessions`) da Base, e guarda os dados da banda nas próprias tabelas `banda_*`. Assim a conta é a mesma nos dois apps.
- **Login:** o servidor da banda repassa o e-mail e a senha para `api-base.bylab21.com/api/rpc/login` e devolve a sessão. Não precisa mexer no servidor da Base.
- **Áudio das multitracks:** em disco, numa pasta fora do `public_html` (`FILES_DIR`). O envio é em pedaços de 8 MB, que podem ser retomados, com progresso real. O servidor entrega as faixas com suporte a `Range`.
- **Tempo real:** como na Base. SSE em `/api/stream`, com a tabela `banda_changes`. Se a conexão cair, o app pergunta "o que mudou?" a cada 1,5 s.
- **Base Lyrics:** "Mandar a letra pro Base Lyrics" chama a operação `songSave` do servidor da Base, com a sessão da pessoa (precisa da tag Telão).
- **Variáveis do servidor:** `DB_*` (as mesmas da Base), `BASE_API_URL`, `ALLOWED_ORIGINS`, `FILES_DIR`.
- **Modo demo:** sem `VITE_API_URL`, tudo fica no navegador (localStorage e IndexedDB para o áudio).

## Pastas
```
banda-base/          pacote de design (referência)
public/              manifest, service worker, ícones, .htaccess
server/              index.js (rotas), mysql-store.js, migrations/
shared/              regras (papéis, permissões, instrumentos) usadas no servidor e no demo
src/
  styles/            tokens.css e estilos do app
  layout/            Shell: barra inferior (< 768), lateral só com ícones (768–1279), lateral completa (≥ 1280)
  components/        Logo, Avatar, Card, Chip, Switch, etapas...
  screens/           uma pasta por tela
  data/              a única camada que conhece a origem dos dados (demo ou servidor)
  multitrack/        worker com fflate, nome → instrumento, tom e BPM pelo nome, duração
  audio/             motor do Estúdio (Web Audio, M/S, loop, SoundTouch, gravação)
```

## Tabelas (MySQL)
`banda_bands`, `banda_members` (papel, funções, vezes por mês), `banda_invites`, `banda_unavailable`, `banda_songs`, `banda_song_parts`, `banda_tracks`, `banda_files`, `banda_rehearsals`, `banda_schedules`, `banda_schedule_songs`, `banda_schedule_slots`, `banda_swaps`, `banda_messages`, `banda_posts`, `banda_roles`, `banda_fixed_teams`, `banda_agenda`, `banda_trash`, `banda_changes`.

Permissões no servidor: só membros leem os dados da banda, e só líder e coordenador escrevem nas áreas de administração. O canal de uma escala é lido só por quem está nela.

## Rotas
`/` · `/escalas` · `/escalas/nova` · `/escalas/:id` · `/musicas` · `/musicas/nova` · `/musicas/:id` · `/musicas/:id/multitrack` · `/estudio/:id` · `/conversa/:canal?` · `/admin` · `/eu` · `/entrar`

## Etapas
1. Projeto, tokens, layout responsivo e modo demo com os dados das telas.
2. Telas de leitura: Início, Escalas, Escala, Músicas, Ficha, Conversa e Eu.
3. Nova música (tap tempo e estrutura).
4. Carregar multitrack (.zip) com fflate.
5. Estúdio (Web Audio, M/S, partes, loop, tom e andamento).
6. Nova escala e Administrar.
7. Servidor na Hostinger (Node e MySQL, login com a conta da Base, arquivos, tempo real).
