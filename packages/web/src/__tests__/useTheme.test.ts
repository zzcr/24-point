import { describe, expect, it } from 'vitest';
import {
  applyThemeToDocument,
  isLightTheme,
  nextToggleTheme,
  resolveTheme,
  THEME_IDS,
  THEME_OPTIONS,
  type ThemeId,
} from '@/composables/useTheme';

interface FakeClassList {
  values: Set<string>;
  toggle(name: string, force?: boolean): void;
  contains(name: string): boolean;
}

function createFakeDocument(): { doc: Document; classList: FakeClassList } {
  const values = new Set<string>();
  const classList: FakeClassList = {
    values,
    toggle(name, force) {
      const enabled = force ?? !values.has(name);
      if (enabled) values.add(name);
      else values.delete(name);
    },
    contains(name) {
      return values.has(name);
    },
  };

  const doc = {
    documentElement: {
      dataset: {} as DOMStringMap,
      style: { colorScheme: '' },
    },
    body: { classList },
  } as unknown as Document;

  return { doc, classList };
}

describe('useTheme', () => {
  it('maps the stored eye-care flag to a theme id', () => {
    expect(resolveTheme(false)).toBe<ThemeId>('cosmic');
    expect(resolveTheme(true)).toBe<ThemeId>('eye-care');
  });

  it('exposes the selectable theme catalog', () => {
    expect([...THEME_IDS]).toEqual(['cosmic', 'eye-care', 'sunset', 'mint', 'ocean', 'apple']);
    expect(THEME_OPTIONS.map((option) => option.id)).toEqual([...THEME_IDS]);
  });

  it('classifies light and dark themes', () => {
    expect(isLightTheme('eye-care')).toBe(true);
    expect(isLightTheme('sunset')).toBe(true);
    expect(isLightTheme('mint')).toBe(true);
    expect(isLightTheme('cosmic')).toBe(false);
    expect(isLightTheme('ocean')).toBe(false);
  });

  it('toggles between the nearest dark and light theme', () => {
    expect(nextToggleTheme('cosmic')).toBe('eye-care');
    expect(nextToggleTheme('ocean')).toBe('eye-care');
    expect(nextToggleTheme('sunset')).toBe('cosmic');
    expect(nextToggleTheme('mint')).toBe('cosmic');
  });

  it('applies the theme to the document root and the compatibility class', () => {
    const { doc, classList } = createFakeDocument();

    applyThemeToDocument(doc, 'eye-care');

    expect(doc.documentElement.dataset.theme).toBe('eye-care');
    expect(doc.documentElement.style.colorScheme).toBe('light');
    expect(classList.contains('eye-care-mode')).toBe(true);
  });

  it('restores the cosmic theme without leaving stale state', () => {
    const { doc, classList } = createFakeDocument();
    applyThemeToDocument(doc, 'eye-care');

    applyThemeToDocument(doc, 'cosmic');

    expect(doc.documentElement.dataset.theme).toBe('cosmic');
    expect(doc.documentElement.style.colorScheme).toBe('dark');
    expect(classList.contains('eye-care-mode')).toBe(false);
  });

  it('applies light and dark accent themes without leaking the compatibility class', () => {
    const { doc, classList } = createFakeDocument();

    applyThemeToDocument(doc, 'sunset');

    expect(doc.documentElement.dataset.theme).toBe('sunset');
    expect(doc.documentElement.style.colorScheme).toBe('light');
    expect(classList.contains('eye-care-mode')).toBe(true);

    applyThemeToDocument(doc, 'ocean');

    expect(doc.documentElement.dataset.theme).toBe('ocean');
    expect(doc.documentElement.style.colorScheme).toBe('dark');
    expect(classList.contains('eye-care-mode')).toBe(false);
  });
});
