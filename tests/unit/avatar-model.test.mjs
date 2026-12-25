import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  avatarIdentity,
  avatarTraits,
} from '../../src/features/leagues/avatar-model.ts'
import { portraitSources } from '../../src/features/leagues/portrait-source.ts'

test('a provider player keeps the same character across league clones, names and enriched NBA metadata', () => {
  const a = {
    id: 'league-player-one',
    name: 'Example Player',
    playerId: '200123',
  }
  const b = {
    id: 'league-player-two',
    name: 'EXAMPLE PLAYER',
    playerId: '200123',
    nbaPlayerId: 123,
  }
  assert.equal(avatarIdentity(a), avatarIdentity(b))
  assert.deepEqual(avatarTraits(a), avatarTraits(b))
})
test('base identity and normalized names cover older or incomplete player records', () => {
  assert.equal(
    avatarIdentity({ name: 'Name one', basePlayerId: 'base-id' }),
    avatarIdentity({ name: 'Name two', basePlayerId: 'base-id' })
  )
  assert.deepEqual(
    avatarTraits({ name: '  Example   Player  ' }),
    avatarTraits({ name: 'example player' })
  )
  assert.doesNotThrow(() => avatarTraits({ name: '' }))
  assert.equal(
    avatarIdentity({ name: 'Fallback', nbaPlayerId: NaN }),
    avatarIdentity({ name: 'Fallback' })
  )
})
test('the roster has broad reusable variation without unique per-player files', () => {
  const portraits = Array.from({ length: 600 }, (_, id) =>
    avatarTraits({ name: 'Player', playerId: String(id) })
  )
  assert.ok(new Set(portraits.map((p) => JSON.stringify(p))).size > 550)
  assert.equal(new Set(portraits.map((p) => p.hair)).size, 8)
  assert.equal(new Set(portraits.map((p) => p.beard)).size, 5)
  assert.equal(new Set(portraits.map((p) => p.skin)).size, 6)
  assert.ok(
    portraits.some((p) => p.headband) && portraits.some((p) => !p.headband)
  )
})
test('saved custom artwork overrides a shared star portrait and can be removed without losing the illustration', () => {
  const player = {
    name: 'Player',
    playerId: '1',
    photoUrl: 'https://images.example.test/custom.png',
  }
  const stars = { [avatarIdentity(player)]: '/portraits/star.png' }
  assert.deepEqual(portraitSources(player, stars), [
    'https://images.example.test/custom.png',
    '/portraits/star.png',
  ])
  assert.deepEqual(portraitSources({ ...player, photoUrl: null }, stars), [
    '/portraits/star.png',
  ])
  assert.deepEqual(portraitSources({ ...player, photoUrl: null }, {}), [])
})
test('automatic portraits do not request NBA photos and unsafe custom sources never reach an image element', () => {
  assert.deepEqual(portraitSources({ name: 'Player', nbaPlayerId: 2544 }), [])
  for (const photoUrl of [
    'javascript:alert(1)',
    'data:image/svg+xml,test',
    '//other.example/photo.png',
    'http://example.test/image.png',
    'https://user:password@example.test/image.png',
    '/\\other.example/photo.png',
  ]) {
    assert.deepEqual(portraitSources({ name: 'Player', photoUrl }), [])
  }
})

test('saved appearance replaces only selected layers and keeps stable defaults', () => {
  const player = { name: 'Test', playerId: '200001' }
  const original = avatarTraits(player)
  assert.deepEqual(
    avatarTraits({
      ...player,
      appearance: { hair: 'locs', beard: 'full', skin: 2, headband: false },
    }),
    { ...original, hair: 'locs', beard: 'full', skin: 2, headband: false }
  )
  assert.deepEqual(avatarTraits({ ...player, appearance: null }), original)
  assert.deepEqual(
    avatarTraits({
      ...player,
      appearance: {
        skin: 99,
        hairColor: -1,
        face: NaN,
        eyes: 1.5,
        hair: 'script',
        beard: {},
        headband: 'yes',
      },
    }),
    original
  )
  assert.deepEqual(
    avatarTraits({
      ...player,
      appearance: { hair: 'buzz' },
      id: 'another-league-clone',
    }),
    { ...original, hair: 'buzz' }
  )
})

import {
  playerHead,
  playerPortrait,
} from '../../src/features/leagues/pixel-player.ts'
test('portraits use the on-court head with every saved visual trait', () => {
  const identity = { name: 'Test', playerId: 'abc' }
  const base = avatarTraits(identity)
  const head = playerHead(base)
  for (const [field, count] of Object.entries({
    skin: 6,
    hairColor: 5,
    eyes: 3,
    brows: 3,
    mouth: 3,
    face: 4,
  })) {
    const trait = {
      ...base,
      [field]: (base[field] + 1) % count,
      hair: 'high-top',
    }
    assert.notDeepEqual(
      playerHead(trait),
      playerHead({ ...base, hair: 'high-top' })
    )
  }
  assert.deepEqual(playerPortrait(base).slice(-head.length), head)
  assert.notDeepEqual(playerHead({ ...base, headband: !base.headband }), head)
  for (let i = 0; i < 100; i++) {
    const traits = avatarTraits({ ...identity, playerId: String(i) })
    for (const [x, y, w, h] of playerPortrait(traits))
      assert.ok(
        [x, y, w, h].every(Number.isInteger) &&
          x >= 0 &&
          y >= 0 &&
          x + w <= 40 &&
          y + h <= 40
      )
  }
})
