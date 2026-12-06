// @vitest-environment happy-dom
import { expect, test } from 'vitest';
import { isPaletteShortcut, isSlashShortcut } from '@/lib/platform';

test('Cmd+K or Ctrl+K on any platform, as the button promises', () => {
  const k = { key: 'k', metaKey: false, ctrlKey: true, altKey: false };
  expect(isPaletteShortcut(k)).toBe(true);
  expect(isPaletteShortcut({ ...k, ctrlKey: false, metaKey: true })).toBe(true);
  expect(isPaletteShortcut({ ...k, key: 'K' })).toBe(true);
  expect(isPaletteShortcut({ ...k, altKey: true })).toBe(false);
  expect(isPaletteShortcut({ ...k, ctrlKey: false })).toBe(false);
  expect(isPaletteShortcut({ ...k, key: 'j' })).toBe(false);
});

test('slash is ignored while typing', () => {
  const input = document.createElement('input');
  const area = document.createElement('textarea');
  const editable = document.createElement('div');
  editable.setAttribute('contenteditable', 'true');
  expect(isSlashShortcut({ key: '/' }, document.body)).toBe(true);
  expect(isSlashShortcut({ key: '/' }, input)).toBe(false);
  expect(isSlashShortcut({ key: '/' }, area)).toBe(false);
  expect(isSlashShortcut({ key: '/' }, editable)).toBe(false);
  expect(isSlashShortcut({ key: 'k' }, document.body)).toBe(false);
});

test('slash with a modifier key is left to the browser', () => {
  for (const mod of ['metaKey', 'ctrlKey', 'altKey'])
    expect(isSlashShortcut({ key: '/', [mod]: true }, document.body)).toBe(false);
});
