# Banda Base · nova função: Separar faixas com IA

Este pacote é só uma atualização do Banda Base, que já está no ar. Ele não reconstrói o app.

## O que tem aqui
| Arquivo | O que é |
|---|---|
| `PROMPT-separar-ia-claude-code.md` | O prompt para colar no Claude Code, dentro da pasta do projeto que já existe. |
| `design/` | As telas novas (BSeparar, BWSeparar, BTSeparar) e o Estúdio com o botão "Separar faixas" (BEstudio, BWEstudio, BTEstudio). |
| `screenshots/` | Prints das etapas no celular, iPad e PC. |

## Como usar
1. Abra o Claude Code **na pasta do projeto do Banda Base** que já está funcionando.
2. Coloque esta pasta dentro do projeto (por exemplo em `docs/separar-ia/`).
3. Cole o conteúdo do prompt. Ele vai ler o código atual e mostrar um plano antes de mexer.
4. Vá aprovando etapa por etapa, testando no iPad a cada uma.

## Resumo da função
- **Quem pode:** só Líder/Diretor e Coordenador(a).
- **Onde:** iPad (app instalado na Tela de Início) e computador. No celular aparece um aviso.
- **Como:** a IA (Demucs) roda no próprio navegador. Não precisa de servidor nem de API paga, e a Hostinger continua como está.
- **Fluxo:** Áudio → Separando → Ouvir → Pronto → Abrir no Estúdio.

## Atenção
- A separação leva alguns minutos por música no iPad; quanto mais novo o iPad, mais rápido.
- Para usar todos os núcleos do processador, o site precisa de configurações especiais no `.htaccess`. O prompt pede para aplicar isso só na tela de separação e testar o app inteiro depois, para não quebrar o resto.
- A separação entre voz principal e backing pode não rodar no iPad. Nesse caso, ela fica como "em breve".
- Alguns prints de "Ouvir" e "Pronto" foram tirados antes da etiqueta "SÓ LÍDERES" ir para o topo. A etiqueta vale para todas as etapas.
