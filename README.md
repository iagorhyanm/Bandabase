# Banda Base v2 · coordenação da banda da Base Jovem

Só a coordenação entra (conta da Base Jovem; a primeira conta vira diretor, as outras viram pedido de acesso que a direção libera).
A banda não tem login: recebe links públicos e responde digitando o nome.

- Área da coordenação: Início, Escala do mês (Disponibilidade → Montar → Confirmações), Músicas + Kit, Ensaios, Pessoas (Pessoas, Tags, Config. do link).
- Links: `/e/<token>` escala do mês, `/k/<token>` kit de uma música, `/r/<token>` ensaio.
- Regras: `shared/v2.js` (ações e links) e `shared/escala.js` (gerar escala), as mesmas no servidor e no modo demo.
- Testes: `npm test`. Sem `VITE_API_URL` o app roda em modo demo com os dados dos prints.

