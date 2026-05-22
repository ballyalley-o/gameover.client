import type { TableColumn } from 'design/primitive'

export const scoreTeams = [
  { abbr: 'OKC', score: 123, color: 'blue', mark: 'OKC' },
  { abbr: 'SAS', score: 72, color: 'light', mark: 'SAS' },
  { abbr: 'CHI', score: 133, color: 'red', mark: 'CHI' },
  { abbr: 'LAL', score: 93, color: 'gold', mark: 'LAL', favorite: true },
]

export const stats = [
  { label: 'Record', value: '48-12', trend: 'W4', tone: 'up' },
  { label: 'Power Ranking', value: '14', trend: '▲ 1', tone: 'up' },
  { label: 'Points Per Game', value: '102.5', trend: '▼', tone: 'down' },
  { label: 'Users', value: '4' },
]

export const rankings = [
  { team: 'Los Angeles Lakers', movement: '▲ 1', tone: 'up' },
  { team: 'Utah Jazz' },
  { team: 'Miami Heat', movement: '▼ 2', tone: 'down' },
]

export const rankingColumns = [
  { id: 'team', header: 'Team', accessor: 'team', width: 'minmax(12rem, 1fr)' },
  {
    id      : 'movement',
    header  : '',
    accessor: 'movement',
    width   : '3rem',
    align   : 'end',
    render  : ({ row, value }) =>
      value ? <strong className={`metric-trend metric-trend-${row.tone}`}>{value}</strong> : null,
  },
] satisfies TableColumn<(typeof rankings)[number]>[]

export const standings = [
  { team: 'Detroit Pistons', wins: 51, losses: 9, owner: '@somedude', streak: 'W9', tone: 'up' },
  { team: 'Los Angeles Lakers', wins: 48, losses: 12, owner: '@yourusername', streak: 'W4', tone: 'up' },
  { team: 'Utah Jazz', wins: 46, losses: 13, owner: 'CPU', streak: 'L1', tone: 'down' },
]

export const teamStats = [
  { label: 'Points', rank: '(1st)', value: '132.0' },
  { label: 'Allowed', rank: '(29th)', value: '112.14' },
  { label: 'Rebounds', rank: '(29th)', value: '39.2' },
  { label: 'Assists', rank: '(2nd)', value: '31.0' },
]

export const games = [
  { opponent: "vs SAS", mark: "SAS", meta: "72-93", result: "W" },
  { opponent: "vs MEM", mark: "MEM", meta: "Arena", result: "14" },
  { opponent: "@ CHI", mark: "CHI", meta: "Arena", result: "17" },
  { opponent: "@ OKC", mark: "OKC", meta: "Arena", result: "18" },
  { opponent: "@ OKC", mark: "OKC", meta: "Arena", result: "18" },
]

export const leaders = ['L.James 30.1', 'T.McGrady 29.7', 'K.Bryant 29.6', 'K.Bryant 29.6']

export const standingsColumns = [
  { id: 'team', header: 'Team', accessor: 'team', width: 'minmax(12rem, 1fr)' },
  { id: 'wins', header: 'W', accessor: 'wins', width: '3rem', align: 'end' },
  { id: 'losses', header: 'L', accessor: 'losses', width: '3rem', align: 'end' },
  { id: 'owner', header: 'OWNER', accessor: 'owner', width: 'minmax(9rem, 1fr)' },
  {
    id      : 'streak',
    header  : 'Streak',
    accessor: 'streak',
    width   : '3rem',
    align   : 'end',
    render  : ({ row, value }) => (
      <strong className={`metric-trend metric-trend-${row.tone}`}>{value}</strong>
    ),
  },
] satisfies TableColumn<(typeof standings)[number]>[]

export const statColumns = [
  { id: 'label', accessor: 'label', width: '1fr' },
  { id: 'rank', accessor: 'rank', width: 'auto', align: 'end' },
  { id: 'value', accessor: 'value', width: 'auto', align: 'end' },
] satisfies TableColumn<(typeof teamStats)[number]>[]
