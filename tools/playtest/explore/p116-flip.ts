// Tick-by-tick log of a full-lock wall-grind flip (P1-16 F7). I=<index in f-fulllock-wall-flip.json>, or
// JN=<junction id> HEADING=<rad> STEER=<+-1> SPEED=<m/s>.
import fs from 'node:fs';
import RAPIER from '@dimforge/rapier3d-compat';
import { open, ctl, roadWorld } from './common';
let ctrl: any = null;
const orig = (RAPIER.World.prototype as any).createVehicleController;
(RAPIER.World.prototype as any).createVehicleController = function (b: any) { ctrl = orig.call(this, b); return ctrl; };
(async () => {
  const reps = JSON.parse(fs.readFileSync('reports/playtest/261210-1919/replays/f-fulllock-wall-flip.json', 'utf8'));
  let r = reps[Number(process.env.I ?? 0)];
  if (process.env.JN) {
    const n = [...roadWorld().graph.nodes.values()].find((m) => m.id === Number(process.env.JN))!; const h = Number(process.env.HEADING);
    r = { spawn: { position: { x: n.pos.x, y: 1, z: n.pos.z }, rotation: { x: 0, y: Math.sin(-h / 2), z: 0, w: Math.cos(-h / 2) } }, spawnSpeed: Number(process.env.SPEED), steer: Number(process.env.STEER), throttle: 1, reproducedFlipTick: 400 };
  }
  const o = await open(); const car = o.scene.active; const raw = o.physics.raw as RAPIER.World;
  const b = raw.bodies.getAll().find(b => b.isDynamic())!; const chassis = b.collider(0);
  const wallsH = new Set<number>();
  raw.colliders.forEach(c => { if (c.shape.type === RAPIER.ShapeType.Compound) wallsH.add(c.handle); });
  car.spawn(r.spawn, r.spawnSpeed);
  const f = (v: number) => v.toFixed(2);
  for (let i = 0; i < (r.reproducedFlipTick ?? 400) + 10; i++) {
    o.scene.step(ctl(r.throttle, 0, r.steer));
    const s = car.state(); const q = s.pose.rotation; const av = b.angvel();
    const rightY = 2 * (q.x * q.y + q.w * q.z);
    const wh: string[] = [];
    for (let k = 0; k < 4; k++) {
      const g = ctrl.wheelGroundObject(k); const n = ctrl.wheelContactNormal(k); const cp = ctrl.wheelContactPoint(k); const hp = ctrl.wheelHardPoint(k);
      wh.push(`${['FL', 'FR', 'RL', 'RR'][k]}:${ctrl.wheelIsInContact(k) ? (g && wallsH.has(g.handle) ? 'W' : 'G') : '-'} F${(ctrl.wheelSuspensionForce(k) / 1000).toFixed(1)}k L${f(ctrl.wheelSuspensionLength(k))} hd${hp && cp ? f(Math.hypot(hp.x - cp.x, hp.y - cp.y, hp.z - cp.z)) : '?'} side${f(ctrl.wheelSideImpulse(k))} n${n ? f(n.y) : '?'}`);
    }
    const cn: string[] = [];
    raw.contactPair(chassis, raw.getCollider([...wallsH][0]), (m) => {
      const n = m.normal(); cn.push(`n(${f(n.x)},${f(n.y)},${f(n.z)})x${m.numContacts()}`);
      for (let j = 0; j < m.numContacts(); j++) cn.push(`d${f(m.contactDist(j))}`);
    });
    console.log(`${i} sp${f(s.speed)} y${f(s.pose.position.y)} up${f(s.upright)} rightY${f(rightY)} av(${f(av.x)},${f(av.y)},${f(av.z)}) vy${f(s.velocity.y)} | ${wh.join(' ')} | wall ${cn.join(' ')}`);
    if (s.upright < 0.3) break;
  }
  o.close();
})();
