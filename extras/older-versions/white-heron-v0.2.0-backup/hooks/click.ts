/** What a click on the bare scene lands on. x runs right and y down, each 0 to 1. */
export const clickedOn = (x: number, y: number): 'samurai' | 'sky' | 'field' =>
  x > 0.72 && y > 0.2 ? 'samurai' : y < 0.55 ? 'sky' : 'field'
