// Keep the route key stable: deep links, state and Trakt sync still use Watchlist.
export const mobileTabScreens=platform=>platform==='ios'||platform==='android';

export const tabLabel = (platform, key) =>
  mobileTabScreens(platform) && key === 'Watchlist' ? 'Calendar' : key;

export const nativeIosTabs = (platform, version) =>
  platform === 'ios' && Number.parseInt(String(version), 10) >= 26;

// An overlay does not reduce the scroll viewport. A footer inset lets the final
// row scroll completely above the overlay, without masking intermediate rows.
export function glassDockInsets(safeBottom, dockHeight = 64) {
  const bottom = Math.max(0, safeBottom || 0) + 6;
  return { bottom, contentBottom: bottom + Math.max(0, dockHeight || 0) + 16 };
}

export const initialDockScroll = { hidden:false, anchor:0 };

// Track directional distance, not per-event velocity, to avoid flicker from
// tiny scroll corrections. Clamp iOS rubber-banding to the content bounds.
export function dockAfterScroll(previous, offset, maxOffset) {
  if(!Number.isFinite(offset)||!Number.isFinite(maxOffset))return previous;
  const y=Math.max(0,Math.min(offset,maxOffset));
  if(y<=8||maxOffset<26)return {hidden:false,anchor:y};
  if(previous.hidden){
    const anchor=Math.max(previous.anchor,y);
    return anchor-y>=14?{hidden:false,anchor:y}:{hidden:true,anchor};
  }
  const anchor=Math.min(previous.anchor,y);
  return y-anchor>=26?{hidden:true,anchor:y}:{hidden:false,anchor};
}

export const noGenreFilter = 'Any genre';
const categoryGenres = ['Drama','Sci-fi','Thriller','Comedy','Romance'];
export const exploreGenres = platform =>
  mobileTabScreens(platform) ? categoryGenres : [noGenreFilter,...categoryGenres];
export const selectExploreGenre = (platform, current, requested) =>
  mobileTabScreens(platform) && current === requested ? noGenreFilter : requested;
export const explorePosterColumns = (platform, responsive) =>
  platform === 'ios' ? 3 : platform === 'android' ? (responsive || 3) : responsive;

// iOS keeps Settings in Profile and upcoming releases in Calendar.
export const minimalIosChrome = mobileTabScreens;
