import { Cable, CircleDot, Lightbulb, PlugZap, Tv } from 'lucide-react'
import { updateUnit } from '../store/unitsStore'
import type { ComputedLayout, SelectionTarget, Unit } from '../domain/types'

interface OutlineTreeProps {
  unit: Unit
  layout: ComputedLayout
  selection: SelectionTarget
  onSelect: (target: SelectionTarget) => void
}

function activeCls(match: boolean) {
  return match
    ? 'bg-sky-50 text-sky-900 font-semibold border-sky-200'
    : 'text-slate-700 hover:bg-slate-100 border-transparent'
}

/**
 * Compact left-sidebar outline for jumping to any element and adding
 * electrical points (grommets or wall points).
 */
export function OutlineTree({ unit, layout, selection, onSelect }: OutlineTreeProps) {
  function addGrommet() {
    const id = `g-${Date.now()}`
    const code = `G${unit.grommets.length + 1}`
    updateUnit(unit.id, (u) => ({
      ...u,
      grommets: [
        ...u.grommets,
        {
          id,
          code,
          label: 'NEW GROMMET',
          purpose: 'av',
          diameterMm: 40,
          xMm: Math.round(u.totalWidthMm / 2),
          yMm: Math.round(u.totalHeightMm / 2),
        },
      ],
    }))
    onSelect({ kind: 'grommet', id })
  }

  function addWallPoint() {
    const id = `wp-${Date.now()}`
    const code = `PP${unit.wallPoints.length + 1}`
    updateUnit(unit.id, (u) => ({
      ...u,
      wallPoints: [
        ...u.wallPoints,
        {
          id,
          code,
          label: 'Power Socket',
          kind: 'socket',
          gangs: 2,
          xMm: 400,
          heightFromFloorMm: 350,
          notes: 'Inside console cabinet',
        },
      ],
    }))
    onSelect({ kind: 'wallPoint', id })
  }

  return (
    <div className="space-y-4 text-xs">
      <button
        type="button"
        onClick={() => onSelect({ kind: 'unit' })}
        className={`w-full rounded-md border px-2.5 py-2 text-left ${activeCls(selection?.kind === 'unit')}`}
      >
        <div className="font-bold text-slate-900">{unit.name}</div>
        <div className="font-mono-num text-[11px] text-slate-500">
          {unit.totalWidthMm} × {unit.totalHeightMm} mm · {layout.maxDepthMm} D
        </div>
      </button>

      <div>
        <div className="mb-1 px-1 text-[11px] font-bold tracking-wide text-slate-500 uppercase">Zones</div>
        <div className="space-y-1">
          {layout.zones.map((cz) => (
            <button
              key={cz.zone.id}
              type="button"
              onClick={() => onSelect({ kind: 'zone', id: cz.zone.id })}
              className={`flex w-full items-center justify-between rounded-md border px-2 py-1.5 text-left ${activeCls(
                selection?.kind === 'zone' && selection.id === cz.zone.id,
              )}`}
            >
              <span className="truncate">{cz.zone.name}</span>
              <span className="font-mono-num text-[11px] text-slate-500">{Math.round(cz.h)}</span>
            </button>
          ))}
        </div>
      </div>

      <div>
        <div className="mb-1 px-1 text-[11px] font-bold tracking-wide text-slate-500 uppercase">Fixtures</div>
        <div className="space-y-1">
          {unit.fixtures.map((fx) => (
            <button
              key={fx.id}
              type="button"
              onClick={() => onSelect({ kind: 'fixture', id: fx.id })}
              className={`flex w-full items-center gap-1.5 rounded-md border px-2 py-1.5 text-left ${activeCls(
                selection?.kind === 'fixture' && selection.id === fx.id,
              )}`}
            >
              <Tv className="h-3.5 w-3.5 shrink-0 text-slate-500" />
              <span className="truncate">{fx.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div>
        <div className="mb-1 flex items-center justify-between px-1">
          <span className="text-[11px] font-bold tracking-wide text-slate-500 uppercase">Grommets</span>
          <button type="button" onClick={addGrommet} className="font-semibold text-sky-700 hover:underline">
            + Add
          </button>
        </div>
        <div className="space-y-1">
          {unit.grommets.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => onSelect({ kind: 'grommet', id: g.id })}
              className={`flex w-full items-center gap-1.5 rounded-md border px-2 py-1.5 text-left ${activeCls(
                selection?.kind === 'grommet' && selection.id === g.id,
              )}`}
            >
              <CircleDot className={`h-3.5 w-3.5 shrink-0 ${g.purpose === 'power' ? 'text-amber-600' : 'text-sky-600'}`} />
              <span className="truncate">
                {g.code} · {g.label}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div>
        <div className="mb-1 flex items-center justify-between px-1">
          <span className="text-[11px] font-bold tracking-wide text-slate-500 uppercase">Wall Points</span>
          <button type="button" onClick={addWallPoint} className="font-semibold text-rose-700 hover:underline">
            + Add
          </button>
        </div>
        {unit.wallPoints.length === 0 ? (
          <div className="px-2 py-1 text-[11px] text-slate-400">No sockets/switches yet.</div>
        ) : (
          <div className="space-y-1">
            {unit.wallPoints.map((wp) => (
              <button
                key={wp.id}
                type="button"
                onClick={() => onSelect({ kind: 'wallPoint', id: wp.id })}
                className={`flex w-full items-center gap-1.5 rounded-md border px-2 py-1.5 text-left ${activeCls(
                  selection?.kind === 'wallPoint' && selection.id === wp.id,
                )}`}
              >
                <PlugZap className="h-3.5 w-3.5 shrink-0 text-rose-600" />
                <span className="truncate">
                  {wp.code} · {wp.heightFromFloorMm} FFL
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div>
        <div className="mb-1 px-1 text-[11px] font-bold tracking-wide text-slate-500 uppercase">Lighting & Trunks</div>
        <div className="space-y-1">
          {unit.lighting.map((l) => (
            <button
              key={l.id}
              type="button"
              onClick={() => onSelect({ kind: 'lighting', id: l.id })}
              className="flex w-full items-center gap-1.5 rounded-md px-2 py-1.5 text-left text-slate-700 hover:bg-slate-100"
            >
              <Lightbulb className="h-3.5 w-3.5 shrink-0 text-amber-500" />
              <span className="truncate">{l.label}</span>
            </button>
          ))}
          {unit.wireTrunks.map((wt) => (
            <button
              key={wt.id}
              type="button"
              onClick={() => onSelect({ kind: 'wireTrunk', id: wt.id })}
              className="flex w-full items-center gap-1.5 rounded-md px-2 py-1.5 text-left text-slate-700 hover:bg-slate-100"
            >
              <Cable className="h-3.5 w-3.5 shrink-0 text-sky-600" />
              <span className="truncate">{wt.label}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
