import { useStore } from '@tanstack/react-store'
import { Link, useParams } from '@tanstack/react-router'
import {
  AlertTriangle,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Download,
  FileJson,
  Printer,
  Redo2,
  Ruler,
  Tag,
  Undo2,
} from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { DiagramSvg } from '../components/DiagramSvg'
import { Inspector } from '../components/Inspector'
import { OutlineTree } from '../components/OutlineTree'
import { Schedules } from '../components/Schedules'
import { exportSvgElement, exportUnitJson } from '../domain/export'
import { computeLayout } from '../domain/layout'
import type { TradeView } from '../domain/types'
import {
  redo,
  setSelection,
  setTradeView,
  toggleCallouts,
  toggleDimensions,
  undo,
  unitsStore,
  updateUnit,
} from '../store/unitsStore'

const TRADE_TABS: { value: TradeView; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'carpentry', label: 'Carpentry' },
  { value: 'electrical', label: 'Electrical' },
]

export function UnitEditorPage() {
  const { unitId } = useParams({ strict: false }) as { unitId: string }
  const units = useStore(unitsStore, (s) => s.units)
  const tradeView = useStore(unitsStore, (s) => s.tradeView)
  const showDimensions = useStore(unitsStore, (s) => s.showDimensions)
  const showCallouts = useStore(unitsStore, (s) => s.showCallouts)
  const selection = useStore(unitsStore, (s) => s.selection)
  const canUndo = useStore(unitsStore, (s) => s.past.length > 0)
  const canRedo = useStore(unitsStore, (s) => s.future.length > 0)

  const [scheduleOpen, setScheduleOpen] = useState(false)
  const svgRef = useRef<SVGSVGElement | null>(null)

  const unit = units.find((u) => u.id === unitId)
  const layout = useMemo(() => (unit ? computeLayout(unit) : null), [unit])

  if (!unit || !layout) {
    return (
      <div className="mx-auto max-w-xl p-10 text-center">
        <p className="text-slate-600">Unit not found.</p>
        <Link to="/" className="mt-4 inline-block text-sm font-semibold text-sky-700 hover:underline">
          ← Back to units
        </Link>
      </div>
    )
  }

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-slate-100">
      {/* Top Toolbar */}
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2">
        <div className="flex items-center gap-3">
          <Link
            to="/"
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Units
          </Link>
          <div className="h-4 w-px bg-slate-200" />
          <div>
            <div className="text-sm font-bold text-slate-900">{unit.name}</div>
            <div className="font-mono-num text-[11px] text-slate-500">
              {unit.totalWidthMm} × {unit.totalHeightMm} mm · {layout.maxDepthMm} mm max depth
            </div>
          </div>
        </div>

        {/* Trade View segmented toggle */}
        <div className="flex items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5">
          {TRADE_TABS.map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => setTradeView(tab.value)}
              className={`rounded-md px-3 py-1 text-xs font-semibold transition ${
                tradeView === tab.value
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={toggleDimensions}
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-medium ${
              showDimensions ? 'border-emerald-300 bg-emerald-50 text-emerald-800' : 'border-slate-200 bg-white text-slate-600'
            }`}
            title="Toggle dimension chains"
          >
            <Ruler className="h-3.5 w-3.5" /> Dims
          </button>
          <button
            type="button"
            onClick={toggleCallouts}
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-medium ${
              showCallouts ? 'border-sky-300 bg-sky-50 text-sky-800' : 'border-slate-200 bg-white text-slate-600'
            }`}
            title="Toggle cross-section callouts"
          >
            <Tag className="h-3.5 w-3.5" /> Callouts
          </button>
          <button
            type="button"
            disabled={!canUndo}
            onClick={undo}
            className="rounded-md border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50 disabled:opacity-35"
            title="Undo"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            disabled={!canRedo}
            onClick={redo}
            className="rounded-md border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50 disabled:opacity-35"
            title="Redo"
          >
            <Redo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => exportUnitJson(unit)}
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            title="Export JSON"
          >
            <FileJson className="h-3.5 w-3.5" /> JSON
          </button>
          <button
            type="button"
            onClick={() => exportSvgElement(svgRef.current, unit.name)}
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            title="Export SVG"
          >
            <Download className="h-3.5 w-3.5" /> SVG
          </button>
          <Link
            to="/unit/$unitId/print"
            params={{ unitId: unit.id }}
            className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <Printer className="h-3.5 w-3.5" /> Print
          </Link>
        </div>
      </header>

      {/* Non-blocking validation banner */}
      {layout.issues.length > 0 && (
        <div className="flex items-center gap-2 border-b border-amber-200 bg-amber-50 px-4 py-1.5 text-xs text-amber-900">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
          <span className="truncate font-medium">
            {layout.issues.length} warning{layout.issues.length > 1 ? 's' : ''}: {layout.issues.map((i) => i.message).join(' · ')}
          </span>
        </div>
      )}

      {/* Main 3-column workspace */}
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Left Outline */}
        <aside className="hidden w-56 shrink-0 overflow-y-auto border-r border-slate-200 bg-white p-3 lg:block">
          <OutlineTree unit={unit} layout={layout} selection={selection} onSelect={setSelection} />
        </aside>

        {/* Center Canvas + Collapsible Schedule Drawer */}
        <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <div className="flex-1 overflow-auto p-4">
            <div className="mx-auto max-w-[1600px] rounded-xl border border-slate-200 bg-white p-2 shadow-xs">
              <DiagramSvg
                unit={unit}
                layout={layout}
                tradeView={tradeView}
                showDimensions={showDimensions}
                showCallouts={showCallouts}
                selection={selection}
                svgRef={svgRef}
                onSelect={setSelection}
                onMoveFixture={(id, xMm, yMm) =>
                  updateUnit(
                    unit.id,
                    (u) => ({
                      ...u,
                      fixtures: u.fixtures.map((f) => (f.id === id ? { ...f, xMm, yMm } : f)),
                    }),
                    false,
                  )
                }
                onMoveGrommet={(id, xMm, yMm) =>
                  updateUnit(
                    unit.id,
                    (u) => ({
                      ...u,
                      grommets: u.grommets.map((g) => (g.id === id ? { ...g, xMm, yMm } : g)),
                    }),
                    false,
                  )
                }
                onMoveWallPoint={(id, xMm, heightFromFloorMm) =>
                  updateUnit(
                    unit.id,
                    (u) => ({
                      ...u,
                      wallPoints: u.wallPoints.map((w) =>
                        w.id === id ? { ...w, xMm, heightFromFloorMm } : w,
                      ),
                    }),
                    false,
                  )
                }
              />
            </div>
          </div>

          {/* Collapsible bottom schedules */}
          <div className="border-t border-slate-200 bg-slate-50">
            <button
              type="button"
              onClick={() => setScheduleOpen((v) => !v)}
              className="flex w-full items-center justify-between px-4 py-2 text-xs font-bold tracking-wide text-slate-700 uppercase hover:bg-slate-100"
            >
              <span>Schedules ({tradeView === 'all' ? 'Carpentry + Electrical' : tradeView})</span>
              {scheduleOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
            </button>
            {scheduleOpen && (
              <div className="max-h-64 overflow-y-auto px-4 pb-4">
                <Schedules unit={unit} layout={layout} tradeView={tradeView} />
              </div>
            )}
          </div>
        </main>

        {/* Right Inspector */}
        <aside className="w-72 shrink-0 overflow-y-auto border-l border-slate-200 bg-white p-4">
          <Inspector unit={unit} selection={selection} onClearSelection={() => setSelection({ kind: 'unit' })} />
        </aside>
      </div>
    </div>
  )
}
