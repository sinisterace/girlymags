import { useRef, useState, useLayoutEffect, useEffect, type ReactNode, type PointerEvent } from 'react'
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Maximize,
  Minimize,
  ZoomIn,
  ZoomOut,
  LayoutGrid,
  X,
} from 'lucide-react'
import { Scan, warm, type Edition } from './archives'
import { flip, slide } from './sound'
import { geometry, type Direction, type Turn } from './fold'
import { Focus } from './Focus'
import './reader.css'

type Props = {
  start: number
  issue: Edition
  close: () => void
  sound: boolean
  soundButton: ReactNode
  reduced: boolean
}
export function readerSize() {
  const narrow = innerWidth / innerHeight < 0.98
  const available = Math.max(80, innerHeight - (innerHeight < 540 ? 100 : 152) - 16)
  const maxPage = Math.min(available * 0.75, innerHeight * 0.57)
  const w = Math.floor(Math.min(innerWidth * (narrow ? 0.478 : 0.439), maxPage))
  const coverWidth = narrow ? Math.floor(Math.min(innerWidth * 0.88, maxPage)) : w
  return { narrow, w, coverWidth }
}
function spread(i: number, n: number, single: boolean) {
  if (single) return [i]
  if (i === 0) return [-1, 0]
  // An odd-length excerpt ends on a spread, with no blank leaf.
  if (i === n - 1 && i % 2 === 1) return [i, -1]
  const first = i % 2 ? i : i - 1
  return [first, first + 1]
}
type Drag = {
  id: number
  x: number
  y: number
  dir: Direction
  bottom: boolean
  moved: boolean
  sampleX: number
  sampleTime: number
  velocity: number
  tapZoom: boolean
  peak: number
  span: number
  lifted: number
  focus: Point
}
type Point = { x: number; y: number }
const center = { x: 0.5, y: 0.5 }
export function Reader({ start, issue, close, sound, soundButton, reduced }: Props) {
  const [current, setCurrent] = useState(start),
    [size, resize] = useState(readerSize)

  const [turn, setTurn] = useState<Turn | null>(null),
    [grid, setGrid] = useState(false),
    [zoom, setZoom] = useState(false)
  const [full, setFull] = useState(!!document.fullscreenElement)
  const [wide, setWide] = useState(false)
  const panel = useRef<HTMLDivElement>(null)
  const focusPoint = useRef(center)
  const focusOffset = useRef(0)
  const focusScale = useRef(2)
  const hover = useRef(false)
  const pending = useRef<Direction | null>(null)
  const drag = useRef<Drag | null>(null),
    raf = useRef(0),
    latest = useRef<Turn | null>(null)
  const { narrow, w, coverWidth } = size,
    n = issue.pages.length
  const [continuous, setContinuous] = useState(false)
  // Page turns always expose both faces. Continuous reading can use full-width single pages.
  const single = continuous && narrow
  const stream = useRef<HTMLDivElement>(null)
  // Panorama sources are divided by Scan. Paired scans already contain separate halves.
  const joinStart = (i: number) =>
    [...(issue.joins ?? []), ...(issue.pairs ?? [])].find((j) => j === i || j + 1 === i)
  const group = (i: number) => spread(joinStart(i) ?? i, n, single)
  const visible = group(current)
  const joined = joinStart(current)
  const display = single && joined !== undefined ? [joined, joined + 1] : visible
  const first = Math.max(...visible) === 0,
    last = display.includes(n - 1)
  const label =
    display
      .filter((i) => i >= 0)
      .map((i) => i + 1)
      .join('–') +
    ' / ' +
    n
  const from = Math.min(...visible.filter((i) => i >= 0))
  const toPage = Math.max(...display)
  useEffect(() => {
    const url = new URL(location.href)
    url.searchParams.set('issue', issue.id)
    url.searchParams.set('page', String(from + 1))
    history.replaceState(history.state, '', url)
  }, [issue, from])
  function align(i: number) {
    const container = stream.current
    const row = container?.querySelector<HTMLElement>('[data-page="' + Math.max(...group(i)) + '"]')
    if (container && row) container.scrollTop = row.offsetTop
  }
  useLayoutEffect(() => {
    if (continuous) align(current)
  }, [continuous, single])
  function follow() {
    const el = stream.current
    if (!el || zoom) return
    const y = el.scrollTop + el.clientHeight * 0.45
    const row = Array.from(el.children)
      .reverse()
      .find((child) => (child as HTMLElement).offsetTop <= y) as HTMLElement | undefined
    if (row) setCurrent(Number(row.dataset.page))
  }
  useEffect(() => {
    if (grid) return
    warm(issue, from, toPage - from + 1 + (single ? 3 : 4))
    if (from > 0) warm(issue, Math.max(0, from - 2), Math.min(2, from))
  }, [issue, from, toPage, grid, single])
  function frame(t: Turn | null) {
    latest.current = t
    setTurn(t)
  }
  function stop() {
    hover.current = false
    pending.current = null
    cancelAnimationFrame(raf.current)
    raf.current = 0
    drag.current = null
    frame(null)
  }
  function jump(to: number) {
    if (to < 0 || to >= n) return
    stop()
    setCurrent(to)
    if (continuous) align(to)
    setGrid(false)
    setZoom(false)
    panel.current?.focus({ preventScroll: true })
  }
  function destination(d: Direction) {
    return d === 1 ? toPage + 1 : Math.min(...visible.filter((i) => i >= 0)) - 1
  }
  function allowed(d: Direction) {
    return d === 1 ? !last : !first
  }
  function animate(dir: Direction, commit = true, bottom = true, velocity = 0) {
    if (hover.current && latest.current?.dir !== dir) frame(null)
    hover.current = false
    if (raf.current) {
      pending.current = dir
      return
    }
    if (!allowed(dir)) return
    const to = destination(dir)
    if (commit) warm(issue, Math.min(...group(to).filter((i) => i >= 0)), single ? 1 : 2)
    const initial = latest.current?.progress ?? 0
    const remaining = commit ? 1 - initial : initial
    const duration = Math.max(
      110,
      ((commit ? (initial ? 318 : 355) : 220) * Math.sqrt(remaining)) / (1 + Math.max(0, velocity) * 0.49),
    )
    if (sound) flip(initial, duration, commit)
    if (reduced) {
      if (commit) setCurrent(to)
      frame(null)
      return
    }
    const s = latest.current?.slope ?? 0.29,
      end = commit ? 1 : 0,
      start = performance.now()
    const tick = (time: number) => {
      const v = Math.min(Math.max((time - start) / duration, 0), 1)
      if (v === 1) {
        if (commit) setCurrent(to)
        frame(null)
        raf.current = 0
        return
      }
      const f = initial ? 1 - (1 - v) ** 2 : v * v * (3 - 2 * v)
      const progress = initial + (end - initial) * f
      frame({
        progress: Math.min(0.99999, Math.max(0.00001, progress)),
        dir,
        bottom,
        slope: s * (1 - f) + 0.16 * f,
      })
      raf.current = requestAnimationFrame(tick)
    }
    raf.current = requestAnimationFrame(tick)
  }
  useLayoutEffect(() => {
    if (!turn && pending.current && !drag.current && !raf.current) {
      const dir = pending.current
      pending.current = null
      animate(dir)
    }
  }, [turn, current])
  function down(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0 || raf.current || !e.isPrimary) return
    const box = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - box.left,
      y = e.clientY - box.top
    const back = visible[1] === -1
    if ((first && x < box.width / 2) || (back && x > box.width / 2)) return
    const dir: Direction = first || (!back && x > box.width / 2) ? 1 : -1
    const u = first ? (x / box.width) * 2 - 1 : back ? (x / box.width) * 2 : x / box.width
    const tapZoom = !first && !(u < 0.19 || (u > 0.81 && !last))
    const lifted = hover.current && latest.current?.dir === dir ? latest.current.progress : 0
    if (!lifted && hover.current) frame(null)
    hover.current = false
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      dir,
      bottom: y > box.height / 2,
      moved: false,
      sampleX: e.clientX,
      sampleTime: e.timeStamp,
      velocity: 0,
      tapZoom,
      peak: 0,
      lifted,
      span: first || back ? coverWidth * 1.25 : w * (tapZoom ? 1.22 : 1.72),
      focus: { x: u, y: y / box.height },
    }
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const a = drag.current
    if (!a) {
      if (reduced || narrow || raf.current || e.pointerType !== 'mouse') return
      const rect = e.currentTarget.getBoundingClientRect()
      const x = e.clientX - rect.left,
        y = e.clientY - rect.top
      const dir = x > rect.width / 2 ? 1 : -1
      const edge = Math.max(0, Math.min(x, rect.width - x))
      const zone = Math.min(90, w * 0.22)
      const corner = Math.max(0, 1 - Math.min(y, rect.height - y) / (w * 0.62))
      if (edge < zone && allowed(dir)) {
        hover.current = true
        frame({
          progress: (0.017 + 0.046 * corner) * (1 - edge / zone),
          dir,
          bottom: y > rect.height / 2,
          slope: 0.06 + corner * 0.56,
        })
      } else if (hover.current) {
        hover.current = false
        frame(null)
      }
      return
    }
    if (e.pointerId !== a.id) return
    const dx = a.x - e.clientX,
      dy = (a.y - e.clientY) * (a.bottom ? 1 : -1)
    if (!a.moved) {
      if (Math.abs(dx) < 4 || Math.abs(dx) < Math.abs(dy) * 0.35) return
      // Lock once. Moving back towards the starting point unrolls the same leaf.
      const dir = dx > 0 ? 1 : -1
      if (!allowed(dir)) {
        if (Math.abs(dx) > 8) frame(null)
        return
      }
      if (dir !== a.dir) a.lifted = 0
      a.dir = dir
      a.moved = true
    }
    const elapsed = e.timeStamp - a.sampleTime
    if (elapsed > 0) {
      const v = ((a.sampleX - e.clientX) * a.dir) / elapsed
      a.velocity = 0.55 * Math.max(-3, Math.min(3, v)) + 0.45 * a.velocity
      a.sampleX = e.clientX
      a.sampleTime = e.timeStamp
    }
    const travel = Math.max(0, dx * a.dir)
    a.peak = Math.max(a.peak, travel)
    const p = Math.min(0.998, Math.max(0.0001, a.lifted + travel / a.span))
    const edgeWeight = Math.abs(a.focus.y - 0.5) * 2
    const slope = 0.04 + 0.19 * edgeWeight + Math.min(0.48, Math.max(-0.03, (dy / (travel + 85)) * 0.74))
    if (sound) slide(p, Math.abs(a.velocity))
    if (reduced) return
    frame({
      progress: p,
      dir: a.dir,
      bottom: a.bottom,
      slope,
    })
  }
  function up(e: PointerEvent<HTMLDivElement>, cancelled = false) {
    const a = drag.current
    if (!a || a.id !== e.pointerId) return
    drag.current = null
    const velocity = e.timeStamp - a.sampleTime < 100 ? a.velocity : 0
    const dx = a.x - e.clientX
    if (!a.moved && !cancelled && Math.abs(dx) < 8 && Math.abs(a.y - e.clientY) < 12) {
      if (a.tapZoom) magnify(a.focus)
      else animate(a.dir, true, a.bottom)
      return
    }
    if (!a.moved && Math.abs(dx) >= 8) a.dir = dx > 0 ? 1 : -1
    if (!a.moved && Math.abs(dx) < 8) {
      stop()
      return
    }
    if (!allowed(a.dir)) {
      stop()
      return
    }
    const distance = dx * a.dir
    const rollback = a.peak - distance > Math.max(16, a.peak * 0.28) && velocity < -0.09
    const threshold = Math.min(32, Math.max(17, w * 0.068))
    const commit = !cancelled && !rollback && (distance >= threshold || (distance > 12 && velocity > 0.36))
    if (!commit && !latest.current) return
    animate(a.dir, commit, a.bottom, commit ? velocity : -velocity)
  }
  useLayoutEffect(() => {
    panel.current?.focus({ preventScroll: true })
    const update = () => {
      stop()
      setZoom(false)
      resize(readerSize())
      setFull(!!document.fullscreenElement)
    }
    window.addEventListener('resize', update)
    document.addEventListener('fullscreenchange', update)
    return () => {
      cancelAnimationFrame(raf.current)
      window.removeEventListener('resize', update)
      document.removeEventListener('fullscreenchange', update)
    }
  }, [])
  const zoomUnit = continuous
    ? Math.min(innerWidth * (single ? 0.96 : 0.46), 800)
    : visible.includes(-1)
      ? coverWidth
      : w
  function magnify(at: Point = center, index = current, rect?: DOMRect) {
    stop()
    setGrid(false)
    setCurrent(index)
    focusPoint.current = at
    const row = continuous
      ? stream.current?.querySelector<HTMLElement>('[data-page="' + Math.max(...group(index)) + '"]')
      : null
    const box = rect ?? row?.getBoundingClientRect()
    focusOffset.current = box ? box.top + box.height / 2 - innerHeight / 2 : 0
    focusScale.current = narrow && !single && !group(index).includes(-1) ? 3.2 : 2.05
    setZoom(true)
  }
  function exit() {
    if (document.fullscreenElement === panel.current) void document.exitFullscreen()
    close()
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (zoom) return
      if (e.key === 'Escape') {
        if (grid) setGrid(false)
        else if (continuous) setContinuous(false)
        else if (wide) setWide(false)
        else exit()
      }
      if (grid || drag.current || e.altKey || e.metaKey || e.ctrlKey) return
      if (e.key === 'Home') jump(0)
      if (e.key === 'End') jump(n - 1)
      if (['ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown'].includes(e.key)) {
        e.preventDefault()
        const direction = e.key === 'ArrowLeft' || e.key === 'PageUp' ? -1 : 1
        if (continuous) jump(destination(direction))
        else animate(direction)
      }
    }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  })
  async function fullscreen() {
    if (wide) {
      setWide(false)
      return
    }
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else if (panel.current?.requestFullscreen) await panel.current.requestFullscreen()
      else setWide(true)
    } catch {
      setWide(true)
    }
  }
  const offset = (list: number[]) => (single ? 0 : list[0] === -1 ? -0.5 : list[1] === -1 ? 0.5 : 0)
  const dir = turn?.dir ?? 1
  const next = turn ? group(destination(dir)) : visible
  const fold = turn ? geometry(turn, w) : null
  const shift = offset(visible) + (offset(next) - offset(visible)) * (turn?.progress ?? 0)
  const scaleFor = (row: number[]) => (row.includes(-1) ? coverWidth / w : 1)
  const scale = scaleFor(visible) + (scaleFor(next) - scaleFor(visible)) * (turn?.progress ?? 0)
  const moving = dir === 1 ? 1 : 0
  const reverse = next[1 - moving]
  function content(i: number, lazy = false) {
    if (single && joinStart(i) === i) {
      return (
        <div className={'joined-mobile' + (issue.poster === i ? ' upright' : '')}>
          {[i, i + 1].map((n) => (
            <div key={n}>
              <Scan issue={issue} index={n} lazy={lazy} />
            </div>
          ))}
        </div>
      )
    }
    return <Scan key={i} issue={issue} index={i} lazy={lazy} />
  }
  function page(index: number, side: number, lazy = false) {
    if (index === -1) return null
    return (
      <div
        className={
          'paper ' + (joinStart(index) !== undefined ? 'joined' : single ? 'flat' : side ? 'right' : 'left')
        }
      >
        {content(index, lazy)}
      </div>
    )
  }
  return (
    <div
      className={'reader' + (wide ? ' focus-mode' : '') + (zoom ? ' focused' : '')}
      ref={panel}
      tabIndex={-1}
      role="region"
      aria-label={issue.title + ' reader'}
    >
      <header>
        <button
          className="pill return"
          aria-label="Put back in collection"
          title="Put back in collection"
          onClick={exit}
        >
          <ArrowLeft />
          <span>Put back</span>
        </button>
        <div className="edition">
          <strong>
            {issue.feature ? 'One Direction' : issue.title} · {issue.date}
          </strong>
        </div>
        <div className="controls">
          {soundButton}
          <button
            className="pill mode"
            aria-label={continuous ? 'Flip pages' : 'Scroll pages'}
            onClick={() => {
              stop()
              setZoom(false)
              setGrid(false)
              setContinuous(!continuous)
            }}
          >
            {continuous ? 'Flip' : 'Scroll'}
          </button>
          <button
            className="pill round"
            title="View all pages"
            aria-label="Page index"
            aria-expanded={grid}
            onClick={() => {
              stop()
              setContinuous(false)
              setZoom(false)
              setGrid(!grid)
            }}
          >
            {grid ? <X /> : <LayoutGrid />}
          </button>
          <button
            className="pill round"
            title="Toggle zoom"
            aria-label="Zoom"
            aria-pressed={zoom}
            onClick={() => {
              if (zoom) setZoom(false)
              else magnify()
            }}
          >
            {zoom ? <ZoomOut /> : <ZoomIn />}
          </button>
          <button
            className="pill round"
            aria-label={full || wide ? 'Exit fullscreen' : 'Fullscreen'}
            title="Fullscreen"
            onClick={fullscreen}
          >
            {full || wide ? <Minimize /> : <Maximize />}
          </button>
        </div>
      </header>
      {grid ? (
        <div className="contents" aria-label="Selected scans">
          <section>
            <h2>
              {issue.title} · {issue.date}
            </h2>
            {issue.inside && (
              <p>Opens with an interior page. The front cover is missing from this selection.</p>
            )}
            {issue.pages.map((entry, i) => (
              <div key={i}>
                <button onClick={() => jump(i)} aria-current={display.includes(i) ? 'page' : undefined}>
                  <strong>{String(i + 1).padStart(2, '0')}</strong>
                  {entry.title}
                </button>
              </div>
            ))}
          </section>
        </div>
      ) : continuous ? (
        <div
          className="stream"
          inert={zoom}
          ref={stream}
          onScroll={follow}
          tabIndex={0}
          aria-label="Scroll pages"
        >
          {issue.pages.map((_, i) => {
            const row = group(i)
            if (row.find((j) => j >= 0) !== i) return null
            const count = row.filter((j) => j >= 0).length
            return (
              <div
                className="row"
                key={i}
                data-page={Math.max(...row)}
                onClick={(e) => {
                  const box = e.currentTarget.getBoundingClientRect()
                  magnify(
                    { x: (e.clientX - box.left) / box.width, y: (e.clientY - box.top) / box.height },
                    i,
                    box,
                  )
                }}
                style={{
                  width: 'min(' + (single ? '96vw' : 46 * count + 'vw') + ',' + 800 * count + 'px)',
                  aspectRatio: String(0.75 * count),
                }}
              >
                {row.map((j, side) =>
                  j < 0 ? null : <div key={j}>{page(j, side, Math.abs(i - from) > 3)}</div>,
                )}
              </div>
            )
          })}
        </div>
      ) : (
        <div className="stage" inert={zoom}>
          <div
            className={'book' + (turn ? ' busy' : '') + (first ? ' front' : '') + (last ? ' last' : '')}
            style={{
              width: w * 2,
              height: (w * 4) / 3,
              transform: 'scale(' + scale + ') translateX(' + w * shift + 'px)',
            }}
            onPointerLeave={() => {
              if (hover.current) {
                hover.current = false
                frame(null)
              }
            }}
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={(e) => up(e)}
            onPointerCancel={(e) => up(e, true)}
            onLostPointerCapture={(e) => up(e, true)}
          >
            {visible.map((num, side) => {
              const flipping = fold && side === moving
              const beneath = flipping ? next[side] : num
              return (
                <div key={side} className="leaf" style={{ width: w, left: w * side }}>
                  {beneath >= 0 && (
                    <div className={num === 0 || num === n - 1 ? 'foundation closed-cover' : 'foundation'}>
                      {page(beneath, side)}
                    </div>
                  )}
                  {flipping && (
                    <div className="stationary" style={{ clipPath: fold.front }}>
                      {page(num, side)}
                      <i style={{ background: fold.frontShade }} />
                    </div>
                  )}
                </div>
              )
            })}
            {fold && (
              <div
                className="turn"
                aria-hidden
                style={{
                  width: w,
                  left: w * moving,
                  filter: `drop-shadow(${-dir * fold.lift}px ${fold.lift * 0.65}px ${fold.lift * 1.3}px #1a061563)`,
                }}
              >
                <div className="bend" style={{ clipPath: fold.reverse, transform: fold.matrix }}>
                  <div className="mirror">{page(reverse, 1 - moving)}</div>
                  <i style={{ background: fold.backShade }} />
                </div>
              </div>
            )}
          </div>
        </div>
      )}
      {zoom && (
        <Focus
          initial={focusPoint.current}
          initialScale={focusScale.current}
          offsetY={focusOffset.current}
          width={zoomUnit * visible.filter((i) => i >= 0).length}
          height={(zoomUnit * 4) / 3}
          reduced={reduced}
          close={() => {
            setZoom(false)
            panel.current?.focus({ preventScroll: true })
          }}
        >
          {visible.map((i, j) => (i < 0 ? null : <div key={j}>{page(i, j)}</div>))}
        </Focus>
      )}
      {!grid && !zoom && (
        <nav className="turns" aria-label="Magazine pages">
          <button
            className="pill round"
            disabled={first}
            aria-label="Previous page"
            onClick={() => (continuous ? jump(destination(-1)) : animate(-1))}
          >
            <ChevronLeft />
          </button>
          <button
            className="page-label"
            aria-live="polite"
            aria-label={'Pages ' + label + '. Open index'}
            onClick={() => {
              stop()
              setContinuous(false)
              setGrid(true)
              setZoom(false)
            }}
          >
            <span>{label}</span>
            <small>{!continuous && first ? 'Tap cover to open' : 'Tap to look closer'}</small>
          </button>
          {last ? (
            <button className="pill" onClick={exit}>
              Done
            </button>
          ) : (
            <button
              className="pill round"
              aria-label="Next page"
              onClick={() => (continuous ? jump(destination(1)) : animate(1))}
            >
              <ChevronRight />
            </button>
          )}
          {issue.poster !== undefined && joined !== issue.poster && (
            <button className="pill poster" onClick={() => jump(issue.poster!)}>
              Poster
            </button>
          )}
        </nav>
      )}
    </div>
  )
}
