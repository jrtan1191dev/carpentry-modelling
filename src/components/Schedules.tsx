import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  useReactTable,
} from '@tanstack/react-table'
import { useMemo } from 'react'
import type { ComputedLayout, TradeView, Unit } from '../domain/types'

interface SchedulesProps {
  unit: Unit
  layout: ComputedLayout
  tradeView: TradeView
}

interface CarpentryRow {
  num: string
  label: string
  zone: string
  dims: string
  door: string
  leaves: string
  notes: string
}

interface ElectricalRow {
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
  carpCol.accessor('num', { header: '#' }),
  carpCol.accessor('label', { header: 'Compartment' }),
  carpCol.accessor('zone', { header: 'Zone' }),
  carpCol.accessor('dims', { header: 'Internal W×H×D (mm)' }),
  carpCol.accessor('door', { header: 'Type' }),
  carpCol.accessor('leaves', { header: 'Leaf Width' }),
  carpCol.accessor('notes', { header: 'Notes' }),
]

const ELECTRICAL_COLUMNS = [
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
  const table = useReactTable({ data, columns, getCoreRowModel: getCoreRowModel() })
  return (
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
      <div className="border-b border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold tracking-wide text-slate-700 uppercase">
        {title} ({data.length})
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50/70 text-slate-600">
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id}>
                {hg.headers.map((h) => (
                  <th key={h.id} className="px-3 py-2 font-semibold whitespace-nowrap">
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
 * automatically filtered to match the active Trade View.
 */
export function Schedules({ unit, layout, tradeView }: SchedulesProps) {
  const carpentryRows = useMemo<CarpentryRow[]>(
    () =>
      layout.compartments
        .filter((cc) => cc.compartment.type !== 'filler' && cc.compartment.type !== 'cavity')
        .map((cc) => ({
          num: String(cc.number),
          label: cc.compartment.label,
          zone: cc.zoneName,
          dims: `${fmt(cc.w)} × ${fmt(cc.h)} × ${fmt(cc.depthMm)}`,
          door: cc.compartment.type,
          leaves:
            cc.leafWidthMm !== null ? `${cc.leafCount}× ~${fmt(cc.leafWidthMm)} mm` : '—',
          notes: [
            cc.compartment.darkGlass ? 'Dark glass' : '',
            cc.compartment.glass ? 'Glass' : '',
            cc.compartment.led ? 'LED' : '',
            cc.compartment.notes ?? '',
          ]
            .filter(Boolean)
            .join(' · ') || '—',
        })),
    [layout.compartments],
  )

  const electricalRows = useMemo<ElectricalRow[]>(() => {
    const rows: ElectricalRow[] = []
    for (const g of unit.grommets) {
      rows.push({
        code: g.code,
        kind: g.purpose === 'power' ? 'Grommet (Power)' : g.purpose === 'open' ? 'Open Cut-Out' : 'Grommet (AV)',
        label: g.label,
        spec: `${g.diameterMm} mm Ø`,
        location: `X ${fmt(g.xMm)} · FFL ${fmt(unit.totalHeightMm - g.yMm)}`,
        notes: g.notes ?? '—',
      })
    }
    for (const wt of unit.wireTrunks) {
      rows.push({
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
        code: l.kind === 'track-light' ? 'TRACK' : 'LED',
        kind: l.kind === 'track-light' ? 'Track Light' : 'LED Strip',
        label: l.label,
        spec: l.kind === 'track-light' ? `${l.railMm ?? 6} mm rail · ${l.dropMm ?? 50} mm drop` : `${l.widthMm} mm run`,
        location: l.kind === 'track-light' ? `Gap ${l.frontGapMm ?? 200} mm` : `FFL ${fmt(unit.totalHeightMm - l.yMm)}`,
        notes: l.notes ?? '—',
      })
    }
    for (const wp of unit.wallPoints) {
      rows.push({
        code: wp.code,
        kind: `Wall (${wp.kind}${wp.status ? ` · ${wp.status}` : ''})`,
        label: wp.label,
        spec: `${wp.gangs}-gang`,
        location: `X ${fmt(wp.xMm)} · FFL ${fmt(wp.heightFromFloorMm)}`,
        notes: wp.notes ?? '—',
      })
    }
    return rows
  }, [unit])

  return (
    <div className="space-y-4">
      {tradeView !== 'electrical' && (
        <DataTable title="Carpentry Schedule" data={carpentryRows} columns={CARPENTRY_COLUMNS} />
      )}
      {tradeView !== 'carpentry' && (
        <DataTable title="Electrical & Lighting Schedule" data={electricalRows} columns={ELECTRICAL_COLUMNS} />
      )}
    </div>
  )
}
