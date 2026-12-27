import type { Unit } from './types'

export function downloadBlob(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

function isPosNum(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v) && v > 0
}

function isNonNegNum(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0
}

/** Validates a unit JSON payload against required schema fields (shared by import and export). */
export function validateUnitSchema(value: unknown): asserts value is Unit {
  const u = value as Partial<Unit> | null
  if (!u || typeof u !== 'object' || typeof u.name !== 'string' || !u.name.trim()) {
    throw new Error('Invalid unit JSON: missing non-empty name.')
  }
  if (!isPosNum(u.totalWidthMm) || !isPosNum(u.totalHeightMm)) {
    throw new Error(`Invalid unit JSON (${u.name}): totalWidthMm and totalHeightMm must be positive numbers.`)
  }
  if (!u.panels || !isPosNum(u.panels.structural) || !isPosNum(u.panels.partition) || !isNonNegNum(u.panels.deck) || !isNonNegNum(u.panels.plinth)) {
    throw new Error(`Invalid unit JSON (${u.name}): panels must specify structural, partition, deck, and plinth thicknesses.`)
  }
  if (!Array.isArray(u.zones)) {
    throw new Error(`Invalid unit JSON (${u.name}): zones must be an array.`)
  }
  for (const z of u.zones) {
    const validH = z?.heightMm === 'auto' || isPosNum(z?.heightMm)
    if (!z || typeof z.id !== 'string' || typeof z.name !== 'string' || !validH || !isNonNegNum(z.depthMm) || !Array.isArray(z.bays)) {
      throw new Error(`Invalid unit JSON (${u.name}): zone "${z?.id ?? '?'}" is missing valid id, name, heightMm, depthMm, or bays.`)
    }
  }
}

export function exportUnitJson(unit: Unit) {
  validateUnitSchema(unit)
  const slug = unit.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'unit'
  downloadBlob(JSON.stringify(unit, null, 2), `${slug}.json`, 'application/json')
}

export function exportAllUnitsJson(units: Unit[]) {
  for (const unit of units) validateUnitSchema(unit)
  downloadBlob(JSON.stringify(units, null, 2), 'carpentry-units.json', 'application/json')
}

export function exportSvgElement(svgEl: SVGSVGElement | null, name: string) {
  if (!svgEl) return
  const clone = svgEl.cloneNode(true) as SVGSVGElement
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'diagram'
  downloadBlob(new XMLSerializer().serializeToString(clone), `${slug}.svg`, 'image/svg+xml;charset=utf-8')
}

function normalizeUnit(parsed: unknown, suffix = ''): Unit {
  validateUnitSchema(parsed)
  return {
    ...parsed,
    id: `unit-${Date.now()}${suffix}`,
    fixtures: parsed.fixtures ?? [],
    grommets: parsed.grommets ?? [],
    wireTrunks: parsed.wireTrunks ?? [],
    lighting: parsed.lighting ?? [],
    wallPoints: parsed.wallPoints ?? [],
    updatedAt: new Date().toISOString(),
  }
}

export function parseUnitJson(raw: string): Unit {
  return normalizeUnit(JSON.parse(raw) as Partial<Unit>)
}

/** Parses either a single unit JSON object or an exported array of units. */
export function parseUnitsJson(raw: string): Unit[] {
  const parsed = JSON.parse(raw) as unknown
  if (Array.isArray(parsed)) {
    if (parsed.length === 0) throw new Error('Invalid unit JSON: array is empty.')
    return parsed.map((item, i) => normalizeUnit(item as Partial<Unit>, `-${i}`))
  }
  return [normalizeUnit(parsed as Partial<Unit>)]
}
