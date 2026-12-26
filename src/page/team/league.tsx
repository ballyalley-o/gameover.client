import {Club} from '../../features/leagues/identity'
import { useState } from 'react'
import PlayerProfile, {
  PlayerPortrait,
} from '../../features/leagues/player-profile'
import { Link, useParams } from 'react-router-dom'
import { leaguePath } from '../../api/client'
import { useQuery } from '../../api/use-query'
import type { League, LeagueTeam, RosterPlayer } from '../../api/types'
import { useSession } from '../../session/context'
import { Button } from 'design/primitive'
import {
  LeagueNav,
  Loading,
  Notice,
  PageHeading,
} from '../../features/leagues/ui'
export default function TeamPage() {
  const { leagueId = '' } = useParams()
  return <TeamBody key={leagueId} leagueId={leagueId} />
}
function TeamBody({ leagueId }: { leagueId: string }) {
  const [selected, setSelected] = useState<RosterPlayer | null>(null)
  const [portraits, setPortraits] = useState<
    Record<string, Partial<RosterPlayer>>
  >({})
  const { user } = useSession()
  const league = useQuery<League>(leaguePath(leagueId))
  const teams = useQuery<LeagueTeam[]>(leaguePath(leagueId, '/team'))
  const team = teams.data?.find((item) => item.ownerUserId === user?.id)
  const roster = useQuery<RosterPlayer[]>(
    team ? leaguePath(leagueId, `/roster/${team.id}/player`) : null
  )
  const reload = () => {
    setPortraits({})
    league.reload()
    teams.reload()
    roster.reload()
  }
  if (league.loading || teams.loading || roster.loading)
    return <Loading>Loading your roster…</Loading>
  const error = league.error || teams.error || roster.error
  if (error)
    return (
      <div className='go-stack'>
        <Notice error>{error}</Notice>
        <Button className='go-action' onClick={reload}>
          Try again
        </Button>
        <Link to='/leagues'>Back to leagues</Link>
      </div>
    )
  return (
    <div className='go-stack'>
      {selected && (
        <PlayerProfile
          player={selected}
          leagueId={leagueId}
          canEdit={league.data?.ownerUserId === user?.id}
          onClose={() => setSelected(null)}
          onAppearanceSaved={(appearance) => {
            setPortraits((value) => ({
              ...value,
              [selected.id]: { ...value[selected.id], appearance },
            }))
            setSelected((value) => (value ? { ...value, appearance } : null))
          }}
          onSaved={(photoUrl) => {
            setPortraits((value) => ({
              ...value,
              [selected.id]: { ...value[selected.id], photoUrl },
            }))
            setSelected((value) => (value ? { ...value, photoUrl } : null))
          }}
        />
      )}
      <LeagueNav id={leagueId} />
      <PageHeading
        eyebrow={league.data?.name || 'Your league'}
        title={team ? `${team.city} ${team.name}` : 'Choose your team'}
      >
        {team
          ? 'Your players. Your next chapter.'
          : 'Claim an available team to get your roster ready.'}
      </PageHeading>
      {!team ? (
        <Notice>
          <p>You haven’t selected a team in this league.</p>
          <Link className='go-inline-link' to={`/leagues/${leagueId}`}>
            Choose a team →
          </Link>
        </Notice>
      ) : (
        <>
          <div className='go-section-title'>
            <h2>
              <Club name={team.name} code={team.key}/>Your roster{' '}
              <span className='go-muted'>
                / {roster.data?.length || 0} players
              </span>
            </h2>
            <button className='go-text-button' onClick={reload}>
              Refresh roster
            </button>
          </div>
          {!!roster.data?.length && (
            <Link className='go-link-button' to={`/leagues/${leagueId}/lineup`}>
              Set your lineup →
            </Link>
          )}
          {roster.data?.length ? (
            <div className='go-panel go-table-wrap'>
              <table className='go-roster-table'>
                <caption className='go-sr-only'>
                  Players on {team.city} {team.name}
                </caption>
                <thead>
                  <tr>
                    <th scope='col'>Player</th>
                    <th scope='col'>Position</th>
                    <th scope='col'>Overall</th>
                  </tr>
                </thead>
                <tbody>
                  {roster.data.map((player) => (
                    <tr key={player.id}>
                      <th scope='row'>
                        <button
                          className='go-player-button'
                          onClick={() =>
                            setSelected({
                              ...player,
                              ...portraits[player.id],
                            })
                          }
                        >
                          <PlayerPortrait
                            player={{
                              ...player,
                              ...portraits[player.id],
                            }}
                          />
                          <span>
                            {player.name}
                            <small>View player</small>
                          </span>
                        </button>
                      </th>
                      <td>{player.position?.join(' / ') || '—'}</td>
                      <td>
                        <span className='go-rating'>
                          {player.overall ?? '—'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <section className='go-panel go-empty'>
              <span className='go-eyebrow'>The next move is the draft</span>
              <h2>Your roster is waiting.</h2>
              <p>
                Players will appear here after your league’s automatic draft.
              </p>
              <Link className='go-link-button' to={`/leagues/${leagueId}`}>
                {league.data?.ownerUserId === user?.id
                  ? 'Prepare your draft'
                  : 'View league'}
              </Link>
            </section>
          )}
        </>
      )}
    </div>
  )
}
