import { useStore } from '@tanstack/react-store'
import { Link, useParams } from '@tanstack/react-router'
import { ArrowLeft, Printer } from 'lucide-react'
import { useMemo } from 'react'
import { DiagramSvg } from '../components/DiagramSvg'
import { PlanViewSvg } from '../components/PlanViewSvg'
import { Schedules } from '../components/Schedules'
import { computeLayout, returnWallToUnit } from '../domain/layout'
import type { TradeView } from '../domain/types'
import { setTradeView, unitsStore } from '../store/unitsStore'

export function UnitPrintPage() {
  const { unitId } = useParams({ strict: false }) as { unitId: string }
  const units = useStore(unitsStore, (s) => s.units)
  const tradeView = useStore(unitsStore, (s) => s.tradeView)
  const unit = units.find((u) => u.id === unitId)
  const layout = useMemo(() => (unit ? computeLayout(unit) : null), [unit])

  if (!unit || !layout) {
    return (
      <div className="p-10 text-center">
        <p className="text-slate-600">Unit not found.</p>
        <Link to="/" className="mt-2 inline-block text-sm font-semibold text-sky-700 hover:underline">
          ← Back to units
        </Link>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-100 print:bg-white">
      <div className="no-print sticky top-0 z-10 flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-6 py-3">
        <Link
          to="/unit/$unitId"
          params={{ unitId: unit.id }}
          className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700 hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Editor
        </Link>
        <div className="flex items-center gap-2">
          {(['all', 'carpentry', 'electrical'] as TradeView[]).map((tv) => (
            <button
              key={tv}
              type="button"
              onClick={() => setTradeView(tv)}
              className={`rounded-md px-3 py-1 text-xs font-semibold capitalize ${
                tradeView === tv ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {tv}
            </button>
          ))}
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-md bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
          >
            <Printer className="h-3.5 w-3.5" /> Print / Save PDF
          </button>
        </div>
      </div>

      <div className="mx-auto max-w-[1400px] space-y-6 bg-white p-6 shadow-xs print:max-w-none print:p-0 print:shadow-none">
        <div className="flex flex-wrap items-baseline justify-between border-b border-slate-300 pb-3">
          <div>
            <h1 className="text-xl font-extrabold text-slate-900">{unit.name} — Spec Sheet</h1>
            <p className="text-xs text-slate-600">{unit.roomContext}</p>
          </div>
          <div className="text-right font-mono-num text-xs text-slate-600">
            <div>
              View: <strong className="uppercase">{tradeView}</strong>
            </div>
            <div>
              {unit.totalWidthMm} W × {unit.totalHeightMm} H × {layout.maxDepthMm} D mm
            </div>
          </div>
        </div>

        <div className="break-inside-avoid">
          <DiagramSvg
            unit={unit}
            layout={layout}
            tradeView={tradeView}
            showDimensions
            showCallouts
            selection={null}
            interactive={false}
          />
        </div>

        {unit.returnWalls && unit.returnWalls.length > 0 && (
          <>
            <div className="break-inside-avoid print:break-before-page">
              <PlanViewSvg unit={unit} tradeView={tradeView} showDimensions selection={null} />
            </div>
            {unit.returnWalls.map((rw) => {
              const rwUnit = returnWallToUnit(unit, rw)
              return (
                <div key={rw.id} className="break-inside-avoid print:break-before-page">
                  <DiagramSvg
                    unit={rwUnit}
                    layout={computeLayout(rwUnit)}
                    tradeView={tradeView}
                    showDimensions
                    showCallouts
                    selection={null}
                    interactive={false}
                  />
                </div>
              )
            })}
          </>
        )}

        <div className="break-inside-avoid print:break-before-page">
          <Schedules unit={unit} layout={layout} tradeView={tradeView} />
        </div>
      </div>
    </div>
  )
}
