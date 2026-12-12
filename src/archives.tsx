import { memo, useState, useEffect, useRef } from 'react'
import editions from './catalogue.json'
import media from './media.json'
import { Star, T } from './ink'
import './archives.css'
type Selection = { title: string; file: string; archive: string }
export type Edition = {
  id: string
  title: string
  magazine: string
  date: string
  cover: string
  description: string
  pages: Selection[]
  joins?: number[]
  poster?: number
  feature?: boolean
  pairs?: number[]
  credit?: string
  inside?: boolean
  coverage?: string
  search?: string
}
export const catalogue: Edition[] = editions
// Resolve the original hosted image. Page citations live separately in catalogue.json.
const images: Record<string, string> = media
const pageUrl = (page: Selection, shelf = false) =>
  import.meta.env.DEV
    ? images[page.file]
    : '/api/page?id=' + encodeURIComponent(page.file) + '&view=' + (shelf ? 'cover' : 'read')
// The browser may decode the top rows of a truncated WebP without raising an error.
async function completeImage(src: string, reload: boolean) {
  const timer = new AbortController()
  const timeout = setTimeout(() => timer.abort(), 15000)
  try {
    const res = await fetch(src, { signal: timer.signal, cache: reload ? 'reload' : 'default' })
    if (!res.ok) throw Error('Scan unavailable')
    const bytes = await res.arrayBuffer()
    const header = new DataView(bytes)
    if (
      bytes.byteLength < 16 ||
      header.getUint32(0) !== 0x52494646 ||
      header.getUint32(8) !== 0x57454250 ||
      header.getUint32(4, true) + 8 !== bytes.byteLength
    )
      throw Error('Incomplete scan')
    const url = URL.createObjectURL(new Blob([bytes], { type: 'image/webp' }))
    const img = new Image()
    img.src = url
    try {
      await img.decode()
      return img
    } catch (error) {
      URL.revokeObjectURL(url)
      throw error
    }
  } finally {
    clearTimeout(timeout)
  }
}
type Entry = { image: Promise<HTMLImageElement>; users: number }
const pool = new Map<string, Entry>()
function trim() {
  for (const [src, entry] of pool) {
    if (pool.size <= 10) return
    if (entry.users) continue
    pool.delete(src)
    entry.image.then(
      (img) => URL.revokeObjectURL(img.src),
      () => {},
    )
  }
}
function request(src: string, reload = false) {
  const old = pool.get(src)
  if (old) {
    pool.delete(src)
    pool.set(src, old)
    return old
  }
  const entry = { image: completeImage(src, reload), users: 0 }
  pool.set(src, entry)
  entry.image.catch(() => {
    if (pool.get(src) === entry) pool.delete(src)
  })
  return entry
}
export function warm(issue: Edition, start: number, count: number) {
  if (import.meta.env.DEV) return
  const save = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData
  for (const page of issue.pages.slice(start, start + (save ? Math.min(2, count) : count)))
    request(pageUrl(page))
  trim()
}

function SpecialCover() {
  return (
    <svg className="on-set" viewBox="0 0 600 800" aria-hidden>
      <path d="M0 0H600V44H0Z" fill="#f60071" />
      <T x={20} y={31} size={24} w={560} color="white" face="Archivo Black">
        girlymags ★ PHOTO SPECIAL
      </T>
      <g transform="rotate(-4 300 110)">
        <T x={21} y={196} w={550} size={156} stroke="#111" outline={26} color="#ff0969">
          ON SET!
        </T>
        <T x={17} y={188} w={550} size={156} stroke="white" outline={16} color="#ff0666">
          ON SET!
        </T>
      </g>
      <Star x={497} y={190} r={57} sw={6} />
      <Star x={553} y={144} r={21} fill="#33e6ff" />
      <Star x={63} y={526} r={38} fill="#ff1872" />
      <g transform="rotate(-5 295 630)">
        <T x={85} y={605} w={430} size={46} face="Permanent Marker" color="#fff" stroke="#111" outline={11}>
          Backstage with
        </T>
        <T x={14} y={733} w={572} size={144} color="#ffeb05" stroke="#10091f" outline={26}>
          One Direction
        </T>
        <T x={10} y={726} w={572} size={144} color="#ffeb05" stroke="#f80066" outline={13}>
          One Direction
        </T>
      </g>
      <rect y={757} width={600} height={43} fill="#06daff" />
      <T x={18} y={787} size={26} face="Archivo Black" w={564}>
        THE SHOOT ★ THE POSTER ★ THE OUTTAKES
      </T>
    </svg>
  )
}
const stories = [
  [
    'Before the flash',
    'Five guys, one set',
    'Outside that gray backdrop there’s a chandelier, red walls and a whole crew. Can you spot all five headshots?',
    'Check the mantel!',
  ],
  [
    'Lights up!',
    'Look up',
    'That chandelier is practically a sixth member. Follow the black cable down to the pair of lights aimed at the backdrop.',
    'Who spotted it first?',
  ],
  [
    'Style file',
    'The lineup',
    'Five looks, one rule. Pick something dark, then break it up with a flash of red, a white tee or a pair of bright sneakers.',
    'Our pick? The red knit.',
  ],
  [
    'Take two',
    'Pile on!',
    'So much for standing still. Even the photographer is down on the floor for this one.',
    'Save room for five!',
  ],
  [
    'Photo booth',
    'Your turn',
    'Set a ten-second timer with your best friends. Start in a line, swap places twice and freeze the second the flash goes off.',
    'One take only.',
  ],
  [
    'Behind the lens',
    'Ready, set…',
    'Find the camera between the boys and the crew. Compare that angle with the finished shot on pages 2–3.',
    'Which shot would you frame?',
  ],
  [
    'Last frame',
    'Poster poll',
    'The jump, the close-up or the huddle? Which one goes above your bed?',
    'Make it a wall of five!',
  ],
]
function Feature({ index }: { index: number }) {
  if (index === 0) return <SpecialCover />
  if (index < 3) return null
  const [tag, title, copy, aside] = stories[index - 3]
  return (
    <div className="story">
      <strong>{tag}</strong>
      <div className="story-copy">
        <b>{title}</b>
        <p>{copy}</p>
      </div>
      {(index === 3 || index === 9) && (
        <img
          className="snapshot"
          alt=""
          referrerPolicy="no-referrer"
          src={images[index === 3 ? 'shoot11' : 'shoot10']}
        />
      )}
      <span>{aside}</span>
      <small>girlymags ★ ONE DIRECTION &nbsp; {index + 1}</small>
    </div>
  )
}

export const Scan = memo(function Scan({
  issue,
  index,
  shelf = false,
  lazy = false,
}: {
  issue: Edition
  index: number
  shelf?: boolean
  lazy?: boolean
}) {
  const item = issue.pages[index]
  const primary = pageUrl(item, shelf)
  const [attempt, retry] = useState(0)
  const [ready, loaded] = useState(false)
  const holder = useRef<HTMLDivElement>(null)
  const [active, activate] = useState(!lazy)
  const [src, setSrc] = useState('')
  const fallbackTimer = useRef(0)
  useEffect(() => {
    if (!lazy || !holder.current) return
    if (!window.IntersectionObserver) {
      activate(true)
      return
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          activate(true)
        } else if (!shelf) {
          activate(false)
        }
      },
      { rootMargin: shelf ? '140px' : '550px' },
    )
    observer.observe(holder.current)
    return () => observer.disconnect()
  }, [lazy, shelf])
  const visible = active || !lazy
  useEffect(() => {
    if (!visible) {
      setSrc('')
      loaded(false)
      return
    }
    if (import.meta.env.DEV || attempt === 2) {
      setSrc(images[item.file])
      const timer = (fallbackTimer.current = window.setTimeout(() => retry(3), 15000))
      return () => clearTimeout(timer)
    }
    if (attempt >= 3) {
      setSrc('')
      const timer = window.setTimeout(() => retry(1), 10000)
      return () => clearTimeout(timer)
    }
    let alive = true
    const entry = request(primary, attempt === 1)
    entry.users++
    entry.image.then(
      (img) => {
        if (alive) {
          setSrc(img.src)
          loaded(true)
        }
      },
      () => {
        if (alive) retry(attempt + 1)
      },
    )
    return () => {
      alive = false
      entry.users--
      trim()
    }
  }, [visible, primary, item.file, attempt])
  const join = issue.joins?.find((x) => x === index || x + 1 === index)
  const half = join !== undefined && join !== issue.poster
  const variant = half
    ? ' panorama ' + (index === join ? 'start' : 'end')
    : issue.feature
      ? ' feature f' + index
      : join === undefined
        ? ''
        : index === join
          ? ' poster-left'
          : ' poster-right'
  return (
    <div ref={holder} className={'scan' + variant} data-loaded={ready}>
      {!ready && (
        <div className="page-wait" role="status">
          {attempt ? 'Retrying…' : 'Loading…'}
        </div>
      )}
      {src && (
        <img
          key={src}
          className="photo"
          referrerPolicy="no-referrer"
          src={src}
          alt={issue.cover + ' · ' + item.title}
          draggable={false}
          fetchPriority={lazy ? 'low' : shelf ? 'auto' : 'high'}
          decoding="async"
          onLoad={() => {
            clearTimeout(fallbackTimer.current)
            loaded(true)
          }}
          onError={() => {
            loaded(false)
            retry(3)
          }}
        />
      )}
      {ready && issue.feature && <Feature index={index} />}
    </div>
  )
})
