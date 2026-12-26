import { Club } from '../../features/leagues/identity'
import { useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api, errorMessage, leaguePath } from '../../api/client'
import { useQuery } from '../../api/use-query'
import type { League, LeagueTeam, Membership } from '../../api/types'
import { useSession } from '../../session/context'
import { Button } from 'design/primitive'
import {
  LeagueNav,
  Loading,
  Notice,
  PageHeading,
} from '../../features/leagues/ui'
export default function LeagueDetail() {
  const { leagueId = '' } = useParams()
  return <LeagueDetailBody key={leagueId} leagueId={leagueId} />
}
function LeagueDetailBody({ leagueId }: { leagueId: string }) {
  const { user } = useSession()
  const navigate = useNavigate()
  const league = useQuery<League>(leaguePath(leagueId))
  const teams = useQuery<LeagueTeam[]>(leaguePath(leagueId, '/team'))
  const isOwner = league.data?.ownerUserId === user?.id
  const pending = useQuery<Membership[]>(
    isOwner ? leaguePath(leagueId, '/membership?status=pending') : null,
  )
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [confirmDraft, setConfirmDraft] = useState(false)
  const inFlight = useRef(false)
  const reload = () => {
    league.reload()
    teams.reload()
    pending.reload()
  }
  const action = async (
    key: string,
    path: string,
    body?: unknown,
    after?: () => void,
  ) => {
    if (inFlight.current) return
    inFlight.current = true
    setBusy(key)
    setError('')
    setMessage('')
    try {
      await api(path, { method: 'POST', body })
      reload()
      after?.()
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      inFlight.current = false
      setBusy(null)
    }
  }
  const invite = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const email = String(new FormData(form).get('email')).trim()
    void action('invite', leaguePath(leagueId, '/invite'), { email }, () => {
      form.reset()
      setMessage(`Invitation sent to ${email}.`)
    })
  }
  if (league.loading || teams.loading) return <Loading />
  if (league.error || teams.error)
    return (
      <div className='go-stack'>
        <Notice error>{league.error || teams.error}</Notice>
        <Button className='go-action' onClick={reload}>
          Try again
        </Button>
        <Link to='/leagues'>Back to leagues</Link>
      </div>
    )
  if (!league.data) return <Notice error>This league is unavailable.</Notice>
  const data = league.data
  const ownTeam = teams.data?.find((team) => team.ownerUserId === user?.id)
  const open =
    data.status === 'pending' &&
    (!data.draftStartAt || new Date(data.draftStartAt) > new Date())
  const choose = async (team: LeagueTeam) => {
    if (inFlight.current) return
    inFlight.current = true
    setBusy(team.id)
    setError('')
    try {
      await api(leaguePath(leagueId, '/team/select'), {
        method: 'PUT',
        body: { myLeagueTeamId: team.id, teamKey: team.key },
      })
      void navigate(`/leagues/${leagueId}/roster`)
    } catch (cause) {
      setError(errorMessage(cause))
      teams.reload()
    } finally {
      inFlight.current = false
      setBusy(null)
    }
  }
  return (
    <div className='go-stack'>
      <Notice>
        {teams.data?.filter((team) => team.isCpu).length || 0} CPU teams ·{' '}
        {teams.data?.filter((team) => !team.isCpu).length || 0} human teams ·{' '}
        {data.rosterSize || 12} players per roster
      </Notice>
      <LeagueNav id={leagueId} />
      <PageHeading
        eyebrow={`${data.isPrivate ? 'Private' : 'Public'} league / ${isOwner ? 'Owner' : 'Member'}`}
        title={data.name}
      >
        {data.status === 'pending'
          ? 'Choose your team and bring your league together.'
          : 'Your league is underway.'}
      </PageHeading>
      <div className='go-metrics'>
        <div>
          <span>Draft</span>
          <strong className='go-date'>{dateLabel(data.draftStartAt)}</strong>
        </div>
        <div>
          <span>Season starts</span>
          <strong className='go-date'>{dateLabel(data.seasonStartAt)}</strong>
        </div>
        <div>
          <span>Members</span>
          <strong>
            {Number(data.memberCount || 0)}
            {data.maxUser ? ` / ${data.maxUser}` : ''}
          </strong>
        </div>
      </div>
      {error && <Notice error>{error}</Notice>}
      {message && <Notice>{message}</Notice>}
      {ownTeam ? (
        <section className='go-panel go-list-row'>
          <div>
            <span className='go-eyebrow'>Your team</span>
            <h2>
              <Club name={ownTeam.name} code={ownTeam.key} />
              {ownTeam.city} {ownTeam.name}
            </h2>
            <p className='go-muted'>Your seat in the league is ready.</p>
          </div>
          <Link className='go-link-button' to={`/leagues/${leagueId}/roster`}>
            View your roster
          </Link>
        </section>
      ) : (
        <Notice>
          {open
            ? 'Choose one available team below. You can manage one team in this league.'
            : 'Team selection has closed for this league.'}
        </Notice>
      )}
      <section className='go-stack'>
        <div className='go-section-title'>
          <h2>{ownTeam ? 'League teams' : 'Choose your team'}</h2>
          <button className='go-text-button' onClick={reload}>
            Refresh league
          </button>
        </div>
        <div className='go-card-grid'>
          {teams.data?.map((team) => (
            <article className='go-panel' key={team.id}>
              <span className='go-team-mark' aria-hidden='true'>
                {team.key}
              </span>
              <h3>
                <Club name={team.name} code={team.key} />
                {team.city} {team.name}
              </h3>
              <p className='go-muted'>
                {team.ownerUserId === user?.id
                  ? 'Your team'
                  : team.ownerUserId
                    ? 'Managed by a member'
                    : team.isCpu
                      ? 'Computer controlled'
                      : 'Available'}
              </p>
              {!ownTeam && !team.ownerUserId && !team.isCpu && open && (
                <Button
                  className='go-action go-primary'
                  disabled={busy !== null}
                  onClick={() => void choose(team)}
                >
                  {busy === team.id
                    ? 'Choosing team…'
                    : `Choose ${team.city} ${team.name}`}
                </Button>
              )}
            </article>
          ))}
        </div>
        {teams.data?.length === 0 && (
          <Notice>No teams are available in this league.</Notice>
        )}
      </section>
      {isOwner && (
        <section className='go-owner-grid'>
          <div className='go-panel go-stack'>
            <h2>Invite a member</h2>
            <p className='go-muted'>
              Invite someone with a GameOver account. They can accept from their
              league lounge.
            </p>
            <form className='go-form' onSubmit={invite}>
              <fieldset disabled={busy !== null || !open}>
                <label>
                  Member email
                  <input
                    type='email'
                    name='email'
                    autoComplete='off'
                    required
                  />
                </label>
                <Button type='submit' className='go-action'>
                  {busy === 'invite'
                    ? 'Sending invitation…'
                    : 'Send invitation'}
                </Button>
              </fieldset>
            </form>
            {!open && (
              <p className='go-small'>
                Invitations are closed once the draft begins.
              </p>
            )}
          </div>
          <div className='go-panel go-stack'>
            <h2>Get ready to draft</h2>
            {data.status === 'pending' && (
              <Link
                className='go-link-button'
                to={`/leagues/${leagueId}/classic-draft`}
              >
                Classic draft & trades
              </Link>
            )}
            <p className='go-muted'>
              Every accepted member must choose a team first. Starting the
              automatic draft fills each roster and closes invitations.
            </p>
            {data.status !== 'pending' ? (
              <Notice>
                The draft has started. View your roster to see your team.
              </Notice>
            ) : confirmDraft ? (
              <div className='go-stack'>
                <p>
                  Start the draft now? Players will be assigned automatically,
                  and this draft cannot be run again.
                </p>
                <div className='go-actions'>
                  <Button
                    className='go-action go-primary'
                    disabled={busy !== null}
                    onClick={() =>
                      void action(
                        'draft',
                        leaguePath(leagueId, '/draft'),
                        { startNow: true },
                        () => {
                          setConfirmDraft(false)
                          void navigate(`/leagues/${leagueId}/roster`)
                        },
                      )
                    }
                  >
                    {busy === 'draft'
                      ? 'Drafting players…'
                      : 'Confirm automatic draft'}
                  </Button>
                  <Button
                    className='go-action'
                    disabled={busy !== null}
                    onClick={() => setConfirmDraft(false)}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            ) : (
              <Button
                className='go-action go-primary'
                disabled={busy !== null || !ownTeam}
                onClick={() => setConfirmDraft(true)}
              >
                Start draft now
              </Button>
            )}
          </div>
          <div className='go-panel go-stack go-wide'>
            <h2>Membership requests & invitations</h2>
            {pending.loading ? (
              <Loading>Loading membership requests…</Loading>
            ) : pending.error ? (
              <Notice error>
                <p>{pending.error}</p>
                <Button className='go-action' onClick={pending.reload}>
                  Try again
                </Button>
              </Notice>
            ) : pending.data?.length ? (
              pending.data.map((member) => (
                <div className='go-list-row go-divider' key={member.id}>
                  <div>
                    <strong>
                      {member.firstname || member.email || 'League member'}
                    </strong>
                    <p className='go-muted'>
                      {member.email} ·{' '}
                      {member.source === 'invite'
                        ? 'Invitation sent — waiting for acceptance'
                        : 'Requested to join'}
                    </p>
                  </div>
                  {member.source === 'request' && (
                    <div className='go-actions'>
                      <Button
                        className='go-action go-primary'
                        disabled={busy !== null || !open}
                        onClick={() =>
                          void action(
                            member.id,
                            leaguePath(
                              leagueId,
                              `/membership/${member.id}/accept`,
                            ),
                          )
                        }
                      >
                        Approve request
                      </Button>
                      <Button
                        className='go-action'
                        disabled={busy !== null}
                        onClick={() =>
                          void action(
                            member.id,
                            leaguePath(
                              leagueId,
                              `/membership/${member.id}/decline`,
                            ),
                          )
                        }
                      >
                        Decline request
                      </Button>
                    </div>
                  )}
                </div>
              ))
            ) : (
              <Notice>No pending requests or invitations.</Notice>
            )}
          </div>
        </section>
      )}
    </div>
  )
}

import { dateLabel } from '../../features/leagues/utils'
