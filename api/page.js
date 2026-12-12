import sharp from 'sharp'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
const urls = JSON.parse(readFileSync(join(process.cwd(), 'src/media.json'), 'utf8'))
export default async function page(req, res) {
  const { id, view } = req.query
  if (typeof id !== 'string' || !Object.hasOwn(urls, id) || !['cover', 'read'].includes(view))
    return res.status(404).end()
  const cover = view === 'cover'
  try {
    const upstream = await fetch(urls[id], { signal: AbortSignal.timeout(12000) })
    if (!upstream.ok) throw Error(String(upstream.status))
    const bytes = Buffer.from(await upstream.arrayBuffer())
    const data = await sharp(bytes, { failOn: 'warning', limitInputPixels: 50000000 })
      .rotate()
      .resize({
        width: cover ? 420 : 2000,
        height: cover ? 560 : 1840,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .webp({ quality: cover ? 78 : 82, effort: 3 })
      .toBuffer()
    res.setHeader('Content-Type', 'image/webp')
    res.setHeader('Cache-Control', 'public, max-age=604800')
    res.setHeader('Vercel-CDN-Cache-Control', 'public, max-age=2592000, stale-while-revalidate=86400')
    res.end(data)
  } catch (e) {
    console.warn(id, e.message)
    res.setHeader('Cache-Control', 'no-store')
    res.status(502).end()
  }
}
