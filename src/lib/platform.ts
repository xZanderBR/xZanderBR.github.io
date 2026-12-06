type ShortcutKey = Pick<KeyboardEvent, 'key' | 'metaKey' | 'ctrlKey' | 'altKey'>;

// Cmd+K or Ctrl+K on any platform, as the button's aria-keyshortcuts says. The button shows
// the one that fits the platform.
export function isPaletteShortcut(e: ShortcutKey): boolean {
  if (e.altKey || e.key.toLowerCase() !== 'k') return false;
  return e.metaKey || e.ctrlKey;
}

// "/" opens the palette unless the visitor is typing somewhere or holding a modifier.
export function isSlashShortcut(
  e: Pick<KeyboardEvent, 'key'> & Partial<Pick<KeyboardEvent, 'metaKey' | 'ctrlKey' | 'altKey'>>,
  target: EventTarget | null,
): boolean {
  if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return false;
  if (!(target instanceof Element)) return true;
  return !target.closest(
    'input, textarea, select, [contenteditable]:not([contenteditable="false"])',
  );
}
