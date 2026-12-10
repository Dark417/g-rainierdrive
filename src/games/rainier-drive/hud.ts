// Tasks P1-11: the HUD, speed in mph and the name of the road under the car. Formatting is pure; createHud owns the DOM.
const MPS_TO_MPH = 2.23694;

/** HUD label of a road: its name, else its ref with "I 5" shown as "I-5", else an em dash. */
export function roadLabel(road: { name: string; ref: string }): string {
  if (road.name) return road.name;
  if (road.ref) return road.ref.replace(/\bI (\d)/g, 'I-$1');
  return '—';
}

/** Integer mph of |speed| (m/s), then the road label when the scene has one. */
export function hudText(speed: number, roadName?: string): string {
  const mph = `${Math.round(Math.abs(speed) * MPS_TO_MPH)} mph`;
  return roadName === undefined ? mph : `${mph} · ${roadName}`;
}

/** The `#hud` block, top left. */
export function createHud(): { update(speed: number, roadName?: string): void } {
  const el = document.createElement('div');
  el.id = 'hud';
  el.style.cssText = 'position:fixed;left:12px;top:12px;padding:6px 10px;background:#000a;color:#fff;font:16px monospace;border-radius:4px;z-index:5;pointer-events:none';
  document.body.appendChild(el);
  return {
    update(speed, roadName) {
      const t = hudText(speed, roadName);
      if (el.textContent !== t) el.textContent = t;
    },
  };
}
