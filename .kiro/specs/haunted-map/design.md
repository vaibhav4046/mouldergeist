# Design: Haunted Map (Superseded Seed Spec -> Shipped Satellite + Three.js Atlas)

> **Status:** Early exploratory seed draft superseded by shipped `.kiro/specs/mouldergeist/design.md`, `.kiro/specs/first-place-hardening/design.md`, and `.kiro/specs/production-reliability-voice/design.md`. Retained for transparent Kiro spec history.

## Shipped Mapping Architecture
- **Base Imagery & Terrain:** Esri World Imagery Clarity (`z<=18`) + Esri World Imagery (`z18-19`) + AWS Terrarium DEM 3D terrain + OpenFreeMap Liberty hybrid labels/roads (`src/components/RadarMap.tsx`).
- **Unified Three.js WebGL CustomLayer:** `src/lib/three-satellite-layer.ts` mounts volumetric condensation mist plumes and a brass surveyor halo directly on MapLibre's live camera matrix.
- **Pin Placement Honesty:** `src/lib/radar-builder.ts` places pins deterministically within ~5-24 m of the UK postcode centroid (independent of array order) with visible UI disclosure that MHCLG open data is postcode-level.
- **Streaming Street Exploration:** `GET /api/radar/nearby` streams neighbouring England & Wales EPC postcodes on pan/Next Street while respecting Scotland and Northern Ireland boundaries (`src/components/RegionalBoundaryBanner.tsx`).
