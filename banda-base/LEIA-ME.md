# Banda Base · pacote completo

O Banda Base é o app da banda da Base Jovem: escalas, repertório, multitrack e conversa. É da mesma família da Base Jovem, mas tem identidade própria, o estilo **Noite verde**.

## O que tem aqui

| Pasta / arquivo | O que é |
|---|---|
| `PROMPT-banda-base-claude-code.md` | O prompt para colar no Claude Code e construir o app. Traz a stack, as telas, a lógica do zip das multitracks, o Estúdio e a ordem de trabalho. |
| `tokens.css` | Cores, degradê, raios, fonte e movimento. |
| `design/` | As 29 telas do canvas, para usar como referência visual. |
| `screenshots/celular`, `pc`, `ipad` | Um print de cada tela. |
| `icones/` | O ícone escolhido, Noite verde, em SVG e PNG (1024 para as lojas, 512 e 192 para o PWA, 180 para o iPhone). |

## Como usar
1. Crie uma pasta nova para o projeto e coloque este pacote dentro dela.
2. Abra o Claude Code nessa pasta e cole o conteúdo do `PROMPT-banda-base-claude-code.md`.
3. Ele vai mostrar um plano antes de começar. Confira e mande seguir.

## Mapa das telas

**Celular (390 × 844)**
| Código | Tela | Arquivo |
|---|---|---|
| B0 | Ícone do app | IconeApp |
| B1 | Início | BInicio |
| B2 | Escalas | BEscalas |
| B3 | Escala do sábado | BEscala |
| B4 | Nova escala (passo a passo) | BNova |
| B5 | Músicas | BRepertorio |
| B5b | Nova música | BNovaMusica |
| B6 | Ficha da música | BMusica |
| B7 | Estúdio (multitrack) | BEstudio |
| B7b | Carregar multitrack (.zip) | BMultitrack |
| B8 | Conversa | BConversa |
| B9 | Administrar a banda | BAdmin |
| B10 | Eu | BEu |

**PC (1440 × 900) e iPad (1180 × 820)**
| Código | Tela | PC | iPad |
|---|---|---|---|
| 1 | Início | BWInicio | BTInicio |
| 2 | Escalas | BWEscalas | BTEscalas |
| 3 | Escala do sábado | BWEscala | BTEscala |
| 4 | Músicas + ficha | BWMusicas | BTMusicas |
| 5 | Estúdio | BWEstudio | BTEstudio |
| 6 | Administrar a banda | BWAdmin | BTAdmin |
| 7 | Carregar multitrack (.zip) | BWMultitrack | BTMultitrack |
| 8 | Nova música | BWNovaMusica | BTNovaMusica |

## Fluxos principais
- **Criar música:** Músicas → Nova música → Salvar → Carregar multitrack (.zip).
- **Multitrack:** Zip → Separando → Conferir → Pronto → Abrir no Estúdio.
- **Escala:** Escalas → Nova escala (Quando e onde → Músicas → Ministro(a) → Músicos → Técnica e mídia → Revisar) → Publicar.
- **Ensaiar:** Início ou Ficha da música → Estúdio, com M/S por faixa, partes, loop, tom e andamento.

## Identidade em uma linha
Fundo `#0B0E14`, verde `#8BE36E`, degradê `#D8FA6A → #2FB36B`, ponto âmbar `#FFB547` no "BANDA BASE." e fonte Outfit.

Os prints foram tirados sem a fonte Outfit carregada. No app, com a fonte, o texto fica um pouco diferente.
