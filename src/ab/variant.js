// Build-time A/B variant marker for the design experiment.
//
// The variant is baked into each build by scripts/build-ab.js. The Worker
// (worker/site/index.js) picks which build's HTML shell to serve; because the
// shell references that build's content-hashed bundle, everything the visitor
// sees, including analytics, comes from one variant. When this env var is not
// set (the normal single-build deploy) the app renders and tracks exactly as
// before.
const VARIANT_ENV = process.env.REACT_APP_AB_VARIANT;

export function normalizeVariant(value) {
  const normalized = String(value || '').trim().toLowerCase();
  return normalized === 'a' || normalized === 'b' ? normalized : null;
}

export function variantTag(variant) {
  const normalized = normalizeVariant(variant);
  return normalized ? `design-${normalized}` : null;
}

export function variantLabel(variant) {
  const normalized = normalizeVariant(variant);
  return normalized ? `Variant ${normalized.toUpperCase()}` : null;
}

export const AB_VARIANT = normalizeVariant(VARIANT_ENV);
export const AB_VARIANT_TAG = variantTag(AB_VARIANT);
export const AB_VARIANT_LABEL = variantLabel(AB_VARIANT);
