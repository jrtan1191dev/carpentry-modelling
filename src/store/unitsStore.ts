import { Store } from '@tanstack/react-store'
import { createBlankUnit, createDiningUnit, createStudyAlcoveUnit, createTvWallUnit } from '../domain/seed'
import type { SelectionTarget, TradeView, Unit } from '../domain/types'

const STORAGE_KEY = 'carpentry-modelling.units.v76'
const MAX_HISTORY = 40

interface UnitsState {
  units: Unit[]
  tradeView: TradeView
  showDimensions: boolean
  showCallouts: boolean
  selection: SelectionTarget
  past: Unit[][]
  future: Unit[][]
}

function loadInitialUnits(): Unit[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Unit[]
      if (Array.isArray(parsed) && parsed.length > 0) {
        const next = [...parsed]
        if (!next.some((u) => u.id === 'dining-bench-unit')) next.push(createDiningUnit())
        if (!next.some((u) => u.id === 'study-alcove-unit')) next.push(createStudyAlcoveUnit())
        return next
      }
    }
  } catch {
    // Corrupt storage falls back to seeded starter units
  }
  return [createTvWallUnit(), createDiningUnit(), createStudyAlcoveUnit()]
}

function persist(units: Unit[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(units))
  } catch {
    // Storage quota or unavailable in private contexts
  }
}

export const unitsStore = new Store<UnitsState>({
  units: loadInitialUnits(),
  tradeView: 'all',
  showDimensions: true,
  showCallouts: true,
  selection: null,
  past: [],
  future: [],
})

function commitUnits(nextUnits: Unit[], recordUndo = true) {
  unitsStore.setState((s) => ({
    ...s,
    units: nextUnits,
    past: recordUndo ? [...s.past.slice(-MAX_HISTORY + 1), s.units] : s.past,
    future: recordUndo ? [] : s.future,
  }))
  persist(nextUnits)
}

export function updateUnit(unitId: string, updater: (unit: Unit) => Unit, recordUndo = true) {
  const current = unitsStore.state.units
  const next = current.map((u) =>
    u.id === unitId ? { ...updater(u), updatedAt: new Date().toISOString() } : u,
  )
  commitUnits(next, recordUndo)
}

export function addUnit(unit?: Unit): Unit {
  const created = unit ?? createBlankUnit()
  commitUnits([created, ...unitsStore.state.units])
  return created
}

export function duplicateUnit(unitId: string): Unit | null {
  const source = unitsStore.state.units.find((u) => u.id === unitId)
  if (!source) return null
  const copy: Unit = {
    ...structuredClone(source),
    id: `unit-${Date.now()}`,
    name: `${source.name} (Copy)`,
    updatedAt: new Date().toISOString(),
  }
  commitUnits([copy, ...unitsStore.state.units])
  return copy
}

export function deleteUnit(unitId: string) {
  const next = unitsStore.state.units.filter((u) => u.id !== unitId)
  commitUnits(next.length > 0 ? next : [createTvWallUnit()])
}

export function undo() {
  const { past, units, future } = unitsStore.state
  if (past.length === 0) return
  const previous = past[past.length - 1]
  unitsStore.setState((s) => ({
    ...s,
    units: previous,
    past: past.slice(0, -1),
    future: [units, ...future],
  }))
  persist(previous)
}

export function redo() {
  const { past, units, future } = unitsStore.state
  if (future.length === 0) return
  const next = future[0]
  unitsStore.setState((s) => ({
    ...s,
    units: next,
    past: [...past, units],
    future: future.slice(1),
  }))
  persist(next)
}

export function setTradeView(tradeView: TradeView) {
  unitsStore.setState((s) => ({ ...s, tradeView }))
}

export function setSelection(selection: SelectionTarget) {
  unitsStore.setState((s) => ({ ...s, selection }))
}

export function toggleDimensions() {
  unitsStore.setState((s) => ({ ...s, showDimensions: !s.showDimensions }))
}

export function toggleCallouts() {
  unitsStore.setState((s) => ({ ...s, showCallouts: !s.showCallouts }))
}

export function resetToSeed() {
  commitUnits([createTvWallUnit(), createDiningUnit(), createStudyAlcoveUnit()])
  setSelection(null)
}
