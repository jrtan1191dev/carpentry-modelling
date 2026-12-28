import { useStore } from '@tanstack/react-store'
import { Link, useNavigate } from '@tanstack/react-router'
import { Copy, Download, FilePlus2, Printer, RotateCcw, Trash2, Upload } from 'lucide-react'
import { useRef } from 'react'
import { ThemeToggle } from '../components/ThemeToggle'
import { exportAllUnitsJson, parseUnitsJson } from '../domain/export'
import { computeLayout } from '../domain/layout'
import { addUnit, deleteUnit, duplicateUnit, resetToSeed, unitsStore } from '../store/unitsStore'

export function UnitListPage() {
  const units = useStore(unitsStore, (s) => s.units)
  const navigate = useNavigate()
  const fileRef = useRef<HTMLInputElement | null>(null)

  function handleImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    file.text().then((text) => {
      try {
        const imported = parseUnitsJson(text).map((u) => addUnit(u))
        if (imported.length === 1) {
          void navigate({ to: '/unit/$unitId', params: { unitId: imported[0].id } })
        }
      } catch (err) {
        alert(err instanceof Error ? err.message : 'Failed to import JSON.')
      }
    })
    e.target.value = ''
  }

  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Carpentry Modelling Studio</h1>
          <p className="mt-1 text-sm text-slate-600">
            Parametric 2D elevation, aligned side cross-section, and electrical specs for your carpenter and electrician.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ThemeToggle />
          <input ref={fileRef} type="file" accept="application/json" className="hidden" onChange={handleImport} />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Upload className="h-3.5 w-3.5" /> Import JSON
          </button>
          <button
            type="button"
            onClick={() => {
              try {
                exportAllUnitsJson(units)
              } catch (err) {
                alert(err instanceof Error ? err.message : 'Failed to export JSON.')
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" /> Export All JSON
          </button>
          <button
            type="button"
            onClick={() => {
              if (confirm('Reset units to the default TV Wall Unit example?')) resetToSeed()
            }}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset Seed
          </button>
          <Link
            to="/print"
            className="inline-flex items-center gap-1.5 rounded-md bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
          >
            <Printer className="h-3.5 w-3.5" /> Generate All PDF
          </Link>
          <button
            type="button"
            onClick={() => {
              const created = addUnit()
              void navigate({ to: '/unit/$unitId', params: { unitId: created.id } })
            }}
            className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <FilePlus2 className="h-3.5 w-3.5" /> New Blank Unit
          </button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {units.map((unit) => {
          const layout = computeLayout(unit)
          const cabCount = layout.compartments.filter((c) => c.number > 0).length
          return (
            <div
              key={unit.id}
              className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-slate-300"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <Link
                    to="/unit/$unitId"
                    params={{ unitId: unit.id }}
                    className="text-lg font-bold text-slate-900 hover:text-sky-700"
                  >
                    {unit.name}
                  </Link>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-mono-num text-[11px] font-bold text-emerald-700">
                    {unit.totalWidthMm} × {unit.totalHeightMm} mm
                  </span>
                </div>
                {unit.roomContext && <p className="mt-1 text-xs text-slate-500">{unit.roomContext}</p>}
                <div className="mt-3 flex flex-wrap gap-2 text-[11px] font-medium text-slate-600">
                  <span className="rounded bg-slate-100 px-2 py-0.5">{unit.zones.length} zones</span>
                  <span className="rounded bg-slate-100 px-2 py-0.5">{cabCount} compartments</span>
                  <span className="rounded bg-sky-50 px-2 py-0.5 text-sky-700">{unit.grommets.length} grommets</span>
                  <span className="rounded bg-amber-50 px-2 py-0.5 text-amber-800">{unit.lighting.length} lights</span>
                  {layout.issues.length > 0 && (
                    <span className="rounded bg-rose-50 px-2 py-0.5 text-rose-700">{layout.issues.length} warnings</span>
                  )}
                </div>
              </div>
              <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3">
                <div className="flex gap-2">
                  <Link
                    to="/unit/$unitId"
                    params={{ unitId: unit.id }}
                    className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    Open Editor
                  </Link>
                  <Link
                    to="/unit/$unitId/print"
                    params={{ unitId: unit.id }}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Printer className="h-3.5 w-3.5" /> Sheet
                  </Link>
                </div>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => duplicateUnit(unit.id)}
                    className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                    title="Duplicate unit"
                    aria-label={`Duplicate ${unit.name}`}
                  >
                    <Copy className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (confirm(`Delete "${unit.name}"?`)) deleteUnit(unit.id)
                    }}
                    className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-700"
                    title="Delete unit"
                    aria-label={`Delete ${unit.name}`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </main>
  )
}
