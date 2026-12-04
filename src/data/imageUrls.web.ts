/** The web preview can't load photos from other sites, so it uses drawings from public/preview. */
export const img = (seed: string, _w = 900, _h = 1100) => `/preview/ss-${seed}.jpg`;
export const avatar = (seed: string) => `/preview/av-${seed}.jpg`;
