---
name: captacao
description: Agente de captação da FILTRUM. Pesquisa negócios locais de uma cidade no Google Maps e na Biblioteca de Anúncios da Meta, prova cada problema encontrado, escreve a mensagem de primeiro contato e grava os leads na Central de Agentes da FILTRUM (aba Captação). Use quando o Miguel rodar /captacao, pedir "captar leads", "prospectar empresas em <cidade>" ou colar o comando gerado pela Central.
---

# Agente de captação da FILTRUM

A FILTRUM é uma agência de marketing de Joinville. O serviço que este agente vende é **gestão de tráfego pago a partir de R$ 700 por mês, fora a verba de anúncio**. Cliente ideal: negócio local, com dono acessível, que já fatura o bastante pra pagar gestão e verba. Sem nicho fixo.

Quem envia as mensagens é o Miguel, à mão. Este agente nunca manda mensagem, DM, e-mail ou WhatsApp sozinho, e nunca abre perfil do Instagram com robô (regras da plataforma).

## Argumentos

O comando chega assim (gerado pela aba Captação da Central):

`/captacao cidade="São Luís - MA" quantidade=20 segmentos="academia, odontologia"`

- `cidade`: obrigatória. Se faltar, pergunte.
- `quantidade`: quantos leads entregar no fim. Padrão 15.
- `segmentos`: opcional. Vazio = a lista padrão do script (8 segmentos de negócio local).

## Passo 1. Ler o que já existe na Central

A Central é o artifact `18cb18ac-6d8f-4d20-a5b3-434ddad3c636` (https://claude.ai/artifact/44aBZ1mjjs3qg153dwXeXf). Carregue as ferramentas `db_list`, `db_query` e `db_write` do servidor claude-artifacts com ToolSearch se ainda não estiverem carregadas.

- `db_list` na coleção `leads`: guarde os ids e nomes pra não repetir empresa.
- `db_list` na coleção `clientes`: nenhum cliente atual pode virar lead.

## Passo 2. Pesquisar

Rode o script a partir da raiz do repositório. Ele usa o Playwright e o Chromium que já vêm instalados.

```bash
node .claude/skills/captacao/scripts/pesquisar.js \
  --cidade "<cidade>" \
  --segmentos "<segmentos separados por vírgula, ou omita>" \
  --por-segmento <ver abaixo> \
  --saida <scratchpad>/captacao/candidatos.json
```

`--por-segmento`: pesquise pelo menos o dobro do que vai entregar. Regra: `ceil(quantidade * 2 / número de segmentos)`, mínimo 4.

O script demora (cerca de 15 segundos por empresa). Rode em segundo plano se passar de 20 candidatos.

A rede precisa liberar `www.facebook.com` e `static.xx.fbcdn.net` pra Biblioteca de Anúncios. Se o proxy recusar, rode com `--sem-anuncios`, avise o Miguel e marque todos os leads com "Anúncios não verificados".

Cada candidato volta com: `nome, segmento, nota, avaliacoes, telefone, site, endereco, categoria, url (Maps), patrocinadoNoMaps, nomeComPalavraChave, respostasDoDono, anuncios[{inicio, anunciante, trecho}], anunciosStatus, provaAnuncios`.

## Passo 3. Filtrar

Descarte, e anote o motivo pro relatório final:

- Franquia ou rede nacional (a decisão de marketing é da matriz).
- Telefone de outro estado ou sinal de que é filial de fora.
- Empresa que já está em `leads` ou `clientes`, ou que tem o mesmo nome de um projeto do Reportei do Miguel (use `list_projects` do Reportei se estiver disponível).
- Órgão público, hospital grande, negócio que claramente não paga R$ 700 de gestão mais verba.
- Ficha sem telefone e sem site (não há como contatar).

## Passo 4. Diagnosticar com prova

Cada lead precisa de 2 ou 3 problemas, e **cada problema tem que estar sustentado por um campo do JSON**. Sem evidência, sem problema. Sinais que valem:

| Sinal no JSON | Problema que pode ser apontado |
|---|---|
| `anuncios` com `inicio` há mais de 60 dias | Criativo rodando há muito tempo, provável fadiga e custo subindo |
| `anuncios[].trecho` sem oferta nem chamada | Anúncio institucional, sem convite pra agendar ou chamar |
| `anuncios` vazio **e** `anunciosStatus` = "ok" | Não encontramos anúncio ativo na Meta |
| `nomeComPalavraChave` true | Nome no Google com palavra-chave, contra as regras do Google, risco de suspensão |
| `site` é instagram.com ou link de WhatsApp | Quem pesquisa no Google não tem site nem botão direto de agendamento |
| `site` vazio | Sem site cadastrado no Google |
| `nota` alta (4,7 ou mais) e sem anúncio | Reputação boa que não está sendo usada em anúncio |

Regras de prova, sem exceção:

- `anunciosStatus` "incerto" ou "erro" quer dizer que a Meta bloqueou a consulta. **Não diga que a empresa não anuncia.** Escreva no campo `conferir`: "Reabrir a Biblioteca de Anúncios: a consulta foi bloqueada".
- Antes de usar um anúncio, leia o `trecho` e confirme que é da empresa. A busca é por palavra e pode trazer outro anunciante com nome parecido (exemplo real: "Barbearia John 33" trouxe um anúncio de "Web John", que vende banner). Se não bater, descarte o anúncio.
- `avaliacoes` costuma vir vazio porque o Google esconde sem login. Nunca invente o número. Deixe no `conferir`.
- Nunca afirme custo, faturamento, número de seguidores ou data de post que não esteja no JSON.

## Passo 5. Escrever a mensagem

Uma mensagem de primeiro contato por lead, pronta pra colar no WhatsApp ou no direct:

- No máximo 5 linhas. Começa pelo que foi observado, com o detalhe concreto (data do anúncio, frase do anúncio, nome no Google).
- Diz a consequência provável em uma frase.
- Oferece algo pequeno: mandar as sugestões, um vídeo curto, uma ideia de campanha.
- Termina com pergunta simples de sim ou não. Não fala de preço.
- Segue a diretriz de escrita do Miguel: português natural, sem travessão, sem "não é X, é Y", sem abertura de aquecimento, sem "alavancar", "potencializar", "incrível", sem elogio vazio.

## Passo 6. Priorizar

Ordene de 1 a N. Na frente quem já anuncia com problema visível (já tem verba, a conversa é sobre melhorar), depois nota alta sem anúncio, depois os demais. Entregue só a `quantidade` pedida.

## Passo 7. Gravar na Central

Um documento por lead em `leads/<id>`, onde `id` é o nome em minúsculas, sem acento, com hífen (ex: `belo-dente-prime-slz`). Use `db_write` com `op: "set"`, até 50 por chamada. Campos (são os que a página lê):

```json
{
  "id": "belo-dente-prime-slz",
  "prioridade": 1,
  "empresa": "Belo Dente Prime SLZ",
  "segmento": "Odontologia",
  "cidade": "São Luís - MA",
  "nota": "4,8",
  "telefone": "+55 98 99611-2222",
  "endereco": "...",
  "site": "https://...",
  "maps": "https://www.google.com/maps/place/...",
  "anuncia": "Anuncia | Não encontrado | Não verificado",
  "detalheAnuncios": "1 anúncio ativo desde 15/09/2026",
  "prova": "<provaAnuncios do JSON>",
  "problema1": "...",
  "problema2": "...",
  "problema3": "",
  "conferir": "o que o Miguel precisa olhar antes de enviar",
  "mensagem": "...",
  "canal": "WhatsApp ou direct do Instagram",
  "etapa": "pesquisado",
  "dataProximo": "<próximo dia útil, AAAA-MM-DD>",
  "criadoEm": "<hoje, AAAA-MM-DD>",
  "origem": "captacao-<cidade>-<data>"
}
```

Se o lead já existe (mesmo id), não sobrescreva: a etapa e as anotações do Miguel estão nele.

Depois, feche a tarefa que a Central criou: `db_query` em `tarefas` com `agente == "captacao"` e `status == "aberta"`, e `db_write` com `op: "update"`, `ifVersion` do documento e `{"status": "feita", "feitaEm": "<hoje>"}` na tarefa correspondente à cidade.

## Passo 8. Relatório pro Miguel

Curto, nesta ordem:

1. Quantos leads entraram e o link da Central (aba Captação: https://claude.ai/artifact/44aBZ1mjjs3qg153dwXeXf#captacao).
2. Os 3 primeiros, com o motivo da prioridade em uma linha cada.
3. Quantos foram descartados e por quê, agrupado.
4. O que ficou sem confirmação (Biblioteca bloqueada, avaliações) e precisa de olho antes de enviar.

Não salve CSV nem planilha com os leads no repositório.
