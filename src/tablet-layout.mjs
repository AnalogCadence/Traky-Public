// Android responds to the available window, not the device model or orientation.
export function tabletLayout(platform, width) {
  const tablet = platform === 'android' && width >= 600;
  return {
    tablet,
    twoPane: tablet && width >= 720,
    posterColumns: tablet ? width >= 1040 ? 6 : width >= 800 ? 5 : 4 : 0,
  };
}
