import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  useReactTable,
} from '@tanstack/react-table'
import { useId, useMemo } from 'react'
import { computeLayout, returnWallToUnit } from '../domain/layout'
import {
  DEFAULT_TRACK_DROP_MM,
  DEFAULT_TRACK_GAP_MM,
  DEFAULT_TRACK_RAIL_MM,
  DOOR_HANDLE_STYLE,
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
  notes: string
}

interface ElectricalRow {
  wall: string
  code: string
  kind: string
  label: string
  spec: string
  location: string
  notes: string
}

const carpCol = createColumnHelper<CarpentryRow>()
const elecCol = createColumnHelper<ElectricalRow>()

const CARPENTRY_COLUMNS = [
  carpCol.accessor('wall', { header: 'Wall' }),
  carpCol.accessor('num', { header: '#' }),
  carpCol.accessor('label', { header: 'Compartment' }),
  carpCol.accessor('zone', { header: 'Zone' }),
  carpCol.accessor('dims', { header: 'Internal W×H×D (mm)' }),
  carpCol.accessor('door', { header: 'Type' }),
  carpCol.accessor('leaves', { header: 'Leaf Width' }),
  carpCol.accessor('notes', { header: 'Notes' }),
]

const ELECTRICAL_COLUMNS = [
  elecCol.accessor('wall', { header: 'Wall' }),
  elecCol.accessor('code', { header: 'Code' }),
  elecCol.accessor('kind', { header: 'Type' }),
  elecCol.accessor('label', { header: 'Description' }),
  elecCol.accessor('spec', { header: 'Spec' }),
  elecCol.accessor('location', { header: 'Position (mm)' }),
  elecCol.accessor('notes', { header: 'Wiring / Slack Notes' }),
]

function fmt(n: number) {
  return Number.isInteger(n) ? String(n) : n.toFixed(1).replace(/\.0$/, '')
}

function DataTable<T>({ data, columns, title }: { data: T[]; columns: any[]; title: string }) {
  const headingId = useId()
  const table = useReactTable({ data, columns, getCoreRowModel: getCoreRowModel() })
  return (
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
      <h3
        id={headingId}
        className="border-b border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold tracking-wide text-slate-700 uppercase"
      >
        {title} ({data.length})
      </h3>
      <div
        tabIndex={0}
        role="region"
        aria-labelledby={headingId}
        className="overflow-x-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-sky-600"
      >
        <table className="w-full text-left text-xs">
          <thead className="sticky top-0 z-10 border-b border-slate-200 bg-slate-50/95 text-slate-600">
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id}>
                {hg.headers.map((h) => (
                  <th key={h.id} scope="col" className="px-3 py-2 font-semibold whitespace-nowrap">
                    {flexRender(h.column.columnDef.header, h.getContext())}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody className="divide-y divide-slate-100">
            {table.getRowModel().rows.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-3 py-4 text-center text-slate-400">
                  No items recorded yet.
                </td>
              </tr>
            ) : (
              table.getRowModel().rows.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50">
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id} className="px-3 py-2 font-mono-num text-slate-700">
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

/**
 * Renders the Carpentry Schedule and Electrical Schedule using TanStack Table,
 * including all Return Walls when present and filtered by active Trade View.
 */
export function Schedules({ unit, layout, tradeView }: SchedulesProps) {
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
          door: cc.compartment.type === 'open-niche' ? cc.compartment.type : `${cc.compartment.type} · ${DOOR_HANDLE_STYLE}`,
          leaves: cc.leafWidthMm !== null ? `${cc.leafCount}× ~${fmt(cc.leafWidthMm)} mm` : '—',
          notes:
            [
              cc.compartment.curveRadiusMm ? `R${cc.compartment.curveRadiusMm} curve` : '',
              cc.compartment.darkGlass ? 'Dark glass' : '',
              cc.compartment.glass ? 'Glass' : '',
              cc.compartment.led ? 'LED' : '',
              cc.compartment.notes ?? '',
            ]
              .filter(Boolean)
              .join(' · ') || '—',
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
        kind: g.purpose === 'power' ? 'Grommet (Power)' : g.purpose === 'open' ? 'Open Cut-Out' : 'Grommet (AV)',
        label: g.label,
        spec: `${g.diameterMm} mm Ø`,
        location: isDesk
          ? `X ${fmt(g.xMm)} · ${fmt(g.depthFromBackMm ?? 0)} from wall`
          : `X ${fmt(g.xMm)} · FFL ${fmt(unit.totalHeightMm - g.yMm)}`,
        notes: g.notes ?? '—',
      })
    }
    for (const wt of unit.wireTrunks) {
      rows.push({
        wall: 'Back',
        code: 'TRUNK',
        kind: 'Wire Trunk',
        label: wt.label,
        spec: `Channel Y ${fmt(wt.channelYMm)}`,
        location: `${wt.fromGrommetIds.length} inputs → 1 output`,
        notes: wt.notes ?? '—',
      })
    }
    for (const l of unit.lighting) {
      rows.push({
        wall: 'Back',
        code: l.kind === 'track-light' ? 'TRACK' : l.kind === 'ceiling-fan' ? 'FAN' : 'LED',
        kind: l.kind === 'track-light' ? 'Track Light' : l.kind === 'ceiling-fan' ? 'Ceiling Fan' : 'LED Strip',
        label: l.label,
        spec:
          l.kind === 'track-light'
            ? `${l.railMm ?? DEFAULT_TRACK_RAIL_MM} mm rail · ${l.dropMm ?? DEFAULT_TRACK_DROP_MM} mm drop`
            : l.kind === 'ceiling-fan'
              ? `Ø${l.widthMm} mm (${Math.round(l.widthMm / 25.4)}") · ${l.dropMm ?? 0} mm drop`
              : `${l.widthMm} mm run`,
        location:
          l.kind === 'track-light'
            ? `Gap ${l.frontGapMm ?? DEFAULT_TRACK_GAP_MM} mm`
            : l.kind === 'ceiling-fan'
              ? `Center ${l.backOffsetMm ?? 0} mm from wall`
              : `FFL ${fmt(unit.totalHeightMm - l.yMm)}${l.backOffsetMm !== undefined ? ` · ${l.backOffsetMm} mm from wall` : ''}`,
        notes: l.notes ?? '—',
      })
    }
    for (const wp of unit.wallPoints) {
      rows.push({
        wall: 'Back',
        code: wp.code,
        kind: `Wall (${wp.kind})`,
        label: wp.label,
        spec: `${wp.gangs}-gang${wp.status ? ` · ${wp.status}` : ''}`,
        location: `X ${fmt(wp.xMm)} · FFL ${fmt(wp.heightFromFloorMm)}`,
        notes: wp.notes ?? '—',
      })
    }
    for (const rw of unit.returnWalls ?? []) {
      const label = rw.side === 'left' ? 'Left' : 'Right'
      for (const l of rw.lighting) {
        rows.push({
          wall: label,
          code: 'LED',
          kind: 'LED Strip',
          label: l.label,
          spec: `${l.widthMm} mm run`,
          location: `FFL ${fmt(unit.totalHeightMm - l.yMm)}${l.backOffsetMm !== undefined ? ` · ${l.backOffsetMm} mm from wall` : ''}`,
          notes: l.notes ?? '—',
        })
      }
      for (const wp of rw.wallPoints) {
        rows.push({
          wall: label,
          code: wp.code,
          kind: `Wall (${wp.kind})`,
          label: wp.label,
          spec: `${wp.gangs}-gang`,
          location: `X ${fmt(wp.xMm)} · FFL ${fmt(wp.heightFromFloorMm)}`,
          notes: wp.notes ?? '—',
        })
      }
    }
    return rows
  }, [unit])

  const hasReturnWalls = Boolean(unit.returnWalls?.length)
  const carpCols = hasReturnWalls ? CARPENTRY_COLUMNS : CARPENTRY_COLUMNS.slice(1)
  const elecCols = hasReturnWalls ? ELECTRICAL_COLUMNS : ELECTRICAL_COLUMNS.slice(1)

  return (
    <div className="space-y-4">
      {tradeView !== 'electrical' && (
        <DataTable title="Carpentry Schedule" data={carpentryRows} columns={carpCols} />
      )}
      {tradeView !== 'carpentry' && (
        <DataTable title="Electrical & Lighting Schedule" data={electricalRows} columns={elecCols} />
      )}
    </div>
  )
}
