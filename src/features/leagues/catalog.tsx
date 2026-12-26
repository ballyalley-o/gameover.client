import { useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api, errorMessage, leaguePath } from '../../api/client'
import { useQuery } from '../../api/use-query'
import type { League, Membership } from '../../api/types'
import { useSession } from '../../session/context'
import { Button } from 'design/primitive'
import { Loading, Notice } from './ui'
import { dateLabel } from './utils'
export default function LeagueCatalog({
  dashboard = false,
}: {
  dashboard?: boolean
}) {
  const { user } = useSession()
  const navigate = useNavigate()
  const leagues = useQuery<League[]>('/myleague')
  const memberships = useQuery<Membership[]>('/myleague/membership/self')
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState('')
  const inFlight = useRef(false)
  const reload = () => {
    leagues.reload()
    memberships.reload()
  }
  const run = async (id: string, path: string, openLeague?: string) => {
    if (inFlight.current) return
    inFlight.current = true
    setBusy(id)
    setError('')
    try {
      await api(path, { method: 'POST' })
      reload()
      if (openLeague) void navigate(`/leagues/${openLeague}`)
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      inFlight.current = false
      setBusy(null)
    }
  }
  if (leagues.loading || memberships.loading)
    return <Loading>Loading your leagues…</Loading>
  if (leagues.error || memberships.error)
    return (
      <Notice error>
        <p>{leagues.error || memberships.error}</p>
        <Button onClick={reload} className='go-action'>
          Try again
        </Button>
      </Notice>
    )
  const rows = leagues.data || []
  const mine = memberships.data || []
  const joined = rows.filter(
    (league) =>
      league.ownerUserId === user?.id ||
      mine.some(
        (member) =>
          member.leagueId === league.id && member.status === 'accepted'
      )
  )
  const discover = rows.filter(
    (league) => !joined.some((item) => item.id === league.id)
  )
  const invitations = mine.filter(
    (member) => member.source === 'invite' && member.status === 'pending'
  )
  const waiting = mine.filter(
    (member) => member.source === 'request' && member.status === 'pending'
  )
  return (
    <>
      {dashboard && (
        <section className='go-metrics' aria-label='Your activity'>
          <div>
            <span>Your leagues</span>
            <strong>{joined.length}</strong>
          </div>
          <div>
            <span>Invitations</span>
            <strong>{invitations.length}</strong>
          </div>
          <div>
            <span>Awaiting approval</span>
            <strong>{waiting.length}</strong>
          </div>
        </section>
      )}
      {error && <Notice error>{error}</Notice>}
      <div className='go-section-title'>
        <h2>Your leagues</h2>
        <div className='go-actions'>
          <button className='go-text-button' onClick={reload}>
            Refresh leagues
          </button>
          <Link className='go-link-button' to='/leagues/new'>
            Create league
          </Link>
        </div>
      </div>
      {joined.length === 0 ? (
        <Notice>
          You haven’t joined a league yet. Create your own or request a place in
          a public league below.
        </Notice>
      ) : (
        <div className='go-card-grid'>
          {joined.map((league) => (
            <article className='go-panel' key={league.id}>
              <div className='go-card-top'>
                <span className={`go-badge go-badge-${league.isPrivate ? 'private' : 'public'}`}>
                  {league.isPrivate ? 'Private' : 'Public'}
                </span>
                <span className='go-muted'>
                  {league.ownerUserId === user?.id ? 'Owner' : 'Member'}
                </span>
              </div>
              <h3>
                <Link to={`/leagues/${league.id}`}>{league.name}</Link>
              </h3>
              <p className='go-muted'>
                {Number(league.memberCount || 0)} members ·{' '}
                {league.status === 'pending'
                  ? 'Preparing to draft'
                  : league.status === 'locked'
                    ? 'Draft completed'
                    : league.status}
              </p>
              <p className='go-small'>
                Draft: {dateLabel(league.draftStartAt)}
              </p>
              <Link className='go-inline-link' to={`/leagues/${league.id}`}>
                Open league →
              </Link>
            </article>
          ))}
        </div>
      )}
      {invitations.length > 0 && (
        <section className='go-stack'>
          <h2>Invitations</h2>
          {invitations.map((invite) => (
            <article className='go-panel go-list-row' key={invite.id}>
              <div>
                <h3>{invite.leagueName}</h3>
                <p className='go-muted'>
                  You’ve been invited to join. Expires{' '}
                  {dateLabel(invite.expiresAt)}.
                </p>
              </div>
              <div className='go-actions'>
                <Button
                  className='go-action go-primary'
                  disabled={busy !== null}
                  onClick={() =>
                    void run(
                      invite.id,
                      leaguePath(
                        invite.leagueId,
                        `/membership/${invite.id}/accept`
                      ),
                      invite.leagueId
                    )
                  }
                >
                  {busy === invite.id ? 'Please wait…' : 'Accept invitation'}
                </Button>
                <Button
                  className='go-action'
                  disabled={busy !== null}
                  onClick={() =>
                    void run(
                      invite.id,
                      leaguePath(
                        invite.leagueId,
                        `/membership/${invite.id}/decline`
                      )
                    )
                  }
                >
                  Decline
                </Button>
              </div>
            </article>
          ))}
        </section>
      )}
      {waiting.length > 0 && (
        <section className='go-stack'>
          <h2>Pending requests</h2>
          {waiting.map((member) => (
            <Notice key={member.id}>
              {member.leagueName}: waiting for the league owner to approve your
              request.
            </Notice>
          ))}
        </section>
      )}
      <section className='go-stack'>
        <h2>Discover public leagues</h2>
        {discover.length === 0 ? (
          <Notice>No other public leagues are available right now.</Notice>
        ) : (
          <div className='go-card-grid'>
            {discover.map((league) => {
              const pending = mine.some(
                (member) =>
                  member.leagueId === league.id && member.status === 'pending'
              )
              const closed =
                league.status !== 'pending' ||
                !league.draftStartAt ||
                !league.seasonStartAt ||
                new Date(league.draftStartAt) <= new Date() ||
                (league.maxUser !== null &&
                  Number(league.memberCount || 0) >= league.maxUser)
              return (
                <article className='go-panel' key={league.id}>
                  <span className='go-badge go-badge-public'>Public</span>
                  <h3>{league.name}</h3>
                  <p className='go-muted'>
                    {Number(league.memberCount || 0)}
                    {league.maxUser ? ` / ${league.maxUser}` : ''} members
                  </p>
                  <p className='go-small'>
                    Draft: {dateLabel(league.draftStartAt)}
                  </p>
                  <Button
                    className='go-action'
                    disabled={busy !== null || pending || closed}
                    onClick={() =>
                      void run(league.id, leaguePath(league.id, '/request'))
                    }
                  >
                    {pending
                      ? 'Awaiting approval'
                      : closed
                        ? 'Not accepting members'
                        : busy === league.id
                          ? 'Sending request…'
                          : 'Request to join'}
                  </Button>
                </article>
              )
            })}
          </div>
        )}
      </section>
    </>
  )
}
