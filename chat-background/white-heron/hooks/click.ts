/** What a click on the bare scene lands on. x runs right and y down, each 0 to 1. */
export const clickedOn = (x: number, y: number): 'samurai' | 'sky' | 'field' =>
  x > 0.69 && x < 0.94 && y > 0.4 ? 'samurai' : y < 0.36 ? 'sky' : 'field'
