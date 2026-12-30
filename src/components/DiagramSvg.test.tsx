import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { computeLayout, returnWallToUnit } from '../domain/layout'
import { createDiningUnit, createStudyAlcoveUnit, createTvWallUnit } from '../domain/seed'
import type { Unit } from '../domain/types'
import { DiagramSvg } from './DiagramSvg'

interface TextBox {
  text: string
  x1: number
  y1: number
  x2: number
  y2: number
}

function decodeEntities(s: string): string {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
}

function extractTextBoxes(svg: string): TextBox[] {
  const boxes: TextBox[] = []
  const re = /<text\b([^>]*)>([\s\S]*?)<\/text>/g
  let match: RegExpExecArray | null
  while ((match = re.exec(svg)) !== null) {
    const [, attrs, rawText] = match
    const text = decodeEntities(rawText.replace(/<[^>]+>/g, '')).trim()
    if (!text) continue

    const num = (name: string, fallback = 0) => {
      const m = new RegExp(`\\b${name}="([^"]+)"`).exec(attrs)
      return m ? Number(m[1]) : fallback
    }
    const str = (name: string) => {
      const m = new RegExp(`\\b${name}="([^"]+)"`).exec(attrs)
      return m?.[1]
    }

    const x = num('x')
    const y = num('y')
    const fontSize = num('font-size', 14)
    const anchor = str('text-anchor') ?? 'start'
    const w = Math.max(fontSize * 0.6, text.length * fontSize * 0.5)
    const h = fontSize * 0.9

    const dx = anchor === 'middle' ? -w / 2 : anchor === 'end' ? -w : 0
    const lx1 = x + dx
    const lx2 = lx1 + w
    const ly1 = y - h * 0.8
    const ly2 = ly1 + h

    const rot = /rotate\(\s*(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)\s*\)/.exec(str('transform') ?? '')
    if (rot && Math.abs(Number(rot[1]) + 90) < 1) {
      // rotate(-90, cx, cy): (px, py) -> (cx + (py - cy), cy - (px - cx))
      const cx = Number(rot[2])
      const cy = Number(rot[3])
      const nx1 = cx + (ly1 - cy)
      const nx2 = cx + (ly2 - cy)
      const ny1 = cy - (lx2 - cx)
      const ny2 = cy - (lx1 - cx)
      boxes.push({ text, x1: Math.min(nx1, nx2), y1: Math.min(ny1, ny2), x2: Math.max(nx1, nx2), y2: Math.max(ny1, ny2) })
    } else {
      boxes.push({ text, x1: lx1, y1: ly1, x2: lx2, y2: ly2 })
    }
  }
  return boxes
}

function findOverlaps(boxes: TextBox[], minOverlapPx = 2): string[] {
  const hits: string[] = []
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i]
      const b = boxes[j]
      const ox = Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1)
      const oy = Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1)
      if (ox > minOverlapPx && oy > minOverlapPx) {
        hits.push(`"${a.text}" [${Math.round(a.x1)},${Math.round(a.y1)}..${Math.round(a.x2)},${Math.round(a.y2)}] overlaps "${b.text}" [${Math.round(b.x1)},${Math.round(b.y1)}..${Math.round(b.x2)},${Math.round(b.y2)}] (${Math.round(ox)}×${Math.round(oy)} px)`)
      }
    }
  }
  return hits
}

function allWalls(): Array<{ name: string; unit: Unit }> {
  const seeds = [createTvWallUnit(), createDiningUnit(), createStudyAlcoveUnit()]
  return seeds.flatMap((u) => [
    { name: u.name, unit: u },
    ...(u.returnWalls ?? []).map((rw) => ({ name: `${u.name} / ${rw.name}`, unit: returnWallToUnit(u, rw) })),
  ])
}

describe('DiagramSvg visual overlap checks', () => {
  it.each(allWalls())('has no overlapping text dimensions or labels for $name', ({ unit }) => {
    const svg = renderToStaticMarkup(
      <DiagramSvg
        unit={unit}
        layout={computeLayout(unit)}
        tradeView="all"
        showDimensions
        showCallouts
        selection={null}
      />,
    )
    const boxes = extractTextBoxes(svg)
    expect(boxes.length).toBeGreaterThan(10)
    expect(findOverlaps(boxes)).toEqual([])
  })
})
