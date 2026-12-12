import { useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { Heart } from 'lucide-react'
import { Scan, warm, type Edition } from './archives'
import { readerSize } from './Reader'
import { slide } from './sound'
import './library.css'

export function useShelfColumns() {
  const count = () => (innerWidth < 680 ? 2 : innerWidth < 960 ? 3 : innerWidth < 1260 ? 4 : 5)
  const [columns, set] = useState(count)
  useLayoutEffect(() => {
    const resize = () => set(count())
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [])
  return columns
}

export function Charms() {
  return (
    <div className="charms" aria-hidden>
      {['heart', 'star'].map((name) => (
        <div className={name + ' charm'} key={name}>
          <img src={'/' + name + '-chain.webp'} alt="" draggable={false} />
          <i />
          <i />
        </div>
      ))}
    </div>
  )
}

type SlotProps = {
  issue: Edition
  position: number
  saved: boolean
  favorite: () => void
  pick: (issue: Edition, el: HTMLButtonElement, index?: number) => void
  sound: boolean
}
export function Slot({ issue, position, saved, favorite, pick, sound }: SlotProps) {
  const dragging = useRef<{ x: number; y: number; distance: number; id: number } | null>(null)
  const noClick = useRef(false)
  const jacket = useRef<HTMLSpanElement>(null)
  function start(e: PointerEvent<HTMLButtonElement>) {
    noClick.current = false
    if (e.pointerType === 'touch' || e.button !== 0 || !e.isPrimary) return
    dragging.current = { x: e.clientX, y: e.clientY, distance: 0, id: e.pointerId }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  function move(e: PointerEvent<HTMLButtonElement>) {
    const d = dragging.current
    if (!d || e.pointerId !== d.id || !jacket.current) return
    const height = jacket.current.offsetHeight
    const rise = Math.max(0, d.y - e.clientY)
    d.distance = rise / height
    if (rise < 4 && !noClick.current) return
    noClick.current = true
    const x = Math.max(-30, Math.min(30, (e.clientX - d.x) * 0.35))
    const p = Math.min(1, d.distance * 3)
    const cover = jacket.current
    cover.style.transition = 'none'
    cover.style.transform =
      'translate(' +
      x +
      'px,' +
      (-12 - Math.min(rise, height * 0.42)) +
      'px) rotate(' +
      x * 0.13 +
      'deg) scale(' +
      (1.035 + 0.07 * p) +
      ')'
    if (sound) slide(p, Math.abs(e.movementY) * 0.07)
  }
  function end(e: PointerEvent<HTMLButtonElement>, cancel = false) {
    const d = dragging.current
    if (!d || e.pointerId !== d.id || !jacket.current) return
    dragging.current = null
    if (!cancel && d.distance > 0.16) pick(issue, e.currentTarget)
    jacket.current.style.removeProperty('transform')
    jacket.current.style.removeProperty('transition')
  }
  const desc =
    issue.title +
    ' · ' +
    issue.cover +
    ' · ' +
    issue.date +
    (issue.coverage === 'Excerpt' ? ' · Excerpt' : '')
  return (
    <article className="mag" data-issue={issue.id}>
      <button
        className="pick"
        aria-label={'Read ' + desc}
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={(e) => end(e)}
        onPointerCancel={(e) => end(e, true)}
        onLostPointerCapture={(e) => end(e, true)}
        onFocus={() => warm(issue, 0, 1)}
        onClick={(e) => {
          if (e.detail && noClick.current) return
          pick(issue, e.currentTarget)
        }}
      >
        <span className="jacket" ref={jacket}>
          <Scan issue={issue} index={0} shelf lazy={position >= 8} />
          {issue.coverage === 'Excerpt' && <span className="cutting">Excerpt</span>}
        </span>
        <span className="bookplate">
          <span className="slip">
            <b>{issue.feature ? issue.cover : issue.title}</b>
            <small>{issue.date.replace(/(Dec) 20(\d\d) \/ Jan 20(\d\d)/, '$1 ’$2 / Jan ’$3')}</small>
          </span>
        </span>
      </button>
      <button
        type="button"
        className="save"
        aria-label={(saved ? 'Unsave ' : 'Save ') + desc}
        aria-pressed={saved}
        onClick={favorite}
        title={saved ? 'Remove from saved' : 'Save this issue'}
      >
        <Heart fill={saved ? 'currentColor' : 'none'} />
      </button>
      {issue.poster !== undefined && (
        <button className="poster-link" onClick={(e) => pick(issue, e.currentTarget, issue.poster)}>
          JB poster!
        </button>
      )}
    </article>
  )
}

export type Trip = { issue: Edition; box: DOMRect; returning: boolean; targetWidth: number }
export function journey(issue: Edition, el: HTMLButtonElement, returning = false): Trip | null {
  const cover = el.closest('.mag')?.querySelector('.jacket')
  if (!cover || !cover.isConnected) return null
  const box = cover.getBoundingClientRect()
  if (!box.width || box.bottom <= 0 || box.top >= innerHeight) return null
  return { box, issue, returning, targetWidth: readerSize().coverWidth }
}
export function TravelingCover({ trip }: { trip: Trip }) {
  const { box, issue, targetWidth: w, returning } = trip
  const x = box.left + box.width / 2 - innerWidth / 2
  const y = box.top + box.height / 2 - innerHeight / 2
  const scale = box.width / w
  const style = {
    width: w,
    height: (w * 4) / 3,
    '--shelf-x': x + 'px',
    '--shelf-y': y + 'px',
    '--start-scale': scale,
    '--lift-x': x * 0.94 + 'px',
    '--lift-y': y - Math.min(box.height * 0.23, 75) + 'px',
    '--lift-scale': scale * 1.1,
    '--lean': x > 0 ? '5deg' : '-5deg',
  } as CSSProperties
  return (
    <div className={'transfer' + (returning ? ' returning' : '')} aria-hidden>
      <div className="traveler" style={style}>
        <Scan issue={issue} index={0} shelf />
      </div>
    </div>
  )
}
