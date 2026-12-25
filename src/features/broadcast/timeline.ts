import type { LiveGame, Play, Side } from '../../api/season-types'

export const opposite = (side: Side): Side =>
  side === 'home' ? 'away' : 'home'
export const periodName = (period: number) =>
  period > 4 ? 'OT' + (period - 4) : 'Q' + period
export const timeText = (clock: number) => {
  const seconds = Math.max(0, Math.ceil(clock))
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
}

// All cues use game seconds. The game clock stops for foul shots and between periods.
export function timing(p: Play) {
  const whistle = p.seconds
  const finish =
    p.kind === 'foul' ? whistle + 5.5 : p.seconds - Number(!!p.rebound)
  const release = p.kind === 'shot' ? finish - 1.15 : p.seconds - 0.65
  const end = finish + Number(!!p.rebound)
  return {
    pass: release * 0.38,
    feed: release * (p.assist ? 0.81 : 0.62),
    release,
    whistle,
    first: whistle + 3,
    finish,
    end,
    duration: end + (p.clock === p.seconds ? 3 : 0.9),
  }
}
export function scoreboard(p: Play, t: number) {
  const { first, finish } = timing(p)
  const points =
    p.kind === 'foul'
      ? Number(t >= first && p.freeThrows[0]) +
        Number(t >= finish && p.freeThrows[1])
      : t >= finish
        ? p.points
        : 0
  return {
    points,
    clock: Math.max(0, p.clock - Math.min(t, p.seconds)),
    shot: t >= Math.min(p.seconds, finish) ? null : Math.ceil(p.shotClock - t),
  }
}

export interface Cue {
  at: number
  clock: string
  side: Side
  text: string
  tag: string
  key: string
}
export function commentary(box: LiveGame['box'], p: Play) {
  const { pass, feed, release, first, finish, end } = timing(p)
  const rows: Cue[] = []
  const name = (i: number, side = p.side) => box[side].players[i].name
  const defense = opposite(p.side)
  const shooter = name(p.shooter),
    defender = name(p.defender, defense)
  function add(at: number, tag: string, text: string, side = p.side) {
    rows.push({
      at,
      clock:
        periodName(p.period) +
        ' ' +
        timeText(p.clock - Math.min(at, p.seconds)),
      side,
      text,
      tag,
      key: p.sequence + '-' + rows.length,
    })
  }
  const opener = p.clock === (p.periodSeconds ?? (p.period > 4 ? 300 : 720))
  if (opener && (p.period === 1 || p.period > 4)) {
    add(
      0,
      'TIP',
      box.home.name + ' and ' + box.away.name + ' meet at center court.'
    )
    add(
      1.6,
      'BALL',
      box[p.side].name +
        ' win the tip. ' +
        name(p.handler) +
        ' takes possession.'
    )
  } else {
    add(
      0,
      'BALL',
      name(p.handler) +
        (p.shotClock === 14
          ? ' keeps it alive.'
          : ' brings it up for ' + box[p.side].name + '.')
    )
  }
  if (p.handler !== p.passer)
    add(pass + 0.5, 'PASS', name(p.handler) + ' finds ' + name(p.passer) + '.')
  add(feed + 0.5, 'PASS', name(p.passer) + ' passes to ' + shooter + '.')
  if (p.kind === 'turnover') {
    if (p.steal)
      add(
        finish,
        'STEAL',
        defender + ' strips ' + shooter + '. Turnover.',
        defense
      )
    else add(finish, 'TO', shooter + ' loses the ball out of bounds.')
  } else if (p.kind === 'foul') {
    add(
      p.seconds,
      'FOUL',
      defender + ' fouls ' + shooter + '. Two free throws.',
      defense
    )
    p.freeThrows.forEach((made, i) =>
      add(
        i ? finish : first,
        made ? '+1' : 'MISS',
        shooter +
          (made ? ' makes ' : ' misses ') +
          'free throw ' +
          (i + 1) +
          ' of 2.'
      )
    )
  } else {
    add(
      release,
      'SHOT',
      shooter + (p.three ? ' launches a three.' : ' goes up for two.')
    )
    if (p.block)
      add(finish, 'BLOCK', defender + ' blocks ' + shooter + '.', defense)
    else if (p.points)
      add(
        finish,
        '+' + p.points,
        shooter +
          (p.three ? ' hits a three!' : ' scores inside.') +
          (p.assist ? ' Assist by ' + name(p.passer) + '.' : '')
      )
    else
      add(
        finish,
        'MISS',
        shooter + (p.three ? ' misses from deep.' : ' misses inside.')
      )
  }
  if (p.rebound) {
    const { side, player } = p.rebound
    add(
      end,
      'REB',
      name(player, side) +
        (side === p.side
          ? ' grabs the offensive rebound.'
          : ' pulls down the defensive rebound.'),
      side
    )
  }
  if (p.seconds === p.clock)
    add(end + 0.5, 'HORN', 'End of ' + periodName(p.period) + '.')
  return rows
}
