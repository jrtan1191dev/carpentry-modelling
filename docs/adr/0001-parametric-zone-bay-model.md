# Parametric Zone/Bay Model Over Freeform Vector Canvas

We chose a structured parametric model (a **Unit** composed of **Zones**, **Bays**, and **Compartments**, with explicit panel thicknesses and **Depths**) rather than a freeform drag-and-draw vector canvas.

## Considered Options

- **Freeform vector canvas** (Figma/Excalidraw-style rectangles and lines): flexible for arbitrary shapes, but forces manual math for panel thicknesses, manual dimension-chain updates, and separate manual drawing of the **Side Cross-Section**.
- **Parametric Zone/Bay model** (selected): guarantees internal clear dimensions and door leaf widths always reconcile with total **Unit** dimensions, automatically syncs the **Elevation** and **Side Cross-Section**, and produces accurate carpentry and electrical schedules from the same source of truth.
