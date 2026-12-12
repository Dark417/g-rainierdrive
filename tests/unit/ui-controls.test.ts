// Tasks P3-3: unit tests for pure UI state (help overlay, teleport menu, hide UI) and controls help entries.
import { describe, expect, it } from 'vitest';
import { CONTROLS_HELP, createUiState } from '../../src/games/rainier-drive';

describe('UI controls state (P3-3, F1.5, F6.6)', () => {
  it('toggles help, teleport, and hide-UI mutually exclusively and unhides when opening a panel', () => {
    const ui = createUiState();
    expect(ui.snapshot()).toEqual({ hidden: false, helpOpen: false, teleportOpen: false });

    expect(ui.toggleHelp()).toEqual({ hidden: false, helpOpen: true, teleportOpen: false });
    expect(ui.toggleTeleport()).toEqual({ hidden: false, helpOpen: false, teleportOpen: true });
    expect(ui.toggleHelp()).toEqual({ hidden: false, helpOpen: true, teleportOpen: false });
    expect(ui.toggleHelp()).toEqual({ hidden: false, helpOpen: false, teleportOpen: false });

    // Hiding UI closes any open panel
    ui.toggleTeleport();
    expect(ui.toggleHidden()).toEqual({ hidden: true, helpOpen: false, teleportOpen: false });

    // Opening help while hidden unhides UI
    expect(ui.toggleHelp()).toEqual({ hidden: false, helpOpen: true, teleportOpen: false });
    expect(ui.closePanels()).toEqual({ hidden: false, helpOpen: false, teleportOpen: false });
  });

  it('lists all core driving, camera, map, teleport, help, and hide-UI controls', () => {
    const text = CONTROLS_HELP.map((c) => `${c.key} ${c.action}`).join('\n');
    for (const token of ['W / S', 'A / D', 'Space', 'wheel', 'R', 'T', 'M', 'H', 'U', 'F9']) {
      expect(text, `missing control help for ${token}`).toContain(token);
    }
  });
});
