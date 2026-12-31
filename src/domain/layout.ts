import {
  DEFAULT_TRACK_GAP_MM,
  PARTITION_PANEL_MM,
  STRUCTURAL_PANEL_MM,
  TRACK_LIGHT_MIN_CLEAR_MM,
  type CalloutItem,
  type Compartment,
  type ComputedBay,
  type ComputedCompartment,
  type ComputedLayout,
  type ComputedZone,
  type ReturnWall,
  type Sizing,
  type TradeView,
  type Unit,
  type ValidationIssue,
} from './types'

/** Returns non-door left/right trim widths (blind corner + opposite R-curve return). */
export function getCompartmentTrims(comp: Compartment): { leftTrimMm: number; rightTrimMm: number } {
  const bc = comp.blindCorner
  const leftTrimMm = bc?.side === 'left' ? bc.widthMm : 0
  const oppositeRightCurve =
    bc?.side === 'left' && comp.curveRadiusMm && bc.widthMm > comp.curveRadiusMm
      ? comp.curveRadiusMm
      : 0
  const rightTrimMm = bc?.side === 'right' ? bc.widthMm : oppositeRightCurve
  return { leftTrimMm, rightTrimMm }
}

/** Adapts a ReturnWall into a Unit-shaped slice so DiagramSvg renders it unchanged. */
export function returnWallToUnit(parent: Unit, wall: ReturnWall): Unit {
  return {
    id: `${parent.id}-${wall.id}`,
    name: `${parent.name} — ${wall.name}`,
    subtitle: `${wall.side === 'left' ? 'Left' : 'Right'} Return Wall Elevation & Section`,
    roomContext: parent.roomContext,
    totalWidthMm: wall.widthMm,
    totalHeightMm: parent.totalHeightMm,
    panels: parent.panels,
    zones: wall.zones,
    fixtures: wall.fixtures,
    grommets: [],
    wireTrunks: [],
    lighting: wall.lighting,
    wallPoints: wall.wallPoints,
    updatedAt: parent.updatedAt,
  }
}

/** Selects the topmost multi-bay zone for the Elevation top width dimension chain. */
export function selectTopDimensionZone(layout: ComputedLayout): ComputedZone | undefined {
  return layout.zones.find((z) => z.bays.length > 1) ?? layout.zones[1] ?? layout.zones[0]
}

const CALLOUT_CARD_HEIGHT = 60
const CALLOUT_MIN_GAP = 10
/** Horizontal offset from back wall so LED strip sits just in front of the wire cavity. */
export const LED_BACK_OFFSET_MM = 126

function resolveSizes(
  items: { heightOrWidth: Sizing }[],
  available: number,
  separatorTotal: number,
): number[] {
  const usable = Math.max(0, available - separatorTotal)
  let fixedSum = 0
  let autoCount = 0
  for (const item of items) {
    if (item.heightOrWidth === 'auto') autoCount += 1
    else fixedSum += item.heightOrWidth
  }
  const autoSize = autoCount > 0 ? Math.max(0, (usable - fixedSum) / autoCount) : 0
  return items.map((item) => (item.heightOrWidth === 'auto' ? autoSize : item.heightOrWidth))
}

function formatNumber(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1).replace(/\.0$/, '')
}

/**
 * Pure parametric layout resolver: computes exact mm coordinates for every
 * Zone, Bay, and Compartment, plus reconciliation and clearance warnings.
 */
export function computeLayout(unit: Unit): ComputedLayout {
  const issues: ValidationIssue[] = []
  const zoneHeights = resolveSizes(
    unit.zones.map((z) => ({ heightOrWidth: z.heightMm })),
    unit.totalHeightMm,
    0,
  )

  const sumZones = zoneHeights.reduce((acc, h) => acc + h, 0)
  if (Math.abs(sumZones - unit.totalHeightMm) > 0.5) {
    issues.push({
      id: 'unit-height-mismatch',
      severity: 'warning',
      message: `Zone heights sum to ${formatNumber(sumZones)} mm vs unit height ${unit.totalHeightMm} mm.`,
    })
  }

  if (unit.panels.structural !== STRUCTURAL_PANEL_MM) {
    issues.push({
      id: 'panel-structural',
      severity: 'warning',
      message: `Structural panel thickness is ${unit.panels.structural} mm (expected global rule ${STRUCTURAL_PANEL_MM} mm).`,
    })
  }
  if (unit.panels.partition !== PARTITION_PANEL_MM) {
    issues.push({
      id: 'panel-partition',
      severity: 'warning',
      message: `Partition panel thickness is ${unit.panels.partition} mm (expected global rule ${PARTITION_PANEL_MM} mm).`,
    })
  }
  const allowedHorizontal = new Set([0, STRUCTURAL_PANEL_MM, unit.panels.deck, unit.panels.plinth])

  const zones: ComputedZone[] = []
  const compartments: ComputedCompartment[] = []
  const zoneMap = new Map<string, ComputedZone>()
  const bayMap = new Map<string, ComputedBay>()
  const grommetMap = new Map<string, (typeof unit.grommets)[number]>()

  for (const g of unit.grommets) {
    grommetMap.set(g.id, g)
    if (g.xMm < 0 || g.xMm > unit.totalWidthMm || g.yMm < 0 || g.yMm > unit.totalHeightMm) {
      issues.push({
        id: `grommet-oob-${g.id}`,
        severity: 'warning',
        message: `Grommet ${g.code} is outside unit bounds (${unit.totalWidthMm}×${unit.totalHeightMm} mm).`,
      })
    }
  }

  let cursorY = 0
  let nextNumber = 1
  let maxDepthMm = 0

  for (let zi = 0; zi < unit.zones.length; zi++) {
    const zone = unit.zones[zi]
    const zoneH = zoneHeights[zi]
    if (zone.depthMm > maxDepthMm) maxDepthMm = zone.depthMm

    const innerY = cursorY + zone.topPanelThicknessMm
    const innerH = Math.max(0, zoneH - zone.topPanelThicknessMm - zone.bottomPanelThicknessMm)
    const outerSide = zone.useOuterPanels ? unit.panels.structural : 0
    const dividerT = zone.bayDividerMm ?? unit.panels.partition
    if (!allowedHorizontal.has(zone.topPanelThicknessMm) || !allowedHorizontal.has(zone.bottomPanelThicknessMm)) {
      issues.push({
        id: `zone-panel-${zone.id}`,
        severity: 'warning',
        message: `${zone.name}: top/bottom panel thickness (${zone.topPanelThicknessMm}/${zone.bottomPanelThicknessMm} mm) violates allowed rules.`,
      })
    }
    if (zone.bayDividerMm !== undefined && zone.bayDividerMm !== STRUCTURAL_PANEL_MM && zone.bayDividerMm !== PARTITION_PANEL_MM) {
      issues.push({
        id: `zone-divider-${zone.id}`,
        severity: 'warning',
        message: `${zone.name}: bay divider thickness ${zone.bayDividerMm} mm must be ${PARTITION_PANEL_MM} mm or ${STRUCTURAL_PANEL_MM} mm.`,
      })
    }
    const baySeparatorTotal =
      outerSide * 2 + Math.max(0, zone.bays.length - 1) * dividerT

    const zoneW = zone.widthMm ?? unit.totalWidthMm
    const bayWidths = resolveSizes(
      zone.bays.map((b) => ({ heightOrWidth: b.widthMm })),
      zoneW,
      baySeparatorTotal,
    )

    const baySum = bayWidths.reduce((a, b) => a + b, 0) + baySeparatorTotal
    if (zone.bays.length > 0 && Math.abs(baySum - zoneW) > 0.5) {
      issues.push({
        id: `zone-width-${zone.id}`,
        severity: 'warning',
        message: `${zone.name}: bay widths + panels sum to ${formatNumber(baySum)} mm vs ${zoneW} mm.`,
      })
    }

    const computedBays: ComputedBay[] = []
    let cursorX = (zone.xOffsetMm ?? 0) + outerSide

    for (let bi = 0; bi < zone.bays.length; bi++) {
      const bay = zone.bays[bi]
      const bayW = bayWidths[bi]
      if (bay.minWidthMm !== undefined && bayW < bay.minWidthMm - 0.5) {
        issues.push({
          id: `bay-min-width-${bay.id}`,
          severity: 'warning',
          message: `${zone.name} / ${bay.name}: clear width ${formatNumber(bayW)} mm is below minimum ${bay.minWidthMm} mm.`,
        })
      }
      const shelfTotal = Math.max(0, bay.compartments.length - 1) * unit.panels.partition
      const compHeights = resolveSizes(
        bay.compartments.map((c) => ({ heightOrWidth: c.heightMm })),
        innerH,
        shelfTotal,
      )

      const compSum = compHeights.reduce((a, b) => a + b, 0) + shelfTotal
      if (bay.compartments.length > 0 && Math.abs(compSum - innerH) > 0.5) {
        issues.push({
          id: `bay-height-${bay.id}`,
          severity: 'warning',
          message: `${zone.name} / ${bay.name}: compartments + shelves sum to ${formatNumber(compSum)} mm vs ${formatNumber(innerH)} mm.`,
        })
      }

      const bayComps: ComputedCompartment[] = []
      let compY = innerY

      for (let ci = 0; ci < bay.compartments.length; ci++) {
        const comp = bay.compartments[ci]
        const compH = compHeights[ci]
        if (comp.shelfHeightsMm && comp.shelfHeightsMm.length > 1) {
          const shelfSum = comp.shelfHeightsMm.reduce((a, b) => a + b, 0) + (comp.shelfHeightsMm.length - 1) * unit.panels.partition
          if (Math.abs(shelfSum - compH) > 0.5) {
            issues.push({
              id: `shelf-height-${comp.id}`,
              severity: 'warning',
              message: `${comp.label}: shelf tiers + ${unit.panels.partition} mm shelves sum to ${formatNumber(shelfSum)} mm vs ${formatNumber(compH)} mm.`,
            })
          }
        }
        const isNumbered = comp.type !== 'filler' && comp.type !== 'cavity'
        const assignedNumber = comp.number ?? (isNumbered ? nextNumber++ : 0)
        const leafCount = comp.type === 'double-hinged' ? 2 : comp.type === 'single-hinged' ? 1 : 0
        const { leftTrimMm, rightTrimMm } = getCompartmentTrims(comp)
        const doorOpeningW = Math.max(0, bayW - leftTrimMm - rightTrimMm)
        const leafWidthMm = leafCount > 0 ? doorOpeningW / leafCount : null

        const cc: ComputedCompartment = {
          compartment: comp,
          number: assignedNumber,
          zoneId: zone.id,
          zoneName: zone.name,
          bayId: bay.id,
          x: cursorX,
          y: compY,
          w: bayW,
          h: compH,
          depthMm: zone.depthMm,
          leafCount,
          leafWidthMm,
        }
        bayComps.push(cc)
        compartments.push(cc)
        compY += compH + unit.panels.partition
      }

      const cb: ComputedBay = { bay, zoneId: zone.id, x: cursorX, y: innerY, w: bayW, h: innerH, compartments: bayComps }
      computedBays.push(cb)
      bayMap.set(bay.id, cb)
      cursorX += bayW + dividerT
    }

    const cz: ComputedZone = { zone, y: cursorY, h: zoneH, innerY, innerH, bays: computedBays }
    if (zone.bottomFromFloorMm !== undefined) {
      const actualBottomFflMm = unit.totalHeightMm - (cursorY + zoneH)
      if (Math.abs(actualBottomFflMm - zone.bottomFromFloorMm) > 0.5) {
        issues.push({
          id: `zone-bottom-ffl-${zone.id}`,
          severity: 'warning',
          message: `${zone.name} bottom sits at ${formatNumber(actualBottomFflMm)} mm FFL instead of fixed ${zone.bottomFromFloorMm} mm FFL.`,
        })
      }
    }
    if (zone.minHeightMm !== undefined && zoneH < zone.minHeightMm - 0.5) {
      issues.push({
        id: `zone-min-height-${zone.id}`,
        severity: 'warning',
        message: `${zone.name} height ${formatNumber(zoneH)} mm is below minimum ${zone.minHeightMm} mm.`,
      })
    }
    zones.push(cz)
    zoneMap.set(zone.id, cz)
    cursorY += zoneH
  }

  for (const fx of unit.fixtures) {
    const cz = zoneMap.get(fx.zoneId)
    if (!cz) continue
    const cb = fx.bayId ? bayMap.get(fx.bayId) : undefined
    const containerW = cb ? cb.w : (cz.zone.widthMm ?? unit.totalWidthMm)
    if (fx.xMm < 0 || fx.xMm + fx.widthMm > containerW + 0.5) {
      issues.push({
        id: `fixture-width-${fx.id}`,
        severity: 'warning',
        message: `${fx.label} extends outside its ${cb ? cb.bay.name : cz.zone.name} width (${formatNumber(containerW)} mm).`,
      })
    }
    if (fx.yMm < 0 || fx.yMm + fx.heightMm > cz.h + 0.5) {
      issues.push({
        id: `fixture-height-${fx.id}`,
        severity: 'warning',
        message: `${fx.label} extends outside ${cz.zone.name} height (${formatNumber(cz.h)} mm).`,
      })
    }
    if (fx.topFromFloorMm !== undefined) {
      const actualTopFflMm = unit.totalHeightMm - (cz.y + fx.yMm)
      if (Math.abs(actualTopFflMm - fx.topFromFloorMm) > 0.5) {
        issues.push({
          id: `fixture-top-ffl-${fx.id}`,
          severity: 'warning',
          message: `${fx.label} top sits at ${formatNumber(actualTopFflMm)} mm FFL instead of fixed ${fx.topFromFloorMm} mm FFL.`,
        })
      }
    }
  }

  // Track light clearance check against top filler and overhead door leaf swing
  const firstZone = zones[0]
  const overheadZone = zones[1]
  const maxOverheadLeafMm = overheadZone
    ? Math.max(
        0,
        ...overheadZone.bays.flatMap((b) =>
          b.compartments.map((c) => c.leafWidthMm ?? 0),
        ),
      )
    : 0
  for (const light of unit.lighting) {
    if (!firstZone || light.dropMm === undefined) continue
    if (light.kind === 'track-light') {
      const clearMm = firstZone.h - light.dropMm
      const gapMm = light.frontGapMm ?? DEFAULT_TRACK_GAP_MM
      if (clearMm < TRACK_LIGHT_MIN_CLEAR_MM) {
        const swingNote =
          maxOverheadLeafMm > gapMm
            ? ` Door leaf (~${formatNumber(maxOverheadLeafMm)} mm) swings past ${gapMm} mm track gap.`
            : ''
        issues.push({
          id: `track-clear-${light.id}`,
          severity: 'warning',
          message: `${light.label} leaves only ${formatNumber(clearMm)} mm under rail (recommended ≥ ${TRACK_LIGHT_MIN_CLEAR_MM} mm).${swingNote}`,
        })
      }
    } else if (light.kind === 'ceiling-fan' && overheadZone && light.backOffsetMm !== undefined) {
      const bladeTipFromWallMm = light.backOffsetMm - light.widthMm / 2
      const doorReachMm = overheadZone.zone.depthMm + maxOverheadLeafMm
      const horizOverlapMm = doorReachMm - bladeTipFromWallMm
      const vertClearMm = firstZone.h - light.dropMm
      if (horizOverlapMm > 0 && vertClearMm < TRACK_LIGHT_MIN_CLEAR_MM) {
        const recFillerMm = Math.ceil((light.dropMm + 20) / 10) * 10
        issues.push({
          id: `fan-clear-${light.id}`,
          severity: 'warning',
          message: `${light.label} blade tip (${formatNumber(bladeTipFromWallMm)} mm from wall) overlaps open door (~${formatNumber(doorReachMm)} mm reach) by ${formatNumber(horizOverlapMm)} mm within ${light.dropMm} mm fan drop. Use ≥ ${recFillerMm} mm top filler, narrower doors, or a smaller fan.`,
        })
      }
    } else if (light.kind === 'ceiling-light' && light.backOffsetMm !== undefined) {
      const doorZone = zones.find((cz) => cz.bays.some((b) => b.compartments.some((c) => (c.leafWidthMm ?? 0) > 0)))
      if (!doorZone) continue
      const maxLeafMm = Math.max(0, ...doorZone.bays.flatMap((b) => b.compartments.map((c) => c.leafWidthMm ?? 0)))
      const lightEdgeFromWallMm = light.backOffsetMm - light.widthMm / 2
      const doorReachMm = doorZone.zone.depthMm + maxLeafMm
      const horizOverlapMm = doorReachMm - lightEdgeFromWallMm
      const vertClearMm = doorZone.y - light.dropMm
      if (horizOverlapMm > 0 && vertClearMm < 0) {
        issues.push({
          id: `light-clear-${light.id}`,
          severity: 'warning',
          message: `${light.label} (${formatNumber(lightEdgeFromWallMm)} mm from wall, ${light.dropMm} mm drop) clashes with open door (~${formatNumber(doorReachMm)} mm reach, ${formatNumber(doorZone.y)} mm filler) by ${formatNumber(horizOverlapMm)} mm horizontally.`,
        })
      }
    }
  }

  return { zones, compartments, zoneMap, bayMap, grommetMap, maxDepthMm, issues }
}

/**
 * Generates collision-avoiding Leader Callouts for the Side Cross-Section,
 * filtered to match the active Trade View.
 */
export function computeCallouts(
  unit: Unit,
  layout: ComputedLayout,
  tradeView: TradeView,
  sectionRightX: number,
): CalloutItem[] {
  const raw: Omit<CalloutItem, 'cardY'>[] = []

  for (const cz of layout.zones) {
    const z = cz.zone
    if (z.showCallout && z.calloutTitle) {
      raw.push({
        id: `zone-${z.id}`,
        targetY: cz.y + cz.h / 2,
        anchorX: sectionRightX - z.depthMm / 2,
        title: z.calloutTitle,
        detail: z.calloutDetail ?? `${z.depthMm} mm depth`,
        tone: z.calloutTone ?? 'slate',
        audience: 'carpentry',
      })
    }
    if (z.wireCavityMm && z.wireCavityMm > 0) {
      raw.push({
        id: `cavity-${z.id}`,
        targetY: cz.y + 180,
        anchorX: sectionRightX - z.wireCavityMm / 2,
        title: `${z.wireCavityMm} mm WIRE CAVITY`,
        detail: 'Hidden cable routing behind TV',
        tone: 'slate',
        audience: 'both',
      })
    }
    if (z.topPanelLabel) {
      raw.push({
        id: `top-panel-${z.id}`,
        targetY: cz.y + z.topPanelThicknessMm / 2,
        anchorX: sectionRightX - 10,
        title: `${z.topPanelThicknessMm} mm ${z.topPanelLabel}`,
        detail: 'Reinforced structural panel',
        tone: 'amber',
        audience: 'carpentry',
      })
    }
    if (z.bottomPanelLabel) {
      raw.push({
        id: `bot-panel-${z.id}`,
        targetY: cz.y + cz.h - z.bottomPanelThicknessMm / 2,
        anchorX: sectionRightX - 10,
        title: `${z.bottomPanelThicknessMm} mm ${z.bottomPanelLabel}`,
        detail: 'Structural toe-kick base',
        tone: 'amber',
        audience: 'carpentry',
      })
    }
  }

  for (const light of unit.lighting) {
    if (!light.showCallout || !light.calloutTitle) continue
    raw.push({
      id: `light-${light.id}`,
      targetY: light.yMm,
      anchorX: sectionRightX - (light.backOffsetMm ?? LED_BACK_OFFSET_MM),
      title: light.calloutTitle,
      detail: light.calloutDetail ?? light.notes ?? '',
      tone: 'amber',
      audience: 'electrical',
    })
  }

  for (const fx of unit.fixtures) {
    if (!fx.showCallout || !fx.calloutTitle) continue
    const cz = layout.zoneMap.get(fx.zoneId)
    if (!cz) continue
    raw.push({
      id: `fx-${fx.id}`,
      targetY: cz.y + fx.yMm + fx.heightMm / 2,
      anchorX: sectionRightX - 50,
      title: fx.calloutTitle,
      detail: fx.calloutDetail ?? fx.notes ?? '',
      tone: 'blue',
      audience: 'both',
    })
  }

  // Group nearby grommets so TV grommets and soundbar grommets stay compact
  const seenCalloutTitles = new Set<string>()
  for (const g of unit.grommets) {
    if (!g.showCallout || !g.calloutTitle || seenCalloutTitles.has(g.calloutTitle)) continue
    seenCalloutTitles.add(g.calloutTitle)
    raw.push({
      id: `grommet-${g.id}`,
      targetY: g.yMm,
      anchorX: sectionRightX - 100,
      title: g.calloutTitle,
      detail: g.calloutDetail ?? g.notes ?? `${g.diameterMm} mm Ø`,
      tone: 'sky',
      audience: 'electrical',
    })
  }

  // Add middle shelf callout for any zone whose bays contain a partition shelf
  const consoleZone = layout.zones.find((cz) => cz.zone.id === 'zone-console')
  if (consoleZone && consoleZone.bays[0]?.compartments.length >= 2) {
    const firstComp = consoleZone.bays[0].compartments[0]
    raw.push({
      id: 'console-mid-shelf',
      targetY: firstComp.y + firstComp.h + unit.panels.partition / 2,
      anchorX: sectionRightX - 10,
      title: `${unit.panels.partition} mm MIDDLE SHELF`,
      detail: 'Internal horizontal partition',
      tone: 'amber',
      audience: 'carpentry',
    })
  }

  const filtered = raw.filter(
    (item) => tradeView === 'all' || item.audience === 'both' || item.audience === tradeView,
  )

  filtered.sort((a, b) => a.targetY - b.targetY)

  // Forward pass to push overlapping callouts down
  const placed: CalloutItem[] = []
  let minNextY = 20
  for (const item of filtered) {
    const idealY = item.targetY - CALLOUT_CARD_HEIGHT / 2
    const cardY = Math.max(idealY, minNextY)
    placed.push({ ...item, cardY })
    minNextY = cardY + CALLOUT_CARD_HEIGHT + CALLOUT_MIN_GAP
  }
  return placed
}
