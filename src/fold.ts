type Point = [number, number]
export type Direction = 1 | -1
export type Turn = { dir: Direction; progress: number; bottom: boolean; slope: number }

// All geometry is in sheet widths. The fold bisects the segment from
// the free corner to its dragged position. Clip both faces at that line.
export function geometry({ dir, progress: p, bottom, slope }: Turn, width: number) {
  const h = 4 / 3
  const m = Math.max(-0.45, Math.min(0.9, slope)) * (1 - p)
  const norm = Math.hypot(1, m)
  const nx = -dir / norm,
    ny = ((bottom ? -1 : 1) * m) / norm
  const cx = dir === 1 ? 1 : 0,
    cy = bottom ? h : 0
  // Keep the entire binding on the stationary side.
  const d = nx * cx + ny * cy + (p + Math.min(0, m * h)) / norm
  const dist = ([x, y]: Point) => nx * x + ny * y - d
  const corners: Point[] = [
    [0, 0],
    [1, 0],
    [1, h],
    [0, h],
  ]
  function clip(sign: number) {
    const vertices: Point[] = []
    corners.forEach((a, i) => {
      const b = corners[(i + 1) % 4],
        u = dist(a) * sign,
        v = dist(b) * sign
      if (u >= 0) vertices.push(a)
      if (u >= 0 !== v >= 0) {
        const f = u / (u - v)
        vertices.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f])
      }
    })
    return 'polygon(' + vertices.map(([x, y]) => x * 100 + '% ' + (y / h) * 100 + '%').join(',') + ')'
  }
  const length = Math.abs(nx) + h * Math.abs(ny)
  const at = (0.5 - dist([0.5, h / 2]) / length) * 100
  const angle = Math.atan2(nx, -ny) + 'rad'
  const ramp = (a: number, b: number, c: number) =>
    `linear-gradient(${angle},transparent ${at - 17}%,rgba(30,8,22,${a}) ${at - 5}%,rgba(255,255,255,${b}) ${at - 1.1}%,rgba(20,7,16,${c}) ${at}%,transparent ${at + 7}%)`
  const k = Math.min(1, p * 18, (1 - p) * 12)
  return {
    front: clip(1),
    reverse: clip(-1),
    matrix: `matrix(${1 - 2 * nx * nx},${-2 * nx * ny},${-2 * nx * ny},${1 - 2 * ny * ny},${width * 2 * nx * d},${width * 2 * ny * d})`,
    backShade: ramp(0.12 * k, 0.46 * k, 0.32 * k),
    frontShade: `linear-gradient(${angle},rgba(0,0,0,${0.48 * k}) ${at}%,transparent ${at + 18}%)`,
    lift: k * width * 0.028,
  }
}
