---
name: captacao
description: Agente de captação da FILTRUM. Pesquisa negócios locais de uma cidade no Google Maps e na Biblioteca de Anúncios da Meta, prova cada problema encontrado, escreve a mensagem de primeiro contato e grava os leads na Central de Agentes da FILTRUM (aba Captação). Use quando o Miguel rodar /captacao, pedir "captar leads", "prospectar empresas em <cidade>" ou colar o comando gerado pela Central.
---

# Agente de captação da FILTRUM

A FILTRUM é uma agência de marketing de Joinville. O serviço que este agente vende é **gestão de tráfego pago a partir de R$ 700 por mês, fora a verba de anúncio**. Sem nicho fixo.

**Quem a FILTRUM procura:** negócio local que **não anuncia**, com presença fraca: nota baixa no Google, poucas avaliações, perfil do Google sem dono (ou sem perfil), sem site, Instagram parado ou sem engajamento. A conversa é sobre começar do jeito certo, não sobre otimizar campanha de quem já roda.

**Quem fica de fora:** qualquer empresa com anúncio ativo na Meta ou que aparece como Patrocinado no Google Maps.

A FILTRUM não estipula quantidade de posts. Nunca prometa nem sugira frequência fixa de publicação na mensagem.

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

Cada candidato volta com: `nome, segmento, nota, avaliacoes, telefone, site, endereco, categoria, url (Maps), nomeComPalavraChave, respostasDoDono, perfilSemDono, anuncios[{inicio, anunciante, trecho}], anunciosStatus, provaAnuncios, sinais[], pontuacao, descartar, motivoDescarte`.

O script já lê a lista inteira do Maps e puxa pra frente quem tem nota baixa ou poucas avaliações, porque o Maps põe os mais fortes no topo. Quem aparece como Patrocinado no Maps nem entra. O arquivo sai ordenado por `pontuacao`, do mais fraco pro mais forte.

Empresa **sem perfil no Google** não aparece no Maps, então este script não acha. Se o Miguel quiser esse público, peça uma lista de nomes ou @ que ele já conhece e cheque um por um na Biblioteca de Anúncios.

## Passo 3. Filtrar

Descarte, e anote o motivo pro relatório final:

- `descartar` true: tem anúncio ativo na Meta. Confirme lendo o `trecho` que o anúncio é mesmo da empresa. Se for de outro anunciante com nome parecido, não descarte.
- `anunciosStatus` "incerto" ou "erro": a consulta foi bloqueada e não dá pra saber. O lead pode entrar, mas com `anuncia: "Não verificado"` e no `conferir`: "Abrir a Biblioteca de Anúncios antes de enviar: se tiver anúncio ativo, descartar".
- Nota 4,8 ou mais, com site próprio e sem nenhum sinal em `sinais`: presença forte, não é o perfil que a FILTRUM procura agora.
- Franquia ou rede nacional (a decisão de marketing é da matriz).
- Telefone de outro estado ou sinal de que é filial de fora.
- Empresa que já está em `leads` ou `clientes`, ou que tem o mesmo nome de um projeto do Reportei do Miguel (use `list_projects` do Reportei se estiver disponível).
- Órgão público, hospital grande, negócio que claramente não paga R$ 700 de gestão mais verba.
- Ficha sem telefone e sem site (não há como contatar).

## Passo 4. Diagnosticar com prova

Cada lead precisa de 2 ou 3 problemas, e **cada problema tem que estar sustentado por um campo do JSON**. Sem evidência, sem problema. Sinais que valem:

| Sinal no JSON | Problema que pode ser apontado |
|---|---|
| `perfilSemDono` true | O perfil no Google não foi reivindicado: ninguém responde avaliação nem atualiza horário, fotos e telefone |
| `nota` abaixo de 4,5 | Nota que pesa contra na hora que o cliente compara no Google. Diga a nota exata |
| `avaliacoes` abaixo de 30 (quando vier preenchido) | Poucas avaliações: quem compara escolhe o vizinho com mais prova |
| `site` vazio | Sem site cadastrado no Google |
| `site` é instagram.com ou link de WhatsApp | Quem pesquisa no Google cai direto no Instagram, sem página com serviço, endereço e botão de agendar |
| `respostasDoDono` = 0 | Nenhuma avaliação respondida pelo dono nas que aparecem |
| `nomeComPalavraChave` true | Nome no Google com palavra-chave, contra as regras do Google, risco de suspensão |
| `anuncios` vazio **e** `anunciosStatus` = "ok" | Não encontramos anúncio ativo na Meta |

Instagram pouco movimentado ou sem engajamento **não dá pra provar daqui** (o agente não abre Instagram com robô). Se o `site` for um Instagram, coloque no `conferir`: "Abrir o Instagram e ver a data do último post e se os posts têm comentário". O Miguel confirma antes de usar isso na mensagem.

Regras de prova, sem exceção:

- `anunciosStatus` "incerto" ou "erro" quer dizer que a Meta bloqueou a consulta. **Não diga que a empresa não anuncia.** Escreva no campo `conferir`: "Reabrir a Biblioteca de Anúncios: a consulta foi bloqueada".
- Antes de descartar por anúncio, leia o `trecho` e confirme que é da empresa. A busca é por palavra e pode trazer outro anunciante com nome parecido (exemplo real: "Barbearia John 33" trouxe um anúncio de "Web John", que vende banner). Se não bater, o anúncio não conta.
- `avaliacoes` costuma vir vazio porque o Google esconde sem login. Nunca invente o número. Deixe no `conferir`.
- Nunca afirme custo, faturamento, número de seguidores ou data de post que não esteja no JSON.

## Passo 5. Escrever a mensagem

Uma mensagem de primeiro contato por lead, pronta pra colar no WhatsApp ou no direct:

- No máximo 5 linhas. Começa pelo que foi observado, com o detalhe concreto (data do anúncio, frase do anúncio, nome no Google).
- Diz a consequência provável em uma frase.
- Oferece algo pequeno e concreto: mostrar como o perfil dele ficaria (bio, destaques, link da bio e posts fixados). É isso que a Central monta quando o lead responde.
- Termina com pergunta simples de sim ou não. Não fala de preço.
- Segue a diretriz de escrita do Miguel: português natural, sem travessão, sem "não é X, é Y", sem abertura de aquecimento, sem "alavancar", "potencializar", "incrível", sem elogio vazio.

## Passo 6. Priorizar

Ordene de 1 a N pela `pontuacao` do script (maior primeiro). Empate: na frente quem tem celular (WhatsApp), depois quem tem mais sinais provados. Entregue só a `quantidade` pedida.

Pontuação do script: sem site 3, sem site próprio 2, perfil sem dono 3, nota abaixo de 4 soma 3, de 4 a 4,4 soma 2, de 4,5 a 4,6 soma 1, sem avaliações 2, menos de 30 avaliações 2, nome com palavra-chave 1.

Atenção ao risco: presença fraca às vezes quer dizer negócio sem caixa pra R$ 700 de gestão mais verba. Se o segmento ou o endereço indicam negócio muito pequeno (atendimento em casa, MEI sem ponto), anote no `conferir`.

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
  "anuncia": "Não encontrado | Não verificado",
  "detalheAnuncios": "",
  "sinais": ["Sem site", "Perfil do Google sem dono"],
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

`sinais` vai direto do script (aparece como etiqueta no card do lead). Se o lead já existe (mesmo id), não sobrescreva: a etapa, as anotações e a proposta de perfil do Miguel estão nele.

Quando o lead responder, o Miguel usa a aba Perfil da Central ("Proposta de perfil para lead") pra montar bio, destaques, link da bio e 3 posts fixados no visual do lead. Este agente não precisa gerar isso.

Depois, feche a tarefa que a Central criou: `db_query` em `tarefas` com `agente == "captacao"` e `status == "aberta"`, e `db_write` com `op: "update"`, `ifVersion` do documento e `{"status": "feita", "feitaEm": "<hoje>"}` na tarefa correspondente à cidade.

## Passo 8. Relatório pro Miguel

Curto, nesta ordem:

1. Quantos leads entraram e o link da Central (aba Captação: https://claude.ai/artifact/44aBZ1mjjs3qg153dwXeXf#captacao).
2. Os 3 primeiros, com os sinais que justificam a prioridade em uma linha cada.
3. Quantos foram descartados e por quê, agrupado (anúncio ativo, presença forte, franquia, duplicado).
4. O que ficou sem confirmação (Biblioteca bloqueada, avaliações) e precisa de olho antes de enviar.

Não salve CSV nem planilha com os leads no repositório.
