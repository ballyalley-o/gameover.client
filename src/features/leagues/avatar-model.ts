/** GameOver's local illustration recipe. Keep v1 decisions stable when adding future layers. */
export const AVATAR_STYLE_VERSION = 1
export interface AvatarIdentity {
  appearance?: Partial<AvatarTraits> | null
  name: string
  playerId?: string | null
  basePlayerId?: string | null
  nbaPlayerId?: number | null
}
export type HairStyle =
  | 'bald'
  | 'buzz'
  | 'crop'
  | 'curls'
  | 'high-top'
  | 'twists'
  | 'sweep'
  | 'locs'
export type BeardStyle = 'none' | 'stubble' | 'goatee' | 'full' | 'chinstrap'
export interface AvatarTraits {
  skin: number
  hairColor: number
  hair: HairStyle
  beard: BeardStyle
  face: number
  brows: number
  eyes: number
  mouth: number
  headband: boolean
  background: number
}
export const hairStyles: HairStyle[] = [
  'bald',
  'buzz',
  'crop',
  'curls',
  'high-top',
  'twists',
  'sweep',
  'locs',
]
export const beardStyles: BeardStyle[] = [
  'none',
  'stubble',
  'goatee',
  'full',
  'chinstrap',
]
const clean = (value: string) => value.trim().normalize('NFKC')
export function avatarIdentity(player: AvatarIdentity): string {
  // Provider IDs survive league cloning and NBA metadata enrichment; league UUIDs do not.
  if (player.playerId && clean(player.playerId))
    return `player:${clean(player.playerId)}`
  if (
    player.nbaPlayerId &&
    Number.isInteger(player.nbaPlayerId) &&
    player.nbaPlayerId > 0
  )
    return `nba:${player.nbaPlayerId}`
  if (player.basePlayerId && clean(player.basePlayerId))
    return `base:${clean(player.basePlayerId)}`
  return `name:${clean(player.name).replace(/\s+/g, ' ').toLowerCase() || 'unknown'}`
}
function hash(value: string): number {
  let result = 2166136261
  for (let i = 0; i < value.length; i++) {
    result ^= value.charCodeAt(i)
    result = Math.imul(result, 16777619)
  }
  result ^= result >>> 16
  result = Math.imul(result, 0x85ebca6b)
  result ^= result >>> 13
  result = Math.imul(result, 0xc2b2ae35)
  return (result ^ (result >>> 16)) >>> 0
}
export function avatarTraits(player: AvatarIdentity): AvatarTraits {
  const identity = avatarIdentity(player)
  const pick = (layer: string, count: number) =>
    hash(`gameover:v${AVATAR_STYLE_VERSION}:${identity}:${layer}`) % count
  const defaults: AvatarTraits = {
    skin: pick('skin', 6),
    hairColor: pick('hairColor', 5),
    hair: hairStyles[pick('hair', hairStyles.length)],
    beard: beardStyles[pick('beard', beardStyles.length)],
    face: pick('face', 4),
    brows: pick('brows', 3),
    eyes: pick('eyes', 3),
    mouth: pick('mouth', 3),
    headband: pick('headband', 5) === 0,
    background: pick('background', 4),
  }
  // Validate defensively as older/imported records may not have passed the API validator.
  const result = { ...defaults }
  const saved = player.appearance
  if (!saved || typeof saved !== 'object') return result
  const bounds = {
    skin: 6,
    hairColor: 5,
    face: 4,
    brows: 3,
    eyes: 3,
    mouth: 3,
    background: 4,
  } as const
  for (const key of Object.keys(bounds) as (keyof typeof bounds)[]) {
    const value = saved[key]
    if (
      typeof value === 'number' &&
      Number.isInteger(value) &&
      value >= 0 &&
      value < bounds[key]
    )
      result[key] = value
  }
  if (hairStyles.includes(saved.hair as HairStyle)) result.hair = saved.hair!
  if (beardStyles.includes(saved.beard as BeardStyle))
    result.beard = saved.beard!
  if (typeof saved.headband === 'boolean') result.headband = saved.headband
  return result
}
