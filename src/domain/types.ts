export type TradeView = 'all' | 'carpentry' | 'electrical'

export type Sizing = number | 'auto'

export type CompartmentType =
  | 'double-hinged'
  | 'single-hinged'
  | 'sliding'
  | 'drop-down'
  | 'drawer'
  | 'open-niche'
  | 'filler'
  | 'cavity'

export type SelectionTarget =
  | { kind: 'unit' }
  | { kind: 'zone'; id: string }
  | { kind: 'bay'; id: string; zoneId: string }
  | { kind: 'compartment'; id: string; bayId: string; zoneId: string }
  | { kind: 'fixture'; id: string }
  | { kind: 'grommet'; id: string }
  | { kind: 'wireTrunk'; id: string }
  | { kind: 'lighting'; id: string }
  | { kind: 'wallPoint'; id: string }
  | null

/** Global carpentry panel thickness rules (mm) reused across all units. */
export const STRUCTURAL_PANEL_MM = 18
export const PARTITION_PANEL_MM = 15
export const DEFAULT_DECK_PANEL_MM = 30
export const DEFAULT_PLINTH_PANEL_MM = 35
/** Standard floor-to-ceiling height (mm) across units. */
export const CEILING_HEIGHT_MM = 2800
/** Global door/drawer hardware rule reused across all units (not push-to-open). */
export const DOOR_HANDLE_STYLE = 'Handleless (bottom groove)'
/** Global rounded outer corner radius (mm) shared across TV, Dining & Study. */
export const CORNER_CURVE_RADIUS_MM = 75
/** Shared magnetic ceiling track light defaults and clearance threshold (mm). */
export const DEFAULT_TRACK_GAP_MM = 200
export const DEFAULT_TRACK_DROP_MM = 50
export const DEFAULT_TRACK_RAIL_MM = 6
export const TRACK_LIGHT_MIN_CLEAR_MM = 30
/** Minimum clear width (mm) for bays holding 2× IKEA DRÖNA boxes (330×380×330 mm) side-by-side + hinge clearance on both sides. */
export const DRONA_DOUBLE_MIN_WIDTH_MM = 690
/** Fixed flush top height (mm FFL) for the Dining backrest cushion (97 cm). */
export const DINING_BACKREST_TOP_FFL_MM = 970
/** Fixed bottom start height (mm FFL) for the Dining overhead unit (175 cm). */
export const DINING_OVERHEAD_BOTTOM_FFL_MM = 1750
/** Fixed bottom start height (mm FFL) for the Study Alcove U-shape overhead unit (1.5 m). */
export const STUDY_OVERHEAD_BOTTOM_FFL_MM = 1500
/** Fixed bottom start height (mm FFL) for the Study floating desk (60 cm). */
export const STUDY_DESK_BOTTOM_FFL_MM = 600
/** Minimum combined height (mm) for the Study floating desk (25 mm top + 125 mm drawers = 15 cm). */
export const STUDY_DESK_MIN_HEIGHT_MM = 150

export interface PanelThicknessProfile {
  structural: number
  partition: number
  deck: number
  plinth: number
}

export interface Compartment {
  id: string
  label: string
  type: CompartmentType
  heightMm: Sizing
  /** Override displayed sequence number; auto-numbered sequentially when omitted. */
  number?: number
  glass?: boolean
  darkGlass?: boolean
  led?: boolean
  hingeSide?: 'left' | 'right'
  subtitle?: string
  notes?: string
  showDimensions?: boolean
  /** Optional rounded outer corner radius in mm (rendered in Plan View). */
  curveRadiusMm?: number
  /** Optional blind-corner span (mm) that stays open inside with no door/partition. */
  blindCorner?: { side: 'left' | 'right'; widthMm: number }
  /** Optional clear internal shelf tier heights (mm, top-to-bottom), separated by `unit.panels.partition`. */
  shelfHeightsMm?: number[]
}

export interface Bay {
  id: string
  name: string
  widthMm: Sizing
  /** Optional hard minimum clear width (mm) enforced by computeLayout (e.g. storage box fit). */
  minWidthMm?: number
  compartments: Compartment[]
}

export interface Zone {
  id: string
  name: string
  heightMm: Sizing
  /** Optional width override in mm when narrower than unit.totalWidthMm (e.g. Dining bench under wider overhead). */
  widthMm?: number
  /** Optional X offset in mm from unit left edge (e.g. 50 mm left gap when aligned flush right). */
  xOffsetMm?: number
  /** Optional fixed start height from floor (mm FFL) for the zone's bottom edge. */
  bottomFromFloorMm?: number
  /** Optional minimum combined height (mm) enforced by computeLayout. */
  minHeightMm?: number
  depthMm: number
  topPanelThicknessMm: number
  topPanelLabel?: string
  bottomPanelThicknessMm: number
  bottomPanelLabel?: string
  /** Optional recessed cavity depth behind panels (e.g. 100 mm TV wire cavity). */
  wireCavityMm?: number
  useOuterPanels: boolean
  /** Optional vertical bay divider thickness in mm (defaults to `unit.panels.partition`). */
  bayDividerMm?: number
  bays: Bay[]
  showCallout?: boolean
  calloutTitle?: string
  calloutDetail?: string
  calloutTone?: 'blue' | 'slate' | 'amber' | 'sky'
  /** Optional rounded outer corner radius in mm (rendered in Plan View). */
  curveRadiusMm?: number
}

export interface Fixture {
  id: string
  label: string
  subtitle?: string
  zoneId: string
  bayId?: string
  /** X offset in mm from the left edge of its bay (or unit if bayId omitted). */
  xMm: number
  /** Y offset in mm from the top edge of its zone. */
  yMm: number
  widthMm: number
  heightMm: number
  /** Optional fixed flush height from floor (mm FFL) for the fixture's top edge. */
  topFromFloorMm?: number
  kind: 'tv' | 'soundbar' | 'vesa' | 'batten' | 'custom'
  notes?: string
  showCallout?: boolean
  calloutTitle?: string
  calloutDetail?: string
}

export interface Grommet {
  id: string
  code: string
  label: string
  purpose: 'power' | 'av' | 'open'
  diameterMm: number
  /** X position in mm from the unit's left edge. */
  xMm: number
  /** Y position in mm from the unit's top edge (ceiling). */
  yMm: number
  /** Surface orientation: vertical wall/panel (default) or horizontal desk tabletop. */
  surface?: 'wall' | 'desk'
  /** For horizontal desk grommets: center distance in mm from the back wall. */
  depthFromBackMm?: number
  zoneId?: string
  notes?: string
  showCallout?: boolean
  calloutTitle?: string
  calloutDetail?: string
}

export interface WireTrunk {
  id: string
  label: string
  fromGrommetIds: string[]
  toGrommetId: string
  /** Horizontal routing channel Y offset in mm from unit top. */
  channelYMm: number
  notes?: string
}

export interface LightingElement {
  id: string
  label: string
  kind: 'led-strip' | 'track-light' | 'ceiling-fan' | 'ceiling-light'
  /** X position in mm from unit's left edge. */
  xMm: number
  /** Y position in mm from unit's top edge (ceiling). */
  yMm: number
  widthMm: number
  /** Vertical drop height in mm (used by ceiling track lights). */
  dropMm?: number
  /** Rail thickness in mm (used by ceiling track lights). */
  railMm?: number
  /** Distance from unit front face in mm (used in side cross-section). */
  frontGapMm?: number
  /** Distance from unit back wall in mm (used for LED strip side cross-section). */
  backOffsetMm?: number
  /** Optional original ceiling point offset (mm from back wall) before swag/relocation. */
  originBackOffsetMm?: number
  notes?: string
  showCallout?: boolean
  calloutTitle?: string
  calloutDetail?: string
}

export interface WallPoint {
  id: string
  code: string
  label: string
  kind: 'socket' | 'switch' | 'lan'
  status?: 'existing' | 'new'
  gangs: number
  /** X position in mm from unit's left edge. */
  xMm: number
  /** Height from floor (FFL) in mm. */
  heightFromFloorMm: number
  notes?: string
}

export interface ReturnWall {
  id: string
  side: 'left' | 'right'
  name: string
  /** Forward length of the return wall along the side wall in mm. */
  widthMm: number
  depthMm: number
  curveRadiusMm?: number
  zones: Zone[]
  fixtures: Fixture[]
  lighting: LightingElement[]
  wallPoints: WallPoint[]
}

export interface Unit {
  id: string
  name: string
  subtitle?: string
  roomContext?: string
  totalWidthMm: number
  totalHeightMm: number
  panels: PanelThicknessProfile
  zones: Zone[]
  fixtures: Fixture[]
  grommets: Grommet[]
  wireTrunks: WireTrunk[]
  lighting: LightingElement[]
  wallPoints: WallPoint[]
  /** Optional ceiling structural beam to avoid (rendered on elevation & side cross-section). */
  structuralBeam?: {
    label: string
    heightMm: number
    depthMm: number
    side?: 'top' | 'top-left' | 'top-right'
    notes?: string
  }
  /** Optional gap between the left wall and unit edge (e.g. curtain space). */
  leftWallGap?: {
    widthMm: number
    label: string
  }
  /** Optional perpendicular return walls for L- or U-shaped alcoves. */
  returnWalls?: ReturnWall[]
  updatedAt: string
}

export interface ComputedCompartment {
  compartment: Compartment
  number: number
  zoneId: string
  zoneName: string
  bayId: string
  x: number
  y: number
  w: number
  h: number
  depthMm: number
  leafCount: number
  leafWidthMm: number | null
}

export interface ComputedBay {
  bay: Bay
  zoneId: string
  x: number
  y: number
  w: number
  h: number
  compartments: ComputedCompartment[]
}

export interface ComputedZone {
  zone: Zone
  y: number
  h: number
  innerY: number
  innerH: number
  bays: ComputedBay[]
}

export interface CalloutItem {
  id: string
  targetY: number
  cardY: number
  anchorX: number
  title: string
  detail: string
  tone: 'blue' | 'slate' | 'amber' | 'sky'
  audience: 'carpentry' | 'electrical' | 'both'
}

export interface ValidationIssue {
  id: string
  severity: 'error' | 'warning'
  message: string
}

export interface ComputedLayout {
  zones: ComputedZone[]
  compartments: ComputedCompartment[]
  zoneMap: Map<string, ComputedZone>
  bayMap: Map<string, ComputedBay>
  grommetMap: Map<string, Grommet>
  maxDepthMm: number
  issues: ValidationIssue[]
}
