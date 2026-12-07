# aec-skills

`aec-skills` distribui uma biblioteca de skills, agents, commands e hooks para
múltiplos harnesses de IA a partir de um repositório git. Um `login` clona a biblioteca
e um `add` liga (symlink) cada artefato no formato esperado por cada harness instalado
na máquina.

## Instalação e uso

Este repositório contém apenas o CLI. A biblioteca — as skills, agents, commands e
hooks — vive em outro repositório, também público, que o CLI clona. Não precisa de token.

```bash
npx github:Andersonfdc/aec-skills
```

Sem argumento nenhum, abre o instalador interativo: clona a biblioteca se ainda não houver store,
lista a biblioteca num menu (`<espaço>` marca, `<a>` marca tudo, `<enter>` instala, `<q>`
sai) e instala o que você escolheu nos harnesses detectados.

Fora de um TTY — num pipe, num script, na CI — não há como desenhar o menu, então os
comandos continuam disponíveis um a um:

```bash
npx github:Andersonfdc/aec-skills login
npx github:Andersonfdc/aec-skills add hello-aec
```

### Autenticação

Nenhuma, para a biblioteca padrão: ela é pública e o `login` clona sem credencial.

Token só entra em cena com `login <url>` apontando para uma biblioteca **privada** de
terceiros. Se o clone anônimo for recusado por falta de credencial, o CLI resolve o token
nesta ordem: o já salvo em `~/.aec-skills/config.json`, o `gh` CLI autenticado, a variável
`GITHUB_TOKEN` e, por fim, um prompt (sem eco no terminal; lido do stdin num pipe ou na CI).
O token nunca é gravado em `.git/config`, nunca vai na linha de comando e nunca é impresso
em log, erro ou stack trace. O `config.json` é gravado com permissão `0600`.

### Quem instalou quando a biblioteca era privada

A biblioteca morava em `Andersonfdc/aec-skills-library`, privada, com um token
distribuído (já expirado). O CLI reconhece essa URL no `config.json`, apaga o clone antigo,
aponta para a biblioteca pública, descarta o token e clona a biblioteca nova, sem
perguntar. Um `update` faz tudo isso e já religa as skills; sem rede na hora, o aviso
manda rodar `login`.

## A biblioteca

Vive em [`aec-skills-qa/aec-skills-library`](https://github.com/aec-skills-qa/aec-skills-library)
(público). Ele é gerado por `scripts/publish.py` a partir do repositório de trabalho do
mantenedor, que é privado; não há índice, CI nem `npm publish`.

```
skills/<nome>/SKILL.md      frontmatter: name (= nome da pasta), description
agents/<nome>.md            frontmatter: name, description, tools, model
commands/<nome>.md
hooks/<nome>/hook.json      fragmento injetado no settings.json do Claude Code
```

### Comandos

| Comando | Descrição |
|---|---|
| `install` | instalador interativo — é o padrão quando o CLI roda sem comando num terminal |
| `login [url]` | autentica e clona a biblioteca para `~/.aec-skills` (sem `url`, usa a biblioteca padrão) |
| `list` | lista as skills, agents, commands e hooks disponíveis na biblioteca |
| `add <nome...>` | instala os artefatos pedidos nos harnesses detectados (`--all` instala tudo) |
| `remove <nome...>` | desinstala os artefatos pedidos |
| `status` | mostra o que mudou na biblioteca desde a última instalação |
| `update` | busca as atualizações e reaplica o que já está instalado |
| `uninstall` | remove todos os links instalados e apaga o store `~/.aec-skills` |

### Flag `--harness`

Por padrão, o harness alvo é autodetectado pela presença do diretório raiz
(`~/.claude`, `~/.copilot`, `~/.codex`, `~/.gemini`). Use `--harness=<lista>` para
restringir explicitamente, por exemplo `--harness=claude,codex`.

## Suporte por harness

| Harness | Skills | Agents | Commands | Hooks |
|---|---|---|---|---|
| Claude Code | sim | sim | sim | sim |
| GitHub Copilot | sim | sim | não | não |
| Codex CLI | sim | não | não | não |
| Gemini CLI | não* | não | sim | não |

\* Gemini CLI não tem diretório de skills. Em vez disso, `add`/`update`/`remove`
mantêm um índice das skills da biblioteca dentro de um bloco marcado em
`~/.gemini/GEMINI.md` — o modelo lê a descrição e abre o `SKILL.md` correspondente
quando a tarefa casa com ela.

**Cursor não é suportado**: não há uma localização global em disco para regras do
Cursor equivalente aos harnesses acima.

Duas lacunas documentadas, não suposições:
- **Codex CLI não tem subagents** — só skills. `add` pula agents nesse harness.
- **O path pessoal dos prompt-files do Copilot não está confirmado** — por isso
  commands não são instalados no Copilot. Uma skill com `user-invocable: true` já
  aparece no menu `/` do Copilot Chat, então esse adaptador pode nem ser necessário.

## Agents no Copilot: `tools` não restrito por padrão

As taxonomias de tools diferem entre harnesses, então `add` **não** aplica nenhuma
restrição de `tools` a um agent instalado no Copilot, a menos que o próprio artefato
declare `targets.copilot.tools` no frontmatter. Sem essa declaração, o comando avisa:

```
aviso: agent "<nome>" instalado no Copilot sem restrição de tools
```

## `update` nunca sobrescreve o que você editou

Se algum artefato instalado foi editado localmente no store (`~/.aec-skills/repo`),
`update` lista os arquivos e não aplica nada — a menos que você passe `--force`, que
sobrescreve a edição local com a versão da biblioteca.
