import { isWeb } from 'tamagui';

/**
 * Colors of a checked radio item or checkbox on native. Tamagui moves them to
 * its `brand` theme while checked, which works through CSS on web. On native
 * only the mark follows (and not reliably when toggled), so it ends up in the
 * color of its frame and cannot be seen. Native therefore stays on the current
 * theme and inverts its two base colors, which is what `brand` is by default.
 */
export function checkedFrame(checked: boolean) {
  if (isWeb) return undefined;
  return {
    activeTheme: null,
    ...(checked && ({ backgroundColor: 'color', borderColor: 'color' } as const)),
  };
}

export const checkedDot = isWeb ? undefined : ({ backgroundColor: 'background' } as const);
export const checkedText = isWeb ? undefined : ({ color: 'background' } as const);
