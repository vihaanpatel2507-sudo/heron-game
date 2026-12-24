import type { Register, ThemeSetArgs } from 'claude-code'

import { almanac, weatherAt } from './almanac'
import { clickedOn } from './click'
import { makeColors } from './make-colors.js'
import { PLACES, hourOf, isPlace, placeFor, type Place } from './places'
import { shade } from './shade'
import { makeWalk } from './walk'

const { theme } = makeColors({
  label: 'White heron',
  only: 'dark',
  roles: { accent: '#e08548', danger: '#e0604f', success: '#8db86a', warning: '#e0a83e', pro: '#a79fdc' },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#10171c',
        'surface-1': '#162027',
        'surface-2': '#1c272f',
        'surface-3': '#212d36',
        'text-primary': '#f6f3ea',
        'text-secondary': '#e6e3da',
        'text-muted': '#d2d5ce',
      },
    },
  },
})

/** The panels are nearly clear glass with no blur. What keeps the words readable is the soft shadow in the scene. */
const look = (clear: number): ThemeSetArgs => ({
  colors: theme,
  overrideColorScheme: 'dark',
  backdrop: { scene: 'field', glass: { blur: 0, tint: '#0b1216', opacity: Math.round(30 - 0.21 * clear) / 100 } },
})

type Prefs = {
  isOn: boolean
  weather: 'auto' | 'rain' | 'clear'
  /** Minutes past local midnight, or null to follow the clock. */
  minutes: number | null
  lat: number | null
  lon: number | null
  /** How clear the scene is behind the words, 0 to 100. */
  clear: number
  /** Whether he runs between stops, or each stop just gives way to the next. */
  runs: boolean
}

const DEFAULTS: Prefs = { isOn: true, weather: 'auto', minutes: null, lat: null, lon: null, clear: 85, runs: true }
const HELP = [
  '/heron home, torii, lake, bamboo, camp or banners: send him there until your next task',
  '/heron rain, /heron clear, /heron auto: choose the weather',
  '/heron 18:30: hold a time of day; /heron now: follow the clock again',
  '/heron place 28.6 77.2: your latitude and longitude, for exact sunrise and sunset',
  '/heron center 85: how clear the scene is behind the text, from 0 (dark) to 100',
  '/heron calm: no running between stops; /heron run: run again',
  '/heron off, /heron on',
].join('\n')

const ALT: Record<Place, string> = {
  home: 'A lone samurai in a torn cape by a stone lantern and a red maple, looking over a mountain lake',
  torii: 'The samurai before a red shrine gate under snowy mountains',
  lake: 'The samurai at a still pond where two white herons stand',
  bamboo: 'The samurai in a bamboo grove, sword drawn',
  camp: 'The samurai kneeling at a campfire on a hillside',
  banners: 'The samurai among tall war banners marked with a heron',
  path: 'The samurai running through a mountain meadow',
}

type Picture = { name: string; under: readonly string[]; child: string }

export const register: Register = on => {
  let prefs = DEFAULTS
  let now = 0
  /** The person's Reduce Motion setting. The app then shows the painted pictures and plays nothing. */
  let isStill = false
  let shown: Picture | undefined
  let last = ''
  const shelf = new Map<string, Picture>()

  const view = () => {
    const offset = -new Date(now).getTimezoneOffset()
    const local = now + offset * 60000
    const ms = prefs.minutes === null ? now : now - (local % 86400000) + prefs.minutes * 60000
    // With no place given, the time zone gives a longitude, and its usual latitude a guess.
    const lat = prefs.lat ?? (offset === 330 ? 22 : 36)
    const lon = prefs.lon ?? offset / 4
    const { rain, wind } = weatherAt(now)

    return {
      hour: hourOf(almanac(ms, lat, lon).sun.alt),
      rain: prefs.weather === 'rain' ? 1 : prefs.weather === 'clear' ? 0 : rain,
      wind: prefs.weather === 'rain' ? Math.max(wind, 5.5) : wind,
    }
  }

  const canRun = () => prefs.runs && !isStill

  // Made at the session's start, from calls only a hook may make.
  let pick: ((place: Place) => Promise<Picture>) | undefined
  let checkMotion = async () => {}
  let walk: ReturnType<typeof makeWalk> | undefined

  const go = (place: Place | undefined) => {
    if (place && prefs.isOn) walk?.go(place)
  }

  on('session.start', async ($, e, next) => {
    const { center: _, ...stored } = ((await $.store.get('prefs')) ?? {}) as Partial<Prefs> & { center?: number }
    prefs = { ...DEFAULTS, ...stored }
    now = await $.clock.now()

    // Painted layers of a place at this hour, kept for the last few so going back is quick.
    const root = `${$.plugin.root}/art`
    pick = async place => {
      const { hour } = view()
      const isRun = place === 'path' && canRun()
      const name = `${isRun ? 'far' : place}_${hour}`
      const kept = shelf.get(name)
      if (kept) return kept

      const [child, ...under] = await Promise.all([
        $.fs.read(`${root}/${isRun ? `run_${hour}` : `${name}_h`}.svg`),
        ...Array.from({ length: isRun ? 4 : 5 }, (_, i) => $.fs.read(`${root}/${name}_${i + 1}.svg`)),
      ])
      const picture = { name, under, child: child ?? '' }
      shelf.set(name, picture)
      if (shelf.size > 4) shelf.delete([...shelf.keys()].find(k => k !== name && k !== shown?.name) ?? '')
      return picture
    }
    walk = makeWalk({
      after: (ms, fn) => void $.clock.after(ms, fn),
      now: () => $.clock.now(),
      load: async place => {
        try {
          shown = await pick?.(place)
          last = view().hour
        } catch (error) {
          $.ui.log(`Could not read the picture of ${place}: ${String(error)}`)
        }
      },
      draw: () => $.ui.invalidate('ui.render'),
      canRun,
    })
    checkMotion = async () => {
      try {
        const { stdout } = await $.process.run(['defaults', 'read', 'com.apple.universalaccess', 'reduceMotion'], { timeoutMs: 2000 })
        isStill = stdout.trim() === '1'
      } catch {
        isStill = false
      }
    }
    await checkMotion()
    await $.command.register({
      name: 'heron',
      description: 'The samurai world behind the chat: where he goes, weather, time of day, how clear it is',
      argumentHint: 'home | torii | lake | bamboo | camp | banners | rain | clear | auto | 18:30 | now | center <0-100> | calm | run | off | on',
    })

    if (prefs.isOn) {
      const set = await $.theme.set(look(prefs.clear))

      if (!set.isDrawn) {
        $.ui.log(set.reason)
      }
    }
    // Light and weather change slowly. A new hour of the day comes in behind the mist.
    $.clock.every(120000, async () => {
      now = await $.clock.now()
      if (last && view().hour !== last) walk?.refresh()
      else $.ui.invalidate('ui.render')
    })

    return next(e)
  })

  // Work moves him. Each hook only makes a wish and never holds the work up. Helpers' own steps don't count.
  on('turn.start', ($, e, next) => {
    if (e.agentId === undefined) {
      void checkMotion()
      go('path')
    }
    return next(e)
  })
  on('tool.call', ($, e, next) => {
    if (e.agentId === undefined) go(placeFor(e.tool))
    return next(e)
  }).catch(($, e, next) => next(e))
  on('turn.complete', ($, e, next) => {
    if (e.agentId === undefined) go('home')
    return next(e)
  })

  on('ui.render', { component: 'Backdrop' }, async ($, e, next) => {
    if ((e.surface !== 'desktop' && e.surface !== 'mobile') || e.props.plugin !== $.plugin.name) {
      return next(e)
    }
    if (!walk || !pick) return next(e)
    if (!shown) {
      shown = await pick(walk.at)
      last = view().hour
    }
    const { Box, Shader, Svg } = $.ui.resolve(e)
    const { at, isMisty } = walk
    const { hour, rain, wind } = view()
    const values = {
      stop: PLACES.indexOf(at),
      hour: ['day', 'dusk', 'night'].indexOf(last || hour),
      veil: isMisty ? 1 : 0,
      rain,
      wind,
    }

    return (
      <Box>
        {shown.under.map((source, i) => (
          <Svg key={`${i}`} source={source} alt={i === 0 ? ALT[at] : ''} />
        ))}
        <Shader key="live" module="./field.ts" values={values}>
          <Svg source={shown.child} alt="" />
        </Shader>
        <Svg key="shade" source={shade(shown.name, prefs.clear, isStill && rain > 0.4)} alt="" />
      </Box>
    )
  })

  // Grass and leaves answer the pointer in the shader. Clicks on him and on the sky come here.
  on('ui.pointer', async ($, e, next) => {
    const target = clickedOn(e.x, e.y)

    if (target === 'samurai' && walk) {
      const stops = PLACES.filter(p => p !== 'path')
      walk.go(stops[(stops.indexOf(walk.goal as never) + 1) % stops.length] ?? 'home')
    } else if (target === 'sky') {
      prefs = { ...prefs, weather: view().rain > 0 ? 'clear' : 'rain' }
      await $.store.set('prefs', prefs)
      $.ui.invalidate('ui.render')
    }

    return next(e)
  })

  on('command.run', { command: 'heron' }, async ($, e) => {
    const args = e.args.trim().toLowerCase()
    const time = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(args)
    const spot = /^place\s+(-?\d+(?:\.\d+)?)[\s,]+(-?\d+(?:\.\d+)?)$/.exec(args)
    const center = /^cent(?:er|re)\s+(\d{1,3})%?$/.exec(args)
    let text = HELP
    now = await $.clock.now()

    if (args === 'rain' || args === 'clear' || args === 'auto') {
      prefs = { ...prefs, weather: args }
      text = args === 'auto' ? 'Showers now come and go by themselves.' : `Weather set to ${args}.`
    } else if (isPlace(args) && args !== 'path') {
      walk?.go(args)
      text = `He sets off: ${args}. Your next task moves him on.`
    } else if (args === 'draw') {
      const isDrawn = walk?.goal === 'bamboo'
      walk?.go(isDrawn ? 'home' : 'bamboo')
      text = !isDrawn ? 'He goes to the bamboo and draws his sword.' : 'He sheathes his sword and heads home.'
    } else if (args === 'calm' || args === 'run') {
      prefs = { ...prefs, runs: args === 'run' }
      text = args === 'run' ? 'He runs between stops again.' : 'No more running. Each stop now gives way to the next.'
    } else if (time) {
      prefs = { ...prefs, minutes: Number(time[1]) * 60 + Number(time[2]) }
      text = `Holding the scene at ${args}. /heron now follows the clock again.`
    } else if (args === 'now') {
      prefs = { ...prefs, minutes: null }
      text = 'Following your clock.'
    } else if (spot && Math.abs(Number(spot[1])) <= 89 && Math.abs(Number(spot[2])) <= 180) {
      prefs = { ...prefs, lat: Number(spot[1]), lon: Number(spot[2]) }
      text = 'Place saved on this computer. Sunrise and sunset now follow it.'
    } else if (center && Number(center[1]) <= 100) {
      prefs = { ...prefs, clear: Number(center[1]) }

      if (prefs.isOn) {
        await $.theme.set(look(prefs.clear))
      }
      text = `Center set to ${prefs.clear} out of 100.`
    } else if (args === 'off') {
      prefs = { ...prefs, isOn: false }
      await $.theme.clear()
      text = 'Scene off. /heron on brings it back.'
    } else if (args === 'on') {
      prefs = { ...prefs, isOn: true }
      await $.theme.set(look(prefs.clear))
      text = 'Scene on.'
    }
    await $.store.set('prefs', prefs)
    if (last && view().hour !== last) walk?.refresh()
    $.ui.invalidate('ui.render')

    return { text }
  })
}
