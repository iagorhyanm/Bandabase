# Banda Base

App da banda da Base Jovem: escalas, músicas, multitrack e conversa. Vite + React + TypeScript, PWA, tudo na Hostinger. O plano completo está em [`PLANO.md`](PLANO.md) e o design em [`banda-base/`](banda-base/).

## Rodar

```bash
npm install
npm run dev
```

Sem `VITE_API_URL`, o app roda em **modo demo**: os dados ficam no navegador, com os exemplos das telas.

## Layouts
- Celular (até 767 px): barra inferior.
- iPad (768–1279 px): barra lateral só com ícones.
- PC (1280 px ou mais): barra lateral com nome, atalho "App da Base Jovem" e usuário.

## No ar (Hostinger)
| O quê | Endereço | Tipo de site |
|---|---|---|
| App | https://banda.bylab21.com | Node.js · Vite, saída `dist`, `npm run build` |
| Servidor | https://api-banda.bylab21.com | Node.js · entrada `server/index.js` |

- Cada push no branch `claude/compassionate-keller-st2apd` publica os dois sites sozinho.
- Banco: MySQL `u280212529_banda`. Tabela única `banda_state`, criada pelo servidor ao iniciar.
- Variáveis do **servidor** (hPanel → Node.js → Variáveis): `DB_HOST=127.0.0.1`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `BASE_API_URL=https://api-base.bylab21.com`, `ALLOWED_ORIGINS=https://banda.bylab21.com`. Opcional `FILES_DIR` (padrão `~/banda-arquivos`).
- Variáveis do **app** (usadas no build): `VITE_API_URL=https://api-banda.bylab21.com`, `VITE_BASE_APP_URL`, opcional `VITE_MODEL_URL`.
- Senhas só nas variáveis da Hostinger, nunca no repositório.
- Login: a mesma conta do app da Base Jovem. A primeira pessoa a entrar cria a banda e vira líder. As outras entram com o código de convite (o link `/?convite=BB-1234` já preenche o código).

## Separar faixas com IA
- Tela `/estudio/:id/separar`. Só Líder e Coordenador(a): o botão some para Membro, a rota mostra "Só líderes…" e o servidor recusa faixas com `source: "ai_split"` de quem não é líder.
- A IA (Demucs htdemucs, 4 faixas, via `demucs-web` + `onnxruntime-web`) roda num Web Worker no aparelho: WebGPU quando tem, senão WASM.
- O modelo (172 MB) é baixado uma vez do Hugging Face e fica guardado no aparelho (Cache Storage `banda-ia`). Para servir da Hostinger: suba o `.onnx` em `public/models/` e defina `VITE_MODEL_URL=/models/htdemucs_embedded.onnx`.
- Processa em blocos de 30 s guardados no IndexedDB: se o app fechar, aparece "Continuar de onde parou".
- No fim: tom e BPM (só preenche se a música não tiver), click nas batidas, selo limpa/com vazamento, MP3 320 kbps, envio igual ao "Carregar multitrack".
- Ainda não: 6 faixas e voz principal × backing (não há modelo pronto pro navegador). Aparecem como "em breve".
