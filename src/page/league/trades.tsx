import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { useQuery } from '../../api/use-query'
import { leaguePath, api, errorMessage } from '../../api/client'
import type { LeagueTeam, League, RosterPlayer } from '../../api/types'
import { useSession } from '../../session/context'
import { LeagueNav, Notice, PageHeading } from '../../features/leagues/ui'
import { Bio, Club } from '../../features/leagues/identity'
type Asset = { team: string; player: string }
export default function Trades() {
  const { leagueId = '' } = useParams()
  return <Desk key={leagueId} id={leagueId} />
}
function Desk({ id }: { id: string }) {
  const teams = useQuery<LeagueTeam[]>(leaguePath(id, '/team'))
  const league = useQuery<League>(leaguePath(id))
  const { user } = useSession()
  const [pair, set] = useState<Asset[]>([
    { team: '', player: '' },
    { team: '', player: '' },
  ])
  const [busy, lock] = useState(false),
    [message, say] = useState('')
  const [revision, refresh] = useState(0)
  async function trade() {
    if (
      !window.confirm(
        'Swap these two players and automatically reset both rotations?',
      )
    )
      return
    lock(true)
    try {
      await api(leaguePath(id, '/roster/trade'), { method: 'POST', body: pair })
      say('Trade complete. Both rotations updated.')
    } catch (e) {
      say(errorMessage(e))
    } finally {
      lock(false)
      set(pair.map((a) => ({ ...a, player: '' })))
      refresh(revision + 1)
    }
  }
  return (
    <div className='go-stack'>
      <LeagueNav id={id} />
      <PageHeading title='Trade desk' eyebrow={league.data?.name ?? 'League'}>
        The league owner can exchange players between games. Both teams receive
        new automatic rotations.
      </PageHeading>
      {(teams.error || league.error) && (
        <Notice error>{teams.error || league.error}</Notice>
      )}
      <div className='go-card-grid'>
        {pair.map((a, i) => (
          <section key={i} className='go-panel go-form'>
            <label>
              Team {i + 1}
              <select
                disabled={busy}
                value={a.team}
                onChange={(e) => {
                  say('')
                  set(
                    pair.map((v, j) =>
                      i === j ? { team: e.target.value, player: '' } : v,
                    ),
                  )
                }}
              >
                <option value=''>Select team</option>
                {teams.data?.map((t) => (
                  <option
                    key={t.id}
                    value={t.id}
                    disabled={pair[1 - i].team === t.id}
                  >
                    {t.city} {t.name}
                  </option>
                ))}
              </select>
            </label>
            {a.team && (
              <SidePanel
                key={a.team + revision}
                team={teams.data!.find((t) => t.id === a.team)!}
                asset={a}
                busy={busy}
                pick={(player) =>
                  set(pair.map((v, j) => (i === j ? { ...v, player } : v)))
                }
              />
            )}
          </section>
        ))}
      </div>
      {message && <Notice>{message}</Notice>}
      {league.data?.ownerUserId === user?.id && (
        <button
          className='button go-action'
          disabled={
            busy ||
            !pair.every((v) => v.player) ||
            !['locked', 'active'].includes(league.data?.status ?? '')
          }
          onClick={trade}
        >
          Confirm trade
        </button>
      )}
    </div>
  )
}
function SidePanel({
  team,
  asset,
  busy,
  pick,
}: {
  team: LeagueTeam
  asset: Asset
  busy: boolean
  pick: (id: string) => void
}) {
  const q = useQuery<RosterPlayer[]>(
    leaguePath(team.leagueId, '/roster/' + team.id + '/player'),
  )
  return (
    <>
      <strong>
        <Club code={team.key} name={team.name} />
        {team.name}
      </strong>
      {q.error ||
        (q.loading
          ? 'Loading…'
          : !q.data?.length
            ? 'Waiting for the draft'
            : q.data.map((p) => (
                <div className='go-list-row' key={p.id}>
                  <Bio player={p} team={team.name} />
                  <label>
                    <input
                      type='radio'
                      disabled={busy}
                      checked={asset.player === p.id}
                      onChange={() => pick(p.id)}
                      aria-label={'Trade ' + p.name}
                    />
                    {p.overall} OVR
                  </label>
                </div>
              )))}
    </>
  )
}
