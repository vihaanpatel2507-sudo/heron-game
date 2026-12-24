// Where the sun and moon stand, from the short almanac series: good to about a degree.
const RAD = Math.PI / 180
const TILT = 23.439 * RAD

export type Body = { alt: number; az: number }

const place = (days: number, lat: number, lon: number, eLon: number, eLat: number): Body => {
  const ra = Math.atan2(Math.sin(eLon) * Math.cos(TILT) - Math.tan(eLat) * Math.sin(TILT), Math.cos(eLon))
  const dec = Math.asin(Math.sin(eLat) * Math.cos(TILT) + Math.cos(eLat) * Math.sin(TILT) * Math.sin(eLon))
  const hour = (280.46062 + 360.98564737 * days + lon) * RAD - ra
  const phi = lat * RAD
  const alt = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(hour))
  // From due south, west positive. South of the equator the scene looks north instead.
  const south = Math.atan2(Math.sin(hour), Math.cos(hour) * Math.sin(phi) - Math.tan(dec) * Math.cos(phi))
  const turned = lat < 0 ? south + Math.PI : south

  return { alt, az: Math.atan2(Math.sin(turned), Math.cos(turned)) }
}

export const almanac = (ms: number, lat: number, lon: number): { sun: Body; moon: Body } => {
  const days = ms / 86400000 - 10957.5
  const g = (357.529 + 0.98560028 * days) * RAD
  const sunLon = (280.459 + 0.98564736 * days + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD
  const m = (134.963 + 13.064993 * days) * RAD
  const f = (93.272 + 13.22935 * days) * RAD
  const moonLon = (218.316 + 13.176396 * days + 6.289 * Math.sin(m)) * RAD

  return {
    sun: place(days, lat, lon, sunLon, 0),
    moon: place(days, lat, lon, moonLon, 5.128 * RAD * Math.sin(f)),
  }
}

/** Showers come and go by the hour, the same for a given hour. Made up, not a forecast. */
export const weatherAt = (ms: number): { rain: number; wind: number } => {
  const hour = Math.floor(ms / 3600000)
  const roll = (n: number) => {
    const x = Math.sin(n * 12.9898) * 43758.5453

    return x - Math.floor(x)
  }

  return { rain: roll(hour) > 0.8 ? 0.45 + 0.55 * roll(hour + 0.5) : 0, wind: 2.5 + 5 * roll(hour + 0.25) }
}
