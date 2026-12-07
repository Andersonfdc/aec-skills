import { test } from 'node:test'
import assert from 'node:assert/strict'
import { runLogin } from '../src/commands/login.js'
import { isAuthFailure } from '../src/git-store.js'
import { readConfig } from '../src/state.js'
import { DEFAULT_REMOTE_URL } from '../src/constants.js'
import { tmpHome } from './helpers/tmp-home.js'

/**
 * GitStore falsa que registra o token de cada instância e, quando `failWithout`
 * é dado, falha o clone sem token com essa mensagem (como o git faria).
 * @param {{ failWithout?: string }} [options]
 */
function storeClass({ failWithout } = {}) {
  const seen = { tokens: [], clones: [] }
  class Store {
    constructor(repoDir, token) { this.token = token; seen.tokens.push(token) }
    async isClone() { return false }
    async clone(url) {
      if (failWithout && !this.token) throw new Error(failWithout)
      seen.clones.push(url)
    }
  }
  return { Store, seen }
}

const neverAsk = {
  readGhToken: async () => { throw new Error('não devia buscar token') },
}

test('login na biblioteca pública não pede nem grava token', async (t) => {
  const home = await tmpHome(t)
  const { Store, seen } = storeClass()

  const code = await runLogin(home, { _: [] }, { log: () => {}, env: {}, GitStoreClass: Store, ...neverAsk })

  assert.equal(code, 0)
  assert.deepEqual(seen.tokens, [null])
  assert.deepEqual(seen.clones, [DEFAULT_REMOTE_URL])
  const config = await readConfig(home)
  assert.equal(config.remoteUrl, DEFAULT_REMOTE_URL)
  assert.equal(config.token, undefined)
})

test('login cai para token quando o clone anônimo falha por autenticação', async (t) => {
  const home = await tmpHome(t)
  const { Store, seen } = storeClass({ failWithout: 'remote: Repository not found.' })

  const code = await runLogin(home, { _: ['https://github.com/org/privada.git'] }, {
    log: () => {}, env: {}, GitStoreClass: Store, readGhToken: async () => 'tok',
  })

  assert.equal(code, 0)
  assert.deepEqual(seen.tokens, [null, 'tok'])
  assert.equal((await readConfig(home)).token, 'tok')
})

test('falha de rede não pede token e não grava nada', async (t) => {
  const home = await tmpHome(t)
  const { Store } = storeClass({ failWithout: 'fatal: unable to access: Could not resolve host: github.com' })

  await assert.rejects(runLogin(home, { _: [] }, { log: () => {}, env: {}, GitStoreClass: Store, ...neverAsk }),
    /Could not resolve host/)
  assert.equal((await readConfig(home)).remoteUrl, undefined)
})

test('isAuthFailure reconhece as mensagens de autenticação do git', () => {
  for (const message of ['remote: Repository not found.', 'fatal: Authentication failed for x',
    'fatal: could not read Username for https://github.com', 'The requested URL returned error: 403']) {
    assert.equal(isAuthFailure(new Error(message)), true, message)
  }
  assert.equal(isAuthFailure(new Error('Could not resolve host: github.com')), false)
})

test('na biblioteca padrão, 403 de proxy não leva a token nenhum', async (t) => {
  const home = await tmpHome(t)
  const { Store, seen } = storeClass({ failWithout: 'The requested URL returned error: 403' })

  await assert.rejects(runLogin(home, { _: [] }, { log: () => {}, env: { GITHUB_TOKEN: 'pessoal' }, GitStoreClass: Store, ...neverAsk }),
    /403/)
  assert.deepEqual(seen.tokens, [null])
  assert.equal((await readConfig(home)).token, undefined)
})
