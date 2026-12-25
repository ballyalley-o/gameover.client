import { avatarIdentity, type AvatarIdentity } from './avatar-model.ts'

// Add future star artwork here once, keyed by the stable provider identity.
// Example key shape: 'player:<provider-id>'; keep local files under public/portraits/.
export const STAR_PORTRAITS: Readonly<Record<string, string>> = {}
export function portraitSources(
  player: AvatarIdentity & { photoUrl?: string | null },
  stars = STAR_PORTRAITS
): string[] {
  const safe = (value: string | null | undefined): value is string => {
    if (!value) return false
    if (
      value.startsWith('/') &&
      !value.startsWith('//') &&
      !value.includes('\\')
    )
      return true
    try {
      const url = new URL(value)
      return url.protocol === 'https:' && !url.username && !url.password
    } catch {
      return false
    }
  }
  return [
    ...new Set([player.photoUrl, stars[avatarIdentity(player)]].filter(safe)),
  ]
}
