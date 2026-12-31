import React, { useRef, useState } from 'react'
import { computeCallouts, getCompartmentTrims, LED_BACK_OFFSET_MM, selectTopDimensionZone } from '../domain/layout'
import {
  DEFAULT_TRACK_DROP_MM,
  DEFAULT_TRACK_GAP_MM,
  DEFAULT_TRACK_RAIL_MM,
  TRACK_LIGHT_MIN_CLEAR_MM,
  type ComputedLayout,
  type SelectionTarget,
  type TradeView,
  type Unit,
} from '../domain/types'

interface DiagramSvgProps {
  unit: Unit
  layout: ComputedLayout
  tradeView: TradeView
  showDimensions: boolean
  showCallouts: boolean
  selection: SelectionTarget
  svgRef?: React.RefObject<SVGSVGElement | null>
  interactive?: boolean
  onSelect?: (target: SelectionTarget) => void
  onMoveFixture?: (id: string, xMm: number, yMm: number) => void
  onMoveGrommet?: (id: string, xMm: number, yMm: number) => void
  onMoveWallPoint?: (id: string, xMm: number, heightFromFloorMm: number) => void
}

const ELEV_X = 560
const ELEV_Y = 270
const SECTION_GAP = 630
const CALLOUT_WIDTH = 450
const VIEW_HEIGHT = 3380

const TONE_STYLES = {
  blue: { stroke: '#1d4ed8', fill: '#eff6ff', border: '#93c5fd', title: '#1d4ed8' },
  slate: { stroke: '#334155', fill: '#f8fafc', border: '#cbd5e1', title: '#334155' },
  amber: { stroke: '#92400e', fill: '#fffbeb', border: '#fcd34d', title: '#92400e' },
  sky: { stroke: '#0369a1', fill: '#f0f9ff', border: '#38bdf8', title: '#0369a1' },
} as const

function fmt(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1).replace(/\.0$/, '')
}

function snap(value: number, step = 5): number {
  return Math.round(value / step) * step
}

function isSelected(selection: SelectionTarget, kind: string, id?: string): boolean {
  if (!selection || selection.kind !== kind) return false
  if (kind === 'unit') return true
  return 'id' in selection && selection.id === id
}

function computeSlidingSpan(cz: ComputedLayout['zones'][number]) {
  const slidingBays = cz.bays.filter(
    (cb) => cb.compartments.length > 0 && cb.compartments.every((cc) => cc.compartment.type === 'sliding'),
  )
  if (slidingBays.length === 0) return null
  const first = slidingBays[0]
  const last = slidingBays[slidingBays.length - 1]
  const leftTrim = first.compartments[0].compartment.blindCorner?.side === 'left'
    ? first.compartments[0].compartment.blindCorner.widthMm
    : 0
  const rightTrim = last.compartments[0].compartment.blindCorner?.side === 'right'
    ? last.compartments[0].compartment.blindCorner.widthMm
    : 0
  const xStart = first.x + leftTrim
  const spanW = last.x + last.w - rightTrim - xStart
  const topOffsetY = cz.y + cz.zone.topPanelThicknessMm
  const panelH = cz.h - cz.zone.topPanelThicknessMm - cz.zone.bottomPanelThicknessMm
  return { xStart, spanW, halfW: spanW / 2, topOffsetY, panelH }
}

function DimLineH({
  x1,
  x2,
  y,
  label,
  color = '#334155',
  fontSize = 20,
  extTop,
}: {
  x1: number
  x2: number
  y: number
  label: string
  color?: string
  fontSize?: number
  extTop?: number
}) {
  const mid = (x1 + x2) / 2
  const w = Math.max(36, label.length * fontSize * 0.62 + 16)
  return (
    <g>
      {extTop !== undefined && (
        <>
          <line x1={x1} y1={extTop} x2={x1} y2={y + 8} stroke={color} strokeWidth={1.3} opacity={0.35} />
          <line x1={x2} y1={extTop} x2={x2} y2={y + 8} stroke={color} strokeWidth={1.3} opacity={0.35} />
        </>
      )}
      <line x1={x1} y1={y} x2={x2} y2={y} stroke={color} strokeWidth={2} />
      <polygon points={`${x1},${y} ${x1 + 10},${y - 4.5} ${x1 + 10},${y + 4.5}`} fill={color} />
      <polygon points={`${x2},${y} ${x2 - 10},${y - 4.5} ${x2 - 10},${y + 4.5}`} fill={color} />
      <rect x={mid - w / 2} y={y - fontSize * 0.72} width={w} height={fontSize * 1.15} rx={4} fill="#ffffff" opacity={0.95} />
      <text x={mid} y={y + fontSize * 0.12} textAnchor="middle" fontSize={fontSize} fontWeight={700} fill={color}>
        {label}
      </text>
    </g>
  )
}

function DimLineV({
  x,
  y1,
  y2,
  label,
  color = '#334155',
  fontSize = 20,
  extRight,
}: {
  x: number
  y1: number
  y2: number
  label: string
  color?: string
  fontSize?: number
  extRight?: number
}) {
  const mid = (y1 + y2) / 2
  const w = Math.max(36, label.length * fontSize * 0.62 + 14)
  return (
    <g>
      {extRight !== undefined && (
        <>
          <line x1={x - 6} y1={y1} x2={extRight} y2={y1} stroke={color} strokeWidth={1.3} opacity={0.35} />
          <line x1={x - 6} y1={y2} x2={extRight} y2={y2} stroke={color} strokeWidth={1.3} opacity={0.35} />
        </>
      )}
      <line x1={x} y1={y1} x2={x} y2={y2} stroke={color} strokeWidth={2} />
      <polygon points={`${x},${y1} ${x - 4.5},${y1 + 10} ${x + 4.5},${y1 + 10}`} fill={color} />
      <polygon points={`${x},${y2} ${x - 4.5},${y2 - 10} ${x + 4.5},${y2 - 10}`} fill={color} />
      <rect
        x={x - fontSize * 0.65}
        y={mid - w / 2}
        width={fontSize * 1.25}
        height={w}
        rx={4}
        fill="#ffffff"
        opacity={0.95}
      />
      <text
        x={x}
        y={mid}
        textAnchor="middle"
        dominantBaseline="central"
        fontSize={fontSize}
        fontWeight={700}
        fill={color}
        transform={`rotate(-90 ${x} ${mid})`}
      >
        {label}
      </text>
    </g>
  )
}

interface DragState {
  kind: 'fixture' | 'grommet' | 'wallPoint'
  id: string
  startX: number
  startY: number
  originX: number
  originY: number
}

/**
 * Renders the unified 2D Elevation and vertically synced Side Cross-Section
 * with trade-view filtering, dimension chains, callouts, and optional dragging.
 */
export function DiagramSvg({
  unit,
  layout,
  tradeView,
  showDimensions,
  showCallouts,
  selection,
  svgRef,
  interactive = true,
  onSelect,
  onMoveFixture,
  onMoveGrommet,
  onMoveWallPoint,
}: DiagramSvgProps) {
  const internalRef = useRef<SVGSVGElement | null>(null)
  const activeRef = svgRef ?? internalRef
  const [drag, setDrag] = useState<DragState | null>(null)

  const showCarpentryDetail = tradeView !== 'electrical'
  const showElectricalDetail = tradeView !== 'carpentry'

  const trackLight = unit.lighting.find((l) => l.kind === 'track-light')
  const ceilingFan = unit.lighting.find((l) => l.kind === 'ceiling-fan')
  const ceilingLight = unit.lighting.find((l) => l.kind === 'ceiling-light')
  const doorZone = layout.zones.find((cz) =>
    cz.bays.some((b) => b.compartments.some((c) => (c.leafWidthMm ?? 0) > 0)),
  )
  const doorMaxLeafMm = doorZone
    ? Math.max(0, ...doorZone.bays.flatMap((b) => b.compartments.map((c) => c.leafWidthMm ?? 0)))
    : 0
  const doorFrontOverhangMm = doorZone
    ? Math.max(0, doorZone.zone.depthMm + doorMaxLeafMm - layout.maxDepthMm)
    : 0
  const overheadFixtureOffset = Math.max(ceilingFan?.backOffsetMm ?? 0, ceilingLight?.backOffsetMm ?? 0)
  const sectionGap = overheadFixtureOffset > 0
    ? Math.max(SECTION_GAP, overheadFixtureOffset - layout.maxDepthMm + 240, doorFrontOverhangMm + 160)
    : Math.max(SECTION_GAP, doorFrontOverhangMm + 160)
  const leftGapW = unit.leftWallGap?.widthMm ?? 0
  const sectionRightX = ELEV_X + unit.totalWidthMm + sectionGap + layout.maxDepthMm
  const viewWidth = sectionRightX + (showCallouts ? CALLOUT_WIDTH + 140 : 120)
  const callouts = showCallouts ? computeCallouts(unit, layout, tradeView, sectionRightX) : []

  const firstOverhead = selectTopDimensionZone(layout)
  const lastConsole = layout.zones[layout.zones.length - 1]
  const upperDepth = layout.zones[0]?.zone.depthMm ?? 450
  const maxDepth = layout.maxDepthMm

  function clientToSvg(e: React.PointerEvent) {
    const svg = activeRef.current
    if (!svg) return { x: 0, y: 0 }
    const pt = svg.createSVGPoint()
    pt.x = e.clientX
    pt.y = e.clientY
    const ctm = svg.getScreenCTM()
    if (!ctm) return { x: 0, y: 0 }
    const transformed = pt.matrixTransform(ctm.inverse())
    return { x: transformed.x, y: transformed.y }
  }

  function handlePointerMove(e: React.PointerEvent<SVGSVGElement>) {
    if (!drag) return
    const pt = clientToSvg(e)
    const dx = pt.x - drag.startX
    const dy = pt.y - drag.startY
    if (drag.kind === 'fixture' && onMoveFixture) {
      onMoveFixture(drag.id, snap(drag.originX + dx), snap(drag.originY + dy))
    } else if (drag.kind === 'grommet' && onMoveGrommet) {
      onMoveGrommet(drag.id, snap(drag.originX + dx), snap(drag.originY + dy))
    } else if (drag.kind === 'wallPoint' && onMoveWallPoint) {
      onMoveWallPoint(drag.id, snap(drag.originX + dx), Math.max(0, snap(drag.originY - dy)))
    }
  }

  function handlePointerUp() {
    if (drag) setDrag(null)
  }

  return (
    <svg
      ref={activeRef}
      role="img"
      aria-label={`${unit.name} 2D elevation and cross-section diagram`}
      viewBox={`${-leftGapW} 0 ${viewWidth + leftGapW} ${VIEW_HEIGHT}`}
      className="h-auto w-full rounded-lg bg-white select-none"
      onPointerMove={interactive ? handlePointerMove : undefined}
      onPointerUp={interactive ? handlePointerUp : undefined}
      onPointerLeave={interactive ? handlePointerUp : undefined}
      onClick={() => interactive && onSelect?.({ kind: 'unit' })}
    >
      <defs>
        <pattern id="cavity-hatch" width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line x1="0" y1="0" x2="0" y2="16" stroke="#cbd5e1" strokeWidth="2" />
        </pattern>
        <pattern id="fluted-oak" width="22" height="22" patternUnits="userSpaceOnUse">
          <rect width="22" height="22" fill="#d6b892" />
          <line x1="0" y1="0" x2="0" y2="22" stroke="#a67c52" strokeWidth="3" />
          <line x1="11" y1="0" x2="11" y2="22" stroke="#c09a6b" strokeWidth="1.5" opacity="0.6" />
        </pattern>
        <linearGradient id="led-glow" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fbbf24" stopOpacity="0.65" />
          <stop offset="100%" stopColor="#fbbf24" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Sheet Header */}
      <text x={viewWidth / 2} y={64} textAnchor="middle" fontSize={40} fontWeight={800} fill="#0f172a">
        {unit.name} — {unit.subtitle || 'UNIFIED 2D ELEVATION & SIDE CROSS-SECTION'} ({unit.totalWidthMm} W × {unit.totalHeightMm} H mm)
      </text>
      <text x={viewWidth / 2} y={102} textAnchor="middle" fontSize={21} fontWeight={600} fill="#475569">
        Structural: {unit.panels.structural} mm | Partition/Shelf: {unit.panels.partition} mm | Console Top: {unit.panels.deck} mm | Plinth: {unit.panels.plinth} mm
        {trackLight?.frontGapMm ? ` | Track Light Gap: ${trackLight.frontGapMm} mm` : ''} | Depths: {upperDepth}
        {maxDepth !== upperDepth ? ` / ${maxDepth}` : ''} mm
        {unit.roomContext ? ` | ${unit.roomContext}` : ''}
      </text>

      {/* ELEVATION TOTAL WIDTH */}
      {showDimensions && (
        <DimLineH
          x1={ELEV_X}
          x2={ELEV_X + unit.totalWidthMm}
          y={142}
          label={`${unit.totalWidthMm} mm TOTAL WIDTH`}
          color="#047857"
          fontSize={24}
          extTop={ELEV_Y}
        />
      )}

      {/* Top Overhead bay width ticks */}
      {showDimensions && firstOverhead && firstOverhead.bays.length > 1 && (
        <g>
          {firstOverhead.zone.useOuterPanels && (
            <>
              <text x={ELEV_X + unit.panels.structural / 2} y={198} textAnchor="middle" fontSize={18} fontWeight={700} fill="#92400e">
                {unit.panels.structural}
              </text>
              <text
                x={ELEV_X + unit.totalWidthMm - unit.panels.structural / 2}
                y={198}
                textAnchor="middle"
                fontSize={18}
                fontWeight={700}
                fill="#92400e"
              >
                {unit.panels.structural}
              </text>
            </>
          )}
          {firstOverhead.bays.map((cb, idx) => (
            <g key={`oh-dim-${cb.bay.id}`}>
              <DimLineH
                x1={ELEV_X + cb.x}
                x2={ELEV_X + cb.x + cb.w}
                y={198}
                label={fmt(cb.w)}
                color="#334155"
                fontSize={20}
              />
              {idx < firstOverhead.bays.length - 1 && (() => {
                const dividerT = firstOverhead.zone.bayDividerMm ?? unit.panels.partition
                return (
                  <text
                    x={ELEV_X + cb.x + cb.w + dividerT / 2}
                    y={198}
                    textAnchor="middle"
                    fontSize={17}
                    fontWeight={700}
                    fill="#92400e"
                  >
                    {dividerT}
                  </text>
                )
              })()}
            </g>
          ))}
        </g>
      )}

      {/* Bottom Console bay width ticks */}
      {showDimensions && lastConsole && lastConsole.bays.length > 1 && (() => {
        const lastConsoleX = lastConsole.zone.xOffsetMm ?? 0
        const lastConsoleW = lastConsole.zone.widthMm ?? unit.totalWidthMm
        return (
        <g>
          {lastConsoleX > 0 && (
            <DimLineH
              x1={ELEV_X}
              x2={ELEV_X + lastConsoleX}
              y={ELEV_Y + unit.totalHeightMm + 52}
              label={`${fmt(lastConsoleX)} GAP`}
              color="#64748b"
              fontSize={16}
            />
          )}
          {lastConsole.zone.useOuterPanels && (
            <>
              <text x={ELEV_X + lastConsoleX + unit.panels.structural / 2} y={ELEV_Y + unit.totalHeightMm + 52} textAnchor="middle" fontSize={18} fontWeight={700} fill="#78350f">
                {unit.panels.structural}
              </text>
              <text
                x={ELEV_X + lastConsoleX + lastConsoleW - unit.panels.structural / 2}
                y={ELEV_Y + unit.totalHeightMm + 52}
                textAnchor="middle"
                fontSize={18}
                fontWeight={700}
                fill="#78350f"
              >
                {unit.panels.structural}
              </text>
            </>
          )}
          {lastConsole.bays.map((cb, idx) => (
            <g key={`con-dim-${cb.bay.id}`}>
              <DimLineH
                x1={ELEV_X + cb.x}
                x2={ELEV_X + cb.x + cb.w}
                y={ELEV_Y + unit.totalHeightMm + 52}
                label={fmt(cb.w)}
                color="#92400e"
                fontSize={20}
              />
              {idx < lastConsole.bays.length - 1 && (() => {
                const dividerT = lastConsole.zone.bayDividerMm ?? unit.panels.partition
                return (
                  <text
                    x={ELEV_X + cb.x + cb.w + dividerT / 2}
                    y={ELEV_Y + unit.totalHeightMm + 52}
                    textAnchor="middle"
                    fontSize={17}
                    fontWeight={700}
                    fill="#78350f"
                  >
                    {dividerT}
                  </text>
                )
              })()}
            </g>
          ))}
          <DimLineH
            x1={ELEV_X + lastConsoleX}
            x2={ELEV_X + lastConsoleX + lastConsoleW}
            y={ELEV_Y + unit.totalHeightMm + 112}
            label={`${lastConsoleW} mm TOTAL WIDTH (BOTTOM CONSOLE)`}
            color="#047857"
            fontSize={23}
            extTop={ELEV_Y + unit.totalHeightMm}
          />
        </g>
        )
      })()}

      {/* Left-side vertical dimension chains */}
      {showDimensions && (
        <g transform={leftGapW > 0 ? `translate(${-leftGapW}, 0)` : undefined}>
          <DimLineV
            x={240}
            y1={ELEV_Y}
            y2={ELEV_Y + unit.totalHeightMm}
            label={`${unit.totalHeightMm} mm TOTAL`}
            color="#047857"
            fontSize={24}
            extRight={ELEV_X}
          />
          {layout.zones.map((cz, i) => (
            <DimLineV
              key={`zdim-${cz.zone.id}`}
              x={340}
              y1={ELEV_Y + cz.y}
              y2={ELEV_Y + cz.y + cz.h}
              label={fmt(cz.h)}
              color={i === 0 ? '#1d4ed8' : i === layout.zones.length - 1 ? '#047857' : '#334155'}
              fontSize={20}
              extRight={ELEV_X}
            />
          ))}
          {/* Fine compartment + panel ticks */}
          {layout.zones.map((cz) => {
            const firstBay = cz.bays[0]
            if (!firstBay || cz.zone.heightMm === 90) return null
            return (
              <g key={`fdim-${cz.zone.id}`}>
                {cz.zone.topPanelThicknessMm > 0 && (
                  <text
                    x={462}
                    y={ELEV_Y + cz.y + cz.zone.topPanelThicknessMm / 2 + 5}
                    textAnchor="middle"
                    fontSize={16}
                    fontWeight={700}
                    fill="#b45309"
                  >
                    {cz.zone.topPanelThicknessMm}
                  </text>
                )}
                {firstBay.compartments.map((cc, ci) => (
                  <g key={`cdim-${cc.compartment.id}`}>
                    <text
                      x={462}
                      y={ELEV_Y + cc.y + cc.h / 2 + 6}
                      textAnchor="middle"
                      fontSize={18}
                      fontWeight={700}
                      fill="#334155"
                    >
                      {fmt(cc.h)}
                    </text>
                    {ci < firstBay.compartments.length - 1 && (
                      <text
                        x={462}
                        y={ELEV_Y + cc.y + cc.h + unit.panels.partition / 2 + 5}
                        textAnchor="middle"
                        fontSize={14}
                        fontWeight={700}
                        fill="#b45309"
                      >
                        {unit.panels.partition}
                      </text>
                    )}
                  </g>
                ))}
                {cz.zone.bottomPanelThicknessMm > 0 && (
                  <text
                    x={462}
                    y={ELEV_Y + cz.y + cz.h - cz.zone.bottomPanelThicknessMm / 2 + 5}
                    textAnchor="middle"
                    fontSize={16}
                    fontWeight={700}
                    fill="#b45309"
                  >
                    {cz.zone.bottomPanelThicknessMm}
                  </text>
                )}
              </g>
            )
          })}
        </g>
      )}

      {/* Optional Left Wall Gap (e.g. 150 mm Curtain Gap) */}
      {unit.leftWallGap && leftGapW > 0 && (
        <g>
          <rect
            x={ELEV_X - leftGapW}
            y={ELEV_Y}
            width={leftGapW}
            height={unit.totalHeightMm}
            fill="#e0f2fe"
            fillOpacity={0.55}
            stroke="#0284c7"
            strokeWidth={2}
            strokeDasharray="10 8"
          />
          <rect
            x={ELEV_X - leftGapW}
            y={ELEV_Y}
            width={leftGapW}
            height={unit.totalHeightMm}
            fill="url(#cavity-hatch)"
            opacity={0.25}
          />
          <line
            x1={ELEV_X - leftGapW}
            y1={ELEV_Y - 12}
            x2={ELEV_X - leftGapW}
            y2={ELEV_Y + unit.totalHeightMm + 12}
            stroke="#0f172a"
            strokeWidth={5}
          />
          <text
            x={ELEV_X - 36}
            y={ELEV_Y + unit.totalHeightMm / 2}
            textAnchor="middle"
            fontSize={18}
            fontWeight={800}
            fill="#0369a1"
            transform={`rotate(-90 ${ELEV_X - 36} ${ELEV_Y + unit.totalHeightMm / 2})`}
          >
            {unit.leftWallGap.label} ({fmt(leftGapW)} mm / {fmt(leftGapW / 10)} cm)
          </text>
          {showDimensions && (
            <>
              <DimLineH
                x1={ELEV_X - leftGapW}
                x2={ELEV_X}
                y={198}
                label={fmt(leftGapW)}
                color="#0369a1"
                fontSize={18}
              />
              <DimLineH
                x1={ELEV_X - leftGapW}
                x2={ELEV_X}
                y={142}
                label={`${fmt(leftGapW)} mm`}
                color="#0369a1"
                fontSize={18}
                extTop={ELEV_Y}
              />
              <text
                x={ELEV_X - leftGapW + (unit.totalWidthMm + leftGapW) / 2}
                y={122}
                textAnchor="middle"
                fontSize={16}
                fontWeight={700}
                fill="#0369a1"
              >
                {fmt(unit.totalWidthMm + leftGapW)} mm TOTAL WALL ({fmt(leftGapW)} mm {unit.leftWallGap.label.toLowerCase()} + {fmt(unit.totalWidthMm)} mm unit)
              </text>
            </>
          )}
        </g>
      )}

      {/* ELEVATION BODY */}
      <g>
        {/* Outer silhouette */}
        <rect
          x={ELEV_X}
          y={ELEV_Y}
          width={unit.totalWidthMm}
          height={unit.totalHeightMm}
          fill="#f8fafc"
          stroke="#0f172a"
          strokeWidth={4}
        />

        {layout.zones.map((cz) => {
          const z = cz.zone
          const zoneX = z.xOffsetMm ?? 0
          const zoneW = z.widthMm ?? unit.totalWidthMm
          const zoneSel = isSelected(selection, 'zone', z.id)
          const beam = unit.structuralBeam
          const beamLeftOffset = beam && cz.y < beam.heightMm ? beam.depthMm : 0
          const leftOffset = Math.max(beamLeftOffset, zoneX)
          const drawW = zoneX + zoneW - leftOffset
          return (
            <g key={z.id}>
              {/* Zone structural background */}
              <rect
                x={ELEV_X + leftOffset}
                y={ELEV_Y + cz.y}
                width={drawW}
                height={cz.h}
                fill={z.useOuterPanels ? '#d97706' : '#eff6ff'}
                fillOpacity={z.useOuterPanels ? 0.16 : 0.7}
                stroke={zoneSel ? '#2563eb' : '#94a3b8'}
                strokeWidth={zoneSel ? 5 : 2}
                onClick={(e) => {
                  if (!interactive) return
                  e.stopPropagation()
                  onSelect?.({ kind: 'zone', id: z.id })
                }}
              />

              {/* Minimal rounded outer corner indicator on Elevation */}
              {z.curveRadiusMm && z.curveRadiusMm > 0 && (
                <g pointerEvents="none">
                  <rect
                    x={ELEV_X + zoneX + zoneW - z.curveRadiusMm}
                    y={ELEV_Y + cz.y}
                    width={z.curveRadiusMm}
                    height={cz.h}
                    fill="#94a3b8"
                    fillOpacity={0.18}
                    stroke="#64748b"
                    strokeWidth={1.5}
                    strokeDasharray="8 6"
                  />
                  <rect
                    x={ELEV_X + zoneX + zoneW - 68}
                    y={ELEV_Y + cz.y + 12}
                    width={58}
                    height={24}
                    rx={4}
                    fill="#ffffff"
                    fillOpacity={0.95}
                    stroke="#64748b"
                    strokeWidth={1.5}
                  />
                  <text
                    x={ELEV_X + zoneX + zoneW - 39}
                    y={ELEV_Y + cz.y + 29}
                    textAnchor="middle"
                    fontSize={14}
                    fontWeight={800}
                    fill="#334155"
                  >
                    R{z.curveRadiusMm}
                  </text>
                </g>
              )}

              {/* Top structural panel */}
              {z.topPanelThicknessMm > 0 && (
                <g>
                  <rect
                    x={ELEV_X + leftOffset}
                    y={ELEV_Y + cz.y}
                    width={drawW}
                    height={z.topPanelThicknessMm}
                    fill="#fde68a"
                    stroke="#b45309"
                    strokeWidth={1.5}
                  />
                  {z.topPanelLabel && (
                    <text
                      x={ELEV_X + leftOffset + drawW / 2}
                      y={ELEV_Y + cz.y + z.topPanelThicknessMm / 2 + 7}
                      textAnchor="middle"
                      fontSize={18}
                      fontWeight={800}
                      fill="#78350f"
                    >
                      {z.topPanelThicknessMm} mm {z.topPanelLabel}
                    </text>
                  )}
                </g>
              )}

              {/* Bottom structural panel / plinth */}
              {z.bottomPanelThicknessMm > 0 && (
                <g>
                  <rect
                    x={ELEV_X + leftOffset}
                    y={ELEV_Y + cz.y + cz.h - z.bottomPanelThicknessMm}
                    width={drawW}
                    height={z.bottomPanelThicknessMm}
                    fill="#fde68a"
                    stroke="#b45309"
                    strokeWidth={1.5}
                  />
                  {z.bottomPanelLabel && (
                    <text
                      x={ELEV_X + leftOffset + drawW / 2}
                      y={ELEV_Y + cz.y + cz.h - z.bottomPanelThicknessMm / 2 + 7}
                      textAnchor="middle"
                      fontSize={18}
                      fontWeight={800}
                      fill="#78350f"
                    >
                      {z.bottomPanelThicknessMm} mm {z.bottomPanelLabel}
                    </text>
                  )}
                </g>
              )}

              {/* Compartments */}
              {cz.bays.map((cb) => (
                <g key={cb.bay.id}>
                  {cb.compartments.map((cc) => {
                    const comp = cc.compartment
                    if (beamLeftOffset > 0 && comp.type === 'filler' && cc.x < beamLeftOffset) return null
                    const cx = ELEV_X + cc.x
                    const cw = cc.w
                    const ch = cc.h
                    const cy = ELEV_Y + cc.y
                    const midX = cx + cw / 2
                    const midY = cy + ch / 2
                    const sel = isSelected(selection, 'compartment', comp.id)
                    const isDark = comp.type === 'drop-down' && comp.darkGlass
                    const isGlass = Boolean(comp.glass)
                    const isNiche = comp.type === 'open-niche'
                    const isCavity = comp.type === 'cavity'
                    const isFiller = comp.type === 'filler'

                    const fill = isDark
                      ? '#1e293b'
                      : isGlass
                        ? '#cffafe'
                        : /fluted/i.test(comp.label)
                          ? 'url(#fluted-oak)'
                          : isNiche
                            ? '#fef3c7'
                            : isCavity
                              ? '#f1f5f9'
                              : isFiller
                                ? '#dbeafe'
                                : comp.type === 'sliding'
                                  ? '#eff6ff'
                                  : '#ffffff'

                    return (
                      <g
                        key={comp.id}
                        className={interactive ? 'cursor-pointer' : undefined}
                        onClick={(e) => {
                          if (!interactive) return
                          e.stopPropagation()
                          onSelect?.({ kind: 'compartment', id: comp.id, bayId: cb.bay.id, zoneId: z.id })
                        }}
                      >
                        <rect
                          x={cx}
                          y={cy}
                          width={cw}
                          height={ch}
                          fill={fill}
                          stroke={sel ? '#2563eb' : isGlass ? '#0891b2' : isFiller ? '#60a5fa' : '#475569'}
                          strokeWidth={sel ? 6 : isGlass ? 3 : 2}
                        />
                        {isGlass && (
                          <g pointerEvents="none" opacity={0.75}>
                            <line x1={cx + cw * 0.16} y1={cy + ch * 0.72} x2={cx + cw * 0.56} y2={cy + ch * 0.14} stroke="#ffffff" strokeWidth={10} strokeLinecap="round" />
                            <line x1={cx + cw * 0.34} y1={cy + ch * 0.8} x2={cx + cw * 0.74} y2={cy + ch * 0.22} stroke="#ffffff" strokeWidth={5} strokeLinecap="round" />
                          </g>
                        )}

                        {/* Optional internal adjustable shelves (separated by unit.panels.partition) */}
                        {showCarpentryDetail && comp.shelfHeightsMm && comp.shelfHeightsMm.length > 1 && (() => {
                          const shelfT = unit.panels.partition
                          const shelfLabelOnLeft = comp.blindCorner?.side === 'right'
                          const shelfLabelX = shelfLabelOnLeft ? cx + 10 : cx + cc.w - 76
                          let tierY = cy
                          return (
                            <g>
                              {comp.shelfHeightsMm.map((tierH, ti) => {
                                const curY = tierY
                                tierY += tierH + shelfT
                                return (
                                  <g key={`shelf-${comp.id}-${ti}`}>
                                    {showDimensions && (
                                      <g>
                                        <rect
                                          x={shelfLabelX}
                                          y={curY + tierH / 2 - 11}
                                          width={66}
                                          height={22}
                                          rx={4}
                                          fill="#ffffff"
                                          fillOpacity={0.92}
                                          stroke="#cbd5e1"
                                          strokeWidth={1}
                                        />
                                        <text
                                          x={shelfLabelX + 33}
                                          y={curY + tierH / 2 + 5}
                                          textAnchor="middle"
                                          fontSize={13}
                                          fontWeight={700}
                                          fill="#334155"
                                        >
                                          {fmt(tierH)} mm
                                        </text>
                                      </g>
                                    )}
                                    {ti < comp.shelfHeightsMm!.length - 1 && (
                                      <rect
                                        x={cx + 2}
                                        y={curY + tierH}
                                        width={cc.w - 4}
                                        height={shelfT}
                                        fill="#cbd5e1"
                                        fillOpacity={0.5}
                                        stroke="#64748b"
                                        strokeWidth={1.5}
                                        strokeDasharray="8 6"
                                      />
                                    )}
                                  </g>
                                )
                              })}
                            </g>
                          )
                        })()}

                        {/* Blind corner / rounded return overlay(s) (any compartment type) */}
                        {showCarpentryDetail && (() => {
                          const { leftTrimMm, rightTrimMm } = getCompartmentTrims(comp)
                          const strips: Array<{ x: number; w: number; isVoid: boolean }> = []
                          if (leftTrimMm > 0) strips.push({ x: cx, w: leftTrimMm, isVoid: !comp.curveRadiusMm || leftTrimMm > comp.curveRadiusMm })
                          if (rightTrimMm > 0) strips.push({ x: cx + cc.w - rightTrimMm, w: rightTrimMm, isVoid: !comp.curveRadiusMm || rightTrimMm > comp.curveRadiusMm })
                          if (strips.length === 0) return null
                          const dimY = cy + cc.h - 46
                          return strips.map((s) => {
                            const bcFill = s.isVoid ? '#ddd6fe' : '#a7f3d0'
                            const bcStroke = s.isVoid ? '#6d28d9' : '#047857'
                            const bcTitle = s.isVoid ? '#5b21b6' : '#065f46'
                            return (
                              <g key={`${comp.id}-trim-${s.x}`}>
                                <rect x={s.x} y={cy} width={s.w} height={cc.h} fill={bcFill} fillOpacity={0.35} stroke={bcStroke} strokeWidth={2} strokeDasharray="8 6" />
                                <rect x={s.x} y={cy} width={s.w} height={cc.h} fill="url(#cavity-hatch)" opacity={0.3} />
                                <text x={s.x + s.w / 2} y={cy + 114} textAnchor="middle" fontSize={13} fontWeight={800} fill={bcTitle}>
                                  {s.isVoid ? 'BLIND CORNER' : `R${comp.curveRadiusMm}`}
                                </text>
                                <text x={s.x + s.w / 2} y={cy + 134} textAnchor="middle" fontSize={12.5} fontWeight={700} fill={bcStroke}>
                                  {s.isVoid ? `${fmt(s.w)} × ${fmt(ch)} mm` : `${fmt(s.w)} mm`}
                                </text>
                                <text x={s.x + s.w / 2} y={cy + 152} textAnchor="middle" fontSize={11.5} fontWeight={700} fill={bcStroke}>
                                  NO DOOR
                                </text>
                                <text x={s.x + s.w / 2} y={cy + 168} textAnchor="middle" fontSize={11} fontWeight={600} fill={bcStroke}>
                                  {s.isVoid ? '(open inside)' : '(curve)'}
                                </text>
                                {showDimensions && cc.h >= 200 && (
                                  <DimLineH x1={s.x} x2={s.x + s.w} y={dimY} label={`${fmt(s.w)}`} color={bcStroke} fontSize={15} />
                                )}
                              </g>
                            )
                          })
                        })()}

                        {/* Door graphics (sliding doors render as a shared zone-level bypass overlay) */}
                        {(comp.type === 'double-hinged' || comp.type === 'single-hinged') && showCarpentryDetail && (() => {
                          const { leftTrimMm, rightTrimMm } = getCompartmentTrims(comp)
                          const doorX = cx + leftTrimMm
                          const doorW = Math.max(0, cc.w - leftTrimMm - rightTrimMm)
                          const doorMidX = doorX + doorW / 2
                          const dimY = cy + cc.h - 46
                          return (
                            <g>
                              {comp.type === 'double-hinged' ? (
                                <line x1={doorMidX} y1={cy} x2={doorMidX} y2={cy + ch} stroke="#64748b" strokeWidth={2} opacity={0.55} />
                              ) : (
                                <polyline
                                  points={
                                    comp.hingeSide === 'left'
                                      ? `${doorX},${cy} ${doorX + doorW},${midY} ${doorX},${cy + cc.h}`
                                      : `${doorX + doorW},${cy} ${doorX},${midY} ${doorX + doorW},${cy + cc.h}`
                                  }
                                  fill="none"
                                  stroke={isGlass ? '#0e7490' : '#64748b'}
                                  strokeWidth={2}
                                  strokeDasharray="10 8"
                                  opacity={isGlass ? 0.85 : 0.7}
                                />
                              )}
                              {/* Handleless bottom groove indicator */}
                              <rect
                                x={doorX + 8}
                                y={cy + ch - 11}
                                width={Math.max(0, doorW - 16)}
                                height={6}
                                rx={2}
                                fill="#334155"
                                opacity={0.75}
                              />
                              {showDimensions && cc.h >= 200 && (
                                comp.type === 'double-hinged' ? (
                                  <>
                                    <DimLineH x1={doorX} x2={doorMidX} y={dimY} label={`${fmt(doorW / 2)}`} color="#475569" fontSize={15} />
                                    <DimLineH x1={doorMidX} x2={doorX + doorW} y={dimY} label={`${fmt(doorW / 2)}`} color="#475569" fontSize={15} />
                                  </>
                                ) : (
                                  <DimLineH x1={doorX} x2={doorX + doorW} y={dimY} label={`${fmt(doorW)} × ${fmt(ch)}`} color="#475569" fontSize={15} />
                                )
                              )}
                            </g>
                          )
                        })()}
                        {comp.type === 'drop-down' && showCarpentryDetail && (
                          <polyline
                            points={`${cx + 20},${cy + 16} ${midX},${cy + cc.h - 20} ${cx + cc.w - 20},${cy + 16}`}
                            fill="none"
                            stroke="#64748b"
                            strokeWidth={2}
                            strokeDasharray="10 8"
                            opacity={0.6}
                          />
                        )}
                        {isNiche && comp.led && (
                          <rect x={cx + 8} y={cy + 4} width={cc.w - 16} height={10} rx={3} fill="#f59e0b" />
                        )}

                        {/* Filler / Void text */}
                        {isFiller && (
                          <g>
                            {cc.h >= 200 && (
                              <rect x={cx} y={cy} width={cc.w} height={cc.h} fill="url(#cavity-hatch)" opacity={0.4} />
                            )}
                            <text
                              x={midX}
                              y={midY + (cc.h >= 200 ? -8 : 7)}
                              textAnchor="middle"
                              fontSize={cc.w < 450 ? 15 : 20}
                              fontWeight={800}
                              fill="#1e3a8a"
                            >
                              {comp.label}
                            </text>
                            {cc.h >= 200 && (
                              <>
                                <text x={midX} y={midY + 18} textAnchor="middle" fontSize={14} fontWeight={700} fill="#334155">
                                  {fmt(cc.w)} × {fmt(cc.h)} mm
                                </text>
                                {comp.subtitle && (
                                  <text x={midX} y={midY + 40} textAnchor="middle" fontSize={12.5} fontWeight={600} fill="#475569">
                                    {comp.subtitle}
                                  </text>
                                )}
                              </>
                            )}
                          </g>
                        )}

                        {/* Number badge + internal dimension labels */}
                        {!isFiller && !isCavity && showCarpentryDetail && (() => {
                          const { leftTrimMm, rightTrimMm } = getCompartmentTrims(comp)
                          const doorW = Math.max(0, cc.w - leftTrimMm - rightTrimMm)
                          const textMidX = cx + leftTrimMm + doorW / 2
                          const isCompact = doorW < 450
                          const isMedium = doorW < 700
                          const hasLedTop = isNiche && comp.led
                          const badgeY = cy + (cc.h > 260 ? 58 : hasLedTop ? 68 : 42)
                          const labelFont = isCompact ? 14 : isMedium ? 16 : 19
                          const dimsFont = isCompact ? 15 : 18
                          const plateW = Math.min(doorW - 24, isCompact ? 290 : isMedium ? 370 : 480)
                          const plateH = (cc.h >= 280 ? 30 : 0) + 28 + (comp.subtitle ? 22 : 0) + (cc.leafCount === 2 ? 22 : 0) + 12
                          const plateY = midY - plateH / 2 + (hasLedTop ? 18 : 6)
                          let lineY = plateY + 26
                          return (
                            <g>
                              {cc.number > 0 && (
                                <>
                                  <circle
                                    cx={textMidX}
                                    cy={badgeY}
                                    r={20}
                                    fill={isDark ? '#f8fafc' : '#1e293b'}
                                  />
                                  <text
                                    x={textMidX}
                                    y={badgeY + 7}
                                    textAnchor="middle"
                                    fontSize={20}
                                    fontWeight={800}
                                    fill={isDark ? '#0f172a' : '#ffffff'}
                                  >
                                    {cc.number}
                                  </text>
                                </>
                              )}
                              {!isDark && plateW > 120 && (
                                <rect
                                  x={textMidX - plateW / 2}
                                  y={plateY}
                                  width={plateW}
                                  height={plateH}
                                  rx={6}
                                  fill={isNiche ? '#fef3c7' : '#ffffff'}
                                  fillOpacity={0.86}
                                />
                              )}
                              {cc.h >= 280 && (
                                <text
                                  x={textMidX}
                                  y={lineY}
                                  textAnchor="middle"
                                  fontSize={labelFont}
                                  fontWeight={800}
                                  fill={isDark ? '#f8fafc' : isNiche ? '#78350f' : '#1e293b'}
                                >
                                  {comp.label}
                                </text>
                              )}
                              {(() => {
                                if (cc.h >= 280) lineY += 28
                                const dimsY = lineY
                                lineY += 22
                                return (
                                  <>
                                    <text
                                      x={textMidX}
                                      y={dimsY}
                                      textAnchor="middle"
                                      fontSize={dimsFont}
                                      fontWeight={700}
                                      fill={isDark ? '#fde68a' : isNiche ? '#78350f' : '#334155'}
                                    >
                                      {fmt(cc.w)} × {fmt(ch)} mm
                                    </text>
                                    {comp.subtitle && (
                                      <text
                                        x={textMidX}
                                        y={lineY}
                                        textAnchor="middle"
                                        fontSize={12.5}
                                        fontWeight={600}
                                        fill={isDark ? '#cbd5e1' : isNiche ? '#92400e' : '#475569'}
                                      >
                                        {comp.subtitle}
                                      </text>
                                    )}
                                    {cc.leafWidthMm !== null && cc.leafCount === 2 && (
                                      <text
                                        x={textMidX}
                                        y={comp.subtitle ? lineY + 22 : lineY}
                                        textAnchor="middle"
                                        fontSize={13.5}
                                        fontWeight={700}
                                        fill={isDark ? '#cbd5e1' : '#64748b'}
                                      >
                                        2× ~{fmt(cc.leafWidthMm)} mm/leaf
                                      </text>
                                    )}
                                  </>
                                )
                              })()}
                            </g>
                          )
                        })()}
                      </g>
                    )
                  })}
                </g>
              ))}

              {/* Shared 2-door bypass sliding overlay across contiguous sliding bays */}
              {showCarpentryDetail && (() => {
                const span = computeSlidingSpan(cz)
                if (!span) return null
                const { xStart, spanW, halfW, topOffsetY, panelH } = span
                const x1 = ELEV_X + xStart
                const x2 = x1 + spanW
                const midSpanX = x1 + halfW
                const topY = ELEV_Y + topOffsetY
                const botY = topY + panelH
                const bannerW = Math.min(spanW - 24, 560)
                return (
                  <g pointerEvents="none">
                    {/* Door 1 (left half, front track — solid border) */}
                    <rect x={x1 + 3} y={topY + 4} width={halfW - 4} height={panelH - 8} fill="#1d4ed8" fillOpacity={0.05} stroke="#1d4ed8" strokeWidth={5} rx={3} />
                    {/* Door 2 (right half, rear track — dashed border) */}
                    <rect x={midSpanX + 1} y={topY + 4} width={halfW - 4} height={panelH - 8} fill="#0369a1" fillOpacity={0.05} stroke="#0369a1" strokeWidth={5} strokeDasharray="18 10" rx={3} />
                    {/* Continuous shared double track */}
                    <line x1={x1} y1={topY + 8} x2={x2} y2={topY + 8} stroke="#1d4ed8" strokeWidth={4} />
                    <line x1={x1} y1={botY - 8} x2={x2} y2={botY - 8} stroke="#1d4ed8" strokeWidth={4} />
                    {/* Door 1 pill badge */}
                    <rect x={x1 + halfW / 2 - 118} y={topY + 14} width={236} height={28} rx={6} fill="#1d4ed8" />
                    <text x={x1 + halfW / 2} y={topY + 34} textAnchor="middle" fontSize={15} fontWeight={800} fill="#ffffff">
                      DOOR 1 · FRONT →
                    </text>
                    {/* Door 2 pill badge */}
                    <rect x={midSpanX + halfW / 2 - 118} y={topY + 14} width={236} height={28} rx={6} fill="#0369a1" />
                    <text x={midSpanX + halfW / 2} y={topY + 34} textAnchor="middle" fontSize={15} fontWeight={800} fill="#ffffff">
                      ← DOOR 2 · REAR
                    </text>
                    {/* Bottom summary banner */}
                    <rect x={midSpanX - bannerW / 2} y={botY - 34} width={bannerW} height={26} rx={5} fill="#0f172a" fillOpacity={0.92} stroke="#38bdf8" strokeWidth={1.5} />
                    <text x={midSpanX} y={botY - 16} textAnchor="middle" fontSize={13.5} fontWeight={800} fill="#f8fafc">
                      2 BYPASS DOORS · ~{fmt(halfW)} × {fmt(panelH)} mm EACH ({fmt(spanW)} mm TRACK)
                    </text>
                  </g>
                )
              })()}
            </g>
          )
        })}

        {/* Lighting Elements (LED Strips) */}
        {showElectricalDetail &&
          unit.lighting
            .filter((l) => l.kind === 'led-strip')
            .map((light) => {
              const lx = ELEV_X + light.xMm
              const ly = ELEV_Y + light.yMm
              const sel = isSelected(selection, 'lighting', light.id)
              return (
                <g
                  key={light.id}
                  className={interactive ? 'cursor-pointer' : undefined}
                  onClick={(e) => {
                    if (!interactive) return
                    e.stopPropagation()
                    onSelect?.({ kind: 'lighting', id: light.id })
                  }}
                >
                  <rect x={lx} y={ly} width={light.widthMm} height={90} fill="url(#led-glow)" />
                  <rect
                    x={lx}
                    y={ly - 6}
                    width={light.widthMm}
                    height={12}
                    rx={4}
                    fill="#f59e0b"
                    stroke={sel ? '#2563eb' : '#b45309'}
                    strokeWidth={sel ? 4 : 1.5}
                  />
                  <text x={lx + light.widthMm / 2} y={ly + 24} textAnchor="middle" fontSize={14} fontWeight={800} fill="#92400e">
                    {light.label} · {fmt(light.widthMm)} mm
                  </text>
                  {showDimensions && (
                    <DimLineH
                      x1={lx}
                      x2={lx + light.widthMm}
                      y={ly + 46}
                      label={`${fmt(light.widthMm)} mm`}
                      color="#b45309"
                      fontSize={14}
                    />
                  )}
                </g>
              )
            })}

        {/* Fixtures (TV, Soundbar, VESA Anchor, Batten) */}
        {unit.fixtures.map((fx) => {
          const cz = layout.zoneMap.get(fx.zoneId)
          if (!cz) return null
          const cb = fx.bayId ? layout.bayMap.get(fx.bayId) : undefined
          const fxX = ELEV_X + (cb ? cb.x : 0) + fx.xMm
          const fxY = ELEV_Y + cz.y + fx.yMm
          const sel = isSelected(selection, 'fixture', fx.id)
          const dimmed = tradeView === 'electrical' && (fx.kind === 'tv' || fx.kind === 'soundbar')

          return (
            <g
              key={fx.id}
              opacity={dimmed ? 0.35 : 1}
              className={interactive ? 'cursor-grab active:cursor-grabbing' : undefined}
              onClick={(e) => {
                if (!interactive) return
                e.stopPropagation()
                onSelect?.({ kind: 'fixture', id: fx.id })
              }}
              onPointerDown={(e) => {
                if (!interactive || !onMoveFixture) return
                e.stopPropagation()
                const pt = clientToSvg(e)
                setDrag({ kind: 'fixture', id: fx.id, startX: pt.x, startY: pt.y, originX: fx.xMm, originY: fx.yMm })
                onSelect?.({ kind: 'fixture', id: fx.id })
              }}
            >
              {fx.kind === 'tv' && (
                <>
                  <rect
                    x={fxX}
                    y={fxY}
                    width={fx.widthMm}
                    height={fx.heightMm}
                    rx={10}
                    fill="#0f172a"
                    stroke={sel ? '#38bdf8' : '#334155'}
                    strokeWidth={sel ? 8 : 5}
                  />
                  <rect x={fxX + 16} y={fxY + 16} width={fx.widthMm - 32} height={fx.heightMm - 32} rx={4} fill="#1e293b" />
                  <text x={fxX + fx.widthMm / 2} y={fxY + 150} textAnchor="middle" fontSize={34} fontWeight={800} fill="#f8fafc">
                    {fx.label}
                  </text>
                  {fx.subtitle && (
                    <text x={fxX + fx.widthMm / 2} y={fxY + 190} textAnchor="middle" fontSize={22} fontWeight={600} fill="#94a3b8">
                      {fx.subtitle}
                    </text>
                  )}
                  {showDimensions && cb && (
                    <>
                      <DimLineH x1={ELEV_X + cb.x} x2={fxX} y={fxY + fx.heightMm / 2} label={fmt(fx.xMm)} color="#1d4ed8" fontSize={18} />
                      <DimLineH
                        x1={fxX + fx.widthMm}
                        x2={ELEV_X + cb.x + cb.w}
                        y={fxY + fx.heightMm / 2}
                        label={fmt(cb.w - fx.xMm - fx.widthMm)}
                        color="#1d4ed8"
                        fontSize={18}
                      />
                      <DimLineV x={fxX + fx.widthMm / 2 - 360} y1={ELEV_Y + cz.y} y2={fxY} label={fmt(fx.yMm)} color="#1d4ed8" fontSize={18} />
                    </>
                  )}
                </>
              )}
              {fx.kind === 'vesa' && (() => {
                const railW = Math.min(320, fx.widthMm * 0.35)
                const holeY = fxY + fx.heightMm / 2
                return (
                  <>
                    {[
                      { side: 'F', bx: fxX },
                      { side: 'E', bx: fxX + fx.widthMm - railW },
                    ].map(({ side, bx }) => (
                      <g key={side}>
                        <rect
                          x={bx}
                          y={fxY}
                          width={railW}
                          height={fx.heightMm}
                          rx={5}
                          fill="#0ea5e9"
                          fillOpacity={0.22}
                          stroke={sel ? '#2563eb' : '#38bdf8'}
                          strokeWidth={sel ? 6 : 3}
                          strokeDasharray="10 6"
                        />
                        {[0.18, 0.5, 0.82].map((f, i) => (
                          <circle key={i} cx={bx + railW * f} cy={holeY} r={5.5} fill="#38bdf8" stroke="#0f172a" strokeWidth={2} />
                        ))}
                        <text x={bx + railW / 2} y={fxY - 8} textAnchor="middle" fontSize={14} fontWeight={800} fill="#7dd3fc">
                          {side}
                        </text>
                      </g>
                    ))}
                    <text x={fxX + fx.widthMm / 2} y={fxY - 26} textAnchor="middle" fontSize={16} fontWeight={800} fill="#7dd3fc">
                      {fx.label}
                    </text>
                    {fx.subtitle && (
                      <text x={fxX + fx.widthMm / 2} y={fxY + fx.heightMm + 20} textAnchor="middle" fontSize={13} fontWeight={600} fill="#bae6fd">
                        {fx.subtitle}
                      </text>
                    )}
                  </>
                )
              })()}
              {fx.kind === 'batten' && (
                <>
                  <rect
                    x={fxX}
                    y={fxY}
                    width={fx.widthMm}
                    height={fx.heightMm}
                    rx={4}
                    fill="#d97706"
                    fillOpacity={0.85}
                    stroke={sel ? '#2563eb' : '#92400e'}
                    strokeWidth={sel ? 5 : 2}
                  />
                  <text x={fxX + fx.widthMm / 2} y={fxY + fx.heightMm / 2 + 6} textAnchor="middle" fontSize={15} fontWeight={800} fill="#fef3c7">
                    {fx.label}
                  </text>
                </>
              )}
              {fx.kind === 'soundbar' && (
                <>
                  <rect
                    x={fxX}
                    y={fxY}
                    width={fx.widthMm}
                    height={fx.heightMm}
                    rx={8}
                    fill="#1e293b"
                    stroke={sel ? '#38bdf8' : '#0f172a'}
                    strokeWidth={sel ? 6 : 3}
                  />
                  <text x={fxX + fx.widthMm / 2} y={fxY + fx.heightMm / 2 + 7} textAnchor="middle" fontSize={20} fontWeight={800} fill="#e2e8f0">
                    {fx.label}
                  </text>
                  {showDimensions && (
                    <>
                      <DimLineV
                        x={fxX + fx.widthMm / 2 - 20}
                        y1={fxY - 98}
                        y2={fxY}
                        label="98"
                        color="#1d4ed8"
                        fontSize={16}
                      />
                      <DimLineV
                        x={fxX + fx.widthMm / 2 - 20}
                        y1={fxY + fx.heightMm}
                        y2={ELEV_Y + cz.y + cz.h}
                        label={fmt(cz.h - fx.yMm - fx.heightMm)}
                        color="#1d4ed8"
                        fontSize={16}
                      />
                    </>
                  )}
                </>
              )}
              {fx.kind === 'custom' && (
                <>
                  <rect
                    x={fxX}
                    y={fxY}
                    width={fx.widthMm}
                    height={fx.heightMm}
                    rx={6}
                    fill="#334155"
                    fillOpacity={0.2}
                    stroke={sel ? '#2563eb' : '#334155'}
                    strokeWidth={sel ? 6 : 3}
                  />
                  <text
                    x={fxX + fx.widthMm / 2}
                    y={fxY + fx.heightMm / 2 + (fx.subtitle && fx.heightMm >= 120 ? -8 : fx.heightMm < 45 ? 5 : 6)}
                    textAnchor="middle"
                    fontSize={fx.heightMm < 45 ? 15 : 18}
                    fontWeight={700}
                    fill="#1e293b"
                  >
                    {fx.label}
                  </text>
                  {fx.subtitle && fx.heightMm >= 120 && (
                    <text x={fxX + fx.widthMm / 2} y={fxY + fx.heightMm / 2 + 18} textAnchor="middle" fontSize={15} fontWeight={600} fill="#475569">
                      {fx.subtitle}
                    </text>
                  )}
                </>
              )}
            </g>
          )
        })}

        {/* Wire Trunks (orthogonal dashed routing between grommets) */}
        {showElectricalDetail &&
          unit.wireTrunks.map((wt) => {
            const toG = layout.grommetMap.get(wt.toGrommetId)
            if (!toG) return null
            const chanY = ELEV_Y + wt.channelYMm
            const toX = ELEV_X + toG.xMm
            const toY = ELEV_Y + toG.yMm
            const sel = isSelected(selection, 'wireTrunk', wt.id)
            return (
              <g
                key={wt.id}
                className={interactive ? 'cursor-pointer' : undefined}
                onClick={(e) => {
                  if (!interactive) return
                  e.stopPropagation()
                  onSelect?.({ kind: 'wireTrunk', id: wt.id })
                }}
              >
                {wt.fromGrommetIds.map((fid) => {
                  const fg = layout.grommetMap.get(fid)
                  if (!fg) return null
                  const fx = ELEV_X + fg.xMm
                  const fy = ELEV_Y + fg.yMm
                  return (
                    <polyline
                      key={fid}
                      points={`${fx},${fy} ${fx},${chanY} ${toX},${chanY} ${toX},${toY}`}
                      fill="none"
                      stroke={sel ? '#2563eb' : '#0284c7'}
                      strokeWidth={sel ? 7 : 4}
                      strokeDasharray="14 8"
                    />
                  )
                })}
                <rect x={toX - 360} y={chanY - 20} width={340} height={30} rx={6} fill="#e0f2fe" stroke="#0284c7" strokeWidth={2} />
                <text x={toX - 190} y={chanY} textAnchor="middle" fontSize={14} fontWeight={800} fill="#0369a1">
                  {wt.label}
                </text>
              </g>
            )
          })}

        {/* Grommets */}
        {showElectricalDetail &&
          (() => {
            let wallGrommetIdx = 0
            return unit.grommets.map((g) => {
              const gx = ELEV_X + g.xMm
              const gy = ELEV_Y + g.yMm
              const r = Math.max(16, g.diameterMm / 2)
              const sel = isSelected(selection, 'grommet', g.id)
              const isPower = g.purpose === 'power'
              const isOpen = g.purpose === 'open'
              const isWallHole = !isOpen && g.surface !== 'desk'
              const dimIdx = isWallHole ? wallGrommetIdx++ : 0
              const ringColor = isPower ? '#d97706' : isOpen ? '#64748b' : '#0284c7'
              const placeAbove = g.yMm >= 1980 && g.yMm < 2100
              const boxY = placeAbove ? gy - r - 48 : gy + r + 8
              const fflMm = unit.totalHeightMm - g.yMm
              return (
                <g
                  key={g.id}
                  className={interactive ? 'cursor-grab active:cursor-grabbing' : undefined}
                  onClick={(e) => {
                    if (!interactive) return
                    e.stopPropagation()
                    onSelect?.({ kind: 'grommet', id: g.id })
                  }}
                  onPointerDown={(e) => {
                    if (!interactive || !onMoveGrommet) return
                    e.stopPropagation()
                    const pt = clientToSvg(e)
                    setDrag({ kind: 'grommet', id: g.id, startX: pt.x, startY: pt.y, originX: g.xMm, originY: g.yMm })
                    onSelect?.({ kind: 'grommet', id: g.id })
                  }}
                >
                  {isOpen ? (
                    <>
                      <rect
                        x={gx - 220}
                        y={gy - 45}
                        width={440}
                        height={102}
                        rx={10}
                        fill="none"
                        stroke={sel ? '#2563eb' : ringColor}
                        strokeWidth={sel ? 6 : 3}
                        strokeDasharray="10 6"
                      />
                      <text
                        x={gx + 212}
                        y={gy - 52}
                        textAnchor="end"
                        fontSize={12.5}
                        fontWeight={700}
                        fill="#94a3b8"
                      >
                        {g.code}: {g.label}
                      </text>
                    </>
                  ) : (
                    <>
                      {showDimensions && isWallHole && (
                        <>
                          <DimLineH x1={ELEV_X} x2={gx} y={gy} label={`${g.code} L=${fmt(g.xMm)}`} color={ringColor} fontSize={15} />
                          <DimLineH x1={gx} x2={ELEV_X + unit.totalWidthMm} y={gy} label={`${g.code} R=${fmt(unit.totalWidthMm - g.xMm)}`} color={ringColor} fontSize={15} />
                          <DimLineV
                            x={gx + 275 + dimIdx * 62}
                            y1={gy}
                            y2={ELEV_Y + unit.totalHeightMm}
                            label={`${g.code} ${fmt(fflMm)} FFL`}
                            color={ringColor}
                            fontSize={14}
                          />
                        </>
                      )}
                      <circle
                        cx={gx}
                        cy={gy}
                        r={r}
                        fill={isPower ? '#fef3c7' : '#e0f2fe'}
                        stroke={sel ? '#2563eb' : ringColor}
                        strokeWidth={sel ? 6 : 4}
                      />
                      <line x1={gx - r + 4} y1={gy} x2={gx + r - 4} y2={gy} stroke={ringColor} strokeWidth={1.5} />
                      <line x1={gx} y1={gy - r + 4} x2={gx} y2={gy + r - 4} stroke={ringColor} strokeWidth={1.5} />
                      <rect x={gx - 125} y={boxY} width={250} height={42} rx={6} fill="#ffffff" fillOpacity={0.94} stroke={ringColor} strokeWidth={1.5} />
                      <text x={gx} y={boxY + 18} textAnchor="middle" fontSize={14} fontWeight={800} fill={isPower ? '#92400e' : '#0369a1'}>
                        {g.code}: {g.label} ({g.diameterMm}mm Ø)
                      </text>
                      {g.notes && (
                        <text x={gx} y={boxY + 35} textAnchor="middle" fontSize={12.5} fontWeight={600} fill="#475569">
                          {g.notes}
                        </text>
                      )}
                    </>
                  )}
                </g>
              )
            })
          })()}

        {/* Wall Points (Sockets / Switches / LAN) */}
        {showElectricalDetail &&
          unit.wallPoints.map((wp) => {
            const wx = ELEV_X + wp.xMm
            const wy = ELEV_Y + unit.totalHeightMm - wp.heightFromFloorMm
            const sel = isSelected(selection, 'wallPoint', wp.id)
            const badgeColor = wp.kind === 'socket' ? '#dc2626' : wp.kind === 'switch' ? '#7c3aed' : '#0284c7'
            return (
              <g
                key={wp.id}
                className={interactive ? 'cursor-grab active:cursor-grabbing' : undefined}
                onClick={(e) => {
                  if (!interactive) return
                  e.stopPropagation()
                  onSelect?.({ kind: 'wallPoint', id: wp.id })
                }}
                onPointerDown={(e) => {
                  if (!interactive || !onMoveWallPoint) return
                  e.stopPropagation()
                  const pt = clientToSvg(e)
                  setDrag({
                    kind: 'wallPoint',
                    id: wp.id,
                    startX: pt.x,
                    startY: pt.y,
                    originX: wp.xMm,
                    originY: wp.heightFromFloorMm,
                  })
                  onSelect?.({ kind: 'wallPoint', id: wp.id })
                }}
              >
                <rect
                  x={wx - 22}
                  y={wy - 22}
                  width={44}
                  height={44}
                  rx={6}
                  fill="#ffffff"
                  stroke={sel ? '#2563eb' : badgeColor}
                  strokeWidth={sel ? 5 : 3.5}
                  strokeDasharray={wp.status === 'new' ? '6 4' : undefined}
                />
                <text x={wx} y={wy + 6} textAnchor="middle" fontSize={14} fontWeight={800} fill={badgeColor}>
                  {wp.kind === 'socket' ? `${wp.gangs}G` : wp.kind === 'switch' ? 'SW' : 'LAN'}
                </text>
                <text x={wx} y={wy + 40} textAnchor="middle" fontSize={13} fontWeight={700} fill={badgeColor}>
                  {wp.code} · {wp.heightFromFloorMm} FFL{wp.status === 'new' ? ' (NEW)' : ''}
                </text>
              </g>
            )
          })}
      </g>

      {/* SIDE CROSS-SECTION (Vertically Aligned with Elevation) */}
      <g>
        <text x={sectionRightX - maxDepth / 2} y={ceilingFan || ceilingLight?.originBackOffsetMm ? 112 : 142} textAnchor="middle" fontSize={26} fontWeight={800} fill="#0f172a">
          SIDE CROSS-SECTION
        </text>
        <text x={sectionRightX - maxDepth / 2} y={ceilingFan || ceilingLight?.originBackOffsetMm ? 136 : 168} textAnchor="middle" fontSize={17} fontWeight={600} fill="#64748b">
          (Depth Profile · Aligned External Callouts)
        </text>

        {/* Back Concrete Wall line */}
        <line x1={sectionRightX} y1={ELEV_Y - 20} x2={sectionRightX} y2={ELEV_Y + unit.totalHeightMm + 20} stroke="#0f172a" strokeWidth={6} />
        <rect x={sectionRightX} y={ELEV_Y} width={22} height={unit.totalHeightMm} fill="url(#cavity-hatch)" opacity={0.5} />

        {/* Structural Ceiling Beam (to avoid) */}
        {unit.structuralBeam && (() => {
          const beam = unit.structuralBeam
          const bx = sectionRightX - beam.depthMm
          const by = ELEV_Y
          return (
            <g>
              {/* Side Cross-Section beam profile */}
              <rect
                x={bx}
                y={by}
                width={beam.depthMm}
                height={beam.heightMm}
                fill="#ffe4e6"
                fillOpacity={0.78}
                stroke="#be123c"
                strokeWidth={3.5}
                strokeDasharray="12 6"
              />
              <rect x={bx} y={by} width={beam.depthMm} height={beam.heightMm} fill="url(#cavity-hatch)" opacity={0.35} />
              <text x={bx + beam.depthMm / 2} y={by + beam.heightMm / 2 - 6} textAnchor="middle" fontSize={18} fontWeight={800} fill="#9f1239">
                {beam.label}
              </text>
              <text x={bx + beam.depthMm / 2} y={by + beam.heightMm / 2 + 20} textAnchor="middle" fontSize={15} fontWeight={700} fill="#be123c">
                {beam.depthMm} mm D × {beam.heightMm} mm H
              </text>
              {showDimensions && (
                <>
                  <DimLineH x1={bx} x2={sectionRightX} y={230} label={`${beam.depthMm} mm BEAM`} color="#be123c" fontSize={17} extTop={by} />
                  <DimLineV x={bx - 26} y1={by} y2={by + beam.heightMm} label={`${beam.heightMm}`} color="#be123c" fontSize={16} />
                </>
              )}
              {/* Elevation warning tag */}
              <rect x={ELEV_X} y={ELEV_Y} width={beam.depthMm} height={beam.heightMm} fill="#ffe4e6" fillOpacity={0.28} stroke="#be123c" strokeWidth={2.5} strokeDasharray="10 6" />
              <rect x={ELEV_X + beam.depthMm / 2 - 135} y={ELEV_Y + 10} width={270} height={46} rx={6} fill="#fff1f2" stroke="#fb7185" strokeWidth={1.5} />
              <text x={ELEV_X + beam.depthMm / 2} y={ELEV_Y + 29} textAnchor="middle" fontSize={13} fontWeight={800} fill="#9f1239">
                BEAM (AVOID)
              </text>
              <text x={ELEV_X + beam.depthMm / 2} y={ELEV_Y + 47} textAnchor="middle" fontSize={12} fontWeight={700} fill="#be123c">
                {beam.depthMm} D × {beam.heightMm} H mm
              </text>
            </g>
          )
        })()}

        {/* Ceiling Track Light & Overhead Door Swing Clearance (shown in all trade views) */}
        {trackLight && (() => {
          const gapMm = trackLight.frontGapMm ?? DEFAULT_TRACK_GAP_MM
          const dropMm = trackLight.dropMm ?? DEFAULT_TRACK_DROP_MM
          const railMm = trackLight.railMm ?? DEFAULT_TRACK_RAIL_MM
          const trackX = sectionRightX - upperDepth - gapMm
          const frontFaceX = sectionRightX - upperDepth
          const topFillerH = layout.zones[0]?.h ?? 90
          const clearUnderLight = topFillerH - dropMm
          const overheadZone = layout.zones[1]
          const maxDoorLeafMm = overheadZone
            ? Math.max(0, ...overheadZone.bays.flatMap((b) => b.compartments.map((c) => c.leafWidthMm ?? 0)))
            : 0
          const trackSel = isSelected(selection, 'lighting', trackLight.id)
          return (
            <g
              className={interactive ? 'cursor-pointer' : undefined}
              onClick={(e) => {
                if (!interactive) return
                e.stopPropagation()
                onSelect?.({ kind: 'lighting', id: trackLight.id })
              }}
            >
              {/* Ceiling datum line */}
              <line
                x1={trackX - Math.max(180, maxDoorLeafMm - gapMm + 40)}
                y1={ELEV_Y}
                x2={sectionRightX + 22}
                y2={ELEV_Y}
                stroke="#0f172a"
                strokeWidth={3}
              />
              {/* Track body + 6mm recessed rail */}
              <rect
                x={trackX}
                y={ELEV_Y}
                width={28}
                height={dropMm}
                rx={3}
                fill="#1e3a8a"
                stroke={trackSel ? '#38bdf8' : '#0f172a'}
                strokeWidth={trackSel ? 5 : 1.5}
              />
              <rect x={trackX + 8} y={ELEV_Y + dropMm - railMm} width={12} height={railMm} fill="#93c5fd" />

              {/* Overhead door swing projection (horizontal dashed envelope) */}
              {maxDoorLeafMm > 0 && overheadZone && (
                <g opacity={0.85}>
                  <line
                    x1={frontFaceX - maxDoorLeafMm}
                    y1={ELEV_Y + topFillerH}
                    x2={frontFaceX}
                    y2={ELEV_Y + topFillerH}
                    stroke={clearUnderLight < TRACK_LIGHT_MIN_CLEAR_MM ? '#dc2626' : '#047857'}
                    strokeWidth={2.5}
                    strokeDasharray="10 6"
                  />
                  <line
                    x1={frontFaceX - maxDoorLeafMm}
                    y1={ELEV_Y + topFillerH}
                    x2={frontFaceX - maxDoorLeafMm}
                    y2={ELEV_Y + topFillerH + 40}
                    stroke={clearUnderLight < TRACK_LIGHT_MIN_CLEAR_MM ? '#dc2626' : '#047857'}
                    strokeWidth={2}
                    strokeDasharray="6 4"
                  />
                  <text
                    x={frontFaceX - maxDoorLeafMm}
                    y={ELEV_Y + topFillerH + 62}
                    textAnchor="start"
                    fontSize={14}
                    fontWeight={700}
                    fill={clearUnderLight < TRACK_LIGHT_MIN_CLEAR_MM ? '#dc2626' : '#047857'}
                  >
                    ~{fmt(maxDoorLeafMm)} mm door swing
                  </text>
                </g>
              )}

              {/* Labels */}
              <text x={trackX - 20} y={ELEV_Y + 24} textAnchor="end" fontSize={16} fontWeight={800} fill="#1e3a8a">
                {trackLight.label}
              </text>
              <text x={trackX - 20} y={ELEV_Y + 44} textAnchor="end" fontSize={14} fontWeight={600} fill="#475569">
                {railMm} mm rail · {dropMm} mm drop · {fmt(clearUnderLight)} mm clear
              </text>

              {showDimensions && (
                <>
                  <DimLineH
                    x1={trackX}
                    x2={frontFaceX}
                    y={230}
                    label={`${gapMm} mm GAP`}
                    color="#1d4ed8"
                    fontSize={17}
                    extTop={ELEV_Y}
                  />
                  <DimLineV
                    x={trackX + 44}
                    y1={ELEV_Y + dropMm}
                    y2={ELEV_Y + topFillerH}
                    label={`${fmt(clearUnderLight)}`}
                    color={clearUnderLight < TRACK_LIGHT_MIN_CLEAR_MM ? '#dc2626' : '#047857'}
                    fontSize={15}
                  />
                </>
              )}
            </g>
          )
        })()}

        {/* Living Room Ceiling Fan & Overhead Door Swing Clearance */}
        {ceilingFan && ceilingFan.backOffsetMm !== undefined && ceilingFan.dropMm !== undefined && (() => {
          const fanCenterX = sectionRightX - ceilingFan.backOffsetMm
          const fanRadius = ceilingFan.widthMm / 2
          const bladeTipX = fanCenterX + fanRadius
          const fanY = ELEV_Y + ceilingFan.dropMm
          const frontFaceX = sectionRightX - upperDepth
          const topFillerH = layout.zones[0]?.h ?? 90
          const overheadZone = layout.zones[1]
          const maxDoorLeafMm = overheadZone
            ? Math.max(0, ...overheadZone.bays.flatMap((b) => b.compartments.map((c) => c.leafWidthMm ?? 0)))
            : 0
          const doorTipX = frontFaceX - maxDoorLeafMm
          const doorClearToFanMm = doorTipX - bladeTipX
          const vertClearMm = topFillerH - ceilingFan.dropMm
          const isOverlap = maxDoorLeafMm > 0 && doorClearToFanMm < 0 && vertClearMm < TRACK_LIGHT_MIN_CLEAR_MM
          const clrColor = isOverlap ? '#dc2626' : '#047857'
          const sel = isSelected(selection, 'lighting', ceilingFan.id)
          return (
            <g
              className={interactive ? 'cursor-pointer' : undefined}
              onClick={(e) => {
                if (!interactive) return
                e.stopPropagation()
                onSelect?.({ kind: 'lighting', id: ceilingFan.id })
              }}
            >
              {/* Ceiling datum to fan center */}
              <line x1={fanCenterX - 60} y1={ELEV_Y} x2={sectionRightX + 22} y2={ELEV_Y} stroke="#0f172a" strokeWidth={3} />
              {/* Fan downrod, motor & 52" blade sweep (toward TV wall) */}
              <rect x={fanCenterX - 10} y={ELEV_Y} width={20} height={ceilingFan.dropMm - 55} fill="#475569" />
              <rect
                x={fanCenterX - 65}
                y={fanY - 55}
                width={130}
                height={55}
                rx={12}
                fill="#1e293b"
                stroke={sel ? '#38bdf8' : '#0f172a'}
                strokeWidth={sel ? 5 : 2}
              />
              <rect x={fanCenterX} y={fanY - 22} width={fanRadius} height={14} rx={5} fill="#334155" opacity={0.9} />
              <line x1={bladeTipX} y1={ELEV_Y} x2={bladeTipX} y2={fanY + 12} stroke={clrColor} strokeWidth={2} strokeDasharray="6 5" />
              <text x={fanCenterX} y={fanY + 34} textAnchor="middle" fontSize={15} fontWeight={800} fill="#0f172a">
                {ceilingFan.label}
              </text>
              <text x={fanCenterX} y={fanY + 54} textAnchor="middle" fontSize={13} fontWeight={600} fill="#475569">
                Ø{fmt(ceilingFan.widthMm)} mm ({fmt(fanRadius)} radius) · {fmt(ceilingFan.dropMm)} mm drop
              </text>
              {/* Door swing dashed envelope (or zero-swing sliding note) */}
              {maxDoorLeafMm > 0 ? (
                <g opacity={0.9}>
                  <line x1={doorTipX} y1={ELEV_Y + topFillerH} x2={frontFaceX} y2={ELEV_Y + topFillerH} stroke={clrColor} strokeWidth={2.5} strokeDasharray="10 6" />
                  <line x1={doorTipX} y1={ELEV_Y + topFillerH} x2={doorTipX} y2={fanY + 6} stroke={clrColor} strokeWidth={2} strokeDasharray="6 4" />
                  <text x={frontFaceX - maxDoorLeafMm / 2} y={ELEV_Y + topFillerH + 28} textAnchor="middle" fontSize={13.5} fontWeight={800} fill={clrColor}>
                    {isOverlap ? `OVERLAP ${fmt(-doorClearToFanMm)} mm` : `~${fmt(maxDoorLeafMm)} mm door swing`}
                  </text>
                  <text x={frontFaceX - maxDoorLeafMm / 2} y={ELEV_Y + topFillerH + 48} textAnchor="middle" fontSize={13} fontWeight={700} fill={clrColor}>
                    {doorClearToFanMm >= 0
                      ? `${fmt(doorClearToFanMm)} mm clear to fan`
                      : `${fmt(vertClearMm)} mm vertical clear`}
                  </text>
                </g>
              ) : (() => {
                const slidingSpan = overheadZone ? computeSlidingSpan(overheadZone) : null
                if (!slidingSpan) return null
                const labelX = (bladeTipX + frontFaceX) / 2
                const pillW = Math.min(Math.max(frontFaceX - bladeTipX - 12, 180), 220)
                const pillY = fanY - 82
                return (
                  <g>
                    <rect x={labelX - pillW / 2} y={pillY} width={pillW} height={46} rx={6} fill="#ecfdf5" stroke="#10b981" strokeWidth={1.8} />
                    <text x={labelX} y={pillY + 19} textAnchor="middle" fontSize={12.5} fontWeight={800} fill="#065f46">
                      SLIDING · 0 mm swing
                    </text>
                    <text x={labelX} y={pillY + 37} textAnchor="middle" fontSize={12.5} fontWeight={700} fill="#047857">
                      {fmt(frontFaceX - bladeTipX)} mm clear to fan
                    </text>
                  </g>
                )
              })()}
              {showDimensions && (
                <>
                  <DimLineH x1={fanCenterX} x2={sectionRightX} y={190} label={`${fmt(ceilingFan.backOffsetMm)} mm TO ROOM CENTER`} color="#1d4ed8" fontSize={16} extTop={ELEV_Y} />
                  <DimLineH x1={fanCenterX} x2={bladeTipX} y={230} label={`${fmt(fanRadius)} mm RADIUS`} color="#334155" fontSize={15} extTop={ELEV_Y} />
                  <DimLineH x1={bladeTipX} x2={frontFaceX} y={230} label={`${fmt(frontFaceX - bladeTipX)} mm GAP`} color={clrColor} fontSize={15} extTop={ELEV_Y} />
                  <DimLineV x={fanCenterX - 90} y1={ELEV_Y} y2={fanY} label={`${fmt(ceilingFan.dropMm)}`} color="#334155" fontSize={15} />
                </>
              )}
            </g>
          )
        })()}

        {/* Overhead Door Swing & Room-Center Ceiling Light Clearance */}
        {!trackLight && !ceilingFan && doorZone && doorMaxLeafMm > 0 && (() => {
          const frontFaceX = sectionRightX - doorZone.zone.depthMm
          const doorTipX = frontFaceX - doorMaxLeafMm
          const doorTopY = ELEV_Y + doorZone.y
          const topClearMm = doorZone.y
          const lightOffset = ceilingLight?.backOffsetMm
          const originOffset = ceilingLight?.originBackOffsetMm
          const lightRadius = (ceilingLight?.widthMm ?? 0) / 2
          const lightDrop = ceilingLight?.dropMm ?? 0
          const isPendant = lightDrop > 120
          const lightCenterX = lightOffset !== undefined ? sectionRightX - lightOffset : undefined
          const lightRightEdgeX = lightCenterX !== undefined ? lightCenterX + lightRadius : undefined
          const originX = originOffset !== undefined ? sectionRightX - originOffset : undefined
          const originRightEdgeX = originX !== undefined ? originX + lightRadius : undefined
          const originDoorOverlapMm = originRightEdgeX !== undefined ? originRightEdgeX - doorTipX : 0
          const originCabOverlapMm = originRightEdgeX !== undefined ? originRightEdgeX - frontFaceX : 0
          const hasOriginClash = originDoorOverlapMm > 0
          const lightGapMm = lightRightEdgeX !== undefined ? frontFaceX - lightRightEdgeX : 0
          const doorClearToLightMm = lightRightEdgeX !== undefined ? doorTipX - lightRightEdgeX : Infinity
          const vertClearMm = ceilingLight ? topClearMm - lightDrop : topClearMm
          const isOverlap = ceilingLight
            ? doorClearToLightMm < 0 && vertClearMm < TRACK_LIGHT_MIN_CLEAR_MM
            : topClearMm < TRACK_LIGHT_MIN_CLEAR_MM
          const clrColor = isOverlap ? '#dc2626' : '#047857'
          const sel = ceilingLight ? isSelected(selection, 'lighting', ceilingLight.id) : false
          const datumLeftX = lightCenterX !== undefined ? Math.min(doorTipX, lightCenterX - lightRadius) - 40 : doorTipX - 40
          return (
            <g>
              <line x1={datumLeftX} y1={ELEV_Y} x2={sectionRightX + 22} y2={ELEV_Y} stroke="#0f172a" strokeWidth={3} />

              {/* Room-center ceiling light fixture (flush disc or 3-head globe pendant) */}
              {ceilingLight && lightCenterX !== undefined && lightRightEdgeX !== undefined && (
                <g
                  className={interactive ? 'cursor-pointer' : undefined}
                  onClick={(e) => {
                    if (!interactive) return
                    e.stopPropagation()
                    onSelect?.({ kind: 'lighting', id: ceilingLight.id })
                  }}
                >
                  {isPendant ? (
                    <>
                      <rect
                        x={lightCenterX - lightRadius}
                        y={ELEV_Y}
                        width={ceilingLight.widthMm}
                        height={28}
                        rx={8}
                        fill="#f8fafc"
                        stroke={sel ? '#38bdf8' : '#334155'}
                        strokeWidth={sel ? 5 : 2.5}
                      />
                      {[-80, 0, 80].map((dx, gi) => {
                        const cordEndY = ELEV_Y + lightDrop - (gi === 1 ? 0 : gi === 0 ? 180 : 120)
                        return (
                          <g key={`globe-${gi}`}>
                            <line x1={lightCenterX + dx} y1={ELEV_Y + 28} x2={lightCenterX + dx} y2={cordEndY} stroke="#94a3b8" strokeWidth={3} />
                            <rect x={lightCenterX + dx - 14} y={cordEndY - 12} width={28} height={18} rx={4} fill="#b45309" />
                            <circle cx={lightCenterX + dx} cy={cordEndY + 75} r={75} fill="#fef3c7" stroke="#d97706" strokeWidth={2.5} />
                          </g>
                        )
                      })}
                      <line x1={lightRightEdgeX} y1={ELEV_Y} x2={lightRightEdgeX} y2={ELEV_Y + 120} stroke={clrColor} strokeWidth={2} strokeDasharray="6 5" />
                      <text x={lightCenterX} y={ELEV_Y + lightDrop + 186} textAnchor="middle" fontSize={14} fontWeight={800} fill="#0f172a">
                        {ceilingLight.label}
                      </text>
                      <text x={lightCenterX} y={ELEV_Y + lightDrop + 206} textAnchor="middle" fontSize={13} fontWeight={600} fill="#475569">
                        Ø{fmt(ceilingLight.widthMm)} mm canopy · 3×Ø150 mm globes · {fmt(lightDrop)} mm drop
                      </text>
                    </>
                  ) : (
                    <>
                      <rect
                        x={lightCenterX - lightRadius}
                        y={ELEV_Y}
                        width={ceilingLight.widthMm}
                        height={lightDrop}
                        rx={12}
                        fill="#fef9c3"
                        stroke={sel ? '#38bdf8' : '#ca8a04'}
                        strokeWidth={sel ? 5 : 2.5}
                      />
                      <line x1={lightRightEdgeX} y1={ELEV_Y} x2={lightRightEdgeX} y2={ELEV_Y + Math.max(lightDrop, topClearMm) + 18} stroke={clrColor} strokeWidth={2} strokeDasharray="6 5" />
                      <text x={lightCenterX} y={ELEV_Y + lightDrop + 44} textAnchor="middle" fontSize={14} fontWeight={800} fill="#0f172a">
                        {ceilingLight.label}
                      </text>
                      <text x={lightCenterX} y={ELEV_Y + lightDrop + 64} textAnchor="middle" fontSize={13} fontWeight={600} fill="#475569">
                        Ø{fmt(ceilingLight.widthMm)} × {fmt(lightDrop)} mm H
                      </text>
                    </>
                  )}
                </g>
              )}

              {/* Original ceiling point & clash zone (before swag/relocation) */}
              {ceilingLight && originX !== undefined && originRightEdgeX !== undefined && originOffset !== undefined && (
                <g pointerEvents="none">
                  {hasOriginClash && (
                    <rect
                      x={doorTipX}
                      y={doorTopY}
                      width={originDoorOverlapMm}
                      height={Math.min(doorZone.h, 240)}
                      fill="#fef2f2"
                      fillOpacity={0.78}
                      stroke="#b91c1c"
                      strokeWidth={2}
                      strokeDasharray="8 5"
                    />
                  )}
                  <rect
                    x={originX - lightRadius}
                    y={ELEV_Y}
                    width={ceilingLight.widthMm}
                    height={28}
                    rx={8}
                    fill="#fef2f2"
                    fillOpacity={0.92}
                    stroke="#b91c1c"
                    strokeWidth={2.5}
                    strokeDasharray="8 5"
                  />
                  <line
                    x1={originX}
                    y1={ELEV_Y + 28}
                    x2={originX}
                    y2={ELEV_Y + Math.min(doorZone.h + 180, lightDrop * 0.45)}
                    stroke="#b91c1c"
                    strokeWidth={2}
                    strokeDasharray="6 5"
                  />
                  {lightCenterX !== undefined && lightOffset !== undefined && (
                    <>
                      <line x1={originX} y1={ELEV_Y + 14} x2={lightCenterX} y2={ELEV_Y + 14} stroke="#334155" strokeWidth={2.5} strokeDasharray="8 4" />
                      <circle cx={originX} cy={ELEV_Y + 14} r={5} fill="#b91c1c" />
                      <text x={(originX + lightCenterX) / 2} y={ELEV_Y - 10} textAnchor="middle" fontSize={12.5} fontWeight={800} fill="#1e293b">
                        {fmt(Math.abs(lightOffset - originOffset))} mm swag / relocate
                      </text>
                    </>
                  )}
                  <rect
                    x={originX - 135}
                    y={doorTopY + 86}
                    width={270}
                    height={46}
                    rx={6}
                    fill="#fef2f2"
                    fillOpacity={0.96}
                    stroke="#b91c1c"
                    strokeWidth={2}
                  />
                  <text x={originX} y={doorTopY + 106} textAnchor="middle" fontSize={13} fontWeight={800} fill="#991b1b">
                    ⚠ EXISTING POINT ({fmt(originOffset)} mm)
                  </text>
                  <text x={originX} y={doorTopY + 124} textAnchor="middle" fontSize={12} fontWeight={700} fill="#7f1d1d">
                    {hasOriginClash
                      ? `CLASH: ${originCabOverlapMm > 0 ? `${fmt(originCabOverlapMm)} cab · ` : ''}${fmt(originDoorOverlapMm)} door`
                      : 'Clear of door swing'}
                  </text>
                </g>
              )}

              {/* Door swing dashed envelope */}
              <g pointerEvents="none">
                <line x1={doorTipX} y1={doorTopY} x2={frontFaceX} y2={doorTopY} stroke={clrColor} strokeWidth={2.5} strokeDasharray="10 6" />
                <line x1={doorTipX} y1={doorTopY} x2={doorTipX} y2={doorTopY + Math.min(doorZone.h, 180)} stroke={clrColor} strokeWidth={2} strokeDasharray="6 4" />
                <text x={frontFaceX - doorMaxLeafMm / 2} y={doorTopY + 34} textAnchor="middle" fontSize={14} fontWeight={800} fill={clrColor}>
                  {isOverlap ? `OVERLAP ${fmt(-doorClearToLightMm)} mm` : `~${fmt(doorMaxLeafMm)} mm door swing`}
                </text>
                <text x={frontFaceX - doorMaxLeafMm / 2} y={doorTopY + 56} textAnchor="middle" fontSize={13} fontWeight={700} fill={clrColor}>
                  {ceilingLight && lightRightEdgeX !== undefined
                    ? doorClearToLightMm >= 0
                      ? `${fmt(doorClearToLightMm)} mm clear to light`
                      : `${fmt(vertClearMm)} mm vertical clear`
                    : `${fmt(topClearMm)} mm ceiling clear`}
                </text>
              </g>

              {showDimensions && (
                <>
                  {ceilingLight && originX !== undefined && originOffset !== undefined && (
                    <DimLineH x1={originX} x2={sectionRightX} y={160} label={`${fmt(originOffset)} mm EXISTING PT`} color="#991b1b" fontSize={14} extTop={ELEV_Y} />
                  )}
                  {ceilingLight && lightCenterX !== undefined && lightRightEdgeX !== undefined && lightOffset !== undefined ? (
                    <>
                      <DimLineH x1={lightCenterX} x2={sectionRightX} y={190} label={`${fmt(lightOffset)} mm TO CENTER`} color="#1d4ed8" fontSize={16} extTop={ELEV_Y} />
                      <DimLineH x1={lightCenterX} x2={lightRightEdgeX} y={230} label={`${fmt(lightRadius)} mm`} color="#334155" fontSize={14} extTop={ELEV_Y} />
                      <DimLineH x1={lightRightEdgeX} x2={frontFaceX} y={230} label={`${fmt(lightGapMm)} mm GAP`} color={clrColor} fontSize={14} extTop={ELEV_Y} />
                      {!isPendant && <DimLineV x={lightCenterX - lightRadius - 28} y1={ELEV_Y} y2={ELEV_Y + lightDrop} label={`${fmt(lightDrop)}`} color="#334155" fontSize={14} />}
                    </>
                  ) : (
                    <DimLineH x1={doorTipX} x2={frontFaceX} y={230} label={`${fmt(doorMaxLeafMm)} mm SWING`} color={clrColor} fontSize={15} extTop={ELEV_Y} />
                  )}
                  {topClearMm > 0 && (
                    <DimLineV x={doorTipX - 24} y1={ELEV_Y} y2={doorTopY} label={`${fmt(topClearMm)}`} color={clrColor} fontSize={15} />
                  )}
                </>
              )}
            </g>
          )
        })()}

        {/* Section Zones */}
        {layout.zones.map((cz, idx) => {
          const z = cz.zone
          const zx = sectionRightX - z.depthMm
          const zy = ELEV_Y + cz.y
          const prevDepth = idx > 0 ? layout.zones[idx - 1].zone.depthMm : z.depthMm
          const stepOut = z.depthMm - prevDepth
          const isFluted = /fluted/i.test(z.name)
          const slidingSpan = computeSlidingSpan(cz)
          const slidingDoorT = unit.panels.structural
          const slidingTrackD = slidingSpan ? 65 : 0
          return (
            <g key={`sec-${z.id}`}>
              <rect
                x={zx}
                y={zy}
                width={z.depthMm}
                height={cz.h}
                fill={isFluted ? '#d6b892' : z.wireCavityMm ? '#f8fafc' : '#e2e8f0'}
                fillOpacity={isFluted ? 0.9 : 0.7}
                stroke="#334155"
                strokeWidth={3}
              />
              {showDimensions && isFluted && (
                <g>
                  <rect
                    x={sectionRightX - z.depthMm - 235}
                    y={zy + cz.h / 2 - 15}
                    width={218}
                    height={30}
                    rx={5}
                    fill="#fffbeb"
                    stroke="#fcd34d"
                    strokeWidth={1.5}
                  />
                  <text
                    x={sectionRightX - z.depthMm - LED_BACK_OFFSET_MM}
                    y={zy + cz.h / 2 + 5}
                    textAnchor="middle"
                    fontSize={14}
                    fontWeight={800}
                    fill="#92400e"
                  >
                    FLUTED · {z.depthMm} D × {fmt(cz.h)} H
                  </text>
                </g>
              )}
              {z.wireCavityMm && z.wireCavityMm > 0 && (
                <rect
                  x={sectionRightX - z.wireCavityMm}
                  y={zy}
                  width={z.wireCavityMm}
                  height={cz.h}
                  fill="url(#cavity-hatch)"
                  stroke="#64748b"
                  strokeWidth={1.5}
                />
              )}
              {z.topPanelThicknessMm > 0 && (
                <rect x={zx} y={zy} width={z.depthMm} height={z.topPanelThicknessMm} fill="#fde68a" stroke="#b45309" strokeWidth={1.5} />
              )}
              {z.bottomPanelThicknessMm > 0 && (
                <rect
                  x={zx}
                  y={zy + cz.h - z.bottomPanelThicknessMm}
                  width={z.depthMm}
                  height={z.bottomPanelThicknessMm}
                  fill="#fde68a"
                  stroke="#b45309"
                  strokeWidth={1.5}
                />
              )}
              {/* Internal shelf bars for multi-row zones (recessed behind bypass track if sliding) */}
              {cz.bays[0]?.compartments.slice(0, -1).map((cc) => (
                <rect
                  key={`sec-shelf-${cc.compartment.id}`}
                  x={zx + slidingTrackD}
                  y={ELEV_Y + cc.y + cc.h}
                  width={z.depthMm - slidingTrackD}
                  height={unit.panels.partition}
                  fill="#fcd34d"
                  stroke="#b45309"
                  strokeWidth={1.2}
                />
              ))}
              {/* 2-track bypass sliding door thickness cross-section (65 mm total) */}
              {slidingSpan && (() => {
                const netDepthMm = z.depthMm - slidingTrackD
                const netX = zx + slidingTrackD
                const topY = ELEV_Y + slidingSpan.topOffsetY
                const rows = cz.bays[0]?.compartments ?? []
                const firstRow = rows[0]
                const lastRow = rows[rows.length - 1]
                const row1Y = firstRow ? ELEV_Y + firstRow.y + firstRow.h / 2 : topY + 122
                const rowNetY = rows.length >= 3 ? ELEV_Y + rows[1].y + rows[1].h / 2 : row1Y
                const rowTotalY = lastRow ? ELEV_Y + lastRow.y + lastRow.h / 2 : topY + slidingSpan.panelH - 122
                const trackPillY = rows.length >= 3 ? row1Y : topY + 64
                const cardW = 282
                const cardH = 104
                const cardX = sectionRightX - maxDepth - 145 - cardW - 36
                const cardY = topY + slidingSpan.panelH / 2 - cardH / 2
                const leaderY = topY + slidingSpan.panelH / 2 - 82
                return (
                  <g>
                    <rect
                      x={zx}
                      y={topY}
                      width={slidingDoorT}
                      height={slidingSpan.panelH}
                      fill="#1d4ed8"
                      fillOpacity={0.28}
                      stroke="#1d4ed8"
                      strokeWidth={2}
                    />
                    <rect
                      x={zx + slidingTrackD - slidingDoorT}
                      y={topY}
                      width={slidingDoorT}
                      height={slidingSpan.panelH}
                      fill="#0369a1"
                      fillOpacity={0.22}
                      stroke="#0369a1"
                      strokeWidth={2}
                      strokeDasharray="10 6"
                    />
                    {showDimensions && (
                      <>
                        {/* Track thickness callout in row 1 */}
                        <rect x={zx - 4} y={trackPillY - 14} width={slidingTrackD + 8} height={24} rx={4} fill="#eff6ff" stroke="#1d4ed8" strokeWidth={1.5} />
                        <text x={zx + slidingTrackD / 2} y={trackPillY + 3} textAnchor="middle" fontSize={12.5} fontWeight={800} fill="#1e3a8a">
                          {slidingTrackD}
                        </text>
                        {/* Remaining usable shelf depth (centered in row 1 for 2-row, row 2 for 3-row) */}
                        <DimLineH x1={netX} x2={sectionRightX} y={rowNetY} label={`${fmt(netDepthMm)} mm NET`} color="#047857" fontSize={15} />
                        {/* Full cabinet depth reference in bottom row */}
                        <DimLineH x1={zx} x2={sectionRightX} y={rowTotalY} label={`${fmt(z.depthMm)} mm TOTAL`} color="#334155" fontSize={14} />
                      </>
                    )}
                    {/* Structured spec card clear of the 2800 mm TOTAL & zone-height dimension lines */}
                    <polyline
                      points={`${cardX + cardW},${cardY + 24} ${cardX + cardW + 18},${cardY + 24} ${cardX + cardW + 18},${leaderY} ${zx},${leaderY}`}
                      fill="none"
                      stroke="#1d4ed8"
                      strokeWidth={2}
                      strokeDasharray="5 4"
                    />
                    <circle cx={zx} cy={leaderY} r={4} fill="#1d4ed8" />
                    <rect x={cardX} y={cardY} width={cardW} height={cardH} rx={7} fill="#f8fafc" stroke="#1d4ed8" strokeWidth={1.8} />
                    <rect x={cardX} y={cardY} width={6} height={cardH} rx={3} fill="#1d4ed8" />
                    <text x={cardX + 18} y={cardY + 23} fontSize={12.5} fontWeight={800} fill="#1e3a8a">
                      BYPASS SLIDING (2 DOORS)
                    </text>
                    <line x1={cardX + 18} y1={cardY + 31} x2={cardX + cardW - 14} y2={cardY + 31} stroke="#cbd5e1" strokeWidth={1} />
                    <text x={cardX + 18} y={cardY + 51} fontSize={12} fontWeight={700} fill="#475569">Panel</text>
                    <text x={cardX + cardW - 14} y={cardY + 51} textAnchor="end" fontSize={12.5} fontWeight={800} fill="#0f172a">
                      2× ~{fmt(slidingSpan.halfW)} × {fmt(slidingSpan.panelH)} mm
                    </text>
                    <text x={cardX + 18} y={cardY + 72} fontSize={12} fontWeight={700} fill="#475569">Track</text>
                    <text x={cardX + cardW - 14} y={cardY + 72} textAnchor="end" fontSize={12.5} fontWeight={800} fill="#1e3a8a">
                      {slidingTrackD} mm total
                    </text>
                    <text x={cardX + 18} y={cardY + 93} fontSize={12} fontWeight={700} fill="#475569">Net D</text>
                    <text x={cardX + cardW - 14} y={cardY + 93} textAnchor="end" fontSize={12.5} fontWeight={800} fill="#047857">
                      {fmt(netDepthMm)} mm (of {fmt(z.depthMm)} mm)
                    </text>
                  </g>
                )
              })()}
              {showDimensions && stepOut > 0 && z.id !== 'dn-bench' && (
                <g>
                  <DimLineH
                    x1={zx}
                    x2={sectionRightX - prevDepth}
                    y={zy - 26}
                    label={`${fmt(stepOut)} mm`}
                    color="#1d4ed8"
                    fontSize={16}
                    extTop={zy}
                  />
                  <rect x={zx - 190} y={zy - 72} width={175} height={32} rx={5} fill="#eff6ff" stroke="#93c5fd" strokeWidth={1.5} />
                  <text x={zx - 102} y={zy - 51} textAnchor="middle" fontSize={14} fontWeight={800} fill="#1d4ed8">
                    {fmt(stepOut)} mm STEP-OUT
                  </text>
                </g>
              )}
            </g>
          )
        })}

        {/* LED strip depth profiles */}
        {showElectricalDetail &&
          unit.lighting
            .filter((l) => l.kind === 'led-strip')
            .map((light) => {
              const offset = light.backOffsetMm ?? LED_BACK_OFFSET_MM
              const lx = sectionRightX - offset
              const ly = ELEV_Y + light.yMm
              const sel = isSelected(selection, 'lighting', light.id)
              return (
                <g
                  key={`sec-led-${light.id}`}
                  className={interactive ? 'cursor-pointer' : undefined}
                  onClick={(e) => {
                    if (!interactive) return
                    e.stopPropagation()
                    onSelect?.({ kind: 'lighting', id: light.id })
                  }}
                >
                  <polygon
                    points={`${lx - 10},${ly} ${lx + 10},${ly} ${Math.min(sectionRightX, lx + 42)},${ly + 110} ${lx - 42},${ly + 110}`}
                    fill="url(#led-glow)"
                  />
                  <rect
                    x={lx - 10}
                    y={ly - 6}
                    width={20}
                    height={12}
                    rx={3}
                    fill="#f59e0b"
                    stroke={sel ? '#2563eb' : '#b45309'}
                    strokeWidth={sel ? 4 : 1.5}
                  />
                  {showDimensions && (
                    <DimLineH
                      x1={lx}
                      x2={sectionRightX}
                      y={ly + 32}
                      label={`${fmt(offset)} mm`}
                      color="#b45309"
                      fontSize={13}
                      extTop={ly + 6}
                    />
                  )}
                </g>
              )
            })}

        {/* Fixture depth profiles (TV, Soundbar & Cushions) */}
        {unit.fixtures
          .filter((f) => f.kind === 'tv' || f.kind === 'soundbar' || f.kind === 'custom')
          .map((fx) => {
            const cz = layout.zoneMap.get(fx.zoneId)
            if (!cz) return null
            const isCustom = fx.kind === 'custom'
            const isSeatCushion = isCustom && fx.heightMm < 100
            const thickness =
              fx.kind === 'tv' ? 40 : fx.kind === 'soundbar' ? 138 : isSeatCushion ? maxDepth : 50
            const x = isCustom
              ? sectionRightX - (isSeatCushion ? 0 : cz.zone.depthMm) - thickness
              : sectionRightX - (cz.zone.wireCavityMm ?? 100) - thickness - 30
            return (
              <rect
                key={`sec-fx-${fx.id}`}
                x={x}
                y={ELEV_Y + cz.y + fx.yMm}
                width={thickness}
                height={fx.heightMm}
                rx={isCustom ? 8 : 4}
                fill={isCustom ? '#94a3b8' : '#0f172a'}
                stroke={isCustom ? '#475569' : undefined}
                strokeWidth={isCustom ? 2 : undefined}
              />
            )
          })}

        {/* Wall Point height markers (grouped by FFL height to avoid overlap) */}
        {showElectricalDetail &&
          Array.from(
            unit.wallPoints.reduce((acc, wp) => {
              const list = acc.get(wp.heightFromFloorMm) ?? []
              list.push(wp)
              acc.set(wp.heightFromFloorMm, list)
              return acc
            }, new Map<number, typeof unit.wallPoints>()),
          ).map(([ffl, points]) => {
            const wy = ELEV_Y + unit.totalHeightMm - ffl
            const yFromTop = unit.totalHeightMm - ffl
            const zone = layout.zones.find((cz) => yFromTop >= cz.y && yFromTop <= cz.y + cz.h)
            const zoneDepth = zone?.zone.depthMm ?? maxDepth
            const isSidePanel = points.some((p) => /side/i.test(p.label))
            const isOutward = !isSidePanel && points.some((p) => /face|front/i.test(p.label))
            const anchorX = isSidePanel
              ? sectionRightX - zoneDepth / 2
              : isOutward
                ? sectionRightX - zoneDepth
                : sectionRightX
            const boxSize = isSidePanel ? 44 : 26
            const primary = points[0]
            const badgeColor =
              primary.kind === 'socket' ? '#dc2626' : primary.kind === 'switch' ? '#7c3aed' : '#0284c7'
            const badgeText =
              primary.kind === 'socket' ? `${primary.gangs}G` : primary.kind === 'switch' ? 'SW' : 'LAN'
            const displayedPoints = isSidePanel ? points.filter((p) => /side/i.test(p.label)) : points
            const label = `${displayedPoints.map((p) => p.code).join(', ')} · ${ffl} FFL`
            const tagW = Math.max(100, label.length * 8 + 18)
            const tagX = sectionRightX - maxDepth - tagW - 92
            return (
              <g key={`sec-wp-${ffl}`}>
                <line
                  x1={tagX + tagW}
                  y1={wy}
                  x2={anchorX - (isOutward ? boxSize : boxSize / 2)}
                  y2={wy}
                  stroke={badgeColor}
                  strokeWidth={2}
                  strokeDasharray="6 4"
                  opacity={0.75}
                />
                <rect
                  x={anchorX - (isOutward ? boxSize : boxSize / 2)}
                  y={wy - boxSize / 2}
                  width={boxSize}
                  height={boxSize}
                  rx={6}
                  fill="#ffffff"
                  stroke={badgeColor}
                  strokeWidth={isSidePanel ? 3.5 : 2.5}
                />
                <text
                  x={anchorX - (isOutward ? boxSize / 2 : 0)}
                  y={wy + (isSidePanel ? 5.5 : 4)}
                  textAnchor="middle"
                  fontSize={isSidePanel ? 14 : 10.5}
                  fontWeight={800}
                  fill={badgeColor}
                >
                  {badgeText}
                </text>
                <rect x={tagX} y={wy - 13} width={tagW} height={26} rx={5} fill="#ffffff" fillOpacity={0.95} stroke={badgeColor} strokeWidth={1.8} />
                <text x={tagX + tagW / 2} y={wy + 4.5} textAnchor="middle" fontSize={12.5} fontWeight={800} fill={badgeColor}>
                  {label}
                </text>
              </g>
            )
          })}

        {/* Section vertical + bottom depth dimensions */}
        {showDimensions && (
          <g>
            <DimLineV
              x={sectionRightX - maxDepth - 145}
              y1={ELEV_Y}
              y2={ELEV_Y + unit.totalHeightMm}
              label={`${unit.totalHeightMm} mm TOTAL`}
              color="#047857"
              fontSize={22}
              extRight={sectionRightX - maxDepth}
            />
            {layout.zones.map((cz, i) => (
              <DimLineV
                key={`secz-${cz.zone.id}`}
                x={sectionRightX - maxDepth - 68}
                y1={ELEV_Y + cz.y}
                y2={ELEV_Y + cz.y + cz.h}
                label={fmt(cz.h)}
                color={i === 0 ? '#1d4ed8' : i === layout.zones.length - 1 ? '#047857' : '#334155'}
                fontSize={18}
              />
            ))}
            {upperDepth !== maxDepth && (
              <DimLineH
                x1={sectionRightX - upperDepth}
                x2={sectionRightX}
                y={ELEV_Y + unit.totalHeightMm + 52}
                label={`${upperDepth} mm UPPER/MID`}
                color="#334155"
                fontSize={19}
                extTop={ELEV_Y + unit.totalHeightMm}
              />
            )}
            {(() => {
              const lastZone = layout.zones[layout.zones.length - 1]
              const flutedZone = layout.zoneMap.get('dn-fluted')
              const midZone = layout.zoneMap.get('dn-mid')
              const ohZone = layout.zoneMap.get('dn-oh')
              const backrest = unit.fixtures.find((f) => f.id === 'dn-backrest')
              const seatCushion = unit.fixtures.find((f) => f.id === 'dn-seat-cushion')
              if (!midZone || !flutedZone || !ohZone || !lastZone) return null
              const backrestTopY = backrest ? ELEV_Y + midZone.y + backrest.yMm : 0
              const backrestBotY = backrest ? backrestTopY + backrest.heightMm : 0
              const cushionTopY = seatCushion ? ELEV_Y + midZone.y + seatCushion.yMm : 0
              return (
                <g>
                  <DimLineH
                    x1={sectionRightX - ohZone.zone.depthMm}
                    x2={sectionRightX}
                    y={ELEV_Y + ohZone.y + ohZone.h / 2}
                    label={`${ohZone.zone.depthMm} mm D`}
                    color="#1d4ed8"
                    fontSize={17}
                  />
                  {backrest && (
                    <>
                      <DimLineV
                        x={sectionRightX - midZone.zone.depthMm - 120}
                        y1={backrestTopY}
                        y2={backrestBotY}
                        label={`${fmt(backrest.heightMm)}`}
                        color="#334155"
                        fontSize={16}
                      />
                      <rect
                        x={sectionRightX - midZone.zone.depthMm - 365}
                        y={backrestTopY + backrest.heightMm / 2 - 15}
                        width={215}
                        height={30}
                        rx={5}
                        fill="#f8fafc"
                        stroke="#cbd5e1"
                        strokeWidth={1.5}
                      />
                      <text
                        x={sectionRightX - midZone.zone.depthMm - 257.5}
                        y={backrestTopY + backrest.heightMm / 2 + 5}
                        textAnchor="middle"
                        fontSize={13.5}
                        fontWeight={800}
                        fill="#334155"
                      >
                        {fmt(midZone.zone.depthMm)} D + 50 D ({fmt(backrest.heightMm)} H)
                      </text>
                    </>
                  )}
                  {backrest && seatCushion && (
                    <>
                      <line
                        x1={sectionRightX - 145}
                        y1={(backrestBotY + cushionTopY) / 2}
                        x2={sectionRightX - midZone.zone.depthMm}
                        y2={(backrestBotY + cushionTopY) / 2}
                        stroke="#047857"
                        strokeWidth={1.8}
                        strokeDasharray="4 3"
                      />
                      <rect
                        x={sectionRightX - 263}
                        y={(backrestBotY + cushionTopY) / 2 - 13}
                        width={118}
                        height={26}
                        rx={5}
                        fill="#ecfdf5"
                        stroke="#6ee7b7"
                        strokeWidth={1.5}
                      />
                      <text
                        x={sectionRightX - 204}
                        y={(backrestBotY + cushionTopY) / 2 + 4.5}
                        textAnchor="middle"
                        fontSize={13}
                        fontWeight={800}
                        fill="#047857"
                      >
                        {fmt(seatCushion.yMm - (backrest.yMm + backrest.heightMm))} mm GAP
                      </text>
                    </>
                  )}
                  {seatCushion && (
                    <>
                      <line
                        x1={sectionRightX - lastZone.zone.depthMm + 125.5}
                        y1={cushionTopY - 14}
                        x2={sectionRightX - lastZone.zone.depthMm + 125.5}
                        y2={cushionTopY}
                        stroke="#1d4ed8"
                        strokeWidth={1.8}
                      />
                      <rect
                        x={sectionRightX - lastZone.zone.depthMm + 18}
                        y={cushionTopY - 40}
                        width={215}
                        height={26}
                        rx={5}
                        fill="#eff6ff"
                        stroke="#93c5fd"
                        strokeWidth={1.5}
                      />
                      <text
                        x={sectionRightX - lastZone.zone.depthMm + 125.5}
                        y={cushionTopY - 22.5}
                        textAnchor="middle"
                        fontSize={13}
                        fontWeight={800}
                        fill="#1d4ed8"
                      >
                        {fmt(seatCushion.heightMm)} CUSHION ({unit.totalHeightMm - (midZone.y + seatCushion.yMm)} FFL)
                      </text>
                    </>
                  )}
                  <DimLineH
                    x1={sectionRightX - lastZone.zone.depthMm}
                    x2={sectionRightX}
                    y={ELEV_Y + unit.totalHeightMm + 52}
                    label={`${lastZone.zone.depthMm} mm BENCH D`}
                    color="#334155"
                    fontSize={18}
                    extTop={ELEV_Y + unit.totalHeightMm}
                  />
                </g>
              )
            })()}
            <DimLineH
              x1={sectionRightX - maxDepth}
              x2={sectionRightX}
              y={ELEV_Y + unit.totalHeightMm + 112}
              label={`${maxDepth} mm ${upperDepth !== maxDepth ? 'BOTTOM CONSOLE' : 'DEPTH'}`}
              color="#047857"
              fontSize={21}
              extTop={ELEV_Y + unit.totalHeightMm}
            />
          </g>
        )}

        {/* Auto-placed non-overlapping Leader Callouts */}
        {callouts.map((c) => {
          const style = TONE_STYLES[c.tone]
          const cardX = sectionRightX + 95
          const targetY = ELEV_Y + c.targetY
          const cardY = ELEV_Y + c.cardY
          const cardMidY = cardY + 30
          return (
            <g key={c.id}>
              <polyline
                points={`${c.anchorX},${targetY} ${sectionRightX + 65},${targetY} ${cardX - 8},${cardMidY}`}
                fill="none"
                stroke={style.stroke}
                strokeWidth={2}
                opacity={0.85}
              />
              <circle cx={c.anchorX} cy={targetY} r={6} fill={style.stroke} stroke="#ffffff" strokeWidth={2} />
              <rect x={cardX} y={cardY} width={CALLOUT_WIDTH} height={60} rx={8} fill={style.fill} stroke={style.border} strokeWidth={2} />
              <text x={cardX + 16} y={cardY + 24} fontSize={16.5} fontWeight={800} fill={style.title}>
                {c.title}
              </text>
              <text x={cardX + 16} y={cardY + 47} fontSize={14.5} fontWeight={600} fill="#475569">
                {c.detail}
              </text>
            </g>
          )
        })}
      </g>
    </svg>
  )
}
