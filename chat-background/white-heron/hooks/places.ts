/** Where he can be. `path` is the run between the others. The order is the shader's. */
export const PLACES = ['home', 'torii', 'lake', 'bamboo', 'camp', 'banners', 'path'] as const
export type Place = (typeof PLACES)[number]
export type Hour = 'day' | 'dusk' | 'night'

export const isPlace = (name: string): name is Place => (PLACES as readonly string[]).includes(name)

/** The sun's height in radians picks the light: low sun is the golden hour, at both ends of the day. */
export const hourOf = (sunAlt: number): Hour => (sunAlt > 0.17 ? 'day' : sunAlt > -0.11 ? 'dusk' : 'night')

const READS = /^(Read|Grep|Glob|LS|LSP|NotebookRead|ToolSearch|Skill)$/
const EDITS = /^(Edit|MultiEdit|Write|NotebookEdit)$/
const RUNS = /^(Bash|BashOutput|KillShell|PowerShell|REPL|Monitor)$|terminal|simulator/i
const WEB = /web|browser|chrome|search|docs|fetch/i
// Housekeeping that isn't work to look at.
const QUIET = /^(AskUserQuestion|EnterPlanMode|ExitPlanMode|TodoWrite|MarkChapter|SendUserFile)$|^Task(Create|Update|List|Get)|^mcp__ccd_/

/** The stop a tool sends him to, or undefined where he stays as he is. */
export const placeFor = (tool: string): Place | undefined => {
  if (QUIET.test(tool)) return undefined
  if (READS.test(tool)) return 'torii'
  if (EDITS.test(tool)) return 'bamboo'
  if (RUNS.test(tool)) return 'camp'
  if (WEB.test(tool)) return 'lake'
  return 'banners'
}
