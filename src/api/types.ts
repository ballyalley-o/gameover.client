import type { AvatarTraits } from '../features/leagues/avatar-model'
export interface User {
  id: string
  firstname: string
  lastname?: string | null
  email: string
  role: 'user' | 'admin'
}
export interface League {
  id: string
  name: string
  ownerUserId: string | null
  isPrivate: boolean
  status: 'pending' | 'locked' | 'active' | 'finished'
  rosterSize: number
  maxUser: number | null
  draftStartAt: string | null
  seasonStartAt: string | null
  memberCount?: number | string | null
}
export interface Membership {
  id: string
  leagueId: string
  userId: string
  source: 'invite' | 'request' | 'system'
  status: 'pending' | 'accepted' | 'declined' | 'expired'
  expiresAt: string | null
  leagueName?: string
  ownerUserId?: string
  firstname?: string
  email?: string
}
export interface LeagueTeam {
  id: string
  leagueId: string
  key: string
  city: string
  name: string
  ownerUserId: string | null
  isCpu: boolean
}
export interface RosterPlayer {
  appearance?: Partial<AvatarTraits> | null
  playerId?: string | null
  basePlayerId?: string | null
  nbaPlayerId?: number | null
  photoUrl?: string | null
  archetype?: string | null
  heightInches?: number | null
  weightLbs?: number | null
  salary?: number | null
  status?: string | null
  offense?: number | null
  defense?: number | null
  passing?: number | null
  rebounding?: number | null
  stamina?: number | null
  iq?: number | null
  draftPick?: number | null
  draftRound?: number | null
  id: string
  name: string
  overall: number | null
  position: string[]
}
export interface Registration {
  firstname: string
  lastname?: string
  email: string
  password: string
}
