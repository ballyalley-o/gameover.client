import {Bio} from '../../features/leagues/identity'
import { useEffect, useMemo, useState } from 'react'
import { api, errorMessage, leaguePath } from '../../api/client'
import { useQuery } from '../../api/use-query'
import type { AwardProfile, Category, PlayerStats, ProfilePlayer, Ranking, Statistics, StatKey } from '../../api/statistics-types'
import { Loading, Notice } from '../../features/leagues/ui'

const labels: Record<Category, string> = { points: 'Points', rebounds: 'Rebounds', assists: 'Assists', steals: 'Steals', blocks: 'Blocks', tpm: 'Threes made', fgPct: 'FG %', tpPct: '3PT %', ftPct: 'FT %' }
const movement = (r: Ranking) => r.movement === null ? 'New' : r.movement === 0 ? '—' : r.movement > 0 ? `↑ ${r.movement}` : `↓ ${-r.movement}`
const number = (n: number | null, percent = false) => n === null ? '—' : percent ? `${(n * 100).toFixed(1)}%` : n.toFixed(1)
function RankingTable({ rows, percent = false }: { rows: Ranking[]; percent?: boolean }) {
  if (!rows.length) return <p className='go-muted'>No eligible players yet.</p>
  return <div className='go-table-wrap' tabIndex={0} role='region' aria-label='Ranking table'><table className='go-roster-table'>
    <thead><tr><th scope='col'>Rank</th><th scope='col'>Player / team</th><th scope='col'>Score</th><th scope='col'>Movement</th></tr></thead>
    <tbody>{rows.map(r => <tr key={r.playerId}><td>{r.rank}</td><th scope='row'><Bio player={r} team={r.team}/><small className='go-muted'> · {r.team}</small></th><td>{number(r.value, percent)}</td><td aria-label={r.movement === null ? 'New entry' : `Rank movement ${r.movement}`}>{movement(r)}</td></tr>)}</tbody>
  </table></div>
}
export default function SeasonStatistics({ leagueId, canManage, locked }: { leagueId: string; canManage: boolean; locked: boolean }) {
  const [through, setThrough] = useState('')
  const [category, setCategory] = useState<Category>('points')
  const [award, setAward] = useState('MVP')
  const query = useQuery<Statistics>(leaguePath(leagueId, `/season/statistics${through ? `?throughGame=${through}` : ''}`), true)
  const reload = query.reload
  useEffect(() => {
    if (through) return
    const timer = window.setInterval(reload, 30000)
    const focus = () => reload()
    window.addEventListener('focus', focus)
    return () => { window.clearInterval(timer); window.removeEventListener('focus', focus) }
  }, [through, reload])
  const data = query.data
  return <section className='go-stack' aria-labelledby='statistics-title'>
    <div className='go-section-title'><h2 id='statistics-title'>Statistics & awards</h2><button className='go-text-button' onClick={query.reload}>Refresh rankings</button></div>
    <p className='go-muted'>Rankings update at every final buzzer. Live views refresh every 30 seconds.</p>
    {query.loading && <Loading>Loading rankings…</Loading>}
    {query.error && <Notice error>{query.error}</Notice>}
    {data && <>
      <label className='go-round-select'>Ranking history <select value={through} onChange={e => setThrough(e.target.value)}><option value=''>Latest</option>{data.history.map(n => <option key={n} value={n}>After game {n}</option>)}</select></label>
      <p className='go-small go-muted'>{data.completedGames} completed games · {data.final ? 'Final rankings' : 'Provisional rankings'}{through ? ` · After game ${through}` : ''}</p>
      <details className='go-panel'><summary>Eligibility & scoring rules</summary><p>{data.eligibility}</p><p>All formulas use per-game averages. Win rate is wins in appearances divided by appearances. ROY and MIP require a preseason award profile; missing data is never inferred.</p>{Object.entries(data.rules).map(([key, rule]) => <p key={key}><strong>{key}:</strong> {rule}</p>)}</details>
      {data.final && <div className='go-panel go-stack'><h3>Season award winners</h3>{Object.entries(data.rules).map(([key]) => <p key={key}><strong>{key}</strong> · {data.winners[key] ? <Bio player={data.winners[key]} team={data.winners[key].team}>{data.winners[key].name} · {data.winners[key].team}</Bio> : 'No eligible winner'}</p>)}</div>}
      <div className='go-panel go-stack go-form'><h3>Top 5 statistical leaders</h3><label>Category <select value={category} onChange={e => setCategory(e.target.value as Category)}>{Object.entries(labels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label><p className='go-small go-muted'>Per game; shooting percentages use total makes / attempts.</p><RankingTable rows={data.leaders[category]} percent={category.endsWith('Pct')} /></div>
      <div className='go-panel go-stack go-form'><h3>Top 10 award candidates</h3><label>Award <select value={award} onChange={e => setAward(e.target.value)}>{Object.keys(data.awards).map(key => <option key={key}>{key}</option>)}</select></label><p className='go-small go-muted'>{data.rules[award]}</p><RankingTable rows={data.awards[award] ?? []} /></div>
      <PlayerLeaderboard players={data.players} />
    </>}
    {canManage && <AwardProfiles leagueId={leagueId} locked={locked} />}
  </section>
}
const columns = ['name', 'team', 'games', 'starts', 'minutes', 'points', 'rebounds', 'assists', 'steals', 'blocks', 'turnovers', 'fgm', 'fga', 'tpm', 'tpa', 'ftm', 'fta', 'fgPct', 'tpPct', 'ftPct'] as const
type Sort = typeof columns[number]
const titles: Record<Sort, string> = { name: 'Player', team: 'Team', games: 'GP', starts: 'GS', minutes: 'MIN', points: 'PTS', rebounds: 'REB', assists: 'AST', steals: 'STL', blocks: 'BLK', turnovers: 'TO', fgm: 'FGM', fga: 'FGA', tpm: '3PM', tpa: '3PA', ftm: 'FTM', fta: 'FTA', fgPct: 'FG%', tpPct: '3P%', ftPct: 'FT%' }
function PlayerLeaderboard({ players }: { players: PlayerStats[] }) {
  const [search, setSearch] = useState('')
  const [sort, setSort] = useState<Sort>('points')
  const [asc, setAsc] = useState(false)
  const [totals, setTotals] = useState(false)
  const value = (p: PlayerStats, key: Sort): string | number | null => key in p ? p[key as keyof Omit<PlayerStats, 'totals' | 'averages'>] : (totals ? p.totals : p.averages)[key as StatKey]
  const rows = [...players].filter(p => `${p.name} ${p.team}`.toLowerCase().includes(search.toLowerCase())).sort((a, b) => {
    const x = value(a, sort), y = value(b, sort)
    if (x === null || y === null) return x === y ? a.playerId.localeCompare(b.playerId) : x === null ? 1 : -1
    const compared = typeof x === 'string' ? x.localeCompare(String(y)) : Number(x) - Number(y)
    return (asc ? compared : -compared) || a.playerId.localeCompare(b.playerId)
  })
  return <div className='go-stack'><h3>All player leaderboards</h3><div className='go-form go-form-row'><label>Search players or teams <input type='search' value={search} onChange={e => setSearch(e.target.value)} /></label><label>Statistics <select value={totals ? 'totals' : 'averages'} onChange={e => setTotals(e.target.value === 'totals')}><option value='averages'>Per game</option><option value='totals'>Season totals</option></select></label></div><p className='go-small go-muted'>{rows.length} players · Select a column to sort. Swipe to view all statistics.</p><div className='go-panel go-table-wrap' role='region' aria-label='Player leaderboard' tabIndex={0}><table className='go-roster-table'><caption className='go-sr-only'>All season players</caption><thead><tr>{columns.map(key => <th scope='col' key={key} aria-sort={sort === key ? asc ? 'ascending' : 'descending' : 'none'}><button className='go-text-button' onClick={() => { if (sort === key) setAsc(!asc); else { setSort(key); setAsc(key === 'name' || key === 'team') } }}>{titles[key]}{sort === key ? asc ? ' ↑' : ' ↓' : ''}</button></th>)}</tr></thead><tbody>{rows.map(p => <tr key={p.playerId}>{columns.map(key => { const v = value(p, key); return key === 'name' ? <th scope='row' key={key}><Bio player={p} team={p.team}/></th> : <td key={key}>{typeof v === 'string' ? v : key.endsWith('Pct') ? number(v, true) : key === 'games' || key === 'starts' || totals ? v : number(v)}</td> })}</tr>)}</tbody></table>{!rows.length && <p className='go-muted'>No players match your search.</p>}</div></div>
}
function AwardProfiles({ leagueId, locked }: { leagueId: string; locked: boolean }) {
  const query = useQuery<ProfilePlayer[]>(leaguePath(leagueId, '/season/award-profiles'))
  const [id, setId] = useState('')
  const [experience, setExperience] = useState('')
  const [baseline, setBaseline] = useState(false)
  const [previous, setPrevious] = useState({ games: 5, points: 0, rebounds: 0, assists: 0, steals: 0, blocks: 0, turnovers: 0 })
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const players = useMemo(() => query.data ?? [], [query.data])
  const choose = (playerId: string) => { setId(playerId); setMessage(''); const profile = players.find(p => p.id === playerId)?.profile; setExperience(profile?.experience == null ? '' : String(profile.experience)); setBaseline(!!profile?.previous); setPrevious(profile?.previous ?? { games: 5, points: 0, rebounds: 0, assists: 0, steals: 0, blocks: 0, turnovers: 0 }) }
  const save = async (event: React.FormEvent) => {
    event.preventDefault(); if (busy) return; setBusy(true); setMessage('')
    try { const profile: AwardProfile = { experience: experience === '' ? null : Number(experience), previous: baseline ? previous : null }; await api(leaguePath(leagueId, `/season/award-profiles/${id}`), { method: 'PUT', body: profile }); setMessage('Award profile saved.'); query.reload() } catch (error) { setMessage(errorMessage(error)) } finally { setBusy(false) }
  }
  return <details className='go-panel'><summary>Preseason award profiles</summary><p className='go-muted'>Confirm experience for ROY and previous-season per-game averages for MIP. Profiles lock at the first tip-off.</p>{locked ? <p>Profiles are locked for this season.</p> : <form className='go-form' onSubmit={save}><label>Player<select required value={id} onChange={e => choose(e.target.value)}><option value=''>Choose a player</option>{players.map(p => <option key={p.id} value={p.id}>{p.firstname} {p.lastname}</option>)}</select></label><label>Prior years of experience (blank = unknown)<input type='number' min={0} max={50} step={1} value={experience} onChange={e => setExperience(e.target.value)} /></label><label><input type='checkbox' checked={baseline} onChange={e => setBaseline(e.target.checked)} /> Add previous-season averages</label>{baseline && Object.entries(previous).map(([key, v]) => <label key={key}>{key}<input type='number' min={key === 'games' ? 1 : 0} max={200} step={key === 'games' ? 1 : 0.1} required value={v} onChange={e => setPrevious({ ...previous, [key]: Number(e.target.value) })} /></label>)}<button className='go-action' disabled={busy || !id} type='submit'>{busy ? 'Saving…' : 'Save award profile'}</button></form>}{query.error && <Notice error>{query.error}</Notice>}{message && <p role='status'>{message}</p>}</details>
}
