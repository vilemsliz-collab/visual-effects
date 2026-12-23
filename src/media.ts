/** Random photos, for demos only. Always the same ones, all 16:9. */
const PHOTOS = [1069, 133, 360, 1015, 152, 1080, 82, 287, 164, 903, 824, 76]

export const RATIO = 16 / 9
export const picture = (i: number, w = 900) =>
  `https://picsum.photos/id/${PHOTOS[((i % PHOTOS.length) + PHOTOS.length) % PHOTOS.length]}/${w}/${Math.round(w / RATIO)}`
export const pictures = (w = 900) => PHOTOS.map((_, i) => picture(i, w))
