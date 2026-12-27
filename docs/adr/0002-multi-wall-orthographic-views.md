# Linked 2D Orthographic Return Walls Over 3D Modelling

We represent multi-wall alcoves (such as a U-shaped study desk with wrap-around overhead cabinets) by attaching optional perpendicular **Return Walls** (`left`, `right`) and a top-down **Plan View** to a single **Unit**, rather than introducing a 3D scene engine or splitting one alcove into disconnected **Units**.

## Considered Options

- **3D modeler (Three.js / WebGL)**: visually appealing, but adds heavy dependencies, breaks crisp vector SVG export and dimension chains, and complicates printing sheets for carpenters and electricians on site.
- **Separate unrelated Units per wall**: simple for the schema, but fragments schedules, duplicates shared ceiling height/panel thickness rules, and cannot render a unified **Plan View** showing desk grommets relative to all three walls.
- **Linked 2D orthographic Return Walls + Plan View (selected)**: reuses the existing parametric **Elevation** and **Side Cross-Section** renderer for every wall, keeps SVG export and A3 printing razor-sharp, reconciles all carpentry and electrical items in one schedule, and adds a single lightweight top-down **Plan View** for horizontal coordinates (such as desk grommets and curved corner radii).
