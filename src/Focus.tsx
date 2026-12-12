import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { BookOpen, Plus, Minus } from 'lucide-react'

type Point = { x: number; y: number }
type View = Point & { scale: number }
type Props = {
  initial: Point
  initialScale: number
  width: number
  height: number
  offsetY: number
  children: ReactNode
  close: () => void
  reduced: boolean
}
const clamp = (n: number, limit: number) => Math.max(-limit, Math.min(limit, n))
const distance = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y)
const middle = (a: Point, b: Point) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })
// Keep the actual paper large. CSS scales it down for the transition, so the print stays sharp.
const density = 2.6
const matrix = (v: View) => 'translate3d(' + v.x + 'px,' + v.y + 'px,0) scale(' + v.scale / density + ')'
export function Focus({ initial, initialScale, width, height, offsetY, children, close, reduced }: Props) {
  const viewport = useRef<HTMLDivElement>(null)
  const paper = useRef<HTMLDivElement>(null)
  const fingers = useRef(new Map<number, Point>())
  const gesture = useRef<{ from: Point; start: View; span: number; moved: boolean } | null>(null)
  const view = useRef<View>({ x: 0, y: offsetY, scale: 1 })
  const [scale, setScale] = useState(initialScale)
  const motion = useRef<Animation | null>(null)
  const exiting = useRef(false)
  function draw(next: View, ms = 0, leaving = false) {
    const el = paper.current,
      box = viewport.current
    if (!el || !box || exiting.current) return
    const xLimit = Math.max(0, (width * next.scale - box.clientWidth) / 2 + 13)
    const yLimit = Math.max(0, (height * next.scale - box.clientHeight) / 2 + 13)
    const v = leaving ? next : { x: clamp(next.x, xLimit), y: clamp(next.y, yLimit), scale: next.scale }
    const start = motion.current ? getComputedStyle(el).transform : matrix(view.current)
    motion.current?.cancel()
    motion.current = null
    view.current = v
    el.style.transform = matrix(v)
    if (!leaving) setScale(v.scale)
    if (ms && !reduced && el.animate) {
      const a = el.animate([{ transform: start }, { transform: matrix(v) }], {
        duration: ms,
        easing: 'cubic-bezier(.2,.76,.23,1)',
      })
      motion.current = a
      a.onfinish = () => {
        motion.current = null
        if (leaving) close()
      }
    } else if (leaving) close()
  }
  function restore() {
    draw({ x: 0, y: offsetY, scale: 1 }, 260, true)
    exiting.current = true
  }
  function change(value: number, at: Point = { x: 0, y: 0 }, ms = 180) {
    const v = view.current
    const next = Math.max(1, Math.min(5, value))
    if (next <= 1) {
      restore()
      return
    }
    const ratio = next / v.scale
    draw({ x: at.x - (at.x - v.x) * ratio, y: at.y - (at.y - v.y) * ratio, scale: next }, ms)
  }
  function relative(e: { clientX: number; clientY: number }) {
    const rect = viewport.current!.getBoundingClientRect()
    return { x: e.clientX - rect.left - rect.width / 2, y: e.clientY - rect.top - rect.height / 2 }
  }
  useLayoutEffect(() => {
    viewport.current?.focus({ preventScroll: true })
    draw(
      {
        x: (0.5 - initial.x) * width * initialScale,
        y: (0.5 - initial.y) * height * initialScale,
        scale: initialScale,
      },
      365,
    )
    return () => motion.current?.cancel()
  }, [width, height])
  useEffect(() => {
    const box = viewport.current!
    function wheel(e: WheelEvent) {
      e.preventDefault()
      const amount = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? box.clientHeight : 1)
      change(view.current.scale * Math.exp(-clamp(amount * 0.0022, 0.32)), relative(e), 90)
    }
    function key(e: KeyboardEvent) {
      if (e.metaKey || e.altKey || e.ctrlKey) return
      if (e.key === 'Escape') restore()
      if (e.key === '+' || e.key === '=') change(view.current.scale + 0.4)
      if (e.key === '-') change(view.current.scale - 0.4)
      const arrows: Record<string, Point> = {
        ArrowLeft: { x: 90, y: 0 },
        ArrowRight: { x: -90, y: 0 },
        ArrowUp: { x: 0, y: 90 },
        ArrowDown: { x: 0, y: -90 },
      }
      const d = arrows[e.key]
      if (d) {
        e.preventDefault()
        const v = view.current
        draw({ ...v, x: v.x + d.x, y: v.y + d.y }, 125)
      }
    }
    box.addEventListener('wheel', wheel, { passive: false })
    document.addEventListener('keydown', key)
    return () => {
      box.removeEventListener('wheel', wheel)
      document.removeEventListener('keydown', key)
    }
  })
  function resetGesture(moved: boolean) {
    const [a, b] = fingers.current.values()
    gesture.current = a
      ? { from: b ? middle(a, b) : a, start: view.current, span: b ? distance(a, b) : 0, moved }
      : null
  }
  function down(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0 || fingers.current.size >= 2) return
    e.currentTarget.setPointerCapture(e.pointerId)
    fingers.current.set(e.pointerId, relative(e))
    resetGesture(fingers.current.size > 1)
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const g = gesture.current
    if (!g || !fingers.current.has(e.pointerId)) return
    fingers.current.set(e.pointerId, relative(e))
    const [a, b] = fingers.current.values()
    const pos = b ? middle(a, b) : a
    if (!g.moved && distance(g.from, pos) < 4) return
    g.moved = true
    const level =
      b && g.span ? Math.max(1, Math.min(5, (g.start.scale * distance(a, b)) / g.span)) : g.start.scale
    draw({
      x: pos.x - ((g.from.x - g.start.x) * level) / g.start.scale,
      y: pos.y - ((g.from.y - g.start.y) * level) / g.start.scale,
      scale: level,
    })
  }
  function up(e: PointerEvent<HTMLDivElement>, cancelled = false) {
    if (!fingers.current.delete(e.pointerId)) return
    if (!cancelled && (!gesture.current?.moved || view.current.scale <= 1.03)) restore()
    resetGesture(true)
  }
  return (
    <>
      <div
        ref={viewport}
        className="zoom"
        tabIndex={0}
        aria-label="Drag to look around. Tap to return."
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={(e) => up(e)}
        onPointerCancel={(e) => up(e, true)}
        onLostPointerCapture={(e) => up(e, true)}
      >
        <div className="focus-paper" ref={paper} style={{ width: width * density, height: height * density }}>
          {children}
        </div>
      </div>
      <nav className="turns magnification" aria-label="Zoom controls">
        <button aria-label="Zoom out" onClick={() => change(scale - 0.4)}>
          <Minus />
        </button>
        <input
          aria-label="Magnification"
          type="range"
          min={1}
          max={5}
          step=".01"
          value={scale}
          aria-valuetext={Math.round(scale * 100) + '%'}
          onChange={(e) => change(+e.target.value, undefined, 0)}
        />
        <button aria-label="Zoom in" disabled={scale >= 5} onClick={() => change(scale + 0.4)}>
          <Plus />
        </button>
        <button onClick={restore} aria-label="Fit page" className="fit">
          <BookOpen />
          Fit
        </button>
      </nav>
    </>
  )
}
