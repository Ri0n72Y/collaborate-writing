import { createServer } from 'node:http'
import { once } from 'node:events'
import { createHash, randomUUID } from 'node:crypto'
import { readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import schema from './schema.json' with { type: 'json' }
import { validate } from './validate.mjs'

export const name = 'balance-editor'
const page = readFileSync(new URL('./index.html', import.meta.url))
const revision = bytes => createHash('sha256').update(bytes).digest('hex')

export async function apply(ctx, { directory, port, ready }) {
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
    const group = /^\/config\/([a-z]+)$/.exec(req.url)?.[1]
    if (!group || !Object.hasOwn(schema, group)) return send(404, '未知路径')
    const file = new URL(schema[group].path, directory)
    try {
      if (req.method === 'GET') {
        const raw = readFileSync(file)
        return send(200, {data:JSON.parse(raw), revision:revision(raw)})
      }
      if (req.method !== 'PUT' || req.headers.origin !== 'http://' + host ||
          req.headers['content-type'] !== 'application/json') return send(403, '拒绝写入')
      let body = ''
      req.setEncoding('utf8')
      for await (const chunk of req) {
        body += chunk
        if (body.length > 65536) return send(413, '配置过大')
      }
      const input = JSON.parse(body)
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
