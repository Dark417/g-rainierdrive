import type { ChaseCameraConfig } from '../../engine/render';

export const chaseCameraConfig: ChaseCameraConfig = {
  distance: 12,
  height: 8,
  positionLag: 0.2,
  recenterDelay: 2,
  recenterTime: 1.5,
};

/** In the air (P12): far enough back to see the whole wing and the land under it. */
export const flightCameraConfig: ChaseCameraConfig = {
  distance: 20,
  height: 7,
  positionLag: 0.3,
  recenterDelay: 2,
  recenterTime: 1.5,
};

/** On foot (P11): near enough to see the person, low enough to see the street. */
export const footCameraConfig: ChaseCameraConfig = {
  distance: 4.5,
  height: 1.8,
  positionLag: 0.1,
  recenterDelay: 2,
  recenterTime: 1.5,
  lookAhead: 6,
  lookUp: 0.5,
  followTurn: 0.9,
};
