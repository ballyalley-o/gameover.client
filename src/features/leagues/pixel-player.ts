import type { AvatarTraits } from './avatar-model'
import { hairs, skins } from './avatar-palette.ts'

export type Pixel = [
  x: number,
  y: number,
  width: number,
  height: number,
  color: string,
]
const ink = '#10152d',
  white = '#fffdf0'

// Both the court and the portraits draw these exact layers on a 40 × 40 grid.
export function playerHead(t: AvatarTraits): Pixel[] {
  const layers: Pixel[] = []
  const rect = (...pixel: Pixel) => layers.push(pixel)
  const { base, light, shadow } = skins[t.skin]
  const hair = hairs[t.hairColor]
  const jaw = [8, 9, 7, 8][t.face]
  const chin = [5, 7, 4, 6][t.face]
  const width = t.face === 3 ? 11 : 10

  // Ears, stepped jaw, forehead and temples.
  rect(7, 16, 26, 6, ink)
  rect(8, 17, 24, 4, shadow)
  rect(20 - width, 10, width * 2, 13, ink)
  rect(12, 7, 16, 17, ink)
  rect(15, 6, 10, 2, ink)
  rect(19 - jaw, 22, jaw * 2 + 2, 4, ink)
  rect(21 - jaw, 26, jaw * 2 - 2, 2, ink)
  rect(19 - chin, 28, chin * 2 + 2, 2, ink)
  rect(21 - width, 11, 2 * width - 2, 11, base)
  rect(13, 8, 14, 15, base)
  rect(16, 7, 8, 3, base)
  rect(20 - jaw, 21, jaw * 2, 4, base)
  rect(22 - jaw, 25, jaw * 2 - 4, 2, base)
  rect(20 - chin, 26, chin * 2, 3, base)
  rect(21 - width, 12, 2, 7, light)
  rect(17 + width, 12, 2, 10, shadow)
  rect(18 + jaw, 21, 2, 4, shadow)
  rect(21, 19, 2, 3, shadow)
  rect(19, 21, 3, 1, shadow)
  rect(19, 19, 1, 2, light)

  for (const right of [false, true]) {
    const eye = right ? 23 : 13
    const y = t.eyes === 1 ? 18 : 17
    rect(eye - 1, 15, 6, t.brows === 1 ? 1 : 2, hair)
    if (t.brows !== 1)
      rect(eye + ((t.brows === 0) === right ? 3 : -1), 14, 3, 2, hair)
    rect(eye, y, 4, t.eyes === 2 ? 2 : 3, white)
    rect(eye + 1, y, 2, t.eyes === 2 ? 2 : 3, ink)
    if (t.eyes === 0) rect(eye + 1, y, 1, 1, white)
  }

  if (t.beard === 'full' || t.beard === 'chinstrap') {
    for (const x of [20 - jaw, 18 + jaw]) rect(x, 20, 2, 5, hair)
    rect(20 - jaw, 24, jaw * 2, 2, hair)
    rect(22 - jaw, 26, jaw * 2 - 4, 2, hair)
    rect(20 - chin, 27, chin * 2, 3, hair)
    rect(15, 23, 10, 3, base)
    if (t.beard === 'full') {
      rect(13, 23, 14, 5, hair)
      rect(15, 27, 10, 4, hair)
      rect(16, 24, 8, 2, base)
    }
  } else if (t.beard === 'goatee') {
    rect(15, 23, 10, 1, hair)
    rect(17, 26, 6, 4, hair)
    rect(15, 24, 2, 3, hair)
    rect(23, 24, 2, 3, hair)
  } else if (t.beard === 'stubble') {
    for (let x = 15; x <= 25; x += 2)
      rect(x, 26 + Number(x % 4 === 3), 1, 1, hair)
    rect(18, 28, 4, 1, shadow)
  }
  rect(17, 24, 6, 2, ink)
  if (t.mouth === 1) {
    rect(16, 23, 8, 2, ink)
    rect(17, 24, 6, 1, white)
  } else if (t.mouth === 2) {
    rect(16, 25, 2, 2, ink)
    rect(22, 25, 2, 2, ink)
  }

  if (t.hair !== 'bald') {
    rect(11, 8, 18, 3, hair)
    rect(13, 7, 14, 3, hair)
    rect(11, 10, 2, 4, hair)
    rect(27, 10, 2, 4, hair)
  }
  switch (t.hair) {
    case 'high-top':
      rect(10, 2, 20, 8, ink)
      rect(11, 3, 18, 7, hair)
      rect(12, 3, 16, 1, shadow)
      break
    case 'crop':
      rect(11, 5, 18, 5, ink)
      rect(12, 6, 16, 4, hair)
      rect(14, 10, 10, 2, hair)
      break
    case 'sweep':
      rect(10, 6, 20, 4, ink)
      rect(12, 4, 15, 5, ink)
      rect(15, 3, 9, 2, ink)
      rect(11, 7, 18, 3, hair)
      rect(13, 5, 13, 4, hair)
      rect(15, 4, 8, 2, hair)
      rect(11, 10, 7, 2, hair)
      break
    case 'curls':
      for (const [x, y] of [
        [8, 8],
        [10, 5],
        [14, 3],
        [18, 4],
        [21, 3],
        [25, 5],
        [27, 8],
      ]) {
        rect(x, y, 5, 5, ink)
        rect(x + 1, y + 1, 3, 4, hair)
      }
      break
    case 'twists':
    case 'locs':
      for (let i = 0; i < 6; i++) {
        const y = [6, 4, 3, 4, 3, 5][i]
        rect(9 + 4 * i, y, 3, 12 - y + (i % 2), ink)
        rect(10 + 4 * i, y + 1, 2, 11 - y + (i % 2), hair)
      }
      if (t.hair === 'locs') {
        for (const x of [8, 29]) {
          rect(x, 9, 3, 16, ink)
          rect(x + 1, 10, 2, 13, hair)
          rect(x === 8 ? 6 : 32, 12, 2, 10, hair)
        }
      }
      break
  }
  if (t.headband) {
    rect(9, 10, 22, 4, ink)
    rect(10, 11, 20, 2, white)
    rect(23, 11, 4, 2, '#ed343b')
  }
  return layers
}

export function playerPortrait(t: AvatarTraits, jersey = '#1753e8'): Pixel[] {
  const { base, shadow } = skins[t.skin]
  const [bg, stripe] = [
    ['#222635', '#383e50'],
    ['#283e66', '#3b5686'],
    ['#353344', '#524c66'],
    ['#111830', '#24315a'],
  ][t.background]
  const layers: Pixel[] = [[0, 0, 40, 40, bg]]
  for (let y = 0; y < 40; y += 2) layers.push([0, y, 40 - y, 2, stripe])
  layers.push(
    [14, 25, 12, 10, ink],
    [15, 26, 10, 8, shadow],
    [15, 30, 8, 5, base],
    [9, 30, 22, 10, ink],
    [5, 32, 30, 8, ink],
    [3, 35, 34, 5, ink],
    [1, 38, 38, 2, ink],
    [6, 33, 28, 7, base],
    [4, 36, 32, 4, base],
    [2, 39, 36, 1, base],
    [10, 31, 20, 9, jersey],
    [8, 33, 24, 7, jersey],
    [8, 33, 2, 7, white],
    [30, 33, 2, 7, white],
    [13, 31, 14, 3, white],
    [15, 34, 10, 2, white],
    [17, 36, 6, 1, white],
    [15, 30, 10, 4, base],
    [17, 34, 6, 1, base],
    [25, 36, 3, 2, '#ffdf35']
  )
  return [...layers, ...playerHead(t)]
}
