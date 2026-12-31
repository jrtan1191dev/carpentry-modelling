import type { SelectionTarget, TradeView, Unit } from '../domain/types'

interface PlanViewSvgProps {
  unit: Unit
  tradeView: TradeView
  showDimensions: boolean
  selection: SelectionTarget
  onSelect?: (target: SelectionTarget) => void
}

const PAD_X = 240
const PAD_TOP = 190
const PAD_BOTTOM = 160

function fmt(n: number) {
  return Number.isInteger(n) ? String(n) : n.toFixed(1).replace(/\.0$/, '')
}

/**
 * Top-down architectural Plan View for a Unit:
 * - Solid lower surface (desk / console) + horizontal desk Grommets (X × Depth from back wall)
 * - Dashed overhead wrap-around footprint including perpendicular Return Walls & curved corner radii
 */
export function PlanViewSvg({ unit, tradeView, showDimensions, selection, onSelect }: PlanViewSvgProps) {
  const deskDepth = Math.max(0, ...unit.zones.map((z) => z.depthMm)) || 600
  const backOhDepth = unit.zones.find((z) => z.id.includes('oh') || z.id.includes('overhead'))?.depthMm ?? Math.min(deskDepth, 350)
  const leftWall = unit.returnWalls?.find((w) => w.side === 'left')
  const rightWall = unit.returnWalls?.find((w) => w.side === 'right')
  const planDepth = Math.max(deskDepth, leftWall?.widthMm ?? 0, rightWall?.widthMm ?? 0) + 120

  const viewW = unit.totalWidthMm + PAD_X * 2
  const viewH = planDepth + PAD_TOP + PAD_BOTTOM
  const ox = PAD_X
  const oy = PAD_TOP

  const deskGrommets = unit.grommets.filter((g) => g.surface === 'desk')
  const showCarp = tradeView !== 'electrical'
  const showElec = tradeView !== 'carpentry'

  return (
    <svg
      role="img"
      aria-label={`${unit.name} top-down plan view diagram`}
      viewBox={`0 0 ${viewW} ${viewH}`}
      className="h-auto w-full rounded-lg bg-white select-none"
    >
      {/* Header */}
      <text x={viewW / 2} y={56} textAnchor="middle" fontSize={32} fontWeight={800} fill="#0f172a">
        {unit.name} — PLAN VIEW (TOP-DOWN)
      </text>
      <text x={viewW / 2} y={88} textAnchor="middle" fontSize={17} fontWeight={600} fill="#475569">
        Solid: Lower / Desk Surface ({unit.totalWidthMm} × {deskDepth} mm) | Dashed: Overhead Cabinets &amp; Return Walls
      </text>

      {/* Back & Side Alcove Walls */}
      <line x1={ox - 12} y1={oy} x2={ox + unit.totalWidthMm + 12} y2={oy} stroke="#0f172a" strokeWidth={12} />
      {leftWall && <line x1={ox} y1={oy} x2={ox} y2={oy + leftWall.widthMm + 80} stroke="#0f172a" strokeWidth={10} />}
      {rightWall && (
        <line
          x1={ox + unit.totalWidthMm}
          y1={oy}
          x2={ox + unit.totalWidthMm}
          y2={oy + rightWall.widthMm + 80}
          stroke="#0f172a"
          strokeWidth={10}
        />
      )}

      {/* Solid Lower / Desk Surface */}
      <rect
        x={ox}
        y={oy}
        width={unit.totalWidthMm}
        height={deskDepth}
        fill={showCarp ? '#fef3c7' : '#f8fafc'}
        fillOpacity={showCarp ? 0.55 : 0.7}
        stroke="#92400e"
        strokeWidth={3}
      />
      {showCarp && (
        <text
          x={ox + unit.totalWidthMm / 2}
          y={oy + deskDepth / 2 + 24}
          textAnchor="middle"
          fontSize={22}
          fontWeight={700}
          fill="#78350f"
        >
          DESK / LOWER SURFACE ({unit.totalWidthMm} × {deskDepth} mm)
        </text>
      )}

      {/* Dashed Overhead Back Cabinets */}
      <rect
        x={ox}
        y={oy}
        width={unit.totalWidthMm}
        height={backOhDepth}
        fill="#e2e8f0"
        fillOpacity={0.35}
        stroke="#334155"
        strokeWidth={2.5}
        strokeDasharray="12 8"
      />
      {showCarp && (
        <text x={ox + unit.totalWidthMm / 2} y={oy + backOhDepth - 18} textAnchor="middle" fontSize={15} fontWeight={700} fill="#334155">
          OVERHEAD ({backOhDepth} mm D — CLEAR OPENING)
        </text>
      )}
      {showCarp && leftWall && (
        <g>
          <rect x={ox} y={oy} width={leftWall.depthMm} height={backOhDepth} fill="#ddd6fe" fillOpacity={0.5} stroke="#6d28d9" strokeWidth={2} strokeDasharray="6 4" />
          <text x={ox + leftWall.depthMm / 2} y={oy + backOhDepth / 2 - 4} textAnchor="middle" fontSize={13} fontWeight={800} fill="#5b21b6">
            LEFT CORNER
          </text>
          <text x={ox + leftWall.depthMm / 2} y={oy + backOhDepth / 2 + 14} textAnchor="middle" fontSize={11} fontWeight={600} fill="#6d28d9">
            #5 · open inside
          </text>
        </g>
      )}
      {showCarp && rightWall && (
        <g>
          <rect
            x={ox + unit.totalWidthMm - rightWall.depthMm}
            y={oy}
            width={rightWall.depthMm}
            height={backOhDepth}
            fill="#ddd6fe"
            fillOpacity={0.5}
            stroke="#6d28d9"
            strokeWidth={2}
            strokeDasharray="6 4"
          />
          <text x={ox + unit.totalWidthMm - rightWall.depthMm / 2} y={oy + backOhDepth / 2 - 4} textAnchor="middle" fontSize={13} fontWeight={800} fill="#5b21b6">
            RIGHT CORNER
          </text>
          <text x={ox + unit.totalWidthMm - rightWall.depthMm / 2} y={oy + backOhDepth / 2 + 14} textAnchor="middle" fontSize={11} fontWeight={600} fill="#6d28d9">
            #6 · open inside
          </text>
        </g>
      )}

      {/* Left Return Wall Overhead Footprint (with curved outer corner) */}
      {leftWall && (() => {
        const d = leftWall.depthMm
        const len = leftWall.widthMm
        const r = Math.min(leftWall.curveRadiusMm ?? 0, d, len)
        const path = `M ${ox} ${oy} L ${ox + d} ${oy} L ${ox + d} ${oy + len - r} A ${r} ${r} 0 0 1 ${ox + d - r} ${oy + len} L ${ox} ${oy + len} Z`
        return (
          <g>
            <path d={path} fill="#cbd5e1" fillOpacity={0.38} stroke="#1e293b" strokeWidth={2.5} strokeDasharray="12 8" />
            <text
              x={ox + d / 2}
              y={oy + len / 2 + 40}
              textAnchor="middle"
              fontSize={14}
              fontWeight={700}
              fill="#1e293b"
              transform={`rotate(-90 ${ox + d / 2} ${oy + len / 2 + 40})`}
            >
              LEFT RETURN ({len} × {d} mm{r ? ` · R${r}` : ''})
            </text>
            {showDimensions && (
              <g>
                <line x1={ox - 55} y1={oy} x2={ox - 55} y2={oy + len} stroke="#1d4ed8" strokeWidth={2} />
                <text
                  x={ox - 78}
                  y={oy + len / 2}
                  textAnchor="middle"
                  fontSize={18}
                  fontWeight={700}
                  fill="#1d4ed8"
                  transform={`rotate(-90 ${ox - 78} ${oy + len / 2})`}
                >
                  {len} mm
                </text>
              </g>
            )}
          </g>
        )
      })()}

      {/* Right Return Wall Overhead Footprint (with curved outer corner) */}
      {rightWall && (() => {
        const d = rightWall.depthMm
        const len = rightWall.widthMm
        const r = Math.min(rightWall.curveRadiusMm ?? 0, d, len)
        const rx = ox + unit.totalWidthMm
        const path = `M ${rx} ${oy} L ${rx - d} ${oy} L ${rx - d} ${oy + len - r} A ${r} ${r} 0 0 0 ${rx - d + r} ${oy + len} L ${rx} ${oy + len} Z`
        return (
          <g>
            <path d={path} fill="#cbd5e1" fillOpacity={0.38} stroke="#1e293b" strokeWidth={2.5} strokeDasharray="12 8" />
            <text
              x={rx - d / 2}
              y={oy + len / 2 + 20}
              textAnchor="middle"
              fontSize={14}
              fontWeight={700}
              fill="#1e293b"
              transform={`rotate(-90 ${rx - d / 2} ${oy + len / 2 + 20})`}
            >
              RIGHT ({len} × {d}{r ? ` · R${r}` : ''})
            </text>
            {showDimensions && (
              <g>
                <line x1={rx + 55} y1={oy} x2={rx + 55} y2={oy + len} stroke="#1d4ed8" strokeWidth={2} />
                <text
                  x={rx + 78}
                  y={oy + len / 2}
                  textAnchor="middle"
                  fontSize={18}
                  fontWeight={700}
                  fill="#1d4ed8"
                  transform={`rotate(-90 ${rx + 78} ${oy + len / 2})`}
                >
                  {len} mm
                </text>
              </g>
            )}
          </g>
        )
      })()}

      {/* Clear Standing Space Between Return Overheads */}
      {showDimensions && leftWall && rightWall && (() => {
        const x1 = ox + leftWall.depthMm
        const x2 = ox + unit.totalWidthMm - rightWall.depthMm
        const clearW = x2 - x1
        const cy = oy + Math.max(deskDepth + 220, Math.min(leftWall.widthMm, rightWall.widthMm) - 180)
        return (
          <g>
            <line x1={x1} y1={cy} x2={x2} y2={cy} stroke="#047857" strokeWidth={2.5} strokeDasharray="8 5" />
            <circle cx={x1} cy={cy} r={5} fill="#047857" />
            <circle cx={x2} cy={cy} r={5} fill="#047857" />
            <rect x={(x1 + x2) / 2 - 195} y={cy - 28} width={390} height={24} rx={5} fill="#ecfdf5" stroke="#6ee7b7" strokeWidth={1.5} />
            <text x={(x1 + x2) / 2} y={cy - 11} textAnchor="middle" fontSize={14} fontWeight={800} fill="#065f46">
              {fmt(clearW)} mm CLEAR (OH) · {fmt(unit.totalWidthMm)} mm FLOOR
            </text>
          </g>
        )
      })()}

      {/* Horizontal Desk Grommets */}
      {showElec &&
        deskGrommets.map((g) => {
          const distBack = g.depthFromBackMm ?? 95
          const isRight = g.xMm > unit.totalWidthMm / 2
          const distSide = isRight ? unit.totalWidthMm - g.xMm : g.xMm
          const sideWallX = isRight ? ox + unit.totalWidthMm : ox
          const gx = ox + g.xMm
          const gy = oy + distBack
          const r = Math.max(18, g.diameterMm / 2)
          const isPower = g.purpose === 'power'
          const color = isPower ? '#d97706' : '#0284c7'
          const sel = selection?.kind === 'grommet' && selection.id === g.id
          const boxW = 190
          const boxX = Math.min(Math.max(gx - boxW / 2, ox + 12), ox + unit.totalWidthMm - boxW - 12)
          const backLabelX = isRight ? gx - r - 18 : gx + r + 18
          return (
            <g
              key={g.id}
              className="cursor-pointer"
              onClick={(e) => {
                e.stopPropagation()
                onSelect?.({ kind: 'grommet', id: g.id })
              }}
            >
              {showDimensions && (
                <g pointerEvents="none">
                  {/* X dimension: nearest side wall → grommet center */}
                  <line x1={sideWallX} y1={gy} x2={gx} y2={gy} stroke={color} strokeWidth={2.5} strokeDasharray="5 4" />
                  <circle cx={sideWallX} cy={gy} r={4} fill={color} />
                  <rect x={(sideWallX + gx) / 2 - 20} y={gy - 22} width={40} height={18} rx={4} fill="#ffffff" fillOpacity={0.95} stroke={color} strokeWidth={1.2} />
                  <text x={(sideWallX + gx) / 2} y={gy - 9} textAnchor="middle" fontSize={11.5} fontWeight={800} fill={color}>
                    {fmt(distSide)}
                  </text>
                  {/* Y dimension: back wall → grommet center */}
                  <line x1={gx} y1={oy} x2={gx} y2={gy} stroke={color} strokeWidth={2.5} strokeDasharray="5 4" />
                  <circle cx={gx} cy={oy} r={4} fill={color} />
                  <line x1={gx} y1={(oy + gy) / 2} x2={backLabelX} y2={(oy + gy) / 2} stroke={color} strokeWidth={1.2} opacity={0.7} />
                  <rect x={backLabelX - (isRight ? 40 : 0)} y={(oy + gy) / 2 - 9} width={40} height={18} rx={4} fill="#ffffff" fillOpacity={0.95} stroke={color} strokeWidth={1.2} />
                  <text x={backLabelX + (isRight ? -20 : 20)} y={(oy + gy) / 2 + 4} textAnchor="middle" fontSize={11.5} fontWeight={800} fill={color}>
                    {fmt(distBack)}
                  </text>
                </g>
              )}
              <circle cx={gx} cy={gy} r={r} fill={isPower ? '#fef3c7' : '#e0f2fe'} stroke={sel ? '#2563eb' : color} strokeWidth={sel ? 6 : 4} />
              <circle cx={gx} cy={gy} r={r * 0.45} fill="#0f172a" />
              <rect x={boxX} y={gy + r + 8} width={boxW} height={38} rx={6} fill="#ffffff" fillOpacity={0.95} stroke={color} strokeWidth={1.5} />
              <text x={boxX + boxW / 2} y={gy + r + 24} textAnchor="middle" fontSize={13.5} fontWeight={800} fill={color}>
                {g.code}: {g.diameterMm}mm Ø
              </text>
              <text x={boxX + boxW / 2} y={gy + r + 40} textAnchor="middle" fontSize={11.5} fontWeight={600} fill="#475569">
                {fmt(distSide)} from {isRight ? 'R' : 'L'} · {fmt(distBack)} from wall
              </text>
            </g>
          )
        })}

      {/* Outer Width Dimension */}
      {showDimensions && (
        <g>
          <line x1={ox} y1={oy - 45} x2={ox + unit.totalWidthMm} y2={oy - 45} stroke="#047857" strokeWidth={2.5} />
          <text x={ox + unit.totalWidthMm / 2} y={oy - 55} textAnchor="middle" fontSize={22} fontWeight={800} fill="#047857">
            {unit.totalWidthMm} mm TOTAL WIDTH
          </text>
          <line x1={ox} y1={oy + deskDepth + 45} x2={ox + unit.totalWidthMm} y2={oy + deskDepth + 45} stroke="#92400e" strokeWidth={2} />
          <text x={ox + unit.totalWidthMm / 2} y={oy + deskDepth + 72} textAnchor="middle" fontSize={17} fontWeight={700} fill="#92400e">
            DESK DEPTH: {deskDepth} mm
          </text>
        </g>
      )}
    </svg>
  )
}
