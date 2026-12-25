import SeasonStatistics from './season-statistics'
import { useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api, errorMessage, leaguePath } from '../../api/client'
import { useQuery } from '../../api/use-query'
import type { Season, SeasonGame } from '../../api/season-types'
import { useSession } from '../../session/context'
import { Button } from 'design/primitive'
import {
  LeagueNav,
  Loading,
  Notice,
  PageHeading,
} from '../../features/leagues/ui'

export default function SeasonPage() {
  const { leagueId = '' } = useParams()
  return <SeasonBody key={leagueId} leagueId={leagueId} />
}
function SeasonBody({ leagueId }: { leagueId: string }) {
  const query = useQuery<Season>(leaguePath(leagueId, '/season'))
  const navigate = useNavigate()
  const { user } = useSession()
  const [legs, setLegs] = useState(2)
  const [round, setRound] = useState(0)
  const [busy, setBusy] = useState(false)
  const pending = useRef(false)
  const [error, setError] = useState('')
  const data = query.data
  const action = async (game?: SeasonGame) => {
    if (pending.current) return
    pending.current = true
    setBusy(true)
    setError('')
    try {
      if (game) {
        const played = await api<SeasonGame>(
          leaguePath(leagueId, `/season/games/${game.id}/play`),
          { method: 'POST' }
        )
        navigate(`/leagues/${leagueId}/games/${played.id}`)
      } else {
        await api(leaguePath(leagueId, '/season/schedule'), {
          method: 'POST',
          body: { legs },
        })
        query.reload()
      }
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      pending.current = false
      setBusy(false)
    }
  }
  if (query.loading) return <Loading>Loading your season…</Loading>
  if (query.error || !data)
    return (
      <div className='go-stack'>
        <Notice error>{query.error || 'Season unavailable.'}</Notice>
        <Button className='go-action' onClick={query.reload}>
          Try again
        </Button>
      </div>
    )
  const names = new Map(data.teams.map((t) => [t.id, t.name]))
  const next = data.games.find((g) => g.id === data.nextGameId)
  const completed = data.games.filter((g) => g.status === 'completed').length
  const rounds = [...new Set(data.games.map((g) => g.round))]
  const activeRound = round || next?.round || rounds.at(-1) || 1
  const roundGames = data.games.filter((g) => g.round === activeRound)
  const playingTeams = new Set(
    roundGames.flatMap((g) => [g.homeTeamId, g.awayTeamId])
  )
  const byes = data.teams.filter((t) => !playingTeams.has(t.id))
  const blockers = data.readiness.filter((r) => r.issues.length)
  return (
    <div className='go-stack'>
      <LeagueNav id={leagueId} />
      <PageHeading eyebrow={data.league.name} title='Season Hub'>
        Create the season, play the next league matchup, and follow your team’s
        progress.
      </PageHeading>
      <a className='go-inline-link' href='#statistics-title'>Statistics & awards ↓</a>
      {error && <Notice error>{error}</Notice>}
      <div className='go-section-title'>
        <p className='go-muted'>
          {completed} / {data.games.length} games played
        </p>
        <button
          className='go-text-button'
          disabled={busy}
          onClick={() => {
            setError('')
            query.reload()
          }}
        >
          Refresh season
        </button>
      </div>
      {!data.games.length ? (
        <section className='go-panel go-stack'>
          <h2>Create your schedule</h2>
          <p>
            Every team plays every other team. Odd-numbered leagues receive a
            bye each round. Rounds advance when you play games.
          </p>
          {data.canManage ? (
            <form
              className='go-form'
              onSubmit={(event) => {
                event.preventDefault()
                void action()
              }}
            >
              <label>
                Season format
                <select
                  aria-label='Season format'
                  value={legs}
                  disabled={busy}
                  onChange={(event) => setLegs(Number(event.target.value))}
                >
                  <option value={2}>Home & away · two games per matchup</option>
                  <option value={1}>Short season · one game per matchup</option>
                </select>
              </label>
              <p className='go-small go-muted'>
                {data.teams.length} teams ·{' '}
                {(data.teams.length * (data.teams.length - 1) * legs) / 2}{' '}
                games. Draft at least five active players per team first.
              </p>
              <Button
                className='go-action'
                type='submit'
                disabled={busy || data.teams.length < 2}
              >
                {busy ? 'Creating…' : 'Create schedule'}
              </Button>
            </form>
          ) : (
            <Notice>The league owner will create the schedule.</Notice>
          )}
        </section>
      ) : (
        <>
          {next ? (
            <section
              className='go-panel go-stack go-next-game'
              aria-labelledby='next-game-title'
            >
              <span className='go-eyebrow'>
                Round {next.round} · Game {next.gameNumber}
              </span>
              <h2 id='next-game-title'>
                {next.inProgress ? 'Game in progress' : 'Next league game'}
              </h2>
              <div className='go-matchup'>
                <strong>
                  {names.get(next.homeTeamId)}
                  <small>Home</small>
                </strong>
                <span className='go-muted'>vs</span>
                <strong>
                  {names.get(next.awayTeamId)}
                  <small>Away</small>
                </strong>
              </div>
              {!!blockers.length && (
                <Notice>
                  {blockers.map((t) => (
                    <p key={t.teamId}>
                      {t.name}: {t.issues.join(' ')}
                    </p>
                  ))}
                  <Link
                    className='go-inline-link'
                    to={`/leagues/${leagueId}/lineup`}
                  >
                    Set your lineup →
                  </Link>
                </Notice>
              )}
              {data.canManage ? (
                <Button
                  className='go-action'
                  disabled={busy || !!blockers.length}
                  onClick={() => void action(next)}
                >
                  {busy
                    ? 'Opening…'
                    : next.inProgress
                      ? 'Resume game'
                      : 'Play next game'}
                </Button>
              ) : (
                <p className='go-muted'>
                  The league owner advances games. Save your lineup before your
                  team plays.
                </p>
              )}
              <p className='go-small go-muted'>
                The broadcast uses the rotations saved at tip-off. Leave and
                resume at any time. Standings update at the final buzzer.
              </p>
            </section>
          ) : (
            <Notice>
              <strong>Season complete.</strong> All games have been played.
              Final standings and every result are saved below.
            </Notice>
          )}
          <section className='go-stack'>
            <h2>Standings</h2>
            <p className='go-small go-muted'>
              Ranked by win percentage, then point differential and points
              scored.
            </p>
            <p className='go-small go-muted go-box-scroll-hint'>
              Swipe the table to see all columns.
            </p>
            <div
              className='go-panel go-table-wrap'
              tabIndex={0}
              role='region'
              aria-label='Standings table'
            >
              <table className='go-roster-table'>
                <caption className='go-sr-only'>League standings</caption>
                <thead>
                  <tr>
                    <th scope='col'>Team</th>
                    <th scope='col'>W</th>
                    <th scope='col'>L</th>
                    <th scope='col'>Win %</th>
                    <th scope='col'>PF</th>
                    <th scope='col'>PA</th>
                    <th scope='col'>Diff</th>
                  </tr>
                </thead>
                <tbody>
                  {data.standings.map((s, index) => (
                    <tr
                      key={s.teamId}
                      className={
                        data.teams.find((t) => t.id === s.teamId)
                          ?.ownerUserId === user?.id
                          ? 'go-my-team-row'
                          : ''
                      }
                    >
                      <th scope='row'>
                        {index + 1}. {s.name}
                      </th>
                      <td>{s.wins}</td>
                      <td>{s.losses}</td>
                      <td>{(s.winPct * 100).toFixed(1)}%</td>
                      <td>{s.pointsFor}</td>
                      <td>{s.pointsAgainst}</td>
                      <td>
                        {s.differential > 0 ? '+' : ''}
                        {s.differential}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <section className='go-stack'>
            <div className='go-section-title'>
              <h2>Schedule</h2>
              <label className='go-round-select'>
                Round
                <select
                  aria-label='Round'
                  value={activeRound}
                  onChange={(event) => setRound(Number(event.target.value))}
                >
                  {rounds.map((r) => (
                    <option key={r} value={r}>
                      Round {r}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className='go-panel go-table-wrap'>
              <table className='go-roster-table'>
                <caption className='go-sr-only'>
                  Round {activeRound} schedule
                </caption>
                <thead>
                  <tr>
                    <th scope='col'>Home</th>
                    <th scope='col'>Away</th>
                    <th scope='col'>Result</th>
                  </tr>
                </thead>
                <tbody>
                  {roundGames.map((g) => (
                    <tr key={g.id}>
                      <th scope='row'>{names.get(g.homeTeamId)}</th>
                      <td>{names.get(g.awayTeamId)}</td>
                      <td>
                        {g.status === 'completed' ? (
                          <Link
                            className='go-inline-link'
                            to={`/leagues/${leagueId}/games/${g.id}`}
                          >
                            {g.homeScore} – {g.awayScore} · Box score
                          </Link>
                        ) : g.inProgress ? (
                          <Link
                            className='go-inline-link'
                            to={`/leagues/${leagueId}/games/${g.id}`}
                          >
                            Watch game
                          </Link>
                        ) : g.id === next?.id ? (
                          'Up next'
                        ) : (
                          'Scheduled'
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!!byes.length && (
              <p className='go-small go-muted'>
                Bye: {byes.map((t) => t.name).join(', ')}
              </p>
            )}
          </section>
        </>
      )}
      <SeasonStatistics leagueId={leagueId} canManage={data.canManage} locked={completed > 0 || data.games.some(g => g.inProgress)} />
    </div>
  )
}
