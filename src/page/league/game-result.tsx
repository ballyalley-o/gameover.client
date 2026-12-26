import { Bio, Club } from '../../features/leagues/identity'
import IllustratedAvatar from '../../features/leagues/illustrated-avatar'
import { blue, red } from '../../features/broadcast/arena'
import { Broadcast } from '../../features/broadcast/broadcast'
import { useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api, errorMessage, leaguePath } from '../../api/client'
import { useQuery } from '../../api/use-query'
import type { GameDetail, SeasonGame, TeamBox } from '../../api/season-types'
import { Button } from 'design/primitive'
import {
  LeagueNav,
  Loading,
  Notice,
  PageHeading,
} from '../../features/leagues/ui'

export function BoxScore({ team, jersey }: { team: TeamBox; jersey: string }) {
  const total = (
    key:
      | 'points'
      | 'rebounds'
      | 'assists'
      | 'steals'
      | 'blocks'
      | 'turnovers'
      | 'minutes'
      | 'fgm'
      | 'fga'
      | 'tpm'
      | 'tpa'
      | 'ftm'
      | 'fta',
  ) => team.players.reduce((sum, p) => sum + p[key], 0)
  return (
    <section className='go-stack'>
      <h2>
        <Club name={team.name} />
        {team.name}
      </h2>
      <p className='go-small go-muted go-box-scroll-hint'>
        Swipe the table to see all stats, including shooting.
      </p>
      <div
        className='go-panel go-table-wrap'
        tabIndex={0}
        role='region'
        aria-label={`${team.name} statistics table`}
      >
        <table className='go-roster-table go-box-score'>
          <caption className='go-sr-only'>{team.name} box score</caption>
          <thead>
            <tr>
              {[
                'Player',
                'MIN',
                'PTS',
                'REB',
                'AST',
                'STL',
                'BLK',
                'TO',
                'FG',
                '3PT',
                'FT',
              ].map((label) => (
                <th key={label} scope='col'>
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {team.players.map((p) => (
              <tr key={p.playerId}>
                <th scope='row'>
                  <Bio player={p} team={team.name} styleName='go-box-player'>
                    {p.avatar && (
                      <span aria-hidden='true'>
                        <IllustratedAvatar
                          compact
                          player={{ name: p.name, ...p.avatar }}
                          jersey={jersey}
                        />
                      </span>
                    )}
                    <div>
                      {p.name}
                      <small className='go-box-position'>
                        {p.position === 'BENCH' ? 'Bench' : p.position}
                        {p.minutes === 0 ? ' · DNP' : ''}
                      </small>
                    </div>
                  </Bio>
                </th>
                <td>{p.minutes}</td>
                <td>{p.points}</td>
                <td>{p.rebounds}</td>
                <td>{p.assists}</td>
                <td>{p.steals}</td>
                <td>{p.blocks}</td>
                <td>{p.turnovers}</td>
                <td>
                  {p.fgm}/{p.fga}
                </td>
                <td>
                  {p.tpm}/{p.tpa}
                </td>
                <td>
                  {p.ftm}/{p.fta}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope='row'>Team total</th>
              {(
                [
                  'minutes',
                  'points',
                  'rebounds',
                  'assists',
                  'steals',
                  'blocks',
                  'turnovers',
                ] as const
              ).map((key) => (
                <td key={key}>{total(key)}</td>
              ))}
              <td>
                {total('fgm')}/{total('fga')}
              </td>
              <td>
                {total('tpm')}/{total('tpa')}
              </td>
              <td>
                {total('ftm')}/{total('fta')}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </section>
  )
}
export default function GameResultPage() {
  const { leagueId = '', gameId = '' } = useParams()
  return (
    <GameResultBody
      key={`${leagueId}:${gameId}`}
      leagueId={leagueId}
      gameId={gameId}
    />
  )
}
function GameResultBody({
  leagueId,
  gameId,
}: {
  leagueId: string
  gameId: string
}) {
  const query = useQuery<GameDetail>(
    leaguePath(leagueId, `/season/games/${gameId}`),
  )
  const [busy, setBusy] = useState(false)
  const pending = useRef(false)
  const [error, setError] = useState('')
  const navigate = useNavigate()
  const data = query.data
  const play = async () => {
    if (pending.current || !data?.nextGameId) return
    pending.current = true
    setBusy(true)
    setError('')
    try {
      const game = await api<SeasonGame>(
        leaguePath(leagueId, `/season/games/${data.nextGameId}/play`),
        { method: 'POST' },
      )
      navigate(`/leagues/${leagueId}/games/${game.id}`)
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      pending.current = false
      setBusy(false)
    }
  }
  if (query.loading) return <Loading>Loading the game…</Loading>
  if (query.error || !data)
    return (
      <div className='go-stack'>
        <Notice error>{query.error || 'Game unavailable.'}</Notice>
        <Button className='go-action' onClick={query.reload}>
          Try again
        </Button>
      </div>
    )
  if (data.game.live)
    return (
      <Broadcast
        initial={data.game.live}
        path={leaguePath(leagueId, '/season/games/' + gameId)}
        gameId={gameId}
        backTo={`/leagues/${leagueId}/season`}
        backLabel='Schedule & standings'
        caption={`Round ${data.game.round} · Game ${data.game.gameNumber}`}
        uniforms={{ home: blue, away: red }}
        canManage={data.canManage}
        onFinal={query.reload}
      />
    )
  const result = data.game.result
  return (
    <div className='go-stack'>
      <LeagueNav id={leagueId} />
      <PageHeading
        eyebrow={data.leagueName}
        title={result ? 'Game result' : 'Game scheduled'}
      >
        Round {data.game.round} · Game {data.game.gameNumber}
      </PageHeading>
      {error && <Notice error>{error}</Notice>}
      {result ? (
        <>
          <section className='go-panel go-stack' aria-label='Final score'>
            <span className='go-eyebrow'>
              Final{result.overtime ? ` · ${result.overtime} OT` : ''}
            </span>
            <div className='go-matchup go-final-score'>
              <strong>
                <Club name={result.home.name} />
                {result.home.name}
                <span>{result.home.score}</span>
                <small>Home</small>
              </strong>
              <span className='go-muted'>–</span>
              <strong>
                <Club name={result.away.name} />
                {result.away.name}
                <span>{result.away.score}</span>
                <small>Away</small>
              </strong>
            </div>
          </section>
          <BoxScore team={result.home} jersey={blue} />
          <BoxScore team={result.away} jersey={red} />
          <p className='go-small go-muted'>
            Simulated from the rotations saved at tip-off. Zero-minute players
            did not play. Overtime adds five minutes to each starter.
          </p>
        </>
      ) : (
        <Notice>
          This game has not been played. Return to the schedule to see lineup
          readiness.
        </Notice>
      )}
      <div className='go-appearance-actions'>
        <Link className='go-link-button' to={`/leagues/${leagueId}/season`}>
          Schedule & standings →
        </Link>
        {data.canManage && result && data.nextGameId && (
          <Button
            className='go-action'
            disabled={busy}
            onClick={() => void play()}
          >
            {busy ? 'Playing…' : 'Play next game'}
          </Button>
        )}
      </div>
      {result && !data.nextGameId && (
        <Notice>Season complete. View the final standings.</Notice>
      )}
    </div>
  )
}
