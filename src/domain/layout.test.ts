import { describe, expect, it } from 'vitest'
import { computeCallouts, computeLayout } from './layout'
import { createDiningUnit, createStudyAlcoveUnit, createTvWallUnit } from './seed'
import { returnWallToUnit } from './layout'

describe('TV Wall Unit layout reconciliation', () => {
  it('reconciles exact dimensions from carpentry-tv.svg with zero warnings', () => {
    const unit = createTvWallUnit()
    const layout = computeLayout(unit)

    expect(layout.issues).toEqual([])
    expect(layout.compartments.filter((c) => c.number > 0)).toHaveLength(18)

    // Overhead center bay auto-width: 2150 - 18*2 - 700*2 - 15*2 = 684
    const ohCenter = layout.bayMap.get('bay-oh-center')
    expect(ohCenter?.w).toBe(684)

    // Mid TV cavity bay auto-width: 2150 - 18*2 - 400 - 15 = 1699
    const tvBay = layout.bayMap.get('bay-mid-tv')
    expect(tvBay?.w).toBe(1699)

    // Console center bay auto-width: 2150 - 18*2 - 670*2 - 15*2 = 744
    const conCenter = layout.bayMap.get('bay-con-center')
    expect(conCenter?.w).toBe(744)

    // Total depth step-out: 450 upper/mid vs 500 bottom console
    expect(layout.maxDepthMm).toBe(500)
  })

  it('flags mismatched fixed widths as non-blocking warnings', () => {
    const unit = createTvWallUnit()
    unit.zones[1].bays[0].widthMm = 1500
    const layout = computeLayout(unit)
    expect(layout.issues.some((i) => i.id === 'zone-width-zone-overhead')).toBe(true)
  })

  it('filters callouts by Trade View and prevents vertical overlap', () => {
    const unit = createTvWallUnit()
    const layout = computeLayout(unit)
    const carpentry = computeCallouts(unit, layout, 'carpentry', 1000)
    const electrical = computeCallouts(unit, layout, 'electrical', 1000)

    expect(carpentry.some((c) => c.title.includes('TOP FILLER'))).toBe(true)
    expect(carpentry.some((c) => c.title.includes('G1'))).toBe(false)
    expect(electrical.some((c) => c.title.includes('G1'))).toBe(true)
    expect(electrical.some((c) => c.title.includes('TOP FILLER'))).toBe(false)

    const all = computeCallouts(unit, layout, 'all', 1000)
    for (let i = 1; i < all.length; i++) {
      expect(all[i].cardY).toBeGreaterThanOrEqual(all[i - 1].cardY + 60)
    }
  })

  it('warns when magnetic track light drop leaves insufficient clearance for overhead door swing', () => {
    const unit = createTvWallUnit()
    const track = unit.lighting.find((l) => l.kind === 'track-light')!
    track.dropMm = 70 // 90 - 70 = 20 mm < 30 mm recommended
    const layout = computeLayout(unit)
    const issue = layout.issues.find((i) => i.id === `track-clear-${track.id}`)
    expect(issue).toBeDefined()
    expect(issue?.message).toContain('350 mm')
    expect(issue?.message).toContain('200 mm')
  })

  it('reconciles Dining Bench & Overhead Unit to 2000x2800 mm with 600x400 beam and zero warnings', () => {
    const unit = createDiningUnit()
    const layout = computeLayout(unit)
    expect(layout.issues).toEqual([])
    expect(layout.compartments.filter((c) => c.number > 0)).toHaveLength(9)
    expect(unit.structuralBeam?.depthMm).toBe(600)
    expect(unit.structuralBeam?.heightMm).toBe(400)
    expect(layout.bayMap.get('dn-top-l')?.x).toBe(615) // right of 600 mm beam + 15 mm partition
    expect(layout.bayMap.get('dn-top-r')?.w).toBe(446)
    expect(layout.zoneMap.get('dn-fluted')?.y).toBe(1050) // top unit: 1750–2800 mm FFL
    expect(layout.bayMap.get('dn-bn-c')?.w).toBe(654)
  })

  it('reconciles Study Alcove Unit across Back, Left, and Right return walls with zero warnings', () => {
    const unit = createStudyAlcoveUnit()
    const backLayout = computeLayout(unit)
    expect(backLayout.issues).toEqual([])
    expect(unit.grommets.filter((g) => g.surface === 'desk')).toHaveLength(2)
    expect(unit.returnWalls).toHaveLength(2)
    expect(backLayout.zoneMap.get('st-mid')?.y).toBe(1200) // 1600 mm FFL to 2800 mm ceiling
    expect(backLayout.bayMap.get('st-oh-void-l')?.w).toBe(332) // +18 outer = 350 mm Left Return depth
    expect(backLayout.bayMap.get('st-oh-void-r')?.w).toBe(332) // +18 outer = 350 mm Right Return depth
    expect(backLayout.bayMap.get('st-oh-b')?.w).toBe(770) // clear center opening between returns
    for (const rw of unit.returnWalls!) {
      const rwLayout = computeLayout(returnWallToUnit(unit, rw))
      expect(rwLayout.issues).toEqual([])
      expect(rwLayout.zones[1].y + rwLayout.zones[1].h).toBe(1200) // 1600 mm FFL
    }
    const leftLayout = computeLayout(returnWallToUnit(unit, unit.returnWalls![0]))
    expect(leftLayout.bayMap.get('stl-b1')?.w).toBe(1014) // full continuous interior
    expect(leftLayout.compartments[1].compartment.blindCorner).toEqual({ side: 'right', widthMm: 332 })
    const rightLayout = computeLayout(returnWallToUnit(unit, unit.returnWalls![1]))
    expect(rightLayout.bayMap.get('str-b1')?.w).toBe(664) // full continuous interior
    expect(rightLayout.compartments[1].compartment.blindCorner).toEqual({ side: 'left', widthMm: 332 })
  })
})
