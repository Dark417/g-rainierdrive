# Detail Plan (proposal)

> **Approved 2026-12-15** (inbox 17:15): D1 to D5 and D7 = A, D6 = B first. S0 and S1 are tasks P10-F12; S2 and S3 become a phase before P11.
>
> Goal from the user (inbox 2026-12-15 12:25): the visual detail of a small hand-made resort island, without giving up the big map. Planning only: no code and no tasks until the cards in section 7 are answered.

## Index

- [1. Where We Are](#1-where-we-are)
- [2. What Makes a Small Scene Look Good](#2-what-makes-a-small-scene-look-good)
- [3. Strategy](#3-strategy)
- [4. Kit and Generator](#4-kit-and-generator)
- [5. Vertical Slice](#5-vertical-slice)
- [6. Risks](#6-risks)
- [7. Decision Cards](#7-decision-cards)
- [8. Where This Fits](#8-where-this-fits)
- [9. References](#9-references)

---

## 1. Where We Are

Plain idea: the island looks rich because everything in it gets light, shade and small things. Our city has the right shapes, but flat light and empty streets.

| Part | Today (read in the code, 2026-12-15) | Gap |
|---|---|---|
| Light | One sun and ambient light, no shadows (`view.ts`) | ❌ nothing stands on the ground |
| Image | No antialiasing, no tone mapping, no ambient occlusion | ❌ hard edges, flat colours |
| Depth buffer | `logarithmicDepthBuffer: true`, needed for a 220 km view | 🟡 turns off early depth tests (section 6) |
| Buildings | OSM footprints pushed up to their height, one facade pattern | 🟡 right size, no doors, shops or roofs |
| Streets | Road, sidewalk, curb, medians, signs, lamps at night | 🟡 no crosswalks, trees, benches, parked cars |
| Landmarks | Built from boxes, cones and cylinders (`parts.ts`) | 🟡 readable from far, plain from near |

## 2. What Makes a Small Scene Look Good

- **Light before models.**
  - Shadows and ambient occlusion tie objects to the ground. They work on every object at once, also on the generic 99 % of the map.
  - Screen-space occlusion only darkens corners; soft bounced light needs a bake [1]. A bake fixes the sun, and our default is the real time in Seattle (card C4 = B). So: real-time light, no baked sun.
  - Cost: N8AO reports 0.7 ms for medium at 1080p on an Apple M5 Max, 2 to 4 times less at half resolution, and it works with a logarithmic depth buffer [2]. Our PC is not measured.
- **Few parts, used often.**
  - A terrace house can be a list of parts with sockets on one metre grid: a small file says which wall, window and door go where [3]. The same idea fits a generator.
  - One `InstancedMesh` per part and material: thousands of copies, one draw call.
  - `BatchedMesh` mixes shapes in one call, but users report 20 fps against 60 for a merged mesh in one large scene [4]. Use it only after measuring.
- **Detail by distance.**
  - A forest demo with about 200,000 trees draws meshes up to 100 units and flat pictures (impostors) beyond [5].
  - One impostor costs about 1 MB of texture or more [6]: fine for 5 tree kinds, not for every building.
- **One style.** Mixed sources look cheap. CC0 kits exist with over 300 city parts, in glTF [7], but they carry their own look.

## 3. Strategy

| Zone | Share of the map | What it gets |
|---|---|---|
| Everywhere | all | Better light: shadows near the car, ambient occlusion, tone mapping, antialiasing |
| City streets | towns | Generator with cheap rules: crosswalks, trees, parked cars, roof shapes |
| Hero zones | 4 places, about 1 km² each | Full kit: shop fronts, street furniture, better landmarks |
| Far | beyond 30 km | Silhouettes (P10 F7) |

- Order: light → kit for the slice → measure → more zones. Each step can be seen in the game.
- The starting ideas of the inbox hold, with two changes:
  - No baked light in hero zones, because the sun moves.
  - No IndexedDB at first: our road chunks are already built when needed, in 1 to 2 s. Add a cache only when a measurement asks for it.

## 4. Kit and Generator

Plain idea: a box of building blocks, and rules that place them from map data.

- **Input**: OSM tags. Useful: `height`, `building:levels`, `building:material`, `building:colour`, `roof:shape` [8]. Many buildings have only a footprint and a height, so each rule needs a default.
- **Seed**: the OSM id. The same building looks the same in every run, on every machine.
- **Output**: instance lists per chunk (part, position, turn, colour), loaded and dropped with the existing 2 km chunks.

| Kit | Modules | Placed by |
|---|---|---|
| Facade | ground floor (shop, lobby, garage), middle floor, top, corner, roof edge; 4 styles (glass tower, brick, wood house, warehouse) | footprint edges, height, kind |
| Street | crosswalk, stop line, manhole, hydrant, bench, bin, bus stop, traffic light | junctions, curb lines, OSM nodes where they exist |
| Green | 5 trees, 3 shrubs, grass tufts | medians, sidewalks, `natural=tree` |
| Cars | today's 9 models, parked | curb lines of residential and tertiary streets |

- The engine gets a generic "place modules along a line or on an outline"; the Seattle rules stay in `src/games/rainier-drive`.
- New map data (trees, street furniture) needs the PC, as P10 F1 does.

## 5. Vertical Slice

About 500 m around the Space Needle, to island level. Four steps, each with a check.

| Step | What | Check |
|---|---|---|
| S0 | Measure the PC: frame time and memory at 5 fixed spots | numbers in the report; they set the budget |
| S1 | Light: shadows within 150 m, occlusion, tone mapping, antialiasing | before and after pictures at noon, dusk and night; frame time within the card D5 budget |
| S2 | Street kit: crosswalks, trees, benches, lamps, parked cars | no module on a lane; P4 traffic and the P2 lap stay green |
| S3 | Facades and roofs for the slice, better Space Needle | pictures from 3 spots; start time at most 1 s longer |

- After S3 the user looks and decides: more zones, or stop.
- Parked cars and trees need collision rules. First version: parked cars are solid, small things are not.

## 6. Risks

| Risk | Level | Answer |
|---|---|---|
| The logarithmic depth buffer turns off early depth tests; one terrain scene with many sprites fell from 65 to 35 fps [9] | 🔴 | Measure in S0. Alternatives: `reversedDepthBuffer`, which our three.js (0.187) has, or two passes (far, then near) |
| Shadow distance: one map over 150 m is coarse, several maps draw the scene again | 🟡 | Start with one map that follows the car |
| Cloud sessions have no GPU | 🟡 | Speed is only measured on the PC; the cloud checks pictures and counts |
| The generator grows without end | 🟡 | Fixed module list per step; a new module needs a picture that shows what is missing |
| Start time (6.5 to 7 s in the cloud) | 🟡 | Modules are built per chunk after the first picture |

## 7. Decision Cards

| Card | Question | Options | Recommendation |
|---|---|---|---|
| D1 | Art style | A: clean low-poly with good light, plain colours, as the cars are now. B: photo textures. C: cartoon, with outlines | **A**: fits what we have, and generated parts look right in it. B needs textures for everything |
| D2 | Hero zones | A: Space Needle slice first, then Downtown + Pike Place, SeaTac, Paradise. B: all four at once. C: only Seattle | **A**: one zone proves the cost |
| D3 | Bake or runtime | A: all at runtime, seeded. B: hero zones baked to files. C: all baked | **A**: no data files; B later only if the start gets slow |
| D4 | Landmark models | A: made by our own script. B: CC0 kits for street furniture, own script for landmarks. C: downloaded models with other licences | **A**: one style, no licences. B saves about a day if the styles match |
| D5 | Budget | A: 30 fps stays, at most 25 ms a frame on the PC and 1.5 GB in the tab. B: 60 fps, at most 14 ms. C: no limit in hero zones | **A**: it is today's default; confirm after S0 |
| D6 | New dependency for ambient occlusion | A: N8AO (CC0). B: GTAO, which ships with three.js. C: none, shadows only | **B first**, A if it looks bad or is slow. A needs your yes as a new package |
| D7 | Order | A: S0 and S1 right after P10, S2 and S3 as a new phase before P11 (walking). B: all after P12. C: now, before F1 and F2 | **A**: light helps everything; walking gains most from detailed streets |

## 8. Where This Fits

- Place: after P10; it is what makes P11 (on foot) worth looking at.
- Time: S0 and S1 about 2 sessions, S2 about 3, S3 about 4. These are guesses until S0 is measured.
- I should be able to say: why light comes before models, why we do not bake, and what the depth buffer costs.

## 9. References

1. [Ambient occlusion vs lightmaps, three.js forum](https://discourse.threejs.org/t/ambient-oclusion-vs-lightmaps/31333)
2. [N8AO, README with timings](https://github.com/N8python/n8ao)
3. [Modular London terraces: sockets and assembly files](https://discourse.threejs.org/t/modular-london-terraces-in-three-js-sockets-assembly-files-and-meshopt-lods/94887) (written by the seller of the packs)
4. [BatchedMesh performance drop, three.js forum](https://discourse.threejs.org/t/significant-performance-drop-and-high-cpu-usage-with-batchedmesh/67324)
5. [A forest of octahedral impostors](https://discourse.threejs.org/t/a-forest-of-octahedral-impostors/85735)
6. [Open world in the browser, part 19: impostors](https://app.cinevva.com/blog/2026-05-04-open-world-browser-part-19-imposters)
7. [Quaternius Downtown City MegaKit, CC0](https://quaternius.com/packs/downtowncitymegakit.html)
8. [OSM wiki: Simple 3D Buildings](https://wiki.openstreetmap.org/wiki/Simple_3D_Buildings)
9. [Logarithmic depth buffer can degrade performance](https://discourse.threejs.org/t/beware-of-logarithmic-depth-buffer-it-can-degrade-scene-performance/88495)

Not checked: how the reference island itself was made; no page about it was found.
