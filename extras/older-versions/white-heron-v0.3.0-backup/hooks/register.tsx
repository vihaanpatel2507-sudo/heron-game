import type { Register, ThemeSetArgs } from 'claude-code'

import { almanac, weatherAt } from './almanac'
import { clickedOn } from './click'
import { makeColors } from './make-colors.js'
import { still } from './still'

const { theme } = makeColors({
  label: 'White heron',
  only: 'dark',
  roles: { accent: '#d9713a', danger: '#d2483c', success: '#6f9a4f', warning: '#d99a2b', pro: '#8f86c9' },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#10171c',
        'surface-1': '#162027',
        'surface-2': '#1c272f',
        'surface-3': '#212d36',
        'text-primary': '#f1ede3',
        'text-secondary': '#dedbd1',
        'text-muted': '#c4c7c1',
      },
    },
  },
})

/** The shader keeps the scene dim enough behind the words, so the app's own panels can stay thin. */
const look = (center: number): ThemeSetArgs => ({
  colors: theme,
  overrideColorScheme: 'dark',
  backdrop: { scene: 'field', glass: { blur: 8, tint: '#10171c', opacity: Math.round(85 - 0.7 * center) / 100 } },
})

type Prefs = {
  isOn: boolean
  weather: 'auto' | 'rain' | 'clear'
  /** Minutes past local midnight, or null to follow the clock. */
  minutes: number | null
  lat: number | null
  lon: number | null
  /** How clear the scene is behind the words, 0 to 100. */
  center: number
}

const DEFAULTS: Prefs = { isOn: true, weather: 'auto', minutes: null, lat: null, lon: null, center: 70 }
const HELP = [
  '/heron rain, /heron clear, /heron auto: choose the weather',
  '/heron 18:30: hold a time of day; /heron now: follow the clock again',
  '/heron place 28.6 77.2: your latitude and longitude, for exact sunrise and sunset',
  '/heron center 70: how clear the scene is behind the text, from 0 (dark) to 100',
  '/heron draw: draw or sheathe the sword',
  '/heron off, /heron on',
].join('\n')

export const register: Register = on => {
  let prefs = DEFAULTS
  let hasDrawn = false
  let now = 0

  const view = () => {
    const offset = -new Date(now).getTimezoneOffset()
    const local = now + offset * 60000
    const ms = prefs.minutes === null ? now : now - (local % 86400000) + prefs.minutes * 60000
    // With no place given, the time zone gives a longitude, and its usual latitude a guess.
    const lat = prefs.lat ?? (offset === 330 ? 22 : 36)
    const lon = prefs.lon ?? offset / 4
    const { sun, moon } = almanac(ms, lat, lon)
    const { rain, wind } = weatherAt(now)

    return {
      sunAlt: sun.alt,
      sunAz: sun.az,
      moonAlt: moon.alt,
      moonAz: moon.az,
      rain: prefs.weather === 'rain' ? 1 : prefs.weather === 'clear' ? 0 : rain,
      stance: hasDrawn ? 1 : 0,
      wind: prefs.weather === 'rain' ? Math.max(wind, 5.5) : wind,
      see: prefs.center / 100,
    }
  }

  on('session.start', async ($, e, next) => {
    prefs = { ...DEFAULTS, ...((await $.store.get('prefs')) as Partial<Prefs> | undefined) }
    now = await $.clock.now()
    await $.command.register({
      name: 'heron',
      description: 'The samurai scene behind the chat: weather, time of day, place, sword',
      argumentHint: 'rain | clear | auto | 18:30 | now | place <lat> <lon> | center <0-100> | draw | off | on',
    })

    if (prefs.isOn) {
      const set = await $.theme.set(look(prefs.center))

      if (!set.isDrawn) {
        $.ui.log(set.reason)
      }
    }
    // The sun moves half a degree in two minutes.
    $.clock.every(120000, async () => {
      now = await $.clock.now()
      $.ui.invalidate('ui.render')
    })

    return next(e)
  })

  on('ui.render', { component: 'Backdrop' }, ($, e, next) => {
    if ((e.surface !== 'desktop' && e.surface !== 'mobile') || e.props.plugin !== $.plugin.name) {
      return next(e)
    }
    const { Shader, Svg } = $.ui.resolve(e)
    const values = view()

    return (
      <Shader module="./field.ts" values={values}>
        <Svg source={still(values.sunAlt)} alt="A lone samurai in a torn cape, looking over a mountain lake from a field of red lilies" />
      </Shader>
    )
  })

  // The field and petals answer the pointer in the shader. Clicks on the samurai and the sky come here.
  on('ui.pointer', async ($, e, next) => {
    const target = clickedOn(e.x, e.y)

    if (target === 'samurai') {
      hasDrawn = !hasDrawn
    } else if (target === 'sky') {
      const isWet = view().rain > 0
      prefs = { ...prefs, weather: isWet ? 'clear' : 'rain' }
      await $.store.set('prefs', prefs)
    }
    $.ui.invalidate('ui.render')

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
      prefs = { ...prefs, center: Number(center[1]) }

      if (prefs.isOn) {
        await $.theme.set(look(prefs.center))
      }
      text = `Center set to ${prefs.center} out of 100.`
    } else if (args === 'draw') {
      hasDrawn = !hasDrawn
      text = hasDrawn ? 'He draws his sword.' : 'He sheathes his sword.'
    } else if (args === 'off') {
      prefs = { ...prefs, isOn: false }
      await $.theme.clear()
      text = 'Scene off. /heron on brings it back.'
    } else if (args === 'on') {
      prefs = { ...prefs, isOn: true }
      await $.theme.set(look(prefs.center))
      text = 'Scene on.'
    }
    await $.store.set('prefs', prefs)
    $.ui.invalidate('ui.render')

    return { text }
  })
}
