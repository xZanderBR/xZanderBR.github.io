// Loaded on first use only, so React never runs during page load.
import { createRoot } from 'react-dom/client';
import CommandPalette from './CommandPalette';
import { paletteStore } from './store';
import type { PaletteData } from './types';

// The palette window renders into `container`, which survives page changes (BaseLayout's
// #palette-root is persisted). Rendered into <body>, the router would swap it away while open.
export function mountPalette(data: PaletteData, container: HTMLElement) {
  const host = container.appendChild(document.createElement('div'));
  createRoot(host).render(<CommandPalette {...data} container={container} />);
  return {
    open: () => paletteStore.set(true),
    close: () => paletteStore.set(false),
    toggle: () => paletteStore.set(!paletteStore.get()),
  };
}
