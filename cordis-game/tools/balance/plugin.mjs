import { createServer } from 'node:http'
import { fileURLToPath } from 'node:url'
import { once } from 'node:events'
import { createHash, randomUUID } from 'node:crypto'
import { readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import schema from './schema.json' with { type: 'json' }
import { validate } from './validate.mjs'

export const name = 'balance-editor'
const page = readFileSync(new URL('./index.html', import.meta.url))
const revision = bytes => createHash('sha256').update(bytes).digest('hex')

// The iframe has its own module graph. Its JSON imports resolve to the
// validated snapshot for that run, before any combat constants initialize.
async function compileScene() {
  const { build } = await import('vite')
  const pages = new Map(Object.entries(schema).map(([key, spec]) => ['./' + spec.path, key]))
  const [bundle] = await build({
    configFile:false, publicDir:false, logLevel:'error',
    plugins:[{
      name:'preview-pages',
      enforce:'pre',
      resolveId(source, importer) {
        if (!importer?.endsWith('/balance/index.ts')) return
        const key = pages.get(source)
        if (!key) throw new Error('Unregistered balance page ' + source)
        return '\0preview:' + key
      },
      load(id) {
        if (id.startsWith('\0preview:'))
          return 'export default window.frameElement.trial.pages.' + id.slice(9)
      },
    }],
    build:{
      write:false, target:'es2024',
      lib:{entry:fileURLToPath(new URL('./scene.ts', import.meta.url)), formats:['es']},
      rollupOptions:{output:{inlineDynamicImports:true}},
    },
  })
  return bundle.output[0].code
}

export async function apply(ctx, { directory, port, ready }) {
  let scene
  const server = createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('X-Frame-Options', 'DENY')
    const send = (status, body) => {
      res.writeHead(status, {'Content-Type':'application/json'})
      res.end(JSON.stringify(body))
    }
    const host = '127.0.0.1:' + server.address().port
    if (req.headers.host !== host) return send(403, '仅限本机访问')
    if (req.method === 'GET' && req.url === '/') {
      res.writeHead(200, {'Content-Type':'text/html; charset=utf-8'})
      return res.end(page)
    }
    if (req.method === 'GET' && req.url === '/catalog') return send(200, schema)
    if (req.method === 'GET' && req.url === '/scene.js') {
      try {
        scene ??= compileScene()
        const code = await scene
        res.writeHead(200, {'Content-Type':'text/javascript'})
        return res.end(code)
      } catch (error) {
        scene = undefined
        console.error(error)
        return send(500,'试验场构建失败')
      }
    }
    if (req.method === 'GET' && /^\/art\/[\w-]+\.svg$/.test(req.url)) {
      try {
        const bytes = readFileSync(new URL('../../public' + req.url, import.meta.url))
        res.writeHead(200, {'Content-Type':'image/svg+xml'})
        return res.end(bytes)
      } catch { return send(404, '未找到素材') }
    }
    const preview = req.url === '/preview' && req.method === 'POST'
    const group = /^\/config\/([a-z]+)$/.exec(req.url)?.[1]
    if (!preview && (!group || !Object.hasOwn(schema, group))) return send(404, '未知路径')
    const file = preview ? null : new URL(schema[group].path, directory)
    try {
      if (req.method === 'GET') {
        const raw = readFileSync(file)
        return send(200, {data:JSON.parse(raw), revision:revision(raw)})
      }
      if ((!preview && req.method !== 'PUT') || req.headers.origin !== 'http://' + host ||
          req.headers['content-type'] !== 'application/json') return send(403, '拒绝写入')
      let body = ''
      req.setEncoding('utf8')
      for await (const chunk of req) {
        body += chunk
        if (body.length > 65536) return send(413, '配置过大')
      }
      const input = JSON.parse(body)
      if (preview) {
        const pages = {}
        for (const [key, spec] of Object.entries(schema)) {
          const raw = readFileSync(new URL(spec.path, directory))
          const draft = input[key]
          if (draft && draft.revision !== revision(raw))
            return send(409, spec.title + ' 已在磁盘更新，请先核对该页草稿')
          pages[key] = draft ? draft.data : JSON.parse(raw)
          try { validate(key, pages[key]) }
          catch (error) { return send(422, spec.title + ' · ' + error.message) }
        }
        return send(200, pages)
      }
      try { validate(group, input.data) } catch (error) { return send(422, error.message) }
      // No await between comparing the latest version and replacing it.
      if (revision(readFileSync(file)) !== input.revision)
        return send(409, '磁盘配置已更新，请先核对改动并重新读取')
      const raw = JSON.stringify(input.data, null, 2) + '\n'
      const temp = new URL('.balance-' + randomUUID() + '.tmp', file)
      try {
        writeFileSync(temp, raw, {flag:'wx'})
        renameSync(temp, file)
      } finally { rmSync(temp, {force:true}) }
      send(200, {revision:revision(raw)})
    } catch (error) {
      if (error instanceof SyntaxError) return send(400, 'JSON 格式有误')
      console.error(error)
      send(500, '读写失败，请查看终端')
    }
  })
  ctx.effect(() => () => {
    server.close()
    server.closeAllConnections()
  })
  server.listen(port, '127.0.0.1')
  await once(server, 'listening')
  ready('http://127.0.0.1:' + server.address().port)
}
