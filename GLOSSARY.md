# Carpentry Modelling

A local-first 2D parametric modelling tool for describing built-in residential carpentry units to both a carpenter and an electrician from one shared drawing.

## Language

### Core Structure

**Unit**:
A single built-in carpentry structure (such as a TV wall, wardrobe, or study cabinet) defined by overall width, height, default panel thicknesses, and vertical **Zones**.
_Avoid_: Model, assembly, wall, cabinet

**Zone**:
A horizontal band spanning the full width of a **Unit**, stacked top-to-bottom (such as a top filler, overhead row, mid section, bottom console, or plinth), with its own height and default **Depth**.
_Avoid_: Row, band, section, tier

**Bay**:
A vertical column inside a **Zone**, separated from adjacent bays by structural dividers, that contains either stacked **Compartments** or an open **Cavity**.
_Avoid_: Column, stack, module

**Compartment**:
An individual enclosed or open storage box inside a **Bay** (or a single **Zone** cell), carrying a sequence number, door configuration, and internal clear dimensions.
_Avoid_: Box, cell, cabinet, cubby

**Cavity**:
An open structural recess inside a **Bay** (such as a TV alcove) or behind panels (such as a wire cavity) reserved for equipment, display, or cable routing rather than cabinet doors.
_Avoid_: Hole, cutout, gap

**Depth**:
The front-to-back dimension of a **Zone** or **Compartment**, rendered in the **Side Cross-Section**; changes in **Depth** between adjacent **Zones** produce a step-out or setback.
_Avoid_: Thickness (reserved for panels)

**Return Wall**:
An optional side wall (`left` or `right`) perpendicular to the back wall of a **Unit**, forming an L- or U-shaped alcove that shares the same ceiling height and **Panel Thickness Profile**.
_Avoid_: Side panel, wing wall

### Views & Audience

**Elevation**:
The straight-on front view of a **Unit** (or one of its **Return Walls**), showing total width and height, **Zones**, **Bays**, **Compartments**, doors, mounted **Fixtures**, and **Electrical Elements**.
_Avoid_: Front view, canvas

**Side Cross-Section**:
The depth-profile cut view aligned vertically beside the **Elevation**, showing ceiling clearances, **Depth** changes, internal shelf/plinth thicknesses, wall cavities, and **Leader Callouts**.
_Avoid_: Profile view, side view, section

**Plan View**:
The top-down horizontal view of a **Unit**, showing wall footprint, **Return Walls**, desk/console **Depth**, curved corner radii, and horizontal-surface **Grommets**.
_Avoid_: Overhead view, floor plan

**View Suite**:
The selectable set of 2D orthographic views available for a **Unit** (Back **Elevation**, Left/Right **Return Wall** **Elevations**, **Plan View**, and **Side Cross-Section**).
_Avoid_: Multi-view mode, camera angles

**Trade View**:
A filtered rendering mode of the same **Unit** tailored to a specific audience: **All**, **Carpentry**, or **Electrical**.
_Avoid_: Layer preset, filter mode

**Leader Callout**:
An external annotation card connected by a leader line to a specific height or feature on the **Side Cross-Section** (such as a top filler, grommet, panel thickness, or anchor zone).
_Avoid_: Tooltip, label, pin

### Equipment & Electrical

**Fixture**:
A piece of client equipment or its mounting hardware placed on or inside a **Unit** (such as a TV, soundbar, VESA anchor zone, or bracket batten) with explicit dimensions and offsets.
_Avoid_: Appliance, object, item

**Grommet**:
A circular cable pass-through hole drilled through a vertical wall/panel or horizontal surface (such as a desk tabletop), identified by a code (such as `G1` or `G3`), diameter, purpose (power, AV/data, or open), and location coordinates.
_Avoid_: Hole, port, outlet

**Wire Trunk**:
A concealed cable-routing path connecting two or more **Grommets** behind or through a **Unit**.
_Avoid_: Conduit, cable, line

**Lighting Element**:
An illuminated component integrated with or adjacent to a **Unit**, such as an LED strip mounted inside a **Cavity** or a ceiling track light positioned in the gap above the top filler.
_Avoid_: Lamp, light

**Wall Point**:
A wall-mounted electrical termination (power socket, light switch, or LAN/data point) positioned relative to the floor and **Unit** edge, with gang count and notes.
_Avoid_: Outlet, plug, socket (when speaking generically)

**Panel Thickness Profile**:
The set of named structural thicknesses on a **Unit** (structural carcass, internal partition/shelf, reinforced deck, plinth) used to calculate clear internal dimensions and draw panel edges.
_Avoid_: Board size, gauge

### Schedules

**Carpentry Schedule**:
The structured table derived from a **Unit** listing each **Compartment** (number, label, **Zone**, internal clear width/height/**Depth**, door type, leaf widths, and notes).
_Avoid_: Cut list (this is specification, not board-nesting optimization)

**Electrical Schedule**:
The structured table derived from a **Unit** listing all **Grommets**, **Wire Trunks**, **Lighting Elements**, and **Wall Points** with codes, specs, height-from-floor/offset coordinates, and wiring notes.
_Avoid_: BOM, circuit list
