// Tasks P1-11: the HUD, speed in mph and the name of the road under the car. Formatting is pure; createHud owns the DOM.
const MPS_TO_MPH = 2.23694;

/** HUD label of a road: its name, else its ref with "I 5" shown as "I-5", else an em dash. */
export function roadLabel(road: { name: string; ref: string }): string {
  if (road.name) return road.name;
  if (road.ref) return road.ref.replace(/\bI (\d)/g, 'I-$1');
  return '—';
}

/** Integer mph of |speed| (m/s), then the road label when the scene has one, then `4x` when fast-forwarding. In the air: height over the ground and climb in place of the road. */
export function hudText(speed: number, roadName?: string, timeScale = 1, flight?: { height: number; climb: number } | null): string {
  const mph = `${Math.round(Math.abs(speed) * MPS_TO_MPH)} mph`;
  const climb = flight ? Math.round(flight.climb * 10) / 10 || 0 : 0; // (|| 0: no "-0.0")
  const base = flight ? `${mph} · ${Math.max(0, Math.round(flight.height))} m up · ${climb > 0 ? '↑' : climb < 0 ? '↓' : ''}${Math.abs(climb).toFixed(1)} m/s` : roadName === undefined ? mph : `${mph} · ${roadName}`;
  return timeScale > 1 ? `${base} · ${timeScale}×` : base;
}

/** The `#hud` block, top left. No landmark names: the user wants only real road signs (P10-F8-T1, 2026-12-15). */
export function createHud(): { update(speed: number, roadName?: string, timeScale?: number, flight?: { height: number; climb: number } | null): void } {
  const el = document.createElement('div');
  el.id = 'hud';
  el.style.cssText = 'position:fixed;left:12px;top:12px;padding:6px 10px;background:#000a;color:#fff;font:16px monospace;border-radius:4px;z-index:5;pointer-events:none';
  document.body.appendChild(el);
  return {
    update(speed, roadName, timeScale, flight) {
      const t = hudText(speed, roadName, timeScale, flight);
      if (el.textContent !== t) el.textContent = t;
    },
  };
}
