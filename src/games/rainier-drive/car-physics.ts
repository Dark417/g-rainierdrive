// The one CarPhysicsSpec of the game, read from data/cars.json (Design Doc 6).
import type { CarPhysicsSpec } from '../../engine/vehicle';
import cars from '../../../data/cars.json';

const { halfExtents: h, ...rest } = cars.physics;
export const carPhysics: CarPhysicsSpec = { ...rest, halfExtents: { x: h[0], y: h[1], z: h[2] } };
