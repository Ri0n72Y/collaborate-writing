import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, cp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { Context } from 'cordis'
import * as editor from '../tools/balance/plugin.mjs'

test('the balance editor persists only valid, same-origin, current revisions', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'expedition-'))
  const directory = pathToFileURL(dir + '/')
  await cp(new URL('../balance/', import.meta.url), directory, {recursive:true})
  const file = new URL('progression/growth.json', directory)
  const other = new URL('weapons/dual.json', directory)
  const untouched = await readFile(other)
  const ctx = new Context()
  t.after(async () => {
    await ctx.fiber.dispose()
    await rm(dir, {recursive:true, force:true})
  })
  const original = await readFile(file)
  let origin
  await ctx.plugin(editor, {directory, port:0, ready: url => { origin = url }})
  const url = origin + '/config/growth'
  const {revision, data} = await (await fetch(url)).json()
  const save = async (value, from = origin) => (await fetch(url, {
    method:'PUT', headers:{origin:from, 'content-type':'application/json'},
    body:JSON.stringify({revision, data:value}),
  })).status

  const invalid = structuredClone(data)
  invalid.thresholds[2] = invalid.thresholds[1]
  assert.equal(await save(invalid), 422)
  assert.equal(await save(data, 'https://example.org'), 403)
  assert.deepEqual(await readFile(file), original)

  data.xp = data.xp === 1 ? 2 : 1
  const preview = () => fetch(origin + '/preview', {
    method:'POST', headers:{origin, 'content-type':'application/json'},
    body:JSON.stringify({growth:{revision,data}}),
  })
  const snapshot = await (await preview()).json()
  assert.deepEqual(snapshot.growth, data)
  assert.deepEqual(snapshot.dual, JSON.parse(untouched))
  assert.deepEqual(await readFile(file), original)
  assert.equal(await save(data), 200)
  assert.equal((await preview()).status, 409)
  assert.deepEqual(await readFile(other), untouched)
  assert.equal((await fetch(origin + '/config/unknown')).status, 404)
  assert.equal(await save(JSON.parse(original)), 409)
  assert.deepEqual(JSON.parse(await readFile(file)), data)
})
