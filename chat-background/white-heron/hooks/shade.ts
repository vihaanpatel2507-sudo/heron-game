// How bright each picture is behind the words, in ten bands from the top down, in hundredths. Measured from the pictures.
const BRIGHT: Record<string, readonly number[]> = {
  home_day: [64, 60, 59, 35, 33, 35, 40, 43, 38, 36],
  home_dusk: [66, 67, 67, 49, 56, 62, 59, 28, 23, 23],
  home_night: [15, 27, 26, 24, 27, 29, 39, 34, 38, 33],
  torii_day: [56, 62, 37, 30, 31, 35, 40, 45, 45, 41],
  torii_dusk: [57, 61, 39, 39, 46, 56, 44, 39, 26, 21],
  torii_night: [46, 34, 29, 25, 23, 27, 27, 32, 32, 26],
  lake_day: [55, 31, 31, 48, 48, 52, 56, 46, 40, 40],
  lake_dusk: [61, 40, 47, 56, 36, 58, 53, 38, 23, 23],
  lake_night: [28, 26, 22, 33, 31, 26, 27, 34, 29, 29],
  bamboo_day: [58, 59, 58, 46, 34, 36, 44, 49, 50, 47],
  bamboo_dusk: [61, 64, 64, 45, 49, 58, 51, 32, 32, 29],
  bamboo_night: [33, 36, 36, 37, 37, 38, 35, 34, 37, 33],
  camp_day: [60, 57, 33, 31, 53, 53, 54, 53, 53, 47],
  camp_dusk: [66, 67, 51, 58, 62, 34, 41, 44, 51, 42],
  camp_night: [27, 26, 23, 26, 41, 52, 67, 71, 77, 70],
  banners_day: [59, 65, 60, 58, 34, 34, 39, 32, 46, 49],
  banners_dusk: [63, 64, 66, 66, 49, 59, 60, 34, 30, 32],
  banners_night: [14, 49, 52, 28, 47, 50, 34, 54, 48, 41],
  path_day: [58, 63, 57, 33, 32, 36, 39, 45, 41, 37],
  path_dusk: [62, 63, 64, 41, 48, 59, 48, 34, 24, 19],
  path_night: [35, 34, 31, 26, 22, 27, 26, 33, 34, 27],
  far_day: [63, 61, 60, 35, 33, 36, 40, 42, 42, 42],
  far_dusk: [66, 66, 67, 49, 56, 61, 60, 27, 27, 27],
  far_night: [16, 28, 27, 25, 28, 29, 26, 30, 30, 30],
}
const INK = 0.06

/** How bright the scene may be behind the words: 0 (dark) to 100 (as clear as text allows). */
export const ceiling = (clear: number) => 0.22 + 0.0024 * clear

/**
 * A soft shadow down the middle, only as deep as each part of the picture needs, and a touch under the sidebar and
 * the message box. The rest of the picture stays untouched.
 */
export const shade = (picture: string, clear: number, isWet: boolean): string => {
  const top = ceiling(clear)
  const deep = (BRIGHT[picture] ?? []).map(l => Math.max(0.07, (l / 100 - top) / (l / 100 - INK)))
  // Neighbours are blended, so no band shows.
  const soft = deep.map((d, i) => (d * 2 + (deep[i - 1] ?? d) + (deep[i + 1] ?? d)) / 4)
  const stops = soft.map((d, i) => `<stop offset="${i * 10 + 5}%" stop-color="#0b1216" stop-opacity="${d.toFixed(3)}"></stop>`)
  const side = [[0, 0], [12, 0.05], [27, 0.92], [36, 1], [66, 1], [75, 0.86], [92, 0]]
    .map(([x, a]) => `<stop offset="${x}%" stop-color="#fff" stop-opacity="${a}"></stop>`)
  let rain = ''
  if (isWet) {
    for (let i = 0; i < 90; i++) rain += `M${((i * 61.8) % 110).toFixed(1)} ${((i * 37.7) % 104).toFixed(1)}l-.9 5`
    rain = `<path stroke="#dfe8ee" stroke-opacity=".17" stroke-width=".8" vector-effect="non-scaling-stroke" fill="none" d="${rain}"></path>`
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" preserveAspectRatio="none"><defs>`
    + `<linearGradient id="a" x1="0" y1="0" x2="0" y2="1">${stops.join('')}</linearGradient>`
    + `<linearGradient id="b" x1="0" y1="0" x2="1" y2="0">${side.join('')}</linearGradient>`
    + `<linearGradient id="c" x1="0" y1="0" x2="1" y2="0"><stop offset="0%" stop-color="#0b1216" stop-opacity=".42"></stop><stop offset="13%" stop-color="#0b1216" stop-opacity=".3"></stop><stop offset="24%" stop-color="#0b1216" stop-opacity="0"></stop></linearGradient>`
    + `<radialGradient id="d" cx=".53" cy="1.02" r=".34"><stop offset="0%" stop-color="#0b1216" stop-opacity=".34"></stop><stop offset="100%" stop-color="#0b1216" stop-opacity="0"></stop></radialGradient>`
    + `<mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100"><rect width="100" height="100" fill="url(#b)"></rect></mask></defs>`
    + `${isWet ? '<rect width="100" height="100" fill="#26313a" fill-opacity=".26"></rect>' : ''}${rain}`
    + `<rect width="100" height="100" fill="url(#a)" mask="url(#m)"></rect><rect width="100" height="100" fill="url(#c)"></rect><rect width="100" height="100" fill="url(#d)"></rect></svg>`
}
