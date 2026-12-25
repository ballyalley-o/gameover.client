import { avatarTraits } from '../leagues/avatar-model'
import { playerHead } from '../leagues/pixel-player'
import { skins } from '../leagues/avatar-palette'
import type { BoxPlayer, LiveGame, Play, Side } from '../../api/season-types'
import { brushes, ink, white } from './arena'
import { opposite, timing } from './timeline'

type Point = { x: number; y: number }
export type Sprite = Point & {
  side: Side
  index: number
  jump: number
  guarding: boolean
  raised: boolean
}
const point = (x: number, y: number) => ({ x, y })
const clamp = (v: number) => Math.min(1, Math.max(0, v))
const mix = (a: Point, b: Point, t: number, arc = 0) => ({
  x: a.x + (b.x - a.x) * t,
  y: a.y + (b.y - a.y) * t - 4 * arc * t * (1 - t),
})
function ease(t: number) {
  const f = clamp(t)
  return f * f * (3 - 2 * f)
}
function basket(p: Play) {
  const attacksRight = p.period <= 2 ? p.side === 'home' : p.side === 'away'
  return attacksRight ? 416 : 64
}

function positions(p: Play, t: number) {
  const hoop = basket(p),
    dir = hoop > 240 ? 1 : -1
  const { release, whistle, first, finish, end } = timing(p)
  const flip = p.sequence % 2 ? 1 : -1
  const offense = [p.shooter, ...p[p.side].filter((i) => i !== p.shooter)]
  const defense = [
    p.defender,
    ...p[opposite(p.side)].filter((i) => i !== p.defender),
  ]
  const players: Sprite[] = []
  const lane = p.kind === 'foul' ? ease((t - whistle) / 1.4) : 0
  const spots = [
    [126, 0],
    [93, -65],
    [94, 71],
    [34, -53],
    [33, 54],
  ]
  const launch = p.kind === 'foul' ? [first - 1, finish - 1] : [release]
  const jump = Math.max(
    ...launch.map((time) => Math.sin(Math.PI * clamp((t - time + 0.32) / 0.73)))
  )
  for (let i = 0; i < 5; i++) {
    const [depth, offset] = spots[i]
    const cut = ease((t - release + 2.9) / 2.7)
    const wave = Math.sin(t * 1.6 + i * 2 + p.sequence)
    let x = hoop - dir * (depth + wave * 10)
    let y = 135 + flip * (offset + Math.sin(i + t * 1.1) * 8)
    if (i === 0) {
      x += (hoop - dir * (p.three ? 105 : 35 + (p.sequence % 3) * 9) - x) * cut
      y += (135 + flip * (p.three ? 44 : 16) - y) * cut
    }
    for (const guarding of [false, true]) {
      const side = guarding ? opposite(p.side) : p.side
      const index = (guarding ? defense : offense)[i]
      const contest = i === 0 && guarding && p.kind !== 'foul'
      const distance = contest && (p.steal || p.block) ? 14 : 22
      const base = guarding
        ? point(
            x + dir * (distance + wave * 3),
            y + (135 - y) * 0.23 + Math.cos(t * 2 + i) * 5
          )
        : point(x, y)
      const stripe =
        i === 0
          ? point(hoop - dir * (guarding ? 12 : 58), guarding ? 91 : 135)
          : point(
              hoop -
                dir * (22 + Math.floor((i - 1) / 2) * 30 + (guarding ? 0 : 15)),
              135 + (i % 2 ? 1 : -1) * 40
            )
      let pos = mix(base, stripe, lane)
      const rebounding = p.rebound?.side === side && p.rebound.player === index
      if (p.rebound) {
        const board = ease((t - finish + 0.65) / 1.55)
        const goal = rebounding
          ? point(hoop - dir * 18, 135 - flip * 14)
          : point(hoop - dir * (40 + i * 10), 135 + flip * offset * 0.82)
        pos = mix(pos, goal, board * (rebounding ? 1 : 0.28))
      }
      const reach = rebounding
        ? Math.sin(Math.PI * clamp((t - end + 0.35) / 0.7))
        : 0
      const lift =
        reach * 8 +
        (i === 0 && p.kind !== 'turnover' && (!guarding || contest)
          ? jump * (p.kind === 'foul' ? 3 : 8)
          : 0)
      players.push({
        ...pos,
        index,
        side,
        guarding,
        raised: lift > 1 || (contest && cut > 0.65 && t < finish),
        jump: lift,
      })
    }
  }
  return players
}

export function scene(live: LiveGame, t: number) {
  const { play: p, recent } = live
  const { pass, feed, release, whistle, first, finish, end } = timing(p)
  const hoop = basket(p),
    dir = hoop > 240 ? 1 : -1
  const previous = recent[0]?.period === p.period ? recent[0] : undefined
  const players = positions(p, t)
  const shift = Math.min(5, release * 0.68)
  if (t < shift) {
    const old = previous ? positions(previous, timing(previous).duration) : []
    for (const player of players) {
      const slot = p[player.side].indexOf(player.index)
      const start =
        old.find((o) => o.side === player.side && o.index === player.index) ??
        (previous
          ? point(240 + dir * (player.guarding ? 25 : -25), 214 - slot * 11)
          : point(
              240 + dir * (player.guarding ? 30 : -28) - dir * (slot % 2) * 31,
              135 + [0, -54, 54, -28, 28][slot]
            ))
      const f = ease(t / shift)
      Object.assign(player, mix(start, player, f))
      player.y += Math.sin(f * Math.PI) * ((slot % 3) - 1) * 12
    }
  }
  // Give cutters separate lanes during transitions and leave room to contest
  // at the rim. Keep the same spacing on either side of a possession break.
  for (let pass = 0; pass < 3; pass++)
    for (let i = 0; i < players.length; i++) {
      const a = players[i]
      for (const b of players.slice(i + 1)) {
        const dx = a.x - b.x,
          dy = (a.y - b.y) * 0.78
        const gap = Math.hypot(dx, dy)
        if (gap >= 21) continue
        const push = ((21 - gap) * 0.45) / Math.max(1, gap)
        a.x += (dx || 0.5) * push
        b.x -= (dx || 0.5) * push
        a.y += dy * push
        b.y -= dy * push
      }
      a.x = Math.max(48, Math.min(432, a.x))
      a.y = Math.max(59, Math.min(225, a.y))
    }
  const get = (index: number, side = p.side) =>
    players.find((o) => o.side === side && o.index === index)!
  const hand = (i: number, side = p.side) => {
    const o = get(i, side)
    return point(o.x + (side === p.side ? dir : -dir) * 9, o.y - 10 - o.jump)
  }
  let owner: Sprite | undefined = get(p.handler)
  let ball = hand(p.handler)
  for (const [at, from, to] of [
    [pass, p.handler, p.passer],
    [feed, p.passer, p.shooter],
  ]) {
    if (t < at || from === to) continue
    const progress = clamp((t - at) / 0.5)
    owner = progress < 1 ? undefined : get(to)
    ball = mix(hand(from), hand(to), progress, 6)
  }
  if (owner) ball.y += Math.abs(Math.sin(t * 6.8)) * 8
  if (p.kind === 'turnover' && t >= release) {
    const target = p.steal
      ? hand(p.defender, opposite(p.side))
      : point(get(p.shooter).x, get(p.shooter).y > 135 ? 235 : 36)
    owner =
      p.steal && t >= finish ? get(p.defender, opposite(p.side)) : undefined
    ball = mix(hand(p.shooter), target, clamp((t - release) / 0.65))
  } else if (p.kind !== 'turnover') {
    const throwing = p.kind === 'foul'
    const attempt = throwing && t < first + 0.65 ? first : finish
    const start = throwing ? attempt - 1 : release
    if (throwing && t >= whistle) ball = hand(p.shooter)
    if (t >= start) {
      const shooter = get(p.shooter)
      const origin = point(shooter.x + dir * 6, shooter.y - 27)
      const target = p.block
        ? hand(p.defender, opposite(p.side))
        : point(hoop, 135)
      const progress = clamp((t - start) / (attempt - start))
      ball = mix(origin, target, progress, p.block ? 9 : p.three ? 55 : 38)
      owner = undefined
      if (t >= attempt) {
        if (p.rebound && attempt === finish) {
          const r = p.rebound
          ball = mix(target, hand(r.player, r.side), clamp(t - attempt), 21)
          if (t >= end) owner = get(r.player, r.side)
        } else {
          const made = !throwing || p.freeThrows[attempt === first ? 0 : 1]
          ball = mix(
            target,
            point(hoop - (made ? 0 : 19) * dir, 150),
            clamp((t - attempt) * 2),
            made ? 0 : 12
          )
        }
      }
    }
  }
  if (!previous && (p.period === 1 || p.period > 4) && t < 1.6) {
    for (const side of ['home', 'away'] as const) {
      const center = get(p[side][4], side)
      const start = point(240 + (side === p.side ? -11 : 11) * dir, 135)
      Object.assign(center, mix(start, center, ease((t - 0.9) / 0.7)))
      center.jump = 12 * Math.sin(Math.PI * clamp((t - 0.35) / 1.1))
      center.raised = center.jump > 1
    }
    ball =
      t < 0.9
        ? mix(point(240, 121), point(240, 96), t / 0.9, 23)
        : mix(point(240, 96), hand(p.handler), (t - 0.9) / 0.7, 8)
    owner = undefined
  } else if (previous && !previous.rebound && !previous.steal && t < 0.8) {
    // Inbound from the baseline after a basket or dead-ball turnover.
    ball = mix(point(240 - dir * 196, 145), hand(p.handler), t / 0.8, 12)
    owner = undefined
  }
  return { players, ball, owner, dir }
}

// Rasterize the portrait's head once per roster snapshot, then scale it
// without smoothing for every frame. Expired game snapshots can be collected.
const heads = new WeakMap<
  BoxPlayer,
  { image: HTMLCanvasElement; skin: string }
>()
function headFor(player: BoxPlayer) {
  const cached = heads.get(player)
  if (cached) return cached
  const traits = avatarTraits({ name: player.name, ...player.avatar })
  const image = document.createElement('canvas')
  image.width = image.height = 40
  const { rect } = brushes(image.getContext('2d')!)
  for (const pixel of playerHead(traits)) rect(...pixel)
  const head = { image, skin: skins[traits.skin].base }
  heads.set(player, head)
  return head
}

type Frame = ReturnType<typeof scene>
export function paint(
  ctx: CanvasRenderingContext2D,
  floor: HTMLCanvasElement,
  frame: Frame,
  t: number,
  live: LiveGame,
  uniforms: Record<Side, string>,
  selected?: string
) {
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(floor, 0, 0)
  const { rect, oval, ring, line, label } = brushes(ctx)
  const { players, ball, owner } = frame
  const byDepth = [...players].sort((a, b) => a.y - b.y)
  for (const o of byDepth) {
    oval(o.x, o.y + 1, 9, 2, '#b57346')
    if (o === owner) ring(o.x, o.y, 11, 4, '#ffef00')
    if (live.box[o.side].players[o.index].playerId === selected)
      ring(o.x, o.y, 12, 5, '#00fafa')
  }
  for (const o of byDepth) {
    const { side, index } = o
    const x = Math.round(o.x),
      y = Math.round(o.y - o.jump)
    const jersey = uniforms[side]
    const step = o.jump > 0.1 ? 1 : Math.round(Math.sin(t * 9 + index) * 2)
    const player = live.box[side].players[index]
    const { image, skin } = headFor(player)
    for (const s of [-1, 1]) {
      const foot = x + 4 * s + step * s
      line(x + s * 3 - 1, y - 7, foot - 1, y - 2, ink, 3)
      rect(foot - 2, y - 2, 6, 3, ink)
      rect(foot - 1, y - 2, 4, 2, white)
      const armY = y - (o.raised ? 23 : o.guarding ? 15 : 10 + s * step)
      line(x + s * 5 - 1, y - 14, x + s * 9 - 1, armY, ink, 4)
      line(x + s * 5, y - 13, x + s * 9, armY + 1, skin, 2)
    }
    rect(x - 6, y - 17, 13, 12, ink)
    rect(x - 5, y - 16, 11, 10, jersey)
    rect(x - 5, y - 8, 11, 1, white)
    label(String(index + 1), x, y - 9, 8, white)
    ctx.drawImage(image, x - 10, y - 31, 20, 20)
  }
  oval(ball.x, ball.y, 5, 5, ink)
  oval(ball.x, ball.y, 4, 4, '#ff8000')
  rect(ball.x - 4, ball.y, 9, 1, ink)
  rect(ball.x - 1, ball.y - 4, 1, 9, ink)
  rect(ball.x + 1, ball.y - 3, 2, 1, '#ffea80')
  if (owner) {
    const name = live.box[owner.side].players[owner.index].name
      .split(' ')
      .at(-1)!
      .slice(0, 16)
    const w = name.length * 6 + 8
    const x = owner.x,
      y = owner.y - 34 - owner.jump
    rect(x - w / 2 - 1, y - 9, w + 2, 13, ink)
    rect(x - w / 2, y - 8, w, 11, uniforms[owner.side])
    label(name, x, y + 1, 10, white)
  }
}
