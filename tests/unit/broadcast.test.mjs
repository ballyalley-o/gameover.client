import test from 'node:test'
import assert from 'node:assert/strict'
import {
  commentary,
  scoreboard,
  timing,
} from '../../src/features/broadcast/timeline.ts'

const team = (name) => ({
  name,
  players: Array.from({ length: 5 }, (_, i) => ({ name: name + i })),
})
const box = { home: team('Blue'), away: team('Red') }
const shot = {
  sequence: 1,
  period: 1,
  clock: 720,
  seconds: 16,
  shotClock: 24,
  side: 'home',
  kind: 'shot',
  handler: 0,
  passer: 1,
  shooter: 2,
  defender: 4,
  points: 3,
  three: true,
  assist: true,
  rebound: null,
}

test('the shooter and assister appear with the score only at the rim', () => {
  const { finish, release } = timing(shot)
  const cues = commentary(box, shot)
  assert.equal(scoreboard(shot, release).points, 0)
  assert.equal(scoreboard(shot, finish - 0.01).points, 0)
  assert.deepEqual(scoreboard(shot, finish), {
    points: 3,
    clock: 704,
    shot: null,
  })
  assert.match(cues.at(-1).text, /Blue2 hits a three! Assist by Blue1/)
  assert.equal(cues.at(-1).at, finish)
  assert.equal(cues.find((c) => c.tag === 'PASS').text, 'Blue0 finds Blue1.')
})

test('a shooting foul freezes both clocks and counts free throws separately', () => {
  const foul = { ...shot, kind: 'foul', freeThrows: [true, true], points: 2 }
  const { whistle, first, finish } = timing(foul)
  assert.match(
    commentary(box, foul).find((c) => c.tag === 'FOUL').text,
    /Red4 fouls Blue2/
  )
  for (const [time, points] of [
    [whistle, 0],
    [first, 1],
    [finish, 2],
  ])
    assert.deepEqual(scoreboard(foul, time), { points, clock: 704, shot: null })
})

test('blocked shot, rebound, buzzer and turnover are attributed in order', () => {
  const miss = {
    ...shot,
    clock: 16,
    period: 5,
    points: 0,
    block: true,
    rebound: { side: 'away', player: 3 },
  }
  const rows = commentary(box, miss).slice(-3)
  assert.deepEqual(
    rows.map((c) => c.tag),
    ['BLOCK', 'REB', 'HORN']
  )
  assert.match(rows[1].text, /Red3 pulls down/)
  assert.equal(rows[2].clock, 'OT1 0:00')
  assert.ok(rows[0].at < rows[1].at && rows[1].at < rows[2].at)
  const steal = {
    ...shot,
    kind: 'turnover',
    points: 0,
    steal: true,
    shotClock: 14,
  }
  assert.match(commentary(box, steal).at(-1).text, /Red4 strips Blue2/)
  assert.equal(scoreboard(steal, 2).shot, 12)
})
