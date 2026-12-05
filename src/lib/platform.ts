type ShortcutKey = Pick<KeyboardEvent, 'key' | 'metaKey' | 'ctrlKey' | 'altKey'>;

export function isMacLike(userAgent: string): boolean {
  return /Mac|iPhone|iPad/.test(userAgent);
}

// Cmd+K on Mac, Ctrl+K everywhere else.
export function isPaletteShortcut(e: ShortcutKey, mac: boolean): boolean {
  if (e.altKey || e.key.toLowerCase() !== 'k') return false;
  return mac ? e.metaKey : e.ctrlKey;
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
