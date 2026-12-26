// Derive the compact stack line shown on home project cards from each
// project's real `tech` list. No invented values.
const PLATFORM = new Set(['iOS', 'macOS']);
const TOOLING = new Set(['Moya', 'SwiftLint', 'XcodeGen']);
const TCA = 'The Composable Architecture (TCA)';

export const projectStackLine = (project) => {
  const tech = Array.isArray(project?.tech) ? project.tech : [];
  const hasIOS = tech.includes('iOS');
  const hasMacOS = tech.includes('macOS');
  const platform = hasIOS && hasMacOS ? 'iOS & macOS' : hasIOS ? 'iOS' : hasMacOS ? 'macOS' : 'iOS';

  const hasSwiftUI = tech.includes('SwiftUI');
  const stack = tech
    .filter((item) => !PLATFORM.has(item) && !TOOLING.has(item))
    // "SwiftUI" already communicates Swift; only list "Swift" when SwiftUI is absent.
    .filter((item) => !(item === 'Swift' && hasSwiftUI))
    .map((item) => (item === TCA ? 'TCA' : item));

  return [platform, ...stack].filter(Boolean).join(' · ');
};
