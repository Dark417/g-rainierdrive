// Background scenery (Design Doc 4.6). Flat ground needs no three.js (runs headless); open-data loads data/cache/.
import type { Vec3 } from '../sim';

export interface SceneryStats {
  ready: boolean;
  tiles: number;
  buildings: number;
  landmarks: number;
}

export interface Scenery {
  readonly object3d: unknown; // three.Object3D; null for the flat ground (the game draws it as a box)
  /** `focus` = the place to load for (ahead of the car); `eye` = where the camera is now, `focus` when not given. */
  update(focus: Vec3, eye?: Vec3): void;
  heightAt(x: number, z: number): number | null; // null while tiles are not loaded
  /** Height of the coarse terrain where it is drawn, also where finer terrain is drawn too (one sees the higher one); null elsewhere. */
  coarseHeightAt?(x: number, z: number): number | null;
  setDetail(zone: 'fine' | 'medium' | 'coarse'): void;
  ready(): boolean;
  /** Fraction 0..1 of nearby scenery loaded (P2-13 progress bar). */
  progress?(): number;
  /** Live counts for `__rd.sceneryStats()` (P2-8..P2-11). */
  stats?(): SceneryStats;
  /** On while the player flies: the land on the horizon as it looks from high up (P12-F4-T3). */
  fromAbove?(on: boolean): void;
  dispose?(): void;
}

export function createFlatScenery(): Scenery {
  return {
    object3d: null,
    update() {},
    heightAt: () => 0,
    setDetail() {},
    ready: () => true,
    progress: () => 1,
    stats: () => ({ ready: true, tiles: 0, buildings: 0, landmarks: 0 }),
  };
}

export type { BackdropJson } from './backdrop';
export type { HighHorizonJson } from './high-horizon';
export { createOpenDataScenery } from './open-data';
export type { OpenDataScenery, OpenDataSceneryOptions, RoadHeightSample } from './open-data';
export { buildBuildingChunkData, createBuildingCellChunk, extrudeBuilding, lowestGround, parseBuildingColour, resolveBuildingHeight } from './buildings';
export type { BuildingCellChunk, BuildingInput, ExtrudedGeometryData } from './buildings';
export { FACADE_BUDGET_MS, FACADE_MAX_DEPTH, FACADE_RADIUS_M, FACADE_STYLES, FACADE_TILE_M, GABLE_MAX_H, appendFacade, buildFacadeData, createFacadeBuilder, LIT_SHARE, LIT_WINDOW_COLOR, appendLitWindows, litRoll, createFacadeLayer, facadeStyle, gableRing, indexFacadeTiles } from './facades';
export type { FacadeBuilder, FacadeLayer, FacadeStyle, FacadeTile } from './facades';
export { EARTH_RADIUS_M, RAINIER_SUMMIT, ROAD_BLEND_END_M, ROAD_FLAT_M, createRoadDistance, curvatureDrop, elevationAngle, farPoint, roadBlendedDrop } from './far';
export { buildCompoundModel, buildLandmarkLights, buildLandmarksGroup, partsBounds } from './parts';
export type { BoxPart, CompoundModelSpec, ConePart, CylinderPart, ModelBounds, PartSpec, TorusPart } from './parts';
export { createSignLayer } from './signs';
export { BAR_M, CROSSWALK_GAP_M, CROSSWALK_M, CROSSWALK_MIN_EDGE_M, DASH_GAP_M, DASH_M, JUNCTION_GAP_M, LINE_M, PAINT_LIFT, PARKING_M, STOP_GAP_M, STOP_M, crossSection, crossingAt, crossingsIn, edgeStrips, hasCrossing, isParkingStreet, junctionTrims, junctionTrimsNear, paintLines, paintMesh, quadMesh, quadsOverlap, stripsIn } from './road-paint';
export type { CrossSection, Crossing, PaintLine, PaintQuad, PaintStrip } from './road-paint';
export { createRoadPaintLayer } from './road-paint-layer';
export type { RoadPaintLayer } from './road-paint-layer';
export type { SignLayerHandle, SignSpec } from './signs';
export { createLampFinder, createStreetLampLayer } from './street-lamps';
export { createBarrierFinder, createBarrierLayer } from './guard-rails';
export type { BarrierFinder, BarrierKind, BarrierLayer, BarrierPiece, BarrierRule } from './guard-rails';
export { MAX_TREES, TREE_CROWN_FROM, createTreeFinder, createTreeLayer } from './trees';
export { BUILDING_CLEAR, SIGN_CLEAR, STREET_CROWN_MAX, STREET_TREE_KINDS, STREET_TREE_M, STREET_TREE_STEP, createFootprintIndex, createStreetTreeFinder, streetTreeObstacles } from './street-furniture';
export { FURNITURE_FROM_M, FURNITURE_JUNCTION_M, FURNITURE_TO_M, createFurnitureFinder, createFurnitureLayer } from './street-furniture';
export type { Furniture, FurnitureFinder, FurnitureKind, FurnitureLayer, StreetTreeOptions } from './street-furniture';
export { ROAD_CLEAR_M, createWideForestFinder } from './wide-forest';
export type { WideForestOptions } from './wide-forest';
export { HAZE_HEIGHTS, createValleyHaze } from './valley-haze';
export type { ValleyHaze } from './valley-haze';
export type { Tree, TreeFinder, TreeKind, TreeLayer, TreePlaceOptions } from './trees';
export type { LampFinder, StreetLamp, StreetLampLayer } from './street-lamps';
export {
  PRELOAD_LOOKAHEAD_S,
  distToBox,
  hasFineImagery,
  latLonToTile,
  preloadFocus,
  selectQuadtreeTiles,
  terrariumHeight,
  tileGeoBbox,
  tileLocalBounds,
  tileToLatLon,
} from './tiles';
export type { DetailZone, GeoBbox, QuadtreeOptions, TileBoundsLocal, TileId, TileProjector } from './tiles';
