import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  useReactTable,
} from '@tanstack/react-table'
import { useId, useMemo, useState } from 'react'
import { computeLayout, returnWallToUnit } from '../domain/layout'
import {
  DEFAULT_TRACK_DROP_MM,
  DEFAULT_TRACK_GAP_MM,
  DEFAULT_TRACK_RAIL_MM,
  DOOR_HANDLE_STYLE,
  type Compartment,
  type ComputedLayout,
  type TradeView,
  type Unit,
} from '../domain/types'

interface SchedulesProps {
  unit: Unit
  layout: ComputedLayout
  tradeView: TradeView
}

interface CarpentryRow {
  wall: string
  num: string
  label: string
  zone: string
  dims: string
  door: string
  leaves: string
  tags: string[]
  notes: string
}

interface ElectricalRow {
  wall: string
  code: string
  label: string
  spec: string
  location: string
  notes: string
}

const carpCol = createColumnHelper<CarpentryRow>()
const elecCol = createColumnHelper<ElectricalRow>()

function fmt(n: number) {
  return Number.isInteger(n) ? String(n) : n.toFixed(1).replace(/\.0$/, '')
}

function formatDoorType(c: Compartment): string {
  switch (c.type) {
    case 'double-hinged':
      return 'Double'
    case 'single-hinged':
      return c.hingeSide === 'left' ? 'Single (L)' : 'Single (R)'
    case 'sliding':
      return 'Sliding'
    case 'drop-down':
      return 'Drop-down'
    case 'drawer':
      return 'Drawer'
    case 'open-niche':
      return 'Open niche'
    default:
      return c.type
  }
}

function buildTags(c: Compartment): string[] {
  const tags: string[] = []
  if (c.curveRadiusMm) tags.push(`R${c.curveRadiusMm}`)
  if (c.blindCorner && (!c.curveRadiusMm || c.blindCorner.widthMm > c.curveRadiusMm)) {
    tags.push(`Blind ${fmt(c.blindCorner.widthMm)}`)
  }
  if (c.glass) tags.push('Glass')
  if (c.darkGlass) tags.push('Dark glass')
  if (c.led) tags.push('LED')
  if (c.shelfHeightsMm?.length) {
    const is18 = /18\s*mm/i.test(c.subtitle ?? '')
    tags.push(`${c.shelfHeightsMm.length - 1}×${is18 ? 18 : 15}mm shelf`)
  }
  return tags
}

function DataTable<T>({
  data,
  columns,
  title,
  subtitle,
  showNotes,
}: {
  data: T[]
  columns: any[]
  title: string
  subtitle?: string
  showNotes?: boolean
}) {
  const headingId = useId()
  const visibleCols = showNotes ? columns : columns.filter((c) => c.id !== 'notes' && c.accessorKey !== 'notes')
  const table = useReactTable({ data, columns: visibleCols, getCoreRowModel: getCoreRowModel() })
  return (
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3 py-1.5">
        <h3 id={headingId} className="text-xs font-bold tracking-wide text-slate-700 uppercase">
          {title} ({data.length})
        </h3>
        {subtitle && <p className="text-[11px] font-medium text-slate-500">{subtitle}</p>}
      </div>
      <div
        tabIndex={0}
        role="region"
        aria-labelledby={headingId}
        className="overflow-x-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-sky-600"
      >
        <table className="w-full border-collapse text-left text-xs">
          <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50/95 text-[11px] text-slate-500 uppercase">
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id}>
                {hg.headers.map((h) => (
                  <th key={h.id} scope="col" className="px-2.5 py-1.5 font-semibold whitespace-nowrap">
                    {flexRender(h.column.columnDef.header, h.getContext())}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody className="divide-y divide-slate-100">
            {table.getRowModel().rows.length === 0 ? (
              <tr>
                <td colSpan={visibleCols.length} className="px-3 py-4 text-center text-slate-400">
                  No items recorded yet.
                </td>
              </tr>
            ) : (
              table.getRowModel().rows.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/80">
                  {row.getVisibleCells().map((cell, ci) => {
                    const isRowHeader = ci === 0
                    const content = flexRender(cell.column.columnDef.cell, cell.getContext())
                    return isRowHeader ? (
                      <th
                        key={cell.id}
                        scope="row"
                        className="sticky left-0 bg-white px-2.5 py-1.5 font-mono-num font-bold whitespace-nowrap text-slate-900"
                      >
                        {content}
                      </th>
                    ) : (
                      <td key={cell.id} className="px-2.5 py-1.5 font-mono-num align-top text-slate-700">
                        {content}
                      </td>
                    )
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

const CARPENTRY_COLUMNS = [
  carpCol.accessor('num', { header: '#' }),
  carpCol.accessor('wall', {
    header: 'Wall',
    cell: (info) => (
      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 uppercase">
        {info.getValue()}
      </span>
    ),
  }),
  carpCol.accessor('label', {
    header: 'Compartment',
    cell: (info) => {
      const row = info.row.original
      return (
        <div className="min-w-[140px]">
          <div className="font-semibold text-slate-800">{row.label}</div>
          <div className="text-[10px] text-slate-400">{row.zone}</div>
        </div>
      )
    },
  }),
  carpCol.accessor('dims', { header: 'W × H × D (mm)', cell: (i) => <span className="whitespace-nowrap">{i.getValue()}</span> }),
  carpCol.accessor('door', { header: 'Door', cell: (i) => <span className="whitespace-nowrap">{i.getValue()}</span> }),
  carpCol.accessor('leaves', { header: 'Leaf', cell: (i) => <span className="whitespace-nowrap text-slate-600">{i.getValue()}</span> }),
  carpCol.accessor('tags', {
    header: 'Specs',
    cell: (info) => {
      const tags = info.getValue()
      return tags.length === 0 ? (
        <span className="text-slate-300">—</span>
      ) : (
        <div className="flex flex-wrap gap-1">
          {tags.map((t) => (
            <span
              key={t}
              className="rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-semibold whitespace-nowrap text-slate-600"
            >
              {t}
            </span>
          ))}
        </div>
      )
    },
  }),
  carpCol.accessor('notes', {
    header: 'Notes',
    cell: (i) => <span className="block max-w-[260px] text-[11px] leading-snug text-slate-500">{i.getValue()}</span>,
  }),
]

const ELECTRICAL_COLUMNS = [
  elecCol.accessor('code', { header: 'Code' }),
  elecCol.accessor('wall', {
    header: 'Wall',
    cell: (info) => (
      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 uppercase">
        {info.getValue()}
      </span>
    ),
  }),
  elecCol.accessor('label', {
    header: 'Item',
    cell: (i) => <span className="font-medium text-slate-800">{i.getValue()}</span>,
  }),
  elecCol.accessor('spec', { header: 'Spec', cell: (i) => <span className="whitespace-nowrap">{i.getValue()}</span> }),
  elecCol.accessor('location', { header: 'Position (mm)', cell: (i) => <span className="whitespace-nowrap">{i.getValue()}</span> }),
  elecCol.accessor('notes', {
    header: 'Notes',
    cell: (i) => <span className="block max-w-[280px] text-[11px] leading-snug text-slate-500">{i.getValue()}</span>,
  }),
]

/**
 * Renders scannable Carpentry and Electrical schedules with deduplicated specs,
 * sticky row/column headers, and an optional toggle for verbose carpenter notes.
 */
export function Schedules({ unit, layout, tradeView }: SchedulesProps) {
  const [showNotes, setShowNotes] = useState(false)

  const carpentryRows = useMemo<CarpentryRow[]>(() => {
    const mapComp = (wallLabel: string, l: ComputedLayout): CarpentryRow[] =>
      l.compartments
        .filter((cc) => cc.compartment.type !== 'filler' && cc.compartment.type !== 'cavity')
        .map((cc) => ({
          wall: wallLabel,
          num: String(cc.number),
          label: cc.compartment.label,
          zone: cc.zoneName,
          dims: `${fmt(cc.w)} × ${fmt(cc.h)} × ${fmt(cc.depthMm)}`,
          door: formatDoorType(cc.compartment),
          leaves: cc.leafWidthMm !== null ? `${cc.leafCount}× ${fmt(cc.leafWidthMm)}` : '—',
          tags: buildTags(cc.compartment),
          notes: cc.compartment.notes ?? '—',
        }))

    const rows = mapComp('Back', layout)
    for (const rw of unit.returnWalls ?? []) {
      rows.push(...mapComp(rw.side === 'left' ? 'Left' : 'Right', computeLayout(returnWallToUnit(unit, rw))))
    }
    return rows
  }, [unit, layout])

  const electricalRows = useMemo<ElectricalRow[]>(() => {
    const rows: ElectricalRow[] = []
    for (const g of unit.grommets) {
      const isDesk = g.surface === 'desk'
      rows.push({
        wall: isDesk ? 'Desk' : 'Back',
        code: g.code,
        label: g.label,
        spec: `${g.diameterMm} mm Ø`,
        location: isDesk
          ? `${g.xMm > unit.totalWidthMm / 2 ? `${fmt(unit.totalWidthMm - g.xMm)} from R` : `${fmt(g.xMm)} from L`} · ${fmt(g.depthFromBackMm ?? 0)} wall`
          : `X ${fmt(g.xMm)} · FFL ${fmt(unit.totalHeightMm - g.yMm)}`,
        notes: g.notes ?? '—',
      })
    }
    for (const wt of unit.wireTrunks) {
      rows.push({
        wall: 'Back',
        code: 'TRUNK',
        label: wt.label,
        spec: `Ch. Y ${fmt(wt.channelYMm)}`,
        location: `${wt.fromGrommetIds.length} in → 1 out`,
        notes: wt.notes ?? '—',
      })
    }
    for (const l of unit.lighting) {
      rows.push({
        wall: 'Back',
        code: l.kind === 'track-light' ? 'TRACK' : l.kind === 'ceiling-fan' ? 'FAN' : l.kind === 'ceiling-light' ? 'LIGHT' : 'LED',
        label: l.label,
        spec:
          l.kind === 'track-light'
            ? `${l.railMm ?? DEFAULT_TRACK_RAIL_MM} rail · ${l.dropMm ?? DEFAULT_TRACK_DROP_MM} drop`
            : l.kind === 'ceiling-fan' || l.kind === 'ceiling-light'
              ? `Ø${l.widthMm} · ${l.dropMm ?? 0} drop`
              : `${l.widthMm} mm`,
        location:
          l.kind === 'track-light'
            ? `Gap ${l.frontGapMm ?? DEFAULT_TRACK_GAP_MM}`
            : l.kind === 'ceiling-fan' || l.kind === 'ceiling-light'
              ? `${l.backOffsetMm ?? 0} from wall`
              : `FFL ${fmt(unit.totalHeightMm - l.yMm)}${l.backOffsetMm !== undefined ? ` · ${l.backOffsetMm} wall` : ''}`,
        notes: l.notes ?? '—',
      })
    }
    for (const wp of unit.wallPoints) {
      rows.push({
        wall: 'Back',
        code: wp.code,
        label: wp.label,
        spec: `${wp.gangs}G${wp.status ? ` · ${wp.status}` : ''}`,
        location: `X ${fmt(wp.xMm)} · FFL ${fmt(wp.heightFromFloorMm)}`,
        notes: wp.notes ?? '—',
      })
    }
    for (const rw of unit.returnWalls ?? []) {
      const label = rw.side === 'left' ? 'Left' : 'Right'
      for (const l of rw.lighting) {
        rows.push({
          wall: label,
          code: l.kind === 'ceiling-light' ? 'LIGHT' : 'LED',
          label: l.label,
          spec: l.kind === 'ceiling-light' ? `Ø${l.widthMm} · ${l.dropMm ?? 0} drop` : `${l.widthMm} mm`,
          location:
            l.kind === 'ceiling-light'
              ? `${l.backOffsetMm ?? 0} from wall`
              : `FFL ${fmt(unit.totalHeightMm - l.yMm)}${l.backOffsetMm !== undefined ? ` · ${l.backOffsetMm} wall` : ''}`,
          notes: l.notes ?? '—',
        })
      }
      for (const wp of rw.wallPoints) {
        rows.push({
          wall: label,
          code: wp.code,
          label: wp.label,
          spec: `${wp.gangs}G`,
          location: `X ${fmt(wp.xMm)} · FFL ${fmt(wp.heightFromFloorMm)}`,
          notes: wp.notes ?? '—',
        })
      }
    }
    return rows
  }, [unit])

  const hasReturnWalls = Boolean(unit.returnWalls?.length)
  const carpCols = hasReturnWalls ? CARPENTRY_COLUMNS : CARPENTRY_COLUMNS.filter((c) => c.accessorKey !== 'wall')
  const elecCols = hasReturnWalls ? ELECTRICAL_COLUMNS : ELECTRICAL_COLUMNS.filter((c) => c.accessorKey !== 'wall')
  const globalSpec = `${unit.panels.structural} mm structural · ${unit.panels.partition} mm shelf · ${DOOR_HANDLE_STYLE}`

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-end print:hidden">
        <button
          type="button"
          aria-pressed={showNotes}
          onClick={() => setShowNotes((v) => !v)}
          className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
            showNotes
              ? 'border-sky-600 bg-sky-50 text-sky-900'
              : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-100'
          }`}
        >
          {showNotes ? 'Hide detailed notes' : 'Show detailed notes'}
        </button>
      </div>
      {tradeView !== 'electrical' && (
        <DataTable title="Carpentry Schedule" subtitle={globalSpec} data={carpentryRows} columns={carpCols} showNotes={showNotes} />
      )}
      {tradeView !== 'carpentry' && (
        <DataTable title="Electrical & Lighting Schedule" data={electricalRows} columns={elecCols} showNotes={showNotes} />
      )}
    </div>
  )
}
