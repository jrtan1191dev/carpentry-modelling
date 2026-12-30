import { describe, expect, it } from 'vitest'
import { parseUnitJson, parseUnitsJson, validateUnitSchema } from './export'
import { computeCallouts, computeLayout, returnWallToUnit, selectTopDimensionZone } from './layout'
import { createBlankUnit, createDiningUnit, createStudyAlcoveUnit, createTvWallUnit } from './seed'
import {
  CORNER_CURVE_RADIUS_MM,
  DINING_BACKREST_TOP_FFL_MM,
  DINING_OVERHEAD_BOTTOM_FFL_MM,
  DOOR_HANDLE_STYLE,
  DRONA_DOUBLE_MIN_WIDTH_MM,
  PARTITION_PANEL_MM,
  STRUCTURAL_PANEL_MM,
  STUDY_DESK_BOTTOM_FFL_MM,
  STUDY_DESK_MIN_HEIGHT_MM,
  STUDY_OVERHEAD_BOTTOM_FFL_MM,
} from './types'

describe('TV Wall Unit layout reconciliation', () => {
  it('reconciles exact dimensions from carpentry-tv.svg with zero warnings', () => {
    const unit = createTvWallUnit()
    const layout = computeLayout(unit)

    expect(layout.issues).toEqual([])
    expect(layout.compartments.filter((c) => c.number > 0)).toHaveLength(21)

    // Overhead 4 equal bypass sliding columns stopping before R75 curve: 2125 - 18*2 - 15*3 - 75 = 1969 -> 492.25 each
    expect(layout.bayMap.get('bay-oh-1')?.w).toBe(492.25)
    expect(layout.bayMap.get('bay-oh-2')?.w).toBe(492.25)
    expect(layout.bayMap.get('bay-oh-3')?.w).toBe(492.25)
    expect(layout.bayMap.get('bay-oh-4')?.w).toBe(567.25) // 492.25 opening + 75 mm R75 blind corner
    for (const id of ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8', 'c9', 'c10-oh', 'c11-oh', 'c12-oh']) {
      expect(layout.compartments.find((c) => c.compartment.id === id)).toMatchObject({
        compartment: { type: 'sliding' },
        leafCount: 0,
        leafWidthMm: null,
      })
    }

    // Mid TV cavity bay auto-width: 2125 - 18*2 - 400 - 15 = 1674
    const tvBay = layout.bayMap.get('bay-mid-tv')
    expect(tvBay?.w).toBe(1674)

    // Console center bay auto-width: 2125 - 18*2 - 690*2 - 15*2 = 679
    const conCenter = layout.bayMap.get('bay-con-center')
    expect(conCenter?.w).toBe(679)

    // Flush 500 mm depth across top, mid, and bottom console
    expect(layout.maxDepthMm).toBe(500)
    for (const z of unit.zones) {
      expect(z.depthMm, z.id).toBe(500)
    }

    // Exactly 2 grommets (excluding open cut-out G3), both centered in TV open space (bay-mid-tv)
    const tvGrommets = unit.grommets.filter((g) => g.purpose !== 'open')
    const tvCenter = tvBay!.x + tvBay!.w / 2
    expect(tvGrommets).toHaveLength(2)
    for (const g of tvGrommets) {
      expect(g.xMm).toBe(tvCenter)
    }
  })

  it('enforces the 690 mm IKEA DRÖNA + hinge clearance minimum width constraint consistently on TV console compartments 13, 14, 17 & 18', () => {
    const unit = createTvWallUnit()
    const layout = computeLayout(unit)
    expect(layout.issues).toEqual([])

    const targetIds = ['c13', 'c14', 'c17', 'c18']
    for (const id of targetIds) {
      const cc = layout.compartments.find((c) => c.compartment.id === id)
      expect(cc?.w).toBe(DRONA_DOUBLE_MIN_WIDTH_MM)
    }
    expect(layout.compartments.find((c) => c.compartment.id === 'c17')?.leafWidthMm).toBe(307.5)
    expect(layout.compartments.find((c) => c.compartment.id === 'c18')?.leafWidthMm).toBe(307.5)

    // Shrinking either bay below 690 mm must emit a bay-min-width warning
    const consoleZone = unit.zones.find((z) => z.id === 'zone-console')!
    consoleZone.bays.find((b) => b.id === 'bay-con-left')!.widthMm = 680
    consoleZone.bays.find((b) => b.id === 'bay-con-right')!.widthMm = 680
    const issueIds = new Set(computeLayout(unit).issues.map((i) => i.id))
    expect(issueIds.has('bay-min-width-bay-con-left')).toBe(true)
    expect(issueIds.has('bay-min-width-bay-con-right')).toBe(true)
  })

  it('flags mismatched fixed widths as non-blocking warnings', () => {
    const unit = createTvWallUnit()
    unit.zones[1].bays[0].widthMm = 1500
    unit.zones[1].bays[1].widthMm = 1500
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

  it('clears TV 500 mm bypass sliding overhead with 52" Point One Cyclone fan and warns if switched back to hinged', () => {
    const unit = createTvWallUnit()
    const fan = unit.lighting.find((l) => l.kind === 'ceiling-fan')!
    expect(fan).toMatchObject({ widthMm: 1320, dropMm: 300, backOffsetMm: 1400 })
    expect(computeLayout(unit).issues.some((i) => i.id === `fan-clear-${fan.id}`)).toBe(false)

    // Switching overhead back to double-hinged clashes with the 52" fan (500 + 499.75 = 999.8 mm reach vs 740 mm tip)
    unit.zones[1].bays[0].compartments[0].type = 'double-hinged'
    const issue = computeLayout(unit).issues.find((i) => i.id === `fan-clear-${fan.id}`)
    expect(issue).toBeDefined()
    expect(issue?.message).toContain('740 mm')
    expect(issue?.message).toContain('320 mm')

    // Raising top filler to 330 mm clears the 300 mm fan drop by ≥ 30 mm
    unit.zones[0].heightMm = 330
    expect(computeLayout(unit).issues.some((i) => i.id === `fan-clear-${fan.id}`)).toBe(false)
  })

  it('reconciles Dining Bench & Overhead Unit to 2075 top / 2025 bench × 2800 mm with 750x400 beam and 970 mm backrest', () => {
    const unit = createDiningUnit()
    const layout = computeLayout(unit)
    // Known 2D-only warning: left-side #3 (x=68..750) clears the pendant canopy (x=912.5..1162.5) by 162.5 mm in 3D
    expect(layout.issues.filter((i) => i.id !== 'light-clear-dn-ceiling-light')).toEqual([])
    expect(layout.compartments.filter((c) => c.number > 0)).toHaveLength(11)
    expect(unit.structuralBeam?.depthMm).toBe(750)
    expect(unit.structuralBeam?.heightMm).toBe(400)
    expect(unit.totalWidthMm - unit.structuralBeam!.depthMm).toBe(1325)
    expect(layout.bayMap.get('dn-top-l')?.x).toBe(765) // right of 750 mm beam + 15 mm partition
    expect(layout.bayMap.get('dn-top-l')?.w).toBe(638.5)
    expect(layout.bayMap.get('dn-top-r')?.w).toBe(638.5)
    expect(layout.bayMap.get('dn-oh-l')?.w).toBe(682) // 50 left gap + 18 outer + 682 = 750 mm exact beam edge
    expect(layout.bayMap.get('dn-oh-c')?.x).toBe(765) // flush with dn-top-l divider
    expect(layout.bayMap.get('dn-oh-c')?.w).toBe(638.5)
    expect(layout.bayMap.get('dn-oh-r')?.w).toBe(638.5)
    expect(layout.zoneMap.get('dn-fluted')?.y).toBe(1050) // top unit: 1750–2800 mm FFL
    expect(layout.zoneMap.get('dn-fluted')?.h).toBe(780) // 970–1750 mm FFL
    expect(layout.zoneMap.get('dn-mid')?.h).toBe(520) // 450–970 mm FFL
    expect(unit.fixtures.find((f) => f.id === 'dn-backrest')?.heightMm).toBe(440)
    expect(layout.bayMap.get('dn-fluted-bay')?.w).toBe(2025)
    for (const z of unit.zones) {
      expect(z, z.id).toMatchObject({ widthMm: 2025, xOffsetMm: 50 })
    }
    expect(layout.bayMap.get('dn-bn-l')?.x).toBe(68) // 50 mm left gap + 18 mm structural panel
    expect(layout.bayMap.get('dn-bn-c')?.w).toBe(653)
    expect(unit.zones.find((z) => z.id === 'dn-bench')?.curveRadiusMm).toBe(CORNER_CURVE_RADIUS_MM)
    expect(layout.compartments.find((c) => c.compartment.id === 'dc9')?.compartment.blindCorner).toEqual({
      side: 'right',
      widthMm: CORNER_CURVE_RADIUS_MM,
    })
  })

  it('enforces the fixed 970 mm FFL (97 cm) flush top height constraint on the Dining backrest cushion', () => {
    const unit = createDiningUnit()
    const layout = computeLayout(unit)
    expect(layout.issues.filter((i) => i.id !== 'light-clear-dn-ceiling-light')).toEqual([])

    const backrest = unit.fixtures.find((f) => f.id === 'dn-backrest')!
    const midZone = layout.zoneMap.get('dn-mid')!
    expect(backrest.topFromFloorMm).toBe(DINING_BACKREST_TOP_FFL_MM)
    expect(unit.totalHeightMm - (midZone.y + backrest.yMm)).toBe(DINING_BACKREST_TOP_FFL_MM)

    // Shifting backrest down by 20 mm breaks the 970 mm FFL flush constraint
    backrest.yMm = 20
    expect(computeLayout(unit).issues.some((i) => i.id === 'fixture-top-ffl-dn-backrest')).toBe(true)

    // Changing a zone height above dn-mid shifts backrest top away from 970 mm FFL
    backrest.yMm = 0
    unit.zones.find((z) => z.id === 'dn-fluted')!.heightMm = 750
    expect(computeLayout(unit).issues.some((i) => i.id === 'fixture-top-ffl-dn-backrest')).toBe(true)
  })

  it('enforces the fixed 1750 mm FFL (175 cm) bottom start height constraint on the Dining overhead unit', () => {
    const unit = createDiningUnit()
    const layout = computeLayout(unit)
    expect(layout.issues.filter((i) => i.id !== 'light-clear-dn-ceiling-light')).toEqual([])

    const ohZone = layout.zoneMap.get('dn-oh')!
    expect(ohZone.zone.bottomFromFloorMm).toBe(DINING_OVERHEAD_BOTTOM_FFL_MM)
    expect(unit.totalHeightMm - (ohZone.y + ohZone.h)).toBe(DINING_OVERHEAD_BOTTOM_FFL_MM)

    // Resizing middle space in between leaves overhead bottom locked at 1750 mm FFL
    unit.zones.find((z) => z.id === 'dn-fluted')!.heightMm = 760
    unit.zones.find((z) => z.id === 'dn-mid')!.heightMm = 540
    expect(computeLayout(unit).issues.some((i) => i.id === 'zone-bottom-ffl-dn-oh')).toBe(false)

    // Changing dn-oh height breaks the 1750 mm FFL start height constraint
    unit.zones.find((z) => z.id === 'dn-oh')!.heightMm = 680
    expect(computeLayout(unit).issues.some((i) => i.id === 'zone-bottom-ffl-dn-oh')).toBe(true)
  })

  it('enforces the fixed 1500 mm FFL (1.5 m) bottom start height constraint across all 3 Study U-shape overhead walls', () => {
    const study = createStudyAlcoveUnit()
    const backLayout = computeLayout(study)
    expect(backLayout.issues).toEqual([])
    const backOh = backLayout.zoneMap.get('st-overhead')!
    expect(backOh.zone.bottomFromFloorMm).toBe(STUDY_OVERHEAD_BOTTOM_FFL_MM)
    expect(study.totalHeightMm - (backOh.y + backOh.h)).toBe(STUDY_OVERHEAD_BOTTOM_FFL_MM)

    // Changing st-overhead height breaks the 1500 mm FFL start height constraint
    study.zones.find((z) => z.id === 'st-overhead')!.heightMm = 1260
    expect(computeLayout(study).issues.some((i) => i.id === 'zone-bottom-ffl-st-overhead')).toBe(true)

    // Left and Right return walls must also lock bottom edge to 1500 mm FFL
    const freshStudy = createStudyAlcoveUnit()
    for (const rw of freshStudy.returnWalls!) {
      const rwUnit = returnWallToUnit(freshStudy, rw)
      const rwLayout = computeLayout(rwUnit)
      expect(rwLayout.issues).toEqual([])
      const rwOh = rwLayout.zones[1]
      expect(rwOh.zone.bottomFromFloorMm).toBe(STUDY_OVERHEAD_BOTTOM_FFL_MM)
      expect(rwUnit.totalHeightMm - (rwOh.y + rwOh.h)).toBe(STUDY_OVERHEAD_BOTTOM_FFL_MM)

      rwUnit.zones[1].heightMm = 1200
      expect(computeLayout(rwUnit).issues.some((i) => i.id === `zone-bottom-ffl-${rwOh.zone.id}`)).toBe(true)
    }
  })

  it('enforces the Study floating desk 600 mm FFL start height and 150 mm minimum combined height (750 mm FFL)', () => {
    const study = createStudyAlcoveUnit()
    const layout = computeLayout(study)
    expect(layout.issues).toEqual([])
    const desk = layout.zoneMap.get('st-desk')!
    expect(desk.zone.bottomFromFloorMm).toBe(STUDY_DESK_BOTTOM_FFL_MM)
    expect(desk.zone.minHeightMm).toBe(STUDY_DESK_MIN_HEIGHT_MM)
    expect(study.totalHeightMm - (desk.y + desk.h)).toBe(STUDY_DESK_BOTTOM_FFL_MM)
    expect(study.totalHeightMm - desk.y).toBe(750)
    expect(desk.h).toBeGreaterThanOrEqual(STUDY_DESK_MIN_HEIGHT_MM)

    // Taller desk (170 mm) starting at 600 mm FFL stays valid (minimum-only constraint)
    study.zones.find((z) => z.id === 'st-mid')!.heightMm = 730
    study.zones.find((z) => z.id === 'st-desk')!.heightMm = 170
    const tallerIssues = new Set(computeLayout(study).issues.map((i) => i.id))
    expect(tallerIssues.has('zone-bottom-ffl-st-desk')).toBe(false)
    expect(tallerIssues.has('zone-min-height-st-desk')).toBe(false)

    // Shorter desk (130 mm) must emit zone-min-height-st-desk; shifting knee space emits zone-bottom-ffl-st-desk
    study.zones.find((z) => z.id === 'st-mid')!.heightMm = 770
    study.zones.find((z) => z.id === 'st-desk')!.heightMm = 130
    expect(computeLayout(study).issues.some((i) => i.id === 'zone-min-height-st-desk')).toBe(true)

    study.zones.find((z) => z.id === 'st-desk')!.heightMm = STUDY_DESK_MIN_HEIGHT_MM
    study.zones.find((z) => z.id === 'st-knee')!.heightMm = 580
    expect(computeLayout(study).issues.some((i) => i.id === 'zone-bottom-ffl-st-desk')).toBe(true)
  })

  it('reconciles Study Alcove Unit across Back, Left, and Right return walls with zero warnings', () => {
    const unit = createStudyAlcoveUnit()
    const backLayout = computeLayout(unit)
    expect(backLayout.issues).toEqual([])
    expect(unit.grommets.filter((g) => g.surface === 'desk')).toHaveLength(2)
    expect(unit.grommets.find((g) => g.id === 'st-g1')).toMatchObject({ xMm: 70, depthFromBackMm: 50 })
    expect(unit.grommets.find((g) => g.id === 'st-g2')).toMatchObject({ xMm: 1420, depthFromBackMm: 50 })
    expect(unit.wallPoints).toHaveLength(2)
    expect(unit.wallPoints.find((w) => w.id === 'st-lan1')).toMatchObject({ kind: 'lan', status: 'existing', gangs: 1 })
    expect(unit.wallPoints.find((w) => w.id === 'st-pp1')).toMatchObject({ kind: 'socket', status: 'existing', gangs: 2 })
    expect(unit.returnWalls).toHaveLength(2)
    expect(backLayout.zoneMap.get('st-mid')?.y).toBe(1300) // 1500 mm FFL to 2800 mm ceiling
    expect(backLayout.bayMap.get('st-oh-void-l')?.w).toBe(282) // +18 outer = 300 mm Left Return depth
    expect(backLayout.bayMap.get('st-oh-void-r')?.w).toBe(282) // +18 outer = 300 mm Right Return depth
    expect(backLayout.bayMap.get('st-oh-b')?.w).toBe(854) // clear center opening between 18 mm structural walls
    expect(unit.lighting).toHaveLength(3)
    expect(unit.lighting.find((l) => l.id === 'st-led-niche')).toMatchObject({ yMm: 1038, backOffsetMm: 450 })
    expect(unit.lighting.find((l) => l.id === 'st-led-under')).toMatchObject({ yMm: 1306, widthMm: 1490, backOffsetMm: 80 })
    expect(unit.lighting.find((l) => l.id === 'st-ceiling-light')).toMatchObject({ kind: 'ceiling-light', widthMm: 220, dropMm: 49, backOffsetMm: 1400 })
    const leftLayout = computeLayout(returnWallToUnit(unit, unit.returnWalls![0]))
    expect(leftLayout.bayMap.get('stl-b1')?.w).toBe(389) // outer bay (R75)
    expect(leftLayout.bayMap.get('stl-b2')?.w).toBe(1240) // inner blind-corner bay
    const leftCorner = leftLayout.compartments.find((c) => c.compartment.id === 'stl-c2')
    expect(leftCorner?.compartment.blindCorner).toEqual({
      side: 'right',
      widthMm: 482,
    })
    expect(leftCorner?.leafWidthMm).toBe(379) // (1240 - 482) / 2
    const rightLayout = computeLayout(returnWallToUnit(unit, unit.returnWalls![1]))
    expect(rightLayout.bayMap.get('str-b1')?.w).toBe(999) // 1.035m continuous interior
    expect(rightLayout.compartments[1].compartment.blindCorner).toEqual({ side: 'left', widthMm: 482 })
    expect(rightLayout.compartments[1].leafWidthMm).toBe(517) // single hinged door (999 - 482)
  })
})

describe('Global rules, shelf math & edge-case warnings', () => {
  it('enforces global 18 mm structural, 15 mm partition, and handleless groove door constants across all seed units', () => {
    expect(STRUCTURAL_PANEL_MM).toBe(18)
    expect(PARTITION_PANEL_MM).toBe(15)
    expect(CORNER_CURVE_RADIUS_MM).toBe(75)
    expect(DOOR_HANDLE_STYLE.toLowerCase()).toContain('handleless')
    expect(DOOR_HANDLE_STYLE.toLowerCase()).not.toContain('push-to-open')

    for (const unit of [createTvWallUnit(), createDiningUnit(), createStudyAlcoveUnit(), createBlankUnit()]) {
      const allZones = [...unit.zones, ...(unit.returnWalls ?? []).flatMap((rw) => rw.zones)]
      for (const rw of unit.returnWalls ?? []) {
        if (rw.curveRadiusMm !== undefined) expect(rw.curveRadiusMm).toBe(CORNER_CURVE_RADIUS_MM)
      }
      for (const z of allZones) {
        if (z.curveRadiusMm !== undefined) expect(z.curveRadiusMm).toBe(CORNER_CURVE_RADIUS_MM)
        for (const b of z.bays) {
          for (const c of b.compartments) {
            if (c.curveRadiusMm !== undefined) {
              expect(c.curveRadiusMm).toBe(CORNER_CURVE_RADIUS_MM)
              expect(c.blindCorner).toBeDefined()
            }
            if (c.type === 'double-hinged' || c.type === 'single-hinged') {
              expect(c.subtitle, `${unit.name} / ${c.id}`).toContain(DOOR_HANDLE_STYLE)
              expect(c.subtitle?.toLowerCase()).not.toContain('push-to-open')
            }
          }
        }
      }
    }

    const dining = createDiningUnit()
    const diningTop = dining.zones.find((z) => z.id === 'dn-top')!
    const diningOh = dining.zones.find((z) => z.id === 'dn-oh')!
    expect(diningTop.curveRadiusMm).toBe(CORNER_CURVE_RADIUS_MM)
    expect(diningOh.curveRadiusMm).toBe(CORNER_CURVE_RADIUS_MM)
    expect(diningTop.bays.find((b) => b.id === 'dn-top-l')!.compartments[0]).toMatchObject({
      type: 'sliding',
      subtitle: expect.stringContaining('Bypass sliding'),
    })
    expect(diningTop.bays.find((b) => b.id === 'dn-top-r')!.compartments[0]).toMatchObject({
      type: 'sliding',
      curveRadiusMm: CORNER_CURVE_RADIUS_MM,
      blindCorner: { side: 'right', widthMm: CORNER_CURVE_RADIUS_MM },
    })
    expect(diningOh.bays.find((b) => b.id === 'dn-oh-r')!.compartments[0]).toMatchObject({
      type: 'sliding',
      curveRadiusMm: CORNER_CURVE_RADIUS_MM,
      blindCorner: { side: 'right', widthMm: CORNER_CURVE_RADIUS_MM },
    })
    const diningLayout = computeLayout(dining)
    expect(diningLayout.compartments.find((c) => c.compartment.id === 'dc1')?.leafWidthMm).toBeNull()
    expect(diningLayout.compartments.find((c) => c.compartment.id === 'dc2')?.leafWidthMm).toBeNull()
    expect(diningLayout.compartments.find((c) => c.compartment.id === 'dc5')?.leafWidthMm).toBeNull()
    expect(diningLayout.compartments.find((c) => c.compartment.id === 'dc6')?.leafWidthMm).toBeNull()
  })

  it('reconciles every shelfHeightsMm spec against its compartment height using 15 mm partition shelves', () => {
    const study = createStudyAlcoveUnit()
    const layouts = [
      computeLayout(study),
      ...study.returnWalls!.map((rw) => computeLayout(returnWallToUnit(study, rw))),
    ]
    const withShelves = layouts.flatMap((l) => l.compartments).filter((c) => c.compartment.shelfHeightsMm)
    expect(withShelves.length).toBeGreaterThanOrEqual(4)
    for (const cc of withShelves) {
      const tiers = cc.compartment.shelfHeightsMm!
      const total = tiers.reduce((a, b) => a + b, 0) + (tiers.length - 1) * PARTITION_PANEL_MM
      expect(total).toBe(cc.h)
    }
  })

  it('uses bayDividerMm when specified and defaults to unit.panels.partition otherwise', () => {
    const unit = createStudyAlcoveUnit()
    const layout = computeLayout(unit)
    // st-overhead has bayDividerMm = 18: void-l ends at 18 + 282 = 300, center bay starts at 300 + 18 = 318
    expect(layout.bayMap.get('st-oh-b')?.x).toBe(318)
    expect(layout.zoneMap.get('st-overhead')?.zone.bayDividerMm).toBe(STRUCTURAL_PANEL_MM)
    expect(layout.zoneMap.get('st-desk')?.zone.bayDividerMm).toBeUndefined()
    // st-desk uses default 15 mm divider: 18 + 719.5 + 15 = 752.5
    expect(layout.bayMap.get('st-d-r')?.x).toBe(752.5)
  })

  it('clamps leafWidthMm to 0 when blindCorner width exceeds bay width', () => {
    const unit = createStudyAlcoveUnit()
    const leftRw = unit.returnWalls![0]
    leftRw.zones[1].bays[1].compartments[0].blindCorner = { side: 'right', widthMm: 5000 }
    const layout = computeLayout(returnWallToUnit(unit, leftRw))
    expect(layout.compartments.find((c) => c.compartment.id === 'stl-c2')?.leafWidthMm).toBe(0)
  })

  it('warns when a fixture extends outside its bay width or zone height', () => {
    const unit = createStudyAlcoveUnit()
    const tray = unit.fixtures.find((f) => f.id === 'st-tray')!
    tray.widthMm = 2000
    tray.heightMm = 900
    const layout = computeLayout(unit)
    expect(layout.issues.some((i) => i.id === 'fixture-width-st-tray')).toBe(true)
    expect(layout.issues.some((i) => i.id === 'fixture-height-st-tray')).toBe(true)
  })

  it('warns when zone heights do not match totalHeightMm', () => {
    const unit = createStudyAlcoveUnit()
    unit.totalHeightMm = 3000
    const layout = computeLayout(unit)
    expect(layout.issues.some((i) => i.id === 'unit-height-mismatch')).toBe(true)
  })

  it('warns when bay compartment heights do not match inner zone height', () => {
    const unit = createStudyAlcoveUnit()
    unit.zones[1].bays[1].compartments[0].heightMm = 500
    const layout = computeLayout(unit)
    expect(layout.issues.some((i) => i.id === 'bay-height-st-oh-b')).toBe(true)
  })

  it('reconciles a newly created blank unit with zero warnings', () => {
    const unit = createBlankUnit('Spare Room')
    expect(unit.name).toBe('Spare Room')
    expect(computeLayout(unit).issues).toEqual([])
  })

  it('keeps Study Alcove return-wall LED callouts and 100 mm back offsets intact', () => {
    const unit = createStudyAlcoveUnit()
    for (const rw of unit.returnWalls!) {
      const leds = rw.lighting.filter((l) => l.kind === 'led-strip')
      expect(leds).toHaveLength(1)
      expect(leds[0]).toMatchObject({ backOffsetMm: 100, showCallout: true })
      const ceilingLights = rw.lighting.filter((l) => l.kind === 'ceiling-light')
      expect(ceilingLights).toHaveLength(1)
      expect(ceilingLights[0]).toMatchObject({ widthMm: 220, dropMm: 49, backOffsetMm: 750 })
    }
  })

  it('round-trips valid JSON via parseUnitJson and rejects malformed payloads', () => {
    const raw = JSON.stringify({
      name: 'Imported Unit',
      totalWidthMm: 1000,
      totalHeightMm: 2000,
      panels: { structural: STRUCTURAL_PANEL_MM, partition: PARTITION_PANEL_MM, deck: 30, plinth: 35 },
      zones: [],
    })
    const parsed = parseUnitJson(raw)
    expect(parsed.name).toBe('Imported Unit')
    expect(parsed.id).toMatch(/^unit-\d+$/)
    expect(parsed.fixtures).toEqual([])
    expect(parsed.grommets).toEqual([])
    expect(parsed.wireTrunks).toEqual([])
    expect(parsed.lighting).toEqual([])
    expect(parsed.wallPoints).toEqual([])

    expect(() => parseUnitJson('{"name":"Missing Fields"}')).toThrow(/Invalid unit JSON/)
    expect(() => parseUnitJson('not valid json')).toThrow()
    expect(() => validateUnitSchema({ ...createTvWallUnit(), panels: { structural: -1, partition: 15, deck: 30, plinth: 35 } })).toThrow(/panels/)
    for (const u of [createTvWallUnit(), createDiningUnit(), createStudyAlcoveUnit(), createBlankUnit()]) {
      expect(() => validateUnitSchema(u)).not.toThrow()
    }
  })

  it('round-trips an exported array of units via parseUnitsJson and rejects empty arrays', () => {
    const bundle = JSON.stringify([createTvWallUnit(), createStudyAlcoveUnit()])
    const parsed = parseUnitsJson(bundle)
    expect(parsed).toHaveLength(2)
    expect(parsed[0].id).not.toBe(parsed[1].id)
    expect(() => parseUnitsJson('[]')).toThrow(/empty/)
  })
})

describe('Dimensions & material rule verification across all units', () => {
  const allSeedUnits = [createTvWallUnit(), createDiningUnit(), createStudyAlcoveUnit()]
  const allWalls = allSeedUnits.flatMap((u) => [
    { name: u.name, unit: u },
    ...(u.returnWalls ?? []).map((rw) => ({ name: `${u.name} / ${rw.name}`, unit: returnWallToUnit(u, rw) })),
  ])

  it.each(allWalls)('satisfies exact panel, width, height, and zero-warning invariants for $name', ({ unit }) => {
    const layout = computeLayout(unit)
    expect(layout.issues.filter((i) => i.id !== 'light-clear-dn-ceiling-light')).toEqual([])
    expect(unit.panels.structural).toBe(STRUCTURAL_PANEL_MM)
    expect(unit.panels.partition).toBe(PARTITION_PANEL_MM)

    const allowedHorizontal = new Set([0, STRUCTURAL_PANEL_MM, unit.panels.deck, unit.panels.plinth])
    let expectedY = 0

    for (const cz of layout.zones) {
      const z = cz.zone
      expect(cz.y).toBeCloseTo(expectedY, 3)
      expectedY += cz.h

      expect(allowedHorizontal.has(z.topPanelThicknessMm)).toBe(true)
      expect(allowedHorizontal.has(z.bottomPanelThicknessMm)).toBe(true)
      if (z.bayDividerMm !== undefined) {
        expect([PARTITION_PANEL_MM, STRUCTURAL_PANEL_MM]).toContain(z.bayDividerMm)
      }

      const outerSide = z.useOuterPanels ? STRUCTURAL_PANEL_MM : 0
      const dividerT = z.bayDividerMm ?? PARTITION_PANEL_MM
      const widthSum =
        outerSide * 2 +
        cz.bays.reduce((sum, b) => sum + b.w, 0) +
        Math.max(0, cz.bays.length - 1) * dividerT
      expect(widthSum).toBeCloseTo(z.widthMm ?? unit.totalWidthMm, 1)

      for (const cb of cz.bays) {
        expect(cb.w).toBeGreaterThan(0)
        const shelfTotal = Math.max(0, cb.compartments.length - 1) * PARTITION_PANEL_MM
        const compSum =
          z.topPanelThicknessMm +
          z.bottomPanelThicknessMm +
          cb.compartments.reduce((sum, c) => sum + c.h, 0) +
          shelfTotal
        expect(compSum).toBeCloseTo(cz.h, 1)
        for (const cc of cb.compartments) {
          expect(cc.h).toBeGreaterThan(0)
          if (cc.compartment.blindCorner && cc.leafCount > 0) {
            expect(cc.leafWidthMm).toBeGreaterThan(0)
          }
        }
      }
    }

    expect(expectedY).toBeCloseTo(unit.totalHeightMm, 1)
  })

  it('flags non-standard structural/partition thicknesses, dividers, and mismatched shelf tiers via computeLayout', () => {
    const unit = createStudyAlcoveUnit()
    unit.panels.structural = 16
    unit.panels.partition = 12
    unit.zones[1].bayDividerMm = 22
    unit.zones[1].topPanelThicknessMm = 29
    unit.zones[1].bays[1].compartments[0].shelfHeightsMm = [200, 200, 200]
    const issueIds = new Set(computeLayout(unit).issues.map((i) => i.id))
    expect(issueIds.has('panel-structural')).toBe(true)
    expect(issueIds.has('panel-partition')).toBe(true)
    expect(issueIds.has('zone-divider-st-overhead')).toBe(true)
    expect(issueIds.has('zone-panel-st-overhead')).toBe(true)
    expect(issueIds.has('shelf-height-st-c1')).toBe(true)
  })

  it('reconciles U-shape Study Alcove cross-wall depths, blind corners, and overhead datum line', () => {
    const study = createStudyAlcoveUnit()
    const backLayout = computeLayout(study)
    const backOh = backLayout.zoneMap.get('st-overhead')!
    const [leftRw, rightRw] = study.returnWalls!

    // Back voids + 18 mm structural outer panel = exact return wall depth
    expect(STRUCTURAL_PANEL_MM + backLayout.bayMap.get('st-oh-void-l')!.w).toBe(leftRw.depthMm)
    expect(STRUCTURAL_PANEL_MM + backLayout.bayMap.get('st-oh-void-r')!.w).toBe(rightRw.depthMm)

    // Return blind corners + 18 mm structural outer panel = exact back overhead depth
    const leftOh = computeLayout(returnWallToUnit(study, leftRw)).zones[1]
    const rightOh = computeLayout(returnWallToUnit(study, rightRw)).zones[1]
    expect(STRUCTURAL_PANEL_MM + leftOh.bays[1].compartments[0].compartment.blindCorner!.widthMm).toBe(backOh.zone.depthMm)
    expect(STRUCTURAL_PANEL_MM + rightOh.bays[0].compartments[0].compartment.blindCorner!.widthMm).toBe(backOh.zone.depthMm)
  })

  it('selects the topmost multi-bay zone for top width dimensions and updates dynamically with layout edits', () => {
    // Dining Bench Unit has 3 bays right in zone 0 (dn-top) — must NOT show dn-oh widths
    const dining = createDiningUnit()
    const diningTopDim = selectTopDimensionZone(computeLayout(dining))
    expect(diningTopDim?.zone.id).toBe('dn-top')
    expect(diningTopDim?.bays.map((b) => b.w)).toEqual([682, 638.5, 638.5])

    // Resizing a top compartment bay must propagate straight into the top dimension values
    dining.zones[0].bays[1].widthMm = 500
    const resizedTopDim = selectTopDimensionZone(computeLayout(dining))
    expect(resizedTopDim?.bays.map((b) => b.w)).toEqual([682, 500, 777])

    // Units with a single-bay top filler skip to their overhead multi-bay zone
    const tvTopDim = selectTopDimensionZone(computeLayout(createTvWallUnit()))
    expect(tvTopDim?.zone.id).toBe('zone-overhead')
    expect(tvTopDim?.bays.map((b) => b.w)).toEqual([492.25, 492.25, 492.25, 567.25])

    const studyTopDim = selectTopDimensionZone(computeLayout(createStudyAlcoveUnit()))
    expect(studyTopDim?.zone.id).toBe('st-overhead')
    expect(studyTopDim?.bays.map((b) => b.w)).toEqual([282, 854, 282])
  })

  it.each(allWalls)('top dimension zone bay widths reconcile with totalWidthMm for $name', ({ unit }) => {
    const layout = computeLayout(unit)
    const topZone = selectTopDimensionZone(layout)
    expect(topZone).toBeDefined()
    const firstMultiBay = layout.zones.find((z) => z.bays.length > 1)
    if (firstMultiBay) expect(topZone?.zone.id).toBe(firstMultiBay.zone.id)
    const outerSide = topZone!.zone.useOuterPanels ? STRUCTURAL_PANEL_MM : 0
    const dividerT = topZone!.zone.bayDividerMm ?? PARTITION_PANEL_MM
    const sum =
      (topZone!.zone.xOffsetMm ?? 0) +
      outerSide * 2 +
      topZone!.bays.reduce((acc, b) => acc + b.w, 0) +
      Math.max(0, topZone!.bays.length - 1) * dividerT
    expect(sum).toBeCloseTo(unit.totalWidthMm, 1)
  })

  it('clears Dining pendant at 1050 mm, flags clash at 700 mm, and clears Study ceiling lights', () => {
    // Dining pendant (Ø250 mm @ 1050 mm from wall) clears split (1) door swing
    const dining = createDiningUnit()
    const dnLayout = computeLayout(dining)
    const dnLight = dining.lighting.find((l) => l.kind === 'ceiling-light')!
    // At 1050 mm, sliding (1,2)/(4,5) clear by +325 mm; only left-side #3 triggers a 16 mm 2D-only warning (clears sideways in 3D)
    expect(dnLight.backOffsetMm).toBe(1050)
    expect(dnLayout.issues.filter((i) => i.id !== `light-clear-${dnLight.id}`)).toEqual([])
    expect(dnLayout.issues.find((i) => i.id === `light-clear-${dnLight.id}`)?.message).toContain('by 16 mm')

    // Relocating back to the original 700 mm point triggers a much larger 366 mm clash warning
    dnLight.backOffsetMm = 700
    expect(computeLayout(dining).issues.find((i) => i.id === `light-clear-${dnLight.id}`)?.message).toContain('by 366 mm')

    // Study Back Philips light (Ø220×49 mm @ 1400 mm) clears horizontally & vertically (70 - 49 = 21 mm)
    const study = createStudyAlcoveUnit()
    const stLayout = computeLayout(study)
    expect(stLayout.issues).toEqual([])
    const stLight = study.lighting.find((l) => l.kind === 'ceiling-light')!
    const stOh = stLayout.zoneMap.get('st-overhead')!
    const stMaxLeaf = Math.max(...stOh.bays.flatMap((b) => b.compartments.map((c) => c.leafWidthMm ?? 0)))
    expect(stLight.backOffsetMm! - stLight.widthMm / 2 - (stOh.zone.depthMm + stMaxLeaf)).toBe(363)
    expect(stOh.y - stLight.dropMm!).toBe(21)

    // Study Left & Right Return Philips lights (Ø220×49 mm @ 750 mm) clear vertically under 70 mm filler
    for (const rw of study.returnWalls!) {
      const rwUnit = returnWallToUnit(study, rw)
      expect(computeLayout(rwUnit).issues).toEqual([])
      const rwLight = rwUnit.lighting.find((l) => l.kind === 'ceiling-light')!
      expect(computeLayout(rwUnit).zones[1].y - rwLight.dropMm!).toBe(21)

      // Drop exceeding 70 mm filler triggers clash warning when door reaches under light
      rwLight.dropMm = 80
      const hasClash = computeLayout(rwUnit).issues.some((i) => i.id === `light-clear-${rwLight.id}`)
      const rwMaxLeaf = Math.max(...computeLayout(rwUnit).zones[1].bays.flatMap((b) => b.compartments.map((c) => c.leafWidthMm ?? 0)))
      const reachesLight = rwUnit.zones[1].depthMm + rwMaxLeaf > rwLight.backOffsetMm! - rwLight.widthMm / 2
      expect(hasClash).toBe(reachesLight)
    }
  })

  it('derives worst-case door swing clearances from computed leafWidthMm across TV, Dining, and Study', () => {
    const study = createStudyAlcoveUnit()
    const cases = [
      { label: 'TV Wall', unit: createTvWallUnit(), zoneId: 'zone-overhead', expectedMax: 0 },
      { label: 'Dining Top', unit: createDiningUnit(), zoneId: 'dn-top', expectedMax: 0 },
      { label: 'Dining Overhead', unit: createDiningUnit(), zoneId: 'dn-oh', expectedMax: 341 },
      { label: 'Study Back', unit: study, zoneId: 'st-overhead', expectedMax: 427 },
      { label: 'Study Left', unit: returnWallToUnit(study, study.returnWalls![0]), zoneId: 'stl-oh', expectedMax: 379 },
      { label: 'Study Right', unit: returnWallToUnit(study, study.returnWalls![1]), zoneId: 'str-oh', expectedMax: 517 },
    ]

    for (const c of cases) {
      const layout = computeLayout(c.unit)
      const z = layout.zoneMap.get(c.zoneId)!
      const computedMax = Math.max(...z.bays.flatMap((b) => b.compartments.map((cc) => cc.leafWidthMm ?? 0)))
      expect(computedMax, c.label).toBe(c.expectedMax)
    }

    // TV fan warning dynamically reflects live door reach when switched from sliding to double-hinged (500 + 246.125 = ~746.1 mm)
    const tv = createTvWallUnit()
    const fan = tv.lighting.find((l) => l.kind === 'ceiling-fan')!
    tv.zones.find((z) => z.id === 'zone-overhead')!.bays[0].compartments[0].type = 'double-hinged'
    expect(computeLayout(tv).issues.find((i) => i.id === `fan-clear-${fan.id}`)?.message).toContain('~746.1 mm reach')

    // Adding R75 blind corner drops live reach to 500 + (492.25 - 75)/2 = 708.6 mm (clears 740 mm fan blade tip)
    tv.zones.find((z) => z.id === 'zone-overhead')!.bays[0].compartments[0].blindCorner = {
      side: 'right',
      widthMm: CORNER_CURVE_RADIUS_MM,
    }
    expect(computeLayout(tv).issues.some((i) => i.id === `fan-clear-${fan.id}`)).toBe(false)

    // Dining pendant clash warning dynamically reflects remaining hinged #3 (600 + 341 = 941 mm reach)
    const dining = createDiningUnit()
    const dnLight = dining.lighting.find((l) => l.kind === 'ceiling-light')!
    dnLight.backOffsetMm = 700
    expect(computeLayout(dining).issues.find((i) => i.id === `light-clear-${dnLight.id}`)?.message).toContain('~941 mm reach')
  })
})

