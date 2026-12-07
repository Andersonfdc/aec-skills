/**
 * Comando real de invocação do CLI. Não há publicação no npm — `aec-skills`
 * sozinho no `npx` resolve para o registry e falha com 404. Fonte única para
 * toda mensagem que sugere um comando ao usuário; mover para o npm no futuro
 * vira uma troca de uma linha aqui.
 */
export const CLI_INVOCATION = 'npx github:Andersonfdc/aec-skills'

/**
 * A biblioteca vive em OUTRO repositório, público, numa organização própria. Ele é
 * a vitrine gerada por `scripts/publish.py` a partir do repositório de trabalho,
 * que continua privado: quem instala não precisa de token nenhum.
 */
export const DEFAULT_REMOTE_URL = 'https://github.com/aec-skills-qa/aec-skills-library.git'

/**
 * Onde a biblioteca morava enquanto era privada e exigia o token distribuído.
 * O histórico do público não tem relação com o deste, então quem está aqui precisa
 * de um clone novo — ver `migrate.js`.
 */
export const PRIVATE_LIBRARY_URL = 'https://github.com/Andersonfdc/aec-skills-library.git'

/**
 * Endereços em que a biblioteca já morou. Um `config.json` que aponte para um
 * deles é de antes da separação CLI/biblioteca, e precisa ser reparado — ver
 * `migrate.js`. A URL gravada vence a padrão, então sem esta lista a máquina
 * ficaria presa para sempre numa biblioteca que não existe mais.
 */
export const LEGACY_REMOTE_URLS = [
  'https://github.com/Andersonfdc/aec-skills.git',
  PRIVATE_LIBRARY_URL,
]
