import { expect, mock, test } from 'claude-code/testing'

import { almanac } from './almanac'
import { clickedOn } from './click'
import { checkColors } from './make-colors.js'
import { still } from './still'

const deg = (x: number) => (x * 180) / Math.PI

test('the sun and moon stand where the almanac says', () => {
  // Equinox noon on the equator and Greenwich: overhead, less the equation of time (about 7 minutes).
  expect(deg(almanac(Date.UTC(2026, 2, 20, 12, 7), 0, 0).sun.alt) > 88.5).toBe(true)
  // Midwinter noon in Delhi: 90 - 28.6 - 23.4 = 38 degrees, due south.
  const noon = almanac(Date.UTC(2026, 11, 21, 6, 49), 28.6, 77.2).sun
  expect(Math.abs(deg(noon.alt) - 38) < 0.6).toBe(true)
  expect(Math.abs(deg(noon.az)) < 2).toBe(true)
  // Delhi sunset that day is about 17:29 IST, in the south-west.
  const dusk = almanac(Date.UTC(2026, 11, 21, 11, 59), 28.6, 77.2).sun
  expect(Math.abs(deg(dusk.alt)) < 1.5).toBe(true)
  expect(deg(dusk.az) > 50 && deg(dusk.az) < 75).toBe(true)
  // Full moon 24 December 2026, 01:28 UTC: opposite the sun.
  const { sun, moon } = almanac(Date.UTC(2026, 11, 24, 1, 28), 28.6, 77.2)
  const apart = Math.acos(
    Math.sin(sun.alt) * Math.sin(moon.alt) + Math.cos(sun.alt) * Math.cos(moon.alt) * Math.cos(sun.az - moon.az),
  )
  expect(deg(apart) > 172).toBe(true)
})

test('the scene draws, takes commands', async ($, on) => {
  let look: { colors?: unknown; backdrop?: { glass?: { opacity?: number } } } = {}
  mock.store(on)
  mock.clock(on, { now: Date.UTC(2026, 11, 24, 7, 0) })
  on('command.register', () => ({ value: { command: 'heron' } }))
  on('theme.set', (_, e) => {
    look = e as never
    return { value: { isDrawn: true, requestId: 'b' } }
  })
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  expect(checkColors(look.colors).filter(x => x.startsWith("Desktop won't")).length).toBe(0)

  const props = { scene: 'field', plugin: 'white-heron', glass: false } as const
  const at = { plugin: 'white-heron', component: 'Backdrop', requestId: 'b', props } as const
  const values = async () => {
    const ui = await $.ui.mount({ ...at, surface: 'desktop' })
    const found = (await ui.find({ type: 'Shader' })) as unknown as { props: { values: Record<string, number> } }
    await ui.unmount()
    return found.props.values
  }
  expect((await values()).stance).toBe(0)
  const run = (args: string) => $.command.run({ command: 'heron', args } as never)
  await run('draw')
  expect((await values()).stance).toBe(1)
  await run('rain')
  expect((await values()).rain).toBe(1)
  await run('clear')
  expect((await values()).rain).toBe(0)
  expect((await values()).see).toBe(0.7)
  expect(look.backdrop?.glass?.opacity).toBe(0.36)
  await run('center 100')
  expect((await values()).see).toBe(1)
  expect(look.backdrop?.glass?.opacity).toBe(0.15)
  await run('center 101')
  expect((await values()).see).toBe(1)
  await run('23:55')
  expect(((await values()).sunAlt ?? 9) < -0.5).toBe(true)
  await run('12:15')
  expect(((await values()).sunAlt ?? -9) > 0.4).toBe(true)
})

test('each time of day has its own fallback drawing, small enough to show', () => {
  const all = [still(0.6), still(0.1), still(-0.6)]
  expect(new Set(all).size).toBe(3)
  for (const svg of all) {
    expect(svg.length < 115000).toBe(true)
    expect(svg.startsWith('<svg') && svg.endsWith('</svg>')).toBe(true)
  }
})

test('a click tells the samurai, the sky and the field apart', () => {
  expect(clickedOn(0.85, 0.6)).toBe('samurai')
  expect(clickedOn(0.66, 0.4)).toBe('sky')
  expect(clickedOn(0.1, 0.2)).toBe('sky')
  expect(clickedOn(0.1, 0.85)).toBe('field')
})
