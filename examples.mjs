// Gerking (1953), numerical observations from Krebs, Chapter 2, Table 2.2.
// June 2–15 in order. Last column from the accidental mortality footnote.
export const sunfish = [
  [10,0,0], [27,0,0], [17,0,0], [7,0,0], [1,0,0], [5,0,0], [6,2,0],
  [15,1,0], [9,5,0], [18,5,0], [16,4,2], [5,2,0], [7,2,1], [19,3,0]
]
const demo = repeats => repeats.map(r => [8,r,0])
export const early = demo([0,1,2,2,3,4,4,4])
export const late = demo([0,0,0,0,0,5,7,8])
export const empty = demo([0,0,0,0])
