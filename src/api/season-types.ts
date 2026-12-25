import type { AvatarIdentity } from '../features/leagues/avatar-model'
export interface SeasonGame {
  id: string
  leagueId: string
  round: number
  gameNumber: number
  homeTeamId: string
  awayTeamId: string
  status: 'scheduled' | 'completed'
  homeScore: number | null
  awayScore: number | null
  inProgress?: boolean
  playedAt: string | null
}
export interface Standing {
  teamId: string
  name: string
  played: number
  wins: number
  losses: number
  pointsFor: number
  pointsAgainst: number
  differential: number
  winPct: number
}
export interface Season {
  league: { id: string; name: string; status: string }
  canManage: boolean
  teams: {
    id: string
    name: string
    key: string
    ownerUserId: string | null
    isCpu: boolean
  }[]
  games: SeasonGame[]
  nextGameId: string | null
  readiness: {
    teamId: string
    name: string
    autoManaged: boolean
    issues: string[]
  }[]
  standings: Standing[]
}
export interface BoxPlayer {
  avatar?: Pick<AvatarIdentity, 'playerId' | 'appearance'>
  playerId: string
  name: string
  position: string
  minutes: number
  points: number
  rebounds: number
  assists: number
  steals: number
  blocks: number
  turnovers: number
  fgm: number
  fga: number
  tpm: number
  tpa: number
  ftm: number
  fta: number
}
export interface TeamBox {
  teamId: string
  name: string
  score: number
  players: BoxPlayer[]
}
export interface GameDetail {
  game: SeasonGame & {
    live: LiveGame | null
    result: {
      version: number
      overtime: number
      home: TeamBox
      away: TeamBox
    } | null
  }
  nextGameId: string | null
  canManage: boolean
  leagueName: string
}

export type Side = 'home' | 'away'
export interface Play {
  periodSeconds?: number
  sequence: number
  period: number
  clock: number
  seconds: number
  shotClock: number
  side: Side
  home: number[]
  away: number[]
  handler: number
  passer: number
  shooter: number
  defender: number
  kind: 'turnover' | 'foul' | 'shot'
  steal: boolean
  block: boolean
  three: boolean
  freeThrows: boolean[]
  points: number
  assist: boolean
  rebound: { side: Side; player: number } | null
}
export interface LiveGame {
  box: { home: TeamBox; away: TeamBox }
  play: Play
  recent: Play[]
}
