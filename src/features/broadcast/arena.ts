// Draw at a fixed, low resolution. Integer pixels keep the original edges
// when the arena is enlarged to fill a desktop screen.
export const WIDTH = 480,
  HEIGHT = 250
export const ink = '#111739',
  white = '#fffdf0',
  blue = '#1753e8',
  red = '#e72c39'
export function brushes(ctx: CanvasRenderingContext2D) {
  const rect = (x: number, y: number, w: number, h: number, color: string) => {
    ctx.fillStyle = color
    ctx.fillRect(Math.round(x), Math.round(y), w, h)
  }
  function line(
    x: number,
    y: number,
    u: number,
    v: number,
    c: string,
    size = 1
  ) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(u - x), Math.abs(v - y))))
    for (let i = 0; i <= n; i++)
      rect(x + ((u - x) * i) / n, y + ((v - y) * i) / n, size, size, c)
  }
  function oval(x: number, y: number, w: number, h: number, color: string) {
    for (let j = -h; j <= h; j++) {
      const r = Math.round(w * Math.sqrt(1 - (j * j) / (h * h)))
      rect(x - r, y + j, 2 * r + 1, 1, color)
    }
  }
  function ring(
    x: number,
    y: number,
    w: number,
    h: number,
    color: string,
    from = 0,
    to = Math.PI * 2,
    size = 2
  ) {
    for (let a = from; a <= to; a += 0.009)
      rect(x + w * Math.cos(a), y + h * Math.sin(a), size, size, color)
  }
  function label(
    text: string,
    x: number,
    y: number,
    size: number,
    color: string
  ) {
    ctx.font = 'bold ' + size + 'px monospace'
    ctx.fillStyle = color
    ctx.textAlign = 'center'
    ctx.fillText(text, Math.round(x), Math.round(y))
  }
  return { rect, line, oval, ring, label }
}

export function arena() {
  const floor = document.createElement('canvas')
  floor.width = WIDTH
  floor.height = HEIGHT
  const { rect, line, oval, ring, label } = brushes(floor.getContext('2d')!)
  rect(0, 0, 480, 250, ink)
  // Two rows of spectators behind the scorer's table.
  const shirts = [white, '#38adbd', '#ec3d53', '#ffc130', '#6387ff', '#773fd9']
  const skin = ['#9f542f', '#fcb486', '#76371e', '#dd8652']
  for (let row = 0; row < 2; row++)
    for (let i = 0; i < 48; i++) {
      const x = i * 10 + row * 5,
        y = 3 + row * 10 + ((i * 17) % 3)
      rect(
        x - 3,
        y + 4,
        8,
        6,
        shirts[(i * 7 + row * 11 + i * i) % shirts.length]
      )
      rect(x - 2, y, 6, 5, skin[(i * 7 + row) % 4])
      rect(x - 2, y - 1, 6, 2, i % 7 === 0 ? '#f5ca42' : '#292039')
      if (i % 4 === 0) {
        line(x - 4, y + 7, x - 6, y - 1, white, 2)
        line(x + 4, y + 7, x + 6, y - 1, white, 2)
      }
    }
  rect(0, 20, 480, 227, '#1645ae')
  for (let i = 0; i < 5; i++) {
    const x = i * 96
    rect(x, 20, 96, 13, ink)
    rect(x + 1, 21, 94, 11, i % 2 ? '#ffd634' : '#203276')
    label(
      i % 2 ? '★  GAMEOVER  ★' : 'BASKETBALL',
      x + 48,
      30,
      10,
      i % 2 ? ink : white
    )
  }
  rect(40, 39, 400, 192, ink)
  for (let j = 0; j < 19; j++) {
    rect(
      42,
      40 + j * 10,
      396,
      10,
      ['#ffc36d', '#ffcc7e', '#ffbf65', '#ffca78'][j % 4]
    )
    for (let x = 42 + ((j * 59) % 80); x < 437; x += 80)
      rect(x, 40 + j * 10, 1, 10, '#edaa56')
  }
  rect(239, 40, 2, 190, white)
  oval(240, 135, 31, 30, '#2345af')
  ring(239, 134, 31, 30, white)
  oval(240, 135, 23, 22, '#ff7f27')
  ring(240, 135, 23, 22, ink)
  line(240, 114, 240, 156, ink, 2)
  ring(215, 135, 17, 22, ink, -1.15, 1.15)
  ring(265, 135, 17, 22, ink, 2, 4.3)
  rect(216, 124, 49, 22, ink)
  label('GO!', 240, 142, 20, '#ffdd35')
  for (const dir of [1, -1]) {
    const x = (v: number) => (dir === 1 ? v : 480 - v)
    const lane = (u: number, v: number, w: number, h: number, c: string) =>
      rect(x(u) - (dir === 1 ? 0 : w), v, w, h, c)
    const arc = (
      u: number,
      v: number,
      w: number,
      h: number,
      c: string,
      a: number,
      b: number
    ) =>
      ring(
        x(u) - 1,
        v - 1,
        w,
        h,
        c,
        dir === 1 ? a : Math.PI - b,
        dir === 1 ? b : Math.PI - a
      )
    lane(42, 104, 80, 62, '#eb4942')
    lane(42, 104, 80, 2, white)
    lane(42, 164, 80, 2, white)
    lane(121, 104, 2, 62, white)
    arc(122, 135, 25, 25, white, -Math.PI / 2, Math.PI / 2)
    for (let a = 1.58; a < 4.7; a += 0.43)
      arc(122, 135, 25, 25, white, a, a + 0.21)
    for (let i = 0; i < 4; i++) {
      lane(73 + i * 12, 100, 2, 5, white)
      lane(73 + i * 12, 165, 2, 5, white)
    }
    arc(64, 135, 17, 16, white, -Math.PI / 2, Math.PI / 2)
    arc(64, 135, 100, 85, ink, -1.31, 1.31)
    lane(42, 52, 49, 2, ink)
    lane(42, 216, 49, 2, ink)
    lane(41, 39, 2, 192, white)
    for (const [i, c] of [...'GAMEOVER'].entries())
      label(c, x(19), 81 + i * 17, 16, white)
    lane(28, 130, 25, 10, ink)
    lane(29, 132, 24, 5, '#98b1d9')
    lane(52, 115, 5, 39, ink)
    lane(53, 117, 3, 35, white)
    lane(57, 133, 7, 4, ink)
    for (let i = -6; i <= 6; i += 3)
      line(x(64 + i), 135, x(64 + i * 0.6), 143, white)
    ring(x(64), 143, 4, 1, white, 0, Math.PI * 2, 1)
    ring(x(64) - 1, 134, 8, 4, ink, 0, Math.PI * 2, 3)
    ring(x(64), 135, 7, 3, '#ff6324', 0, Math.PI * 2, 1)
  }
  rect(41, 39, 398, 2, white)
  rect(41, 229, 398, 2, white)
  for (let i = 0; i < 12; i++) {
    const x = 12 + i * 13
    line(x, 234, x - 7, 242, '#4d86ed', 3)
    line(480 - x, 234, 487 - x, 242, '#4d86ed', 3)
  }
  label('G A M E O V E R    •    A R E N A', 240, 243, 9, white)
  return floor
}
