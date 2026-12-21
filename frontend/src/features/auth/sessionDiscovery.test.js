import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { configureStore } from '@reduxjs/toolkit'
import { createServer } from 'vite'

let vite, api, auth

before(async () => {
  vite = await createServer({
    root: fileURLToPath(new URL('../../../', import.meta.url)),
    server: { middlewareMode: true, hmr: false },
  })
  api = (await vite.ssrLoadModule('/src/services/api.js')).api
  auth = await vite.ssrLoadModule('/src/features/auth/authSlice.js')
})

after(async () => { await vite?.close() })

function newStore() {
  return configureStore({ reducer: { auth: auth.default } })
}

function response(config, data) {
  return { config, data, status: 200, headers: {} }
}

test('session discovery has a local deadline and a failed lookup can recover', async () => {
  const store = newStore()
  const user = { id: 7, role: 'student', status: 'active', email_verified: true }
  let attempts = 0
  api.defaults.adapter = async config => {
    assert.equal(config.url, '/user')
    assert.equal(config.timeout, 8000)
    if (++attempts === 1) throw Object.assign(new Error('Timed out'), { config })
    return response(config, { data: user })
  }

  assert.equal(api.defaults.timeout, 0)
  await store.dispatch(auth.initializeAuth())
  assert.equal(store.getState().auth.discoveryFailed, true)
  assert.equal(store.getState().auth.user, null)
  await store.dispatch(auth.initializeAuth())
  assert.equal(store.getState().auth.discoveryFailed, false)
  assert.deepEqual(store.getState().auth.user, user)
  await store.dispatch(auth.initializeAuth())
  assert.equal(attempts, 2)
})

test('a malformed success response keeps protected access closed', async () => {
  const store = newStore()
  api.defaults.adapter = async config => response(config, { data: { id: 7 } })
  await store.dispatch(auth.initializeAuth())
  assert.equal(store.getState().auth.isAuthenticated, false)
  assert.equal(store.getState().auth.discoveryFailed, true)
})

test('a confirmed guest can proceed without a discovery error', async () => {
  const store = newStore()
  api.defaults.adapter = async config => {
    throw Object.assign(new Error('Unauthenticated'), { config, response: { status: 401 } })
  }
  await store.dispatch(auth.initializeAuth())
  assert.equal(store.getState().auth.initialized, true)
  assert.equal(store.getState().auth.user, null)
  assert.equal(store.getState().auth.discoveryFailed, false)
})
