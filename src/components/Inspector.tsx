import { useForm } from '@tanstack/react-form'
import { Trash2 } from 'lucide-react'
import { updateUnit } from '../store/unitsStore'
import {
  DEFAULT_TRACK_DROP_MM,
  DEFAULT_TRACK_GAP_MM,
  DEFAULT_TRACK_RAIL_MM,
  TRACK_LIGHT_MIN_CLEAR_MM,
} from '../domain/types'
import type { CompartmentType, SelectionTarget, Unit } from '../domain/types'

interface InspectorProps {
  unit: Unit
  selection: SelectionTarget
  onClearSelection: () => void
}

const INPUT_CLS =
  'w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 shadow-xs focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500 font-mono-num'
const LABEL_CLS = 'block text-xs font-semibold text-slate-600 mb-1'

function parseSizing(val: string): number | 'auto' {
  const trimmed = val.trim().toLowerCase()
  if (trimmed === '' || trimmed === 'auto') return 'auto'
  const n = Number(trimmed)
  return Number.isFinite(n) && n >= 0 ? n : 'auto'
}

function UnitForm({ unit }: { unit: Unit }) {
  const form = useForm({
    defaultValues: {
      name: unit.name,
      roomContext: unit.roomContext ?? '',
      totalWidthMm: unit.totalWidthMm,
      totalHeightMm: unit.totalHeightMm,
      structural: unit.panels.structural,
      partition: unit.panels.partition,
      deck: unit.panels.deck,
      plinth: unit.panels.plinth,
    },
    onSubmit: ({ value }) => {
      updateUnit(unit.id, (u) => ({
        ...u,
        name: value.name,
        roomContext: value.roomContext,
        totalWidthMm: Number(value.totalWidthMm),
        totalHeightMm: Number(value.totalHeightMm),
        panels: {
          structural: Number(value.structural),
          partition: Number(value.partition),
          deck: Number(value.deck),
          plinth: Number(value.plinth),
        },
      }))
    },
  })

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault()
        void form.handleSubmit()
      }}
    >
      <div className="text-xs font-bold tracking-wide text-slate-500 uppercase">Unit Properties</div>
      <form.Field name="name">
        {(f) => (
          <div>
            <label className={LABEL_CLS}>Unit Name</label>
            <input className={INPUT_CLS} value={f.state.value} onChange={(e) => f.handleChange(e.target.value)} />
          </div>
        )}
      </form.Field>
      <form.Field name="roomContext">
        {(f) => (
          <div>
            <label className={LABEL_CLS}>Room Context / Floor Plan Note</label>
            <input className={INPUT_CLS} value={f.state.value} onChange={(e) => f.handleChange(e.target.value)} />
          </div>
        )}
      </form.Field>
      <div className="grid grid-cols-2 gap-2">
        <form.Field name="totalWidthMm">
          {(f) => (
            <div>
              <label className={LABEL_CLS}>Total Width (mm)</label>
              <input type="number" className={INPUT_CLS} value={f.state.value} onChange={(e) => f.handleChange(Number(e.target.value))} />
            </div>
          )}
        </form.Field>
        <form.Field name="totalHeightMm">
          {(f) => (
            <div>
              <label className={LABEL_CLS}>Total Height (mm)</label>
              <input type="number" className={INPUT_CLS} value={f.state.value} onChange={(e) => f.handleChange(Number(e.target.value))} />
            </div>
          )}
        </form.Field>
      </div>
      <div className="pt-1 text-xs font-bold tracking-wide text-slate-500 uppercase">Panel Thickness Profile (mm)</div>
      <div className="grid grid-cols-2 gap-2">
        {(['structural', 'partition', 'deck', 'plinth'] as const).map((k) => (
          <form.Field key={k} name={k}>
            {(f) => (
              <div>
                <label className={LABEL_CLS}>{k[0].toUpperCase() + k.slice(1)}</label>
                <input type="number" className={INPUT_CLS} value={f.state.value} onChange={(e) => f.handleChange(Number(e.target.value))} />
              </div>
            )}
          </form.Field>
        ))}
      </div>
      <button type="submit" className="w-full rounded-md bg-slate-900 px-3 py-1.5 text-sm font-semibold text-white hover:bg-slate-800">
        Apply Unit Changes
      </button>
    </form>
  )
}

function ZoneForm({ unit, zoneId }: { unit: Unit; zoneId: string }) {
  const zone = unit.zones.find((z) => z.id === zoneId)
  const form = useForm({
    defaultValues: {
      name: zone?.name ?? '',
      heightMm: zone ? String(zone.heightMm) : 'auto',
      depthMm: zone?.depthMm ?? 450,
      topPanelThicknessMm: zone?.topPanelThicknessMm ?? 0,
      bottomPanelThicknessMm: zone?.bottomPanelThicknessMm ?? 0,
      wireCavityMm: zone?.wireCavityMm ?? 0,
      showCallout: Boolean(zone?.showCallout),
      calloutTitle: zone?.calloutTitle ?? '',
      calloutDetail: zone?.calloutDetail ?? '',
    },
    onSubmit: ({ value }) => {
      updateUnit(unit.id, (u) => ({
        ...u,
        zones: u.zones.map((z) =>
          z.id === zoneId
            ? {
                ...z,
                name: value.name,
                heightMm: parseSizing(value.heightMm),
                depthMm: Number(value.depthMm),
                topPanelThicknessMm: Number(value.topPanelThicknessMm),
                bottomPanelThicknessMm: Number(value.bottomPanelThicknessMm),
                wireCavityMm: Number(value.wireCavityMm) || undefined,
                showCallout: value.showCallout,
                calloutTitle: value.calloutTitle,
                calloutDetail: value.calloutDetail,
              }
            : z,
        ),
      }))
    },
  })
  if (!zone) return null

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault()
        void form.handleSubmit()
      }}
    >
      <div className="text-xs font-bold tracking-wide text-slate-500 uppercase">Zone Properties</div>
      <form.Field name="name">
        {(f) => (
          <div>
            <label className={LABEL_CLS}>Name</label>
            <input className={INPUT_CLS} value={f.state.value} onChange={(e) => f.handleChange(e.target.value)} />
          </div>
        )}
      </form.Field>
      <div className="grid grid-cols-2 gap-2">
        <form.Field name="heightMm">
          {(f) => (
            <div>
              <label className={LABEL_CLS}>Height (mm / auto)</label>
              <input className={INPUT_CLS} value={f.state.value} onChange={(e) => f.handleChange(e.target.value)} />
            </div>
          )}
        </form.Field>
        <form.Field name="depthMm">
          {(f) => (
            <div>
              <label className={LABEL_CLS}>Depth (mm)</label>
              <input type="number" className={INPUT_CLS} value={f.state.value} onChange={(e) => f.handleChange(Number(e.target.value))} />
            </div>
          )}
        </form.Field>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <form.Field name="topPanelThicknessMm">
          {(f) => (
            <div>
              <label className={LABEL_CLS}>Top (mm)</label>
              <input type="number" className={INPUT_CLS} value={f.state.value} onChange={(e) => f.handleChange(Number(e.target.value))} />
            </div>
          )}
        </form.Field>
        <form.Field name="bottomPanelThicknessMm">
          {(f) => (
            <div>
              <label className={LABEL_CLS}>Bot (mm)</label>
              <input type="number" className={INPUT_CLS} value={f.state.value} onChange={(e) => f.handleChange(Number(e.target.value))} />
            </div>
          )}
        </form.Field>
        <form.Field name="wireCavityMm">
          {(f) => (
            <div>
              <label className={LABEL_CLS}>Cavity</label>
              <input type="number" className={INPUT_CLS} value={f.state.value} onChange={(e) => f.handleChange(Number(e.target.value))} />
            </div>
          )}
        </form.Field>
      </div>
      <form.Field name="showCallout">
        {(f) => (
          <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
            <input type="checkbox" checked={f.state.value} onChange={(e) => f.handleChange(e.target.checked)} />
            Show cross-section callout
          </label>
        )}
      </form.Field>
      <form.Field name="calloutTitle">
        {(f) => (
          <div>
            <label className={LABEL_CLS}>Callout Title</label>
            <input className={INPUT_CLS} value={f.state.value} onChange={(e) => f.handleChange(e.target.value)} />
          </div>
        )}
      </form.Field>
      <form.Field name="calloutDetail">
        {(f) => (
          <div>
            <label className={LABEL_CLS}>Callout Detail</label>
            <input className={INPUT_CLS} value={f.state.value} onChange={(e) => f.handleChange(e.target.value)} />
          </div>
        )}
      </form.Field>
      <button type="submit" className="w-full rounded-md bg-slate-900 px-3 py-1.5 text-sm font-semibold text-white hover:bg-slate-800">
        Apply Zone Changes
      </button>
    </form>
  )
}

function CompartmentForm({ unit, zoneId, bayId, compId }: { unit: Unit; zoneId: string; bayId: string; compId: string }) {
  const zone = unit.zones.find((z) => z.id === zoneId)
  const bay = zone?.bays.find((b) => b.id === bayId)
  const comp = bay?.compartments.find((c) => c.id === compId)

  const form = useForm({
    defaultValues: {
      label: comp?.label ?? '',
      subtitle: comp?.subtitle ?? '',
      type: (comp?.type ?? 'double-hinged') as CompartmentType,
      heightMm: comp ? String(comp.heightMm) : 'auto',
      bayWidthMm: bay ? String(bay.widthMm) : 'auto',
      darkGlass: Boolean(comp?.darkGlass),
      led: Boolean(comp?.led),
      hingeSide: comp?.hingeSide ?? 'right',
      notes: comp?.notes ?? '',
    },
    onSubmit: ({ value }) => {
      updateUnit(unit.id, (u) => ({
        ...u,
        zones: u.zones.map((z) =>
          z.id !== zoneId
            ? z
            : {
                ...z,
                bays: z.bays.map((b) =>
                  b.id !== bayId
                    ? b
                    : {
                        ...b,
                        widthMm: parseSizing(value.bayWidthMm),
                        compartments: b.compartments.map((c) =>
                          c.id !== compId
                            ? c
                            : {
                                ...c,
                                label: value.label,
                                subtitle: value.subtitle || undefined,
                                type: value.type,
                                heightMm: parseSizing(value.heightMm),
                                darkGlass: value.darkGlass,
                                led: value.led,
                                hingeSide: value.hingeSide,
                                notes: value.notes || undefined,
                              },
                        ),
                      },
                ),
              },
        ),
      }))
    },
  })

  if (!comp) return null

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault()
        void form.handleSubmit()
      }}
    >
      <div className="text-xs font-bold tracking-wide text-slate-500 uppercase">
        Compartment {comp.number ? `#${comp.number}` : ''}
      </div>
      <form.Field name="label">
        {(f) => (
          <div>
            <label className={LABEL_CLS}>Label</label>
            <input className={INPUT_CLS} value={f.state.value} onChange={(e) => f.handleChange(e.target.value)} />
          </div>
        )}
      </form.Field>
      <form.Field name="type">
        {(f) => (
          <div>
            <label className={LABEL_CLS}>Door / Opening Type</label>
            <select
              className={INPUT_CLS}
              value={f.state.value}
              onChange={(e) => f.handleChange(e.target.value as CompartmentType)}
            >
              <option value="double-hinged">Double Hinged (L/R)</option>
              <option value="single-hinged">Single Hinged</option>
              <option value="sliding">Sliding (Bypass)</option>
              <option value="drop-down">Drop-Down Flap</option>
              <option value="drawer">Drawer</option>
              <option value="open-niche">Open Display Niche</option>
              <option value="filler">Top/Side Filler</option>
              <option value="cavity">Open Cavity</option>
            </select>
          </div>
        )}
      </form.Field>
      <div className="grid grid-cols-2 gap-2">
        <form.Field name="bayWidthMm">
          {(f) => (
            <div>
              <label className={LABEL_CLS}>Bay W (mm/auto)</label>
              <input className={INPUT_CLS} value={f.state.value} onChange={(e) => f.handleChange(e.target.value)} />
            </div>
          )}
        </form.Field>
        <form.Field name="heightMm">
          {(f) => (
            <div>
              <label className={LABEL_CLS}>Height (mm/auto)</label>
              <input className={INPUT_CLS} value={f.state.value} onChange={(e) => f.handleChange(e.target.value)} />
            </div>
          )}
        </form.Field>
      </div>
      <div className="flex gap-4 text-xs text-slate-700">
        <form.Field name="darkGlass">
          {(f) => (
            <label className="flex items-center gap-1.5">
              <input type="checkbox" checked={f.state.value} onChange={(e) => f.handleChange(e.target.checked)} />
              Dark glass
            </label>
          )}
        </form.Field>
        <form.Field name="led">
          {(f) => (
            <label className="flex items-center gap-1.5">
              <input type="checkbox" checked={f.state.value} onChange={(e) => f.handleChange(e.target.checked)} />
              LED lit
            </label>
          )}
        </form.Field>
      </div>
      <form.Field name="notes">
        {(f) => (
          <div>
            <label className={LABEL_CLS}>Carpenter Notes</label>
            <textarea rows={2} className={INPUT_CLS} value={f.state.value} onChange={(e) => f.handleChange(e.target.value)} />
          </div>
        )}
      </form.Field>
      <button type="submit" className="w-full rounded-md bg-slate-900 px-3 py-1.5 text-sm font-semibold text-white hover:bg-slate-800">
        Apply Compartment
      </button>
    </form>
  )
}

function GrommetForm({ unit, grommetId, onDelete }: { unit: Unit; grommetId: string; onDelete: () => void }) {
  const g = unit.grommets.find((item) => item.id === grommetId)
  const form = useForm({
    defaultValues: {
      code: g?.code ?? '',
      label: g?.label ?? '',
      purpose: (g?.purpose ?? 'av') as 'av' | 'power' | 'open',
      diameterMm: g?.diameterMm ?? 40,
      xMm: g?.xMm ?? 0,
      yMm: g?.yMm ?? 0,
      notes: g?.notes ?? '',
      showCallout: Boolean(g?.showCallout),
      calloutTitle: g?.calloutTitle ?? '',
      calloutDetail: g?.calloutDetail ?? '',
    },
    onSubmit: ({ value }) => {
      updateUnit(unit.id, (u) => ({
        ...u,
        grommets: u.grommets.map((item) =>
          item.id === grommetId
            ? {
                ...item,
                code: value.code,
                label: value.label,
                purpose: value.purpose,
                diameterMm: Number(value.diameterMm),
                xMm: Number(value.xMm),
                yMm: Number(value.yMm),
                notes: value.notes || undefined,
                showCallout: value.showCallout,
                calloutTitle: value.calloutTitle || undefined,
                calloutDetail: value.calloutDetail || undefined,
              }
            : item,
        ),
      }))
    },
  })
  if (!g) return null

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault()
        void form.handleSubmit()
      }}
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold tracking-wide text-sky-700 uppercase">Grommet {g.code}</span>
        <button
          type="button"
          onClick={() => {
            updateUnit(unit.id, (u) => ({ ...u, grommets: u.grommets.filter((item) => item.id !== grommetId) }))
            onDelete()
          }}
          className="text-rose-600 hover:text-rose-800"
          title="Delete grommet"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <form.Field name="code">
          {(f) => (
            <div>
              <label className={LABEL_CLS}>Code</label>
              <input className={INPUT_CLS} value={f.state.value} onChange={(e) => f.handleChange(e.target.value)} />
            </div>
          )}
        </form.Field>
        <form.Field name="purpose">
          {(f) => (
            <div>
              <label className={LABEL_CLS}>Purpose</label>
              <select className={INPUT_CLS} value={f.state.value} onChange={(e) => f.handleChange(e.target.value as 'av' | 'power' | 'open')}>
                <option value="av">AV / Data</option>
                <option value="power">Power (AC)</option>
                <option value="open">Open Cut-Out (No Grommet)</option>
              </select>
            </div>
          )}
        </form.Field>
      </div>
      <form.Field name="label">
        {(f) => (
          <div>
            <label className={LABEL_CLS}>Label</label>
            <input className={INPUT_CLS} value={f.state.value} onChange={(e) => f.handleChange(e.target.value)} />
          </div>
        )}
      </form.Field>
      <div className="grid grid-cols-3 gap-2">
        <form.Field name="diameterMm">
          {(f) => (
            <div>
              <label className={LABEL_CLS}>Ø (mm)</label>
              <input type="number" className={INPUT_CLS} value={f.state.value} onChange={(e) => f.handleChange(Number(e.target.value))} />
            </div>
          )}
        </form.Field>
        <form.Field name="xMm">
          {(f) => (
            <div>
              <label className={LABEL_CLS}>X (mm)</label>
              <input type="number" className={INPUT_CLS} value={f.state.value} onChange={(e) => f.handleChange(Number(e.target.value))} />
            </div>
          )}
        </form.Field>
        <form.Field name="yMm">
          {(f) => (
            <div>
              <label className={LABEL_CLS}>Y (mm)</label>
              <input type="number" className={INPUT_CLS} value={f.state.value} onChange={(e) => f.handleChange(Number(e.target.value))} />
            </div>
          )}
        </form.Field>
      </div>
      <form.Field name="notes">
        {(f) => (
          <div>
            <label className={LABEL_CLS}>Routing / Slack Notes</label>
            <textarea rows={2} className={INPUT_CLS} value={f.state.value} onChange={(e) => f.handleChange(e.target.value)} />
          </div>
        )}
      </form.Field>
      <form.Field name="showCallout">
        {(f) => (
          <label className="flex items-center gap-2 text-xs text-slate-700">
            <input type="checkbox" checked={f.state.value} onChange={(e) => f.handleChange(e.target.checked)} />
            Show cross-section callout
          </label>
        )}
      </form.Field>
      <button type="submit" className="w-full rounded-md bg-sky-700 px-3 py-1.5 text-sm font-semibold text-white hover:bg-sky-800">
        Apply Grommet
      </button>
    </form>
  )
}

function FixtureForm({ unit, fixtureId, onDelete }: { unit: Unit; fixtureId: string; onDelete: () => void }) {
  const fx = unit.fixtures.find((item) => item.id === fixtureId)
  const form = useForm({
    defaultValues: {
      label: fx?.label ?? '',
      subtitle: fx?.subtitle ?? '',
      xMm: fx?.xMm ?? 0,
      yMm: fx?.yMm ?? 0,
      widthMm: fx?.widthMm ?? 0,
      heightMm: fx?.heightMm ?? 0,
      notes: fx?.notes ?? '',
    },
    onSubmit: ({ value }) => {
      updateUnit(unit.id, (u) => ({
        ...u,
        fixtures: u.fixtures.map((item) =>
          item.id === fixtureId
            ? {
                ...item,
                label: value.label,
                subtitle: value.subtitle || undefined,
                xMm: Number(value.xMm),
                yMm: Number(value.yMm),
                widthMm: Number(value.widthMm),
                heightMm: Number(value.heightMm),
                notes: value.notes || undefined,
              }
            : item,
        ),
      }))
    },
  })
  if (!fx) return null

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault()
        void form.handleSubmit()
      }}
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold tracking-wide text-slate-600 uppercase">Fixture</span>
        <button
          type="button"
          onClick={() => {
            updateUnit(unit.id, (u) => ({ ...u, fixtures: u.fixtures.filter((item) => item.id !== fixtureId) }))
            onDelete()
          }}
          className="text-rose-600 hover:text-rose-800"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
      <form.Field name="label">
        {(f) => (
          <div>
            <label className={LABEL_CLS}>Label</label>
            <input className={INPUT_CLS} value={f.state.value} onChange={(e) => f.handleChange(e.target.value)} />
          </div>
        )}
      </form.Field>
      <div className="grid grid-cols-2 gap-2">
        <form.Field name="widthMm">
          {(f) => (
            <div>
              <label className={LABEL_CLS}>Width (mm)</label>
              <input type="number" className={INPUT_CLS} value={f.state.value} onChange={(e) => f.handleChange(Number(e.target.value))} />
            </div>
          )}
        </form.Field>
        <form.Field name="heightMm">
          {(f) => (
            <div>
              <label className={LABEL_CLS}>Height (mm)</label>
              <input type="number" className={INPUT_CLS} value={f.state.value} onChange={(e) => f.handleChange(Number(e.target.value))} />
            </div>
          )}
        </form.Field>
        <form.Field name="xMm">
          {(f) => (
            <div>
              <label className={LABEL_CLS}>X Offset (mm)</label>
              <input type="number" className={INPUT_CLS} value={f.state.value} onChange={(e) => f.handleChange(Number(e.target.value))} />
            </div>
          )}
        </form.Field>
        <form.Field name="yMm">
          {(f) => (
            <div>
              <label className={LABEL_CLS}>Y Offset (mm)</label>
              <input type="number" className={INPUT_CLS} value={f.state.value} onChange={(e) => f.handleChange(Number(e.target.value))} />
            </div>
          )}
        </form.Field>
      </div>
      <form.Field name="notes">
        {(f) => (
          <div>
            <label className={LABEL_CLS}>Notes</label>
            <textarea rows={2} className={INPUT_CLS} value={f.state.value} onChange={(e) => f.handleChange(e.target.value)} />
          </div>
        )}
      </form.Field>
      <button type="submit" className="w-full rounded-md bg-slate-900 px-3 py-1.5 text-sm font-semibold text-white hover:bg-slate-800">
        Apply Fixture
      </button>
    </form>
  )
}

function WallPointForm({ unit, wallPointId, onDelete }: { unit: Unit; wallPointId: string; onDelete: () => void }) {
  const wp = unit.wallPoints.find((item) => item.id === wallPointId)
  const form = useForm({
    defaultValues: {
      code: wp?.code ?? '',
      label: wp?.label ?? '',
      kind: (wp?.kind ?? 'socket') as 'socket' | 'switch' | 'lan',
      gangs: wp?.gangs ?? 1,
      xMm: wp?.xMm ?? 300,
      heightFromFloorMm: wp?.heightFromFloorMm ?? 300,
      notes: wp?.notes ?? '',
    },
    onSubmit: ({ value }) => {
      updateUnit(unit.id, (u) => ({
        ...u,
        wallPoints: u.wallPoints.map((item) =>
          item.id === wallPointId
            ? {
                ...item,
                code: value.code,
                label: value.label,
                kind: value.kind,
                gangs: Number(value.gangs),
                xMm: Number(value.xMm),
                heightFromFloorMm: Number(value.heightFromFloorMm),
                notes: value.notes || undefined,
              }
            : item,
        ),
      }))
    },
  })
  if (!wp) return null

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault()
        void form.handleSubmit()
      }}
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold tracking-wide text-rose-700 uppercase">Wall Point {wp.code}</span>
        <button
          type="button"
          onClick={() => {
            updateUnit(unit.id, (u) => ({ ...u, wallPoints: u.wallPoints.filter((item) => item.id !== wallPointId) }))
            onDelete()
          }}
          className="text-rose-600 hover:text-rose-800"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <form.Field name="code">
          {(f) => (
            <div>
              <label className={LABEL_CLS}>Code</label>
              <input className={INPUT_CLS} value={f.state.value} onChange={(e) => f.handleChange(e.target.value)} />
            </div>
          )}
        </form.Field>
        <form.Field name="kind">
          {(f) => (
            <div>
              <label className={LABEL_CLS}>Type</label>
              <select className={INPUT_CLS} value={f.state.value} onChange={(e) => f.handleChange(e.target.value as 'socket' | 'switch' | 'lan')}>
                <option value="socket">Power Socket</option>
                <option value="switch">Light Switch</option>
                <option value="lan">LAN / Data</option>
              </select>
            </div>
          )}
        </form.Field>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <form.Field name="gangs">
          {(f) => (
            <div>
              <label className={LABEL_CLS}>Gangs</label>
              <input type="number" className={INPUT_CLS} value={f.state.value} onChange={(e) => f.handleChange(Number(e.target.value))} />
            </div>
          )}
        </form.Field>
        <form.Field name="xMm">
          {(f) => (
            <div>
              <label className={LABEL_CLS}>X (mm)</label>
              <input type="number" className={INPUT_CLS} value={f.state.value} onChange={(e) => f.handleChange(Number(e.target.value))} />
            </div>
          )}
        </form.Field>
        <form.Field name="heightFromFloorMm">
          {(f) => (
            <div>
              <label className={LABEL_CLS}>FFL (mm)</label>
              <input type="number" className={INPUT_CLS} value={f.state.value} onChange={(e) => f.handleChange(Number(e.target.value))} />
            </div>
          )}
        </form.Field>
      </div>
      <form.Field name="notes">
        {(f) => (
          <div>
            <label className={LABEL_CLS}>Notes</label>
            <textarea rows={2} className={INPUT_CLS} value={f.state.value} onChange={(e) => f.handleChange(e.target.value)} />
          </div>
        )}
      </form.Field>
      <button type="submit" className="w-full rounded-md bg-rose-700 px-3 py-1.5 text-sm font-semibold text-white hover:bg-rose-800">
        Apply Wall Point
      </button>
    </form>
  )
}

function LightingForm({ unit, lightingId }: { unit: Unit; lightingId: string }) {
  const light = unit.lighting.find((item) => item.id === lightingId)
  const topFillerH = typeof unit.zones[0]?.heightMm === 'number' ? unit.zones[0].heightMm : 90
  const form = useForm({
    defaultValues: {
      label: light?.label ?? '',
      widthMm: light?.widthMm ?? 0,
      frontGapMm: light?.frontGapMm ?? DEFAULT_TRACK_GAP_MM,
      dropMm: light?.dropMm ?? DEFAULT_TRACK_DROP_MM,
      railMm: light?.railMm ?? DEFAULT_TRACK_RAIL_MM,
      notes: light?.notes ?? '',
    },
    onSubmit: ({ value }) => {
      updateUnit(unit.id, (u) => ({
        ...u,
        lighting: u.lighting.map((item) =>
          item.id === lightingId
            ? {
                ...item,
                label: value.label,
                widthMm: Number(value.widthMm),
                frontGapMm: Number(value.frontGapMm),
                dropMm: Number(value.dropMm),
                railMm: Number(value.railMm),
                notes: value.notes || undefined,
              }
            : item,
        ),
      }))
    },
  })
  if (!light) return null
  const isTrack = light.kind === 'track-light'
  const clearMm = topFillerH - (light.dropMm ?? DEFAULT_TRACK_DROP_MM)

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault()
        void form.handleSubmit()
      }}
    >
      <div className="text-xs font-bold tracking-wide text-amber-700 uppercase">
        {isTrack ? 'Magnetic Track Light' : 'LED Light Strip'}
      </div>
      {isTrack && (
        <div
          className={`rounded-md border px-2.5 py-2 text-xs ${
            clearMm < TRACK_LIGHT_MIN_CLEAR_MM
              ? 'border-rose-200 bg-rose-50 text-rose-800'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800'
          }`}
        >
          Door clearance under track: <strong className="font-mono-num">{clearMm} mm</strong> (Top filler {topFillerH} − drop {light.dropMm ?? DEFAULT_TRACK_DROP_MM})
        </div>
      )}
      <form.Field name="label">
        {(f) => (
          <div>
            <label className={LABEL_CLS}>Label</label>
            <input className={INPUT_CLS} value={f.state.value} onChange={(e) => f.handleChange(e.target.value)} />
          </div>
        )}
      </form.Field>
      {isTrack ? (
        <div className="grid grid-cols-3 gap-2">
          <form.Field name="frontGapMm">
            {(f) => (
              <div>
                <label className={LABEL_CLS}>Gap (mm)</label>
                <input type="number" className={INPUT_CLS} value={f.state.value} onChange={(e) => f.handleChange(Number(e.target.value))} />
              </div>
            )}
          </form.Field>
          <form.Field name="dropMm">
            {(f) => (
              <div>
                <label className={LABEL_CLS}>Drop (mm)</label>
                <input type="number" className={INPUT_CLS} value={f.state.value} onChange={(e) => f.handleChange(Number(e.target.value))} />
              </div>
            )}
          </form.Field>
          <form.Field name="railMm">
            {(f) => (
              <div>
                <label className={LABEL_CLS}>Rail (mm)</label>
                <input type="number" className={INPUT_CLS} value={f.state.value} onChange={(e) => f.handleChange(Number(e.target.value))} />
              </div>
            )}
          </form.Field>
        </div>
      ) : (
        <form.Field name="widthMm">
          {(f) => (
            <div>
              <label className={LABEL_CLS}>Run Width (mm)</label>
              <input type="number" className={INPUT_CLS} value={f.state.value} onChange={(e) => f.handleChange(Number(e.target.value))} />
            </div>
          )}
        </form.Field>
      )}
      <form.Field name="notes">
        {(f) => (
          <div>
            <label className={LABEL_CLS}>Notes</label>
            <textarea rows={2} className={INPUT_CLS} value={f.state.value} onChange={(e) => f.handleChange(e.target.value)} />
          </div>
        )}
      </form.Field>
      <button type="submit" className="w-full rounded-md bg-amber-700 px-3 py-1.5 text-sm font-semibold text-white hover:bg-amber-800">
        Apply Lighting
      </button>
    </form>
  )
}

/**
 * Right-hand TanStack Form inspector keyed by the active SelectionTarget.
 */
export function Inspector({ unit, selection, onClearSelection }: InspectorProps) {
  if (!selection || selection.kind === 'unit') {
    return <UnitForm key={`unit-${unit.id}-${unit.updatedAt}`} unit={unit} />
  }
  if (selection.kind === 'zone') {
    return <ZoneForm key={`zone-${selection.id}-${unit.updatedAt}`} unit={unit} zoneId={selection.id} />
  }
  if (selection.kind === 'compartment') {
    return (
      <CompartmentForm
        key={`comp-${selection.id}-${unit.updatedAt}`}
        unit={unit}
        zoneId={selection.zoneId}
        bayId={selection.bayId}
        compId={selection.id}
      />
    )
  }
  if (selection.kind === 'grommet') {
    return <GrommetForm key={`g-${selection.id}-${unit.updatedAt}`} unit={unit} grommetId={selection.id} onDelete={onClearSelection} />
  }
  if (selection.kind === 'fixture') {
    return <FixtureForm key={`fx-${selection.id}-${unit.updatedAt}`} unit={unit} fixtureId={selection.id} onDelete={onClearSelection} />
  }
  if (selection.kind === 'lighting') {
    return <LightingForm key={`light-${selection.id}-${unit.updatedAt}`} unit={unit} lightingId={selection.id} />
  }
  if (selection.kind === 'wallPoint') {
    return <WallPointForm key={`wp-${selection.id}-${unit.updatedAt}`} unit={unit} wallPointId={selection.id} onDelete={onClearSelection} />
  }
  return <UnitForm key={`unit-fallback-${unit.id}`} unit={unit} />
}
