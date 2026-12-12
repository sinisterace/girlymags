import type { ReactNode } from 'react'

export const ink = '#171221',
  pink = '#ff086c',
  lemon = '#ffef00',
  blue = '#00d8f4',
  white = '#fff'
export const tall = 'Anton',
  fat = 'Archivo Black',
  hand = 'Permanent Marker',
  script = 'Damion',
  serif = 'Bodoni Moda'
type LineProps = {
  x: number
  y: number
  size: number
  w?: number
  color?: string
  stroke?: string
  outline?: number
  face?: string
  turn?: number
  anchor?: 'start' | 'middle' | 'end'
  children: ReactNode
}
export function T({
  x,
  y,
  size,
  w,
  color = ink,
  stroke = 'none',
  outline = 0,
  face = tall,
  turn = 0,
  anchor = 'start',
  children,
}: LineProps) {
  return (
    <text
      transform={`translate(${x} ${y}) rotate(${turn})`}
      textAnchor={anchor}
      textLength={w}
      lengthAdjust="spacingAndGlyphs"
      fill={color}
      stroke={stroke}
      strokeLinejoin="round"
      strokeWidth={outline}
      paintOrder="stroke"
      fontFamily={face}
      fontSize={size}
      fontWeight={face === serif ? 700 : face === 'Passion One' ? 900 : 400}
    >
      {children}
    </text>
  )
}
export function Star({
  x,
  y,
  r,
  fill = lemon,
  points = 5,
  ratio = 0.48,
  stroke = white,
  sw = 4,
}: {
  x: number
  y: number
  r: number
  fill?: string
  points?: number
  ratio?: number
  stroke?: string
  sw?: number
}) {
  return (
    <polygon
      fill={fill}
      stroke={stroke}
      strokeWidth={sw}
      strokeLinejoin="round"
      points={Array.from({ length: points * 2 }, (_, i) => {
        const a = (i * Math.PI) / points,
          d = r * (i % 2 ? ratio : 1)
        return [x + Math.sin(a) * d, y - Math.cos(a) * d].join(',')
      }).join(' ')}
    />
  )
}
export function Heart({
  x,
  y,
  s = 1,
  fill = pink,
  angle = 0,
}: {
  x: number
  y: number
  s?: number
  fill?: string
  angle?: number
}) {
  return (
    <path
      transform={`translate(${x} ${y}) rotate(${angle}) scale(${s})`}
      fill={fill}
      stroke="white"
      strokeWidth="4"
      d="M0 32C-86 -18 -19 -58 0 -19C20 -59 80 -15 0 32Z"
    />
  )
}
export function Barcode({ x = 485, y = 722 }: { x?: number; y?: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path fill="white" d="M0 0h105v69H0z" />
      <T x={7} y={13} w={91} face={fat} size={10}>
        SPECIAL • $3.99
      </T>
      {Array.from({ length: 32 }, (_, i) => (
        <path
          key={i}
          stroke="black"
          strokeWidth={[1.5, 0.8, 3, 1, 2, 1, 3.5][i % 7]}
          d={`M${6 + i * 3} 17v36`}
        />
      ))}
      <T x={6} y={64} size={10} face={fat} w={94}>
        0 72113 05121 9
      </T>
    </g>
  )
}
export function Photo({
  file,
  x = 0,
  y = 0,
  w = 600,
  h = 800,
  fit = 'xMidYMid',
}: {
  file: string
  x?: number
  y?: number
  w?: number
  h?: number
  fit?: string
}) {
  return (
    <image
      href={'/photos/' + file + (file === 'justin' ? '.jpg' : '.webp')}
      x={x}
      y={y}
      width={w}
      height={h}
      preserveAspectRatio={fit + ' slice'}
    />
  )
}
