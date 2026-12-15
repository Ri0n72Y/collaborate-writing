import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { Context } from 'cordis'
import * as editor from '../tools/balance/plugin.mjs'

test('the balance editor persists only valid, same-origin, current revisions', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'expedition-'))
  const file = pathToFileURL(join(dir,'balance.json'))
  const ctx = new Context()
  t.after(async () => {
    await ctx.fiber.dispose()
    await rm(dir, {recursive:true, force:true})
  })
  const original = await readFile(new URL('../balance.json', import.meta.url))
  await writeFile(file, original)
  let origin
  await ctx.plugin(editor, {file, port:0, ready: url => { origin = url }})
  const url = origin + '/config'
  const {revision, data} = await (await fetch(url)).json()
  const save = async (value, from = origin) => (await fetch(url, {
    method:'PUT', headers:{origin:from, 'content-type':'application/json'},
    body:JSON.stringify({revision, data:value}),
  })).status

  const invalid = structuredClone(data)
  invalid.growth.thresholds[2] = invalid.growth.thresholds[1]
  assert.equal(await save(invalid), 422)
  assert.equal(await save(data, 'https://example.org'), 403)
  assert.deepEqual(await readFile(file), original)

  data.growth.coin = data.growth.coin === 0 ? 1 : 0
  assert.equal(await save(data), 200)
  assert.equal(await save(JSON.parse(original)), 409)
  assert.deepEqual(JSON.parse(await readFile(file)), data)
})
