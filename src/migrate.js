import { rm } from 'node:fs/promises'
import { storePaths } from './paths.js'
import { readConfig, writeConfig } from './state.js'
import { CLI_INVOCATION, DEFAULT_REMOTE_URL, LEGACY_REMOTE_URLS, PRIVATE_LIBRARY_URL } from './constants.js'

/**
 * A biblioteca já morou no mesmo repositório que o CLI. Quem fez `login` naquela
 * época tem a URL do monorepo gravada no `config.json` — e ela **vence** a URL
 * padrão para sempre (ver `cli.js`), então a máquina fica presa numa biblioteca
 * que não existe mais.
 *
 * O sintoma é traiçoeiro: o store velho ainda tem as skills antigas em disco, o
 * `login` diz "já clonada" e sai, e o `update` — que é o que a mensagem manda
 * fazer — puxa do repositório do CLI, que não tem mais `skills/`, e deixa a
 * biblioteca **vazia**.
 * @param {string} remoteUrl
 * @returns {boolean}
 */
export function isLegacyRemote(remoteUrl) {
  if (typeof remoteUrl !== 'string') return false
  const normalized = normalize(remoteUrl)
  return LEGACY_REMOTE_URLS.some((legacy) => normalize(legacy) === normalized)
}

/**
 * Repara um store preso na URL antiga: apaga o clone e reaponta a config para a
 * biblioteca de verdade. O token sai do config: a biblioteca padrão é pública, e um
 * token vencido ali só faria o clone falhar. Quem clonou de uma URL de terceiro (`login <url>`) nunca é tocado.
 *
 * Pede confirmação porque apagar o store descarta qualquer edição local que o
 * usuário tenha feito dentro dele.
 * @param {string} homeDir
 * @param {{ log: (line: string) => void, confirm?: (q: string) => Promise<boolean> }} deps
 * @returns {Promise<boolean>} `true` quando o store foi apagado e a config reapontada
 */
export async function migrateLegacyStore(homeDir, deps) {
  const config = await readConfig(homeDir)
  if (!isLegacyRemote(config.remoteUrl)) return false
  if (normalize(config.remoteUrl) === normalize(PRIVATE_LIBRARY_URL)) return moveToPublic(homeDir, config, deps)

  deps.log('')
  deps.log('  A biblioteca mudou de endereço.')
  deps.log('')
  deps.log('  Esta máquina aponta para o repositório antigo, de quando o CLI e a')
  deps.log('  biblioteca viviam juntos. É por isso que você só enxerga as skills')
  deps.log('  velhas — e um `update` daqui deixaria a biblioteca vazia.')
  deps.log('')
  deps.log(`  Conserto: apagar o store local e clonar de ${DEFAULT_REMOTE_URL}`)
  deps.log('  Isso descarta qualquer edição que você tenha feito dentro do store.')
  deps.log('  Suas skills instaladas são religadas no próximo `add`/`update`.')
  deps.log('')

  const confirm = deps.confirm ?? (async () => false)
  if (!(await confirm('reparar agora? [y/N] '))) {
    deps.log('cancelado — a biblioteca continuará desatualizada')
    return false
  }

  await rm(storePaths(homeDir).repo, { recursive: true, force: true })
  const { token: _dropped, ...rest } = config
  await writeConfig(homeDir, { ...rest, remoteUrl: DEFAULT_REMOTE_URL })
  deps.log('✓ store reapontado — clonando a biblioteca')
  return true
}

/**
 * A biblioteca privada virou pública: mesmo conteúdo, histórico novo. Não há o que
 * perguntar — o token distribuído já expirou, então ficar aqui é ficar sem update.
 * O token sai do config: a biblioteca pública não precisa dele. Com `deps.clone`,
 * a biblioteca nova já é clonada aqui; se o clone falhar (rede), a migração vale
 * mesmo assim e o usuário é mandado ao `login`.
 * @param {string} homeDir
 * @param {Record<string, unknown>} config
 * @param {{ log: (line: string) => void, clone?: (url: string) => Promise<void> }} deps
 * @returns {Promise<boolean>}
 */
async function moveToPublic(homeDir, config, deps) {
  deps.log('')
  deps.log('  A biblioteca mudou de endereço: agora é pública e não precisa de token.')
  await rm(storePaths(homeDir).repo, { recursive: true, force: true })
  const { token: _dropped, ...rest } = config
  await writeConfig(homeDir, { ...rest, remoteUrl: DEFAULT_REMOTE_URL })
  try {
    if (!deps.clone) throw new Error('sem clone automático')
    await deps.clone(DEFAULT_REMOTE_URL)
    deps.log(`  ✓ biblioteca clonada de ${DEFAULT_REMOTE_URL}`)
    deps.log(`  Rode \`${CLI_INVOCATION} update\` para religar as skills instaladas.`)
  } catch {
    deps.log(`  O clone antigo foi apagado; rode \`${CLI_INVOCATION} login\` para clonar ${DEFAULT_REMOTE_URL}`)
    deps.log('  e depois `update` para religar as skills instaladas.')
  }
  deps.log('')
  return true
}

/** @param {string} url @returns {string} */
function normalize(url) {
  return url.trim().toLowerCase().replace(/\.git$/, '').replace(/\/$/, '')
}
