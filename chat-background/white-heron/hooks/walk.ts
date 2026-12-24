import type { Place } from './places'

/** Milliseconds. Mist needs `RISE` to hide the picture, and the new one needs `SETTLE` to be drawn beneath it. */
export const RISE = 900
export const SETTLE = 900
/** The least he runs between two stops, and the longest he runs before thinking by the water. */
export const RUN = 4000
export const THINK = 9000
/** The least he stays at a stop, so quick steps don't send him back and forth. */
export const STAY = 7000

type World = {
  after: (ms: number, fn: () => void) => void
  now: () => Promise<number>
  /** Gets a picture ready to show. */
  load: (place: Place) => Promise<void>
  /** Draws what `at` and `isMisty` say now. */
  draw: () => void
  /** Whether he may run. When not, one picture gives way to the next, with no run between. */
  canRun: () => boolean
}

/** Moves him from stop to stop: one change at a time, always toward the latest wish. */
export const makeWalk = (world: World) => {
  const walk = {
    at: 'home' as Place,
    isMisty: false,
    /** Where the work wants him. `path` means running, with no stop chosen yet. */
    goal: 'home' as Place,
    /** Sets a new wish. He sets off at once from home, and after a while from anywhere else. */
    go: (goal: Place) => {
      walk.goal = goal
      void plan()
    },
    /** Shows the same place again, for a new hour of the day. */
    refresh: () => void change(walk.at),
  }
  let since = 0
  let isBusy = false
  let ticket = 0

  const plan = async () => {
    if (isBusy) return
    const mine = ++ticket
    const { at, goal } = walk
    if (goal === at && at !== 'path') return
    const spent = (await world.now()) - since
    // A newer wish came while the clock answered.
    if (mine !== ticket || isBusy) return

    const isRunning = at === 'path'
    const least = isRunning ? (goal === 'path' ? THINK : RUN) : at === 'home' ? 0 : STAY
    if (spent < least) {
      world.after(least - spent, () => mine === ticket && void plan())
      return
    }
    if (!isRunning) await change(world.canRun() ? 'path' : goal)
    else {
      if (goal === 'path') walk.goal = 'lake'
      await change(walk.goal)
    }
  }

  const change = async (to: Place) => {
    if (isBusy) return
    isBusy = true
    const arrive = async () => {
      // The wish may have changed while the mist rose.
      const place = to === 'path' || walk.goal === 'path' || to === walk.at ? to : walk.goal
      await world.load(place)
      walk.at = place
      world.draw()
    }
    const rest = async () => {
      walk.isMisty = false
      since = await world.now()
      isBusy = false
      world.draw()
      void plan()
    }
    if (!world.canRun()) {
      await arrive()
      return rest()
    }
    walk.isMisty = true
    world.draw()
    world.after(RISE, () => void arrive().then(() => world.after(SETTLE, () => void rest())))
  }

  return walk
}
