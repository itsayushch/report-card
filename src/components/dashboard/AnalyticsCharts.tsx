'use client'

import { useState } from 'react'

export interface TrendPoint {
  label: string
  value: number
  sublabel?: string
}

interface TermTrendChartProps {
  points: TrendPoint[]
  color?: string
  emptyMessage?: string
}

export function TermTrendChart({
  points,
  color = '#4f46e5',
  emptyMessage = 'No published term data yet',
}: TermTrendChartProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null)

  if (points.length === 0) {
    return (
      <div className="flex h-48 items-center justify-center rounded-xl border border-dashed border-slate-200 text-xs sm:text-sm text-slate-500">
        {emptyMessage}
      </div>
    )
  }

  const width = 520
  const height = 200
  const padLeft = 36
  const padRight = 24
  const padTop = 20
  const padBottom = 32
  const chartW = width - padLeft - padRight
  const chartH = height - padTop - padBottom

  const coords = points.map((pt, i) => {
    const x =
      points.length === 1
        ? padLeft + chartW / 2
        : padLeft + (i / (points.length - 1)) * chartW
    const clamped = Math.min(Math.max(pt.value, 0), 100)
    const y = padTop + chartH - (clamped / 100) * chartH
    return { x, y, ...pt }
  })

  // Smooth cubic bezier path
  const linePath = coords.reduce((acc, pt, i, arr) => {
    if (i === 0) return `M ${pt.x} ${pt.y}`
    const prev = arr[i - 1]
    const cx = (prev.x + pt.x) / 2
    return `${acc} C ${cx} ${prev.y}, ${cx} ${pt.y}, ${pt.x} ${pt.y}`
  }, '')

  const areaPath =
    coords.length > 1
      ? `${linePath} L ${coords[coords.length - 1].x} ${padTop + chartH} L ${coords[0].x} ${padTop + chartH} Z`
      : ''

  const yTicks = [0, 25, 50, 75, 100]
  const activePoint = hoveredIndex !== null ? coords[hoveredIndex] : null

  return (
    <div className="relative w-full">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-48 sm:h-52 overflow-visible select-none"
        role="img"
        aria-label="Term performance trend chart"
      >
        <defs>
          <linearGradient id="trendAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.22" />
            <stop offset="100%" stopColor={color} stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {/* Horizontal gridlines */}
        {yTicks.map((tick) => {
          const y = padTop + chartH - (tick / 100) * chartH
          return (
            <g key={tick}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="#e2e8f0"
                strokeDasharray="3 3"
                strokeWidth="1"
              />
              <text
                x={padLeft - 8}
                y={y + 3}
                textAnchor="end"
                className="fill-slate-400 text-[10px] tabular-nums"
              >
                {tick}%
              </text>
            </g>
          )
        })}

        {/* Area fill */}
        {areaPath && <path d={areaPath} fill="url(#trendAreaGrad)" />}

        {/* Line */}
        {coords.length > 1 && (
          <path
            d={linePath}
            fill="none"
            stroke={color}
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        )}

        {/* Data points & X labels */}
        {coords.map((pt, i) => {
          const isHovered = hoveredIndex === i
          return (
            <g
              key={pt.label}
              onMouseEnter={() => setHoveredIndex(i)}
              onMouseLeave={() => setHoveredIndex(null)}
              className="cursor-pointer"
            >
              {/* Invisible hit area */}
              <circle cx={pt.x} cy={pt.y} r="18" fill="transparent" />
              {isHovered && (
                <line
                  x1={pt.x}
                  y1={padTop}
                  x2={pt.x}
                  y2={padTop + chartH}
                  stroke={color}
                  strokeOpacity="0.25"
                  strokeWidth="1.5"
                  strokeDasharray="3 3"
                />
              )}
              <circle
                cx={pt.x}
                cy={pt.y}
                r={isHovered ? 6 : 4.5}
                fill="#ffffff"
                stroke={color}
                strokeWidth={isHovered ? 3 : 2.5}
              />
              <text
                x={pt.x}
                y={pt.y - 10}
                textAnchor="middle"
                className="fill-slate-700 text-[10px] font-semibold tabular-nums"
              >
                {pt.value.toFixed(1)}%
              </text>
              <text
                x={pt.x}
                y={height - 8}
                textAnchor="middle"
                className="fill-slate-500 text-[10px] font-medium"
              >
                {pt.label}
              </text>
            </g>
          )
        })}
      </svg>

      {activePoint && activePoint.sublabel && (
        <div className="mt-1 flex items-center justify-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 px-3 py-1 text-xs font-medium text-white shadow-xs">
            <span>{activePoint.label}:</span>
            <span className="font-semibold tabular-nums">{activePoint.value.toFixed(1)}%</span>
            <span className="text-slate-300">({activePoint.sublabel})</span>
          </span>
        </div>
      )}
    </div>
  )
}

export interface DonutSegment {
  label: string
  count: number
  color: string
}

interface DonutDistributionChartProps {
  segments: DonutSegment[]
  centerLabel: string
  centerValue: string | number
}

export function DonutDistributionChart({
  segments,
  centerLabel,
  centerValue,
}: DonutDistributionChartProps) {
  const total = segments.reduce((sum, s) => sum + s.count, 0)

  if (total === 0) {
    return (
      <div className="flex h-44 items-center justify-center rounded-xl border border-dashed border-slate-200 text-xs sm:text-sm text-slate-500">
        No marks entered yet for this session
      </div>
    )
  }

  const size = 148
  const strokeWidth = 18
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  let cumulative = 0

  return (
    <div className="flex flex-col sm:flex-row items-center gap-5">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#f1f5f9"
            strokeWidth={strokeWidth}
          />
          {segments
            .filter((s) => s.count > 0)
            .map((seg) => {
              const fraction = seg.count / total
              const dash = fraction * circumference
              const offset = -cumulative * circumference
              cumulative += fraction
              return (
                <circle
                  key={seg.label}
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={strokeWidth}
                  strokeDasharray={`${dash} ${circumference}`}
                  strokeDashoffset={offset}
                  strokeLinecap="butt"
                />
              )
            })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-xl font-bold text-slate-900 tabular-nums">{centerValue}</span>
          <span className="text-[11px] font-medium text-slate-500">{centerLabel}</span>
        </div>
      </div>

      <div className="flex-1 w-full space-y-2">
        {segments.map((seg) => {
          const pct = total > 0 ? Math.round((seg.count / total) * 100) : 0
          return (
            <div key={seg.label} className="flex items-center justify-between text-xs sm:text-sm">
              <div className="flex items-center gap-2">
                <span
                  className="h-2.5 w-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: seg.color }}
                />
                <span className="font-medium text-slate-700">{seg.label}</span>
              </div>
              <div className="flex items-center gap-2 tabular-nums">
                <span className="font-semibold text-slate-900">{seg.count}</span>
                <span className="text-xs text-slate-400 w-9 text-right">({pct}%)</span>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
