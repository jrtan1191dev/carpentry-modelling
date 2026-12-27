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

export function exportUnitJson(unit: Unit) {
  const slug = unit.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'unit'
  downloadBlob(JSON.stringify(unit, null, 2), `${slug}.json`, 'application/json')
}

export function exportSvgElement(svgEl: SVGSVGElement | null, name: string) {
  if (!svgEl) return
  const clone = svgEl.cloneNode(true) as SVGSVGElement
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'diagram'
  downloadBlob(new XMLSerializer().serializeToString(clone), `${slug}.svg`, 'image/svg+xml;charset=utf-8')
}

export function parseUnitJson(raw: string): Unit {
  const parsed = JSON.parse(raw) as Partial<Unit>
  if (!parsed || typeof parsed.name !== 'string' || !Array.isArray(parsed.zones)) {
    throw new Error('Invalid unit JSON: expected name and zones array.')
  }
  return {
    ...(parsed as Unit),
    id: `unit-${Date.now()}`,
    fixtures: parsed.fixtures ?? [],
    grommets: parsed.grommets ?? [],
    wireTrunks: parsed.wireTrunks ?? [],
    lighting: parsed.lighting ?? [],
    wallPoints: parsed.wallPoints ?? [],
    updatedAt: new Date().toISOString(),
  }
}
