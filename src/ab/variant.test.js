import { normalizeVariant, variantTag, variantLabel } from './variant';

describe('A/B variant build marker', () => {
  it('accepts only the two known variants, case-insensitively', () => {
    expect(normalizeVariant('a')).toBe('a');
    expect(normalizeVariant(' B ')).toBe('b');
    expect(normalizeVariant('c')).toBeNull();
    expect(normalizeVariant('')).toBeNull();
    expect(normalizeVariant(undefined)).toBeNull();
  });

  it('builds the Umami tag and visible label from the variant', () => {
    expect(variantTag('a')).toBe('design-a');
    expect(variantTag('b')).toBe('design-b');
    expect(variantTag(undefined)).toBeNull();
    expect(variantLabel('a')).toBe('Variant A');
    expect(variantLabel('b')).toBe('Variant B');
  });
});
