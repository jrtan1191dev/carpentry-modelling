import { useStore } from '@tanstack/react-store'
import { Link, useParams } from '@tanstack/react-router'
import {
  AlertTriangle,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Download,
  FileJson,
  List,
  Printer,
  Redo2,
  Ruler,
  SlidersHorizontal,
  Tag,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { DiagramSvg } from '../components/DiagramSvg'
import { Inspector } from '../components/Inspector'
import { OutlineTree } from '../components/OutlineTree'
import { PlanViewSvg } from '../components/PlanViewSvg'
import { ThemeToggle } from '../components/ThemeToggle'
import { Schedules } from '../components/Schedules'
import { exportSvgElement, exportUnitJson } from '../domain/export'
import { computeLayout, returnWallToUnit } from '../domain/layout'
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
  const [mobilePanel, setMobilePanel] = useState<'none' | 'outline' | 'inspector'>('none')
  const [activeView, setActiveView] = useState<'back' | 'plan' | string>('back')
  const [zoom, setZoom] = useState(1)
  const svgRef = useRef<SVGSVGElement | null>(null)

  const unit = units.find((u) => u.id === unitId)
  const layout = useMemo(() => (unit ? computeLayout(unit) : null), [unit])
  const activeReturnWall = unit?.returnWalls?.find((rw) => rw.id === activeView)
  const wallUnit = useMemo(
    () => (unit && activeReturnWall ? returnWallToUnit(unit, activeReturnWall) : null),
    [unit, activeReturnWall],
  )
  const wallLayout = useMemo(() => (wallUnit ? computeLayout(wallUnit) : null), [wallUnit])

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
    <div className="flex h-dvh flex-col overflow-hidden bg-slate-100">
      {/* Compact single-row responsive toolbar */}
      <header className="flex items-center justify-between gap-2 border-b border-slate-200 bg-white px-2 py-1.5 sm:px-4 sm:py-2">
        <div className="flex min-w-0 shrink-0 items-center gap-1.5 sm:gap-3">
          <Link
            to="/"
            className="inline-flex items-center gap-1 rounded-md p-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900 sm:px-2 sm:py-1"
            title="Units"
            aria-label="Back to units"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Units</span>
          </Link>
          <div className="hidden h-4 w-px bg-slate-200 sm:block" />
          <div className="min-w-0">
            <div className="truncate text-xs font-bold text-slate-900 sm:text-sm">{unit.name}</div>
            <div className="hidden font-mono-num text-[11px] text-slate-500 sm:block">
              {unit.totalWidthMm} × {unit.totalHeightMm} mm · {layout.maxDepthMm} mm max depth
            </div>
          </div>
        </div>

        {/* Scrollable compact action strip on mobile */}
        <div className="scroll-fade-x flex min-w-0 items-center gap-1 overflow-x-auto sm:gap-1.5">
          {/* Trade View toggle */}
          <div className="flex shrink-0 items-center rounded-md border border-slate-200 bg-slate-100 p-0.5">
            {TRADE_TABS.map((tab) => (
              <button
                key={tab.value}
                type="button"
                aria-pressed={tradeView === tab.value}
                onClick={() => setTradeView(tab.value)}
                className={`rounded px-2 py-0.5 text-[11px] font-semibold transition sm:px-2.5 sm:py-1 sm:text-xs ${
                  tradeView === tab.value
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            aria-pressed={showDimensions}
            aria-label="Toggle dimension chains"
            onClick={toggleDimensions}
            className={`inline-flex shrink-0 items-center gap-1 rounded-md border p-1.5 text-[11px] font-medium sm:px-2 sm:py-1 sm:text-xs ${
              showDimensions ? 'border-emerald-300 bg-emerald-50 text-emerald-800' : 'border-slate-200 bg-white text-slate-600'
            }`}
            title="Toggle dimension chains"
          >
            <Ruler className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Dims</span>
          </button>
          <button
            type="button"
            aria-pressed={showCallouts}
            aria-label="Toggle cross-section callouts"
            onClick={toggleCallouts}
            className={`inline-flex shrink-0 items-center gap-1 rounded-md border p-1.5 text-[11px] font-medium sm:px-2 sm:py-1 sm:text-xs ${
              showCallouts ? 'border-sky-300 bg-sky-50 text-sky-800' : 'border-slate-200 bg-white text-slate-600'
            }`}
            title="Toggle cross-section callouts"
          >
            <Tag className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Callouts</span>
          </button>

          {/* Zoom controls */}
          <div className="flex shrink-0 items-center rounded-md border border-slate-200 bg-white">
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(1, Number((z - 0.5).toFixed(1))))}
              className="p-1.5 text-slate-600 hover:bg-slate-50"
              title="Zoom out"
              aria-label="Zoom out"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="px-1 font-mono-num text-[10px] font-semibold text-slate-600 sm:text-[11px]">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(3, Number((z + 0.5).toFixed(1))))}
              className="p-1.5 text-slate-600 hover:bg-slate-50"
              title="Zoom in"
              aria-label="Zoom in"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            disabled={!canUndo}
            onClick={undo}
            className="hidden shrink-0 rounded-md border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50 disabled:opacity-35 sm:inline-flex"
            title="Undo"
            aria-label="Undo"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            disabled={!canRedo}
            onClick={redo}
            className="hidden shrink-0 rounded-md border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50 disabled:opacity-35 sm:inline-flex"
            title="Redo"
            aria-label="Redo"
          >
            <Redo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => exportUnitJson(unit)}
            className="hidden shrink-0 items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:inline-flex"
            title="Export JSON"
            aria-label="Export JSON"
          >
            <FileJson className="h-3.5 w-3.5" />
            <span className="hidden md:inline">JSON</span>
          </button>
          <button
            type="button"
            onClick={() => exportSvgElement(svgRef.current, unit.name)}
            className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-200 bg-white p-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:px-2 sm:py-1"
            title="Export SVG"
            aria-label="Export SVG"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden md:inline">SVG</span>
          </button>
          <ThemeToggle />
          <Link
            to="/unit/$unitId/print"
            params={{ unitId: unit.id }}
            className="inline-flex shrink-0 items-center gap-1 rounded-md bg-slate-900 p-1.5 text-xs font-semibold text-white hover:bg-slate-800 sm:px-2.5 sm:py-1"
            title="Print Spec Sheet"
            aria-label="Print spec sheet"
          >
            <Printer className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Print</span>
          </Link>

          {/* Mobile drawer toggles */}
          <button
            type="button"
            aria-pressed={mobilePanel === 'outline'}
            aria-label="Toggle outline panel"
            onClick={() => setMobilePanel((p) => (p === 'outline' ? 'none' : 'outline'))}
            className={`inline-flex shrink-0 items-center rounded-md border p-1.5 lg:hidden ${
              mobilePanel === 'outline' ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white text-slate-700'
            }`}
            title="Outline"
          >
            <List className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            aria-pressed={mobilePanel === 'inspector'}
            aria-label="Toggle properties panel"
            onClick={() => setMobilePanel((p) => (p === 'inspector' ? 'none' : 'inspector'))}
            className={`inline-flex shrink-0 items-center rounded-md border p-1.5 lg:hidden ${
              mobilePanel === 'inspector' ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white text-slate-700'
            }`}
            title="Properties"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>

      {/* Non-blocking validation banner */}
      {layout.issues.length > 0 && (
        <div className="flex items-center gap-2 border-b border-amber-200 bg-amber-50 px-3 py-1 text-[11px] text-amber-900 sm:px-4 sm:py-1.5 sm:text-xs">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
          <span className="truncate font-medium">
            {layout.issues.length} warning{layout.issues.length > 1 ? 's' : ''}: {layout.issues.map((i) => i.message).join(' · ')}
          </span>
        </div>
      )}

      {/* Main workspace (full-width canvas on mobile, 3-column on desktop) */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {/* Desktop Left Outline */}
        <aside className="hidden w-56 shrink-0 overflow-y-auto border-r border-slate-200 bg-white p-3 lg:block">
          <OutlineTree unit={unit} layout={layout} selection={selection} onSelect={setSelection} />
        </aside>

        {/* Center Canvas + Collapsible Schedule Drawer */}
        <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
          {unit.returnWalls && unit.returnWalls.length > 0 && (
            <div className="scroll-fade-x flex items-center gap-1 overflow-x-auto border-b border-slate-200 bg-white px-2 py-1.5 sm:px-4">
              <button
                type="button"
                onClick={() => setActiveView('back')}
                className={`shrink-0 rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                  activeView === 'back' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                Back Elevation
              </button>
              {unit.returnWalls.map((rw) => (
                <button
                  key={rw.id}
                  type="button"
                  onClick={() => setActiveView(rw.id)}
                  className={`shrink-0 rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                    activeView === rw.id ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {rw.side === 'left' ? 'Left Return' : 'Right Return'}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setActiveView('plan')}
                className={`shrink-0 rounded-md px-2.5 py-1 text-xs font-semibold transition ${
                  activeView === 'plan' ? 'bg-emerald-700 text-white' : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                }`}
              >
                Plan View (Top-Down)
              </button>
              <Link
                to="/unit/$unitId/print"
                params={{ unitId: unit.id }}
                className="ml-auto inline-flex shrink-0 items-center gap-1 rounded-md bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white hover:bg-slate-800"
              >
                <Printer className="h-3.5 w-3.5" /> All-in-One Sheet (PDF)
              </Link>
            </div>
          )}
          <div className="flex-1 overflow-auto p-1.5 sm:p-4">
            <div
              className="mx-auto rounded-lg border border-slate-200 bg-white p-1 shadow-xs sm:rounded-xl sm:p-2"
              style={{ width: zoom > 1 ? `${zoom * 100}%` : '100%', maxWidth: zoom > 1 ? 'none' : 1600 }}
            >
              {activeView === 'plan' ? (
                <PlanViewSvg
                  unit={unit}
                  tradeView={tradeView}
                  showDimensions={showDimensions}
                  selection={selection}
                  onSelect={setSelection}
                />
              ) : wallUnit && wallLayout ? (
                <DiagramSvg
                  unit={wallUnit}
                  layout={wallLayout}
                  tradeView={tradeView}
                  showDimensions={showDimensions}
                  showCallouts={showCallouts}
                  selection={selection}
                  svgRef={svgRef}
                  onSelect={setSelection}
                />
              ) : (
                <DiagramSvg
                  unit={unit}
                  layout={layout}
                  tradeView={tradeView}
                  showDimensions={showDimensions}
                  showCallouts={showCallouts}
                  selection={selection}
                  svgRef={svgRef}
                  onSelect={(target) => {
                    setSelection(target)
                  }}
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
              )}
            </div>
          </div>

          {/* Collapsible bottom schedules */}
          <div className="border-t border-slate-200 bg-slate-50">
            <button
              type="button"
              onClick={() => setScheduleOpen((v) => !v)}
              className="flex w-full items-center justify-between px-3 py-1.5 text-[11px] font-bold tracking-wide text-slate-700 uppercase hover:bg-slate-100 sm:px-4 sm:py-2 sm:text-xs"
            >
              <span>Schedules ({tradeView === 'all' ? 'Carpentry + Electrical' : tradeView})</span>
              {scheduleOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
            </button>
            {scheduleOpen && (
              <div className="max-h-60 overflow-y-auto px-2 pb-3 sm:px-4 sm:pb-4">
                <Schedules unit={unit} layout={layout} tradeView={tradeView} />
              </div>
            )}
          </div>
        </main>

        {/* Desktop Right Inspector */}
        <aside className="hidden w-72 shrink-0 overflow-y-auto border-l border-slate-200 bg-white p-4 lg:block">
          <Inspector unit={unit} selection={selection} onClearSelection={() => setSelection({ kind: 'unit' })} />
        </aside>

        {/* Mobile Slide-Over Drawer for Outline / Inspector */}
        {mobilePanel !== 'none' && (
          <div className="fixed inset-0 z-30 flex justify-end bg-slate-900/30 lg:hidden" onClick={() => setMobilePanel('none')}>
            <div
              className="flex h-full w-72 max-w-[85vw] flex-col bg-white shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-200 px-3 py-2">
                <span className="text-xs font-bold tracking-wide text-slate-700 uppercase">
                  {mobilePanel === 'outline' ? 'Outline' : 'Properties'}
                </span>
                <button
                  type="button"
                  onClick={() => setMobilePanel('none')}
                  className="rounded p-1 text-slate-500 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-3">
                {mobilePanel === 'outline' ? (
                  <OutlineTree
                    unit={unit}
                    layout={layout}
                    selection={selection}
                    onSelect={(t) => {
                      setSelection(t)
                      setMobilePanel('inspector')
                    }}
                  />
                ) : (
                  <Inspector unit={unit} selection={selection} onClearSelection={() => setSelection({ kind: 'unit' })} />
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
