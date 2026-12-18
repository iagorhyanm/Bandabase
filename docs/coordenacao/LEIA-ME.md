# Banda Base · sistema da coordenação (versão 2)

O Banda Base mudou de ideia: **só a coordenadora da banda (Duda) usa o sistema**. A banda não instala app nem faz login: recebe **links**, digita o nome e responde.

## O que tem aqui

| Pasta / arquivo | O que é |
|---|---|
| `PROMPT-banda-base-v2-claude-code.md` | O prompt para colar no Claude Code. Ele transforma o Banda Base que já está rodando na Hostinger nesse modelo novo. |
| `tokens.css` | Cores, degradê, raios, fonte e movimento (estilo Noite verde). |
| `design/` | As 15 telas novas + o ícone, só como referência visual. |
| `screenshots/celular` | O sistema da Duda no celular (11 prints, com cada etapa e aba). |
| `screenshots/pc` | O sistema da Duda no PC (7 prints). |
| `screenshots/links` | O que a banda vê quando abre um link (4 prints). |
| `icones/` | O ícone Noite verde em SVG e PNG (1024, 512, 192 e 180). |

## Como usar
1. Abra o Claude Code **na pasta do projeto do Banda Base que já existe**.
2. Coloque esta pasta `banda-base-coordenacao/` dentro do projeto.
3. Cole o conteúdo do `PROMPT-banda-base-v2-claude-code.md`.
4. Ele vai mostrar um plano antes de mexer em tudo. Confira e mande seguir.

## Mapa das telas

**Sistema da Duda (celular 390 × 844 e PC 1440 × 900)**
| Área | Celular | PC |
|---|---|---|
| Início | DInicio | DWInicio |
| Escala do mês (Disponibilidade → Montar → Confirmações) | DEscala | DWEscala |
| Músicas | DMusicas | DWMusicas (lista + kit lado a lado) |
| Kit da música | DKit | dentro de DWMusicas |
| Ensaios (lote de ensaio) | DEnsaio | DWEnsaio |
| Pessoas, tags e link | DAdmin | DWAdmin |

**Links da banda (celular, sem login)**
| Tela | Arquivo |
|---|---|
| Quem é você? (autocompletar o nome) | LEntrar |
| Disponibilidade: os sábados que não pode | LDisponibilidade |
| Minha escala: OK ou Não posso | LEscala |
| Ensaio: ouvir as partes e ler a cifra | LEnsaio |

## O que saiu
- Login da banda, Conversa, Eu, Estúdio com multitrack e **Separar faixas com IA**.

## Os fluxos em uma linha
- **Escala:** Duda manda o link → cada um marca os sábados que não pode → Duda toca em "Gerar escala" → ajusta → "Enviar pra banda" → o mesmo link mostra a escala → cada um dá OK ou "Não posso" → Duda vê as confirmações.
- **Kit:** Duda cria a música, sobe as partes (voz, violão, bateria…) e copia o link do kit.
- **Ensaio:** Duda monta o lote com data, local e ordem das músicas e manda o link.

Os prints foram tirados sem a fonte Outfit carregada. No app, com a fonte, o texto fica um pouco diferente. Os nomes, músicas e datas são de exemplo.
