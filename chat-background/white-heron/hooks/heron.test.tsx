import { expect, mock, test } from 'claude-code/testing'

import { almanac } from './almanac'
import { clickedOn } from './click'
import { checkColors } from './make-colors.js'
import { PLACES, hourOf, placeFor } from './places'
import { ceiling, shade } from './shade'
import { RISE, RUN, SETTLE, STAY } from './walk'

const deg = (x: number) => (x * 180) / Math.PI

test('the sun and moon stand where the almanac says', () => {
  // Equinox noon on the equator and Greenwich: overhead, less the equation of time (about 7 minutes).
  expect(deg(almanac(Date.UTC(2026, 2, 20, 12, 7), 0, 0).sun.alt) > 88.5).toBe(true)
  // Midwinter noon in Delhi: 90 - 28.6 - 23.4 = 38 degrees, due south.
  const noon = almanac(Date.UTC(2026, 11, 21, 6, 49), 28.6, 77.2).sun
  expect(Math.abs(deg(noon.alt) - 38) < 0.6).toBe(true)
  // Delhi sunset that day is about 17:29 IST.
  const dusk = almanac(Date.UTC(2026, 11, 21, 11, 59), 28.6, 77.2).sun
  expect(Math.abs(deg(dusk.alt)) < 1.5).toBe(true)
  expect([noon.alt, dusk.alt, -0.6].map(hourOf)).toEqual(['day', 'dusk', 'night'])
})

test('each kind of work has its stop', () => {
  const where = ['Read', 'Grep', 'WebSearch', 'WebFetch', 'mcp__Claude_Browser__navigate', 'Edit', 'Write', 'Bash', 'Agent', 'mcp__linear__list']
  expect(where.map(placeFor)).toEqual(['torii', 'torii', 'lake', 'lake', 'lake', 'bamboo', 'bamboo', 'camp', 'banners', 'banners'])
  expect(placeFor('mcp__ccd_turn__update_plan')).toBe(undefined)
  expect(placeFor('AskUserQuestion')).toBe(undefined)
})

// A mod under test, with the world beneath it: `still` is the person's Reduce Motion setting.
const begin = async ($: any, on: any, still = false, stored?: unknown) => {
  const seen: { look: any; reads: string[] } = { look: {}, reads: [] }
  mock.store(on, stored ? { prefs: stored } : undefined)
  const clock = mock.clock(on, { now: Date.UTC(2026, 11, 24, 7, 0) })
  on('command.register', () => ({ value: { command: 'heron' } }))
  on('process.run', () => ({ value: { exitCode: 0, stdout: still ? '1\n' : '0\n', stderr: '' } }))
  on('fs.read', (_: any, e: any) => {
    const file = String(e.path).split('/').pop() ?? ''
    seen.reads.push(file)
    return { value: `<svg xmlns="http://www.w3.org/2000/svg"><title>${file}</title></svg>` }
  })
  on('theme.set', (_: any, e: any) => {
    seen.look = e
    return { value: { isDrawn: true, requestId: 'b' } }
  })
  on('session.start', (_: any, e: any) => ({ cwd: e.cwd }))
  on('turn.start', (_: any, e: any) => ({ turnId: e.turnId }))
  on('turn.complete', (_: any, e: any) => ({ text: e.answer ?? '' }))
  on('tool.call', () => ({ result: 'ok' }))
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  const draw = async () => {
    const props = { scene: 'field', plugin: 'white-heron', glass: false } as const
    const ui = await $.ui.mount({ plugin: 'white-heron', component: 'Backdrop', requestId: 'b', props, surface: 'desktop' })
    const live = await ui.find({ type: 'Shader' })
    const all = await ui.findAll({ type: 'Svg' })
    await ui.unmount()
    const v = live.props.values as Record<string, number>
    return { at: PLACES[v.stop as number], veil: v.veil, values: v, sources: all.map((s: any) => s.props.source as string) }
  }
  return { seen, clock, draw, run: (args: string) => $.command.run({ command: 'heron', args }) }
}

test('he runs when a task starts, stops where the work is, and comes home', async ($, on) => {
  const { clock, draw } = await begin($, on)
  expect((await draw()).at).toBe('home')

  await $.turn.start({ text: 'go', turnId: 't' })
  await clock.settle()
  expect(await draw()).toMatchObject({ at: 'home', veil: 1 })
  await clock.advance(RISE)
  expect(await draw()).toMatchObject({ at: 'path', veil: 1 })
  await clock.advance(SETTLE)
  const run = await draw()
  expect(run).toMatchObject({ at: 'path', veil: 0 })
  expect(run.sources.some((s: string) => s.includes('run_day.svg'))).toBe(true)

  // Three quick steps while he runs: he ends up at the last.
  await $.tool.call({ tool: 'Read', file_path: '/a', toolUseId: '1' } as never)
  await $.tool.call({ tool: 'Bash', command: 'ls', toolUseId: '2' } as never)
  await $.tool.call({ tool: 'Edit', file_path: '/a', old_string: 'a', new_string: 'b', toolUseId: '3' } as never)
  await clock.advance(RUN - 100)
  expect((await draw()).veil).toBe(0)
  await clock.advance(100 + RISE + SETTLE)
  expect(await draw()).toMatchObject({ at: 'bamboo', veil: 0 })

  // The next step waits until he has stood there a while.
  await $.tool.call({ tool: 'Bash', command: 'ls', toolUseId: '4' } as never)
  await clock.advance(1000)
  expect(await draw()).toMatchObject({ at: 'bamboo', veil: 0 })
  await $.turn.complete({ answer: 'done', turnId: 't', reason: 'answer', text: '' } as never)
  await clock.advance(STAY + RISE + SETTLE)
  expect((await draw()).at).toBe('path')
  await clock.advance(RUN + RISE + SETTLE)
  expect(await draw()).toMatchObject({ at: 'home', veil: 0 })
})

test('a long think ends by the lake', async ($, on) => {
  const { clock, draw } = await begin($, on)
  await $.turn.start({ text: 'go', turnId: 't' })
  await clock.settle()
  await clock.advance(20000)
  expect((await draw()).at).toBe('lake')
})

test('with Reduce Motion on, painted pictures give way to each other with no mist', async ($, on) => {
  const { clock, draw } = await begin($, on, true)
  await $.turn.start({ text: 'go', turnId: 't' })
  await clock.settle()
  const run = await draw()
  expect(run).toMatchObject({ at: 'path', veil: 0 })
  expect(run.sources.some((s: string) => s.includes('path_day_h.svg'))).toBe(true)
  await $.tool.call({ tool: 'Bash', command: 'ls', toolUseId: '2' } as never)
  await clock.advance(RUN)
  expect(await draw()).toMatchObject({ at: 'camp', veil: 0 })
})

test('commands choose the hour, the weather, the stop and how clear the middle is', async ($, on) => {
  const { clock, draw, run, seen } = await begin($, on, false, { isOn: true, center: 70, weather: 'clear' })
  expect(checkColors(seen.look.colors).filter((x: string) => x.startsWith("Desktop won't")).length).toBe(0)
  // An older version's middle setting doesn't carry over; its weather does.
  expect(seen.look.backdrop.glass).toEqual({ blur: 0, tint: '#0b1216', opacity: 0.12 })
  expect((await draw()).values).toMatchObject({ hour: 0, rain: 0 })
  await run('rain')
  expect((await draw()).values.rain).toBe(1)
  await run('center 100')
  expect(seen.look.backdrop.glass.opacity).toBe(0.09)
  await run('23:55')
  await clock.advance(RISE + SETTLE)
  expect((await draw()).values.hour).toBe(2)
  await run('camp')
  await clock.advance(RISE + SETTLE + RUN + RISE + SETTLE)
  expect((await draw()).at).toBe('camp')
  await run('calm')
  await run('home')
  await clock.advance(STAY)
  expect((await draw()).at).toBe('home')
})

test('the shadow behind the words is light, and deeper only where the picture is bright', () => {
  const night = shade('torii_night', 85, false)
  const day = shade('home_day', 85, false)
  const most = (svg: string) => Math.max(...[...svg.split('<linearGradient id="b"')[0]!.matchAll(/stop-opacity="([\d.]+)"/g)].map(m => Number(m[1])))
  expect(most(night) < 0.12).toBe(true)
  expect(most(day) > 0.2 && most(day) < 0.45).toBe(true)
  expect(ceiling(85) < 0.43).toBe(true)
  expect(shade('home_day', 85, true).length < 6000).toBe(true)
})

test('a click tells the samurai, the sky and the field apart', () => {
  expect(clickedOn(0.82, 0.6)).toBe('samurai')
  expect(clickedOn(0.5, 0.2)).toBe('sky')
  expect(clickedOn(0.1, 0.85)).toBe('field')
})
