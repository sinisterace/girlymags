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
const pool = new Map<string, HTMLImageElement>()
function remember(src: string, img: HTMLImageElement) {
  pool.delete(src)
  pool.set(src, img)
  if (pool.size > 10) pool.delete(pool.keys().next().value!)
}
export function warm(issue: Edition, start: number, count: number) {
  const save = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData
  for (const page of issue.pages.slice(start, start + (save ? Math.min(2, count) : count))) {
    const src = pageUrl(page)
    if (pool.has(src)) continue
    const img = new Image()
    img.fetchPriority = 'low'
    img.referrerPolicy = 'no-referrer'
    img.decoding = 'async'
    img.src = src
    remember(src, img)
    img.decode?.().catch(() => {
      if (pool.get(src) === img) pool.delete(src)
    })
  }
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
  const src = attempt === 1 ? images[item.file] : primary
  useEffect(() => {
    if (active || !lazy || !holder.current) return
    if (!window.IntersectionObserver) {
      activate(true)
      return
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          activate(true)
          observer.disconnect()
        }
      },
      { rootMargin: shelf ? '140px' : '550px' },
    )
    observer.observe(holder.current)
    return () => observer.disconnect()
  }, [lazy, active, shelf])
  useEffect(() => {
    if (ready || (lazy && !active)) return
    const timer = setTimeout(() => retry((a) => (a + 1) % 3), attempt === 0 ? 14000 : 9000)
    return () => clearTimeout(timer)
  }, [attempt, ready, active, lazy])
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
      {(active || !lazy) && (
        <img
          key={attempt}
          className="photo"
          referrerPolicy="no-referrer"
          src={src}
          alt={issue.cover + ' · ' + item.title}
          draggable={false}
          fetchPriority={lazy ? 'low' : shelf ? 'auto' : 'high'}
          decoding="async"
          onLoad={async (e) => {
            const img = e.currentTarget
            try {
              await img.decode()
              if (!img.isConnected) return
              if (!shelf) remember(primary, img)
              loaded(true)
            } catch {
              if (img.isConnected && attempt < 2) retry(attempt + 1)
            }
          }}
          onError={() => {
            if (attempt < 2) retry(attempt + 1)
          }}
        />
      )}
      {ready && issue.feature && <Feature index={index} />}
    </div>
  )
})
