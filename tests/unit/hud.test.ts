// Task P1-11: HUD formatting (speed in mph, road label).
import { describe, expect, it } from 'vitest';
import { hudText, roadLabel } from '../../src/games/rainier-drive/hud';

describe('HUD formatting (P1-11)', () => {
  it('road label: name, else ref with I 5 as I-5, else an em dash', () => {
    expect(roadLabel({ name: 'Alaskan Way', ref: 'SR 99' })).toBe('Alaskan Way');
    expect(roadLabel({ name: '', ref: 'I 5' })).toBe('I-5');
    expect(roadLabel({ name: '', ref: 'I 5;I 90' })).toBe('I-5;I-90');
    expect(roadLabel({ name: '', ref: 'SR 518' })).toBe('SR 518');
    expect(roadLabel({ name: '', ref: '' })).toBe('—');
  });

  it('speed: integer mph of the absolute speed; road only when given', () => {
    expect(hudText(0)).toBe('0 mph');
    expect(hudText(10)).toBe('22 mph'); // 22.37
    expect(hudText(-10)).toBe('22 mph');
    expect(hudText(26.8224, 'I-5')).toBe('60 mph · I-5');
    expect(hudText(1, '—')).toContain('—');
  });
});
