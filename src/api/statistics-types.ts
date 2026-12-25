export type StatKey = 'minutes' | 'points' | 'rebounds' | 'assists' | 'steals' | 'blocks' | 'turnovers' | 'fgm' | 'fga' | 'tpm' | 'tpa' | 'ftm' | 'fta'
export type Category = 'points' | 'rebounds' | 'assists' | 'steals' | 'blocks' | 'tpm' | 'fgPct' | 'tpPct' | 'ftPct'
export interface PlayerStats {
  playerId: string; name: string; teamId: string | null; team: string; games: number; starts: number; wins: number; teamGames: number
  totals: Record<StatKey, number>; averages: Record<StatKey, number>
  fgPct: number | null; tpPct: number | null; ftPct: number | null
}
export interface Ranking { playerId: string; name: string; team: string; rank: number; movement: number | null; value: number }
export interface Statistics {
  throughGame: number; completedGames: number; final: boolean; players: PlayerStats[]
  leaders: Record<Category, Ranking[]>; awards: Record<string, Ranking[]>; winners: Record<string, Ranking>
  rules: Record<string, string>; eligibility: string; history: number[]
}
export interface AwardProfile { experience: number | null; previous: { games: number; points: number; rebounds: number; assists: number; steals: number; blocks: number; turnovers: number } | null }
export interface ProfilePlayer { id: string; firstname: string; lastname: string; profile: AwardProfile | null }
