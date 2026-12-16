// The one CarPhysicsSpec of the game's cars, read from data/cars.json (Design Doc 6), and the motorcycle's (P10-F11-T1).
import type { CarPhysicsSpec } from '../../engine/vehicle';
import cars from '../../../data/cars.json';
import motorcycles from '../../../data/motorcycles.json';

const specOf = <T extends { halfExtents: number[] }>({ halfExtents: h, ...rest }: T) => ({ ...rest, halfExtents: { x: h[0], y: h[1], z: h[2] } });
export const carPhysics: CarPhysicsSpec = specOf(cars.physics);
export const motorcyclePhysics: CarPhysicsSpec = specOf(motorcycles.physics);
