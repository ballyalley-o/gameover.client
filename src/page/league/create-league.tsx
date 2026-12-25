import { useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '../../api/use-query'
import { api, errorMessage } from '../../api/client'
import type { League } from '../../api/types'
import { Button } from 'design/primitive'
import { Notice, PageHeading } from '../../features/leagues/ui'
import { localDateInput } from '../../features/leagues/utils'
export default function CreateLeague() {
  const navigate = useNavigate()
  const baseTeams =
    useQuery<{ id: string; key: string; city: string; name: string }[]>(
      '/nba/team',
    )
  const [startingTeam, setStartingTeam] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [teamCount, setTeamCount] = useState(2)
  const [cpuTeamCount, setCpuTeamCount] = useState(0)
  const [rosterSize, setRosterSize] = useState(12)
  const inFlight = useRef(false)
  const humanSlots = teamCount - cpuTeamCount
  const [dates] = useState(() => ({
    draft: localDateInput(new Date(Date.now() + 86400000)),
    season: localDateInput(new Date(Date.now() + 172800000)),
  }))
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (inFlight.current) return
    const form = new FormData(event.currentTarget)
    const draft = new Date(String(form.get('draftStartAt')))
    const season = new Date(String(form.get('seasonStartAt')))
    if (draft <= new Date() || season <= draft) {
      setError('Choose a future draft time and a season start after the draft.')
      return
    }
    inFlight.current = true
    setBusy(true)
    setError('')
    try {
      const result = await api<{ league: League }>('/myleague', {
        method: 'POST',
        body: {
          name: String(form.get('name')).trim(),
          isPrivate: form.get('isPrivate') === 'on',
          ...(startingTeam ? { ownerTeam: { teamKey: startingTeam } } : {}),
          teamCount,
          cpuTeamCount,
          rosterSize,
          maxUser: humanSlots,
          draftStartAt: draft.toISOString(),
          seasonStartAt: season.toISOString(),
        },
      })
      void navigate(`/leagues/${result.league.id}`)
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      inFlight.current = false
      setBusy(false)
    }
  }
  return (
    <div className='go-stack'>
      <PageHeading eyebrow='02 / Set the stage' title='Create a league'>
        Your league, your mix of teams. Play solo against CPUs or bring your
        friends.
      </PageHeading>
      <form
        className='go-panel go-form go-form-panel'
        onSubmit={(event) => void submit(event)}
        aria-busy={busy}
      >
        <fieldset disabled={busy}>
          <label>
            League name
            <input
              name='name'
              required
              maxLength={100}
              placeholder='Your league name'
            />
          </label>
          <div className='go-actions' aria-label='League presets'>
            <Button
              className='go-action'
              onClick={() => {
                setTeamCount(2)
                setCpuTeamCount(1)
              }}
            >
              Solo vs CPU
            </Button>
            <Button
              className='go-action'
              onClick={() => {
                setTeamCount(2)
                setCpuTeamCount(0)
              }}
            >
              With friends
            </Button>
          </div>
          <div className='go-form-row'>
            <label>
              Total teams
              <select
                name='teamCount'
                value={teamCount}
                onChange={(event) => {
                  const count = Number(event.target.value)
                  setTeamCount(count)
                  setCpuTeamCount((value) => Math.min(value, count - 1))
                }}
              >
                {Array.from({ length: 29 }, (_, i) => i + 2).map((count) => (
                  <option key={count} value={count}>
                    {count} teams
                  </option>
                ))}
              </select>
            </label>
            <label>
              CPU teams
              <select
                name='cpuTeamCount'
                value={cpuTeamCount}
                onChange={(event) =>
                  setCpuTeamCount(Number(event.target.value))
                }
              >
                {Array.from({ length: teamCount }, (_, count) => (
                  <option key={count} value={count}>
                    {count} CPU {count === 1 ? 'team' : 'teams'}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <label>
            Your starting team
            <select
              name='startingTeam'
              value={startingTeam}
              onChange={(event) => setStartingTeam(event.target.value)}
              disabled={baseTeams.loading || !!baseTeams.error}
            >
              <option value=''>Choose after creating the league</option>
              {baseTeams.data?.map((team) => (
                <option key={team.id} value={team.key}>
                  {team.city} {team.name}
                </option>
              ))}
            </select>
          </label>
          {baseTeams.error && (
            <Notice error>
              <p>Team choices could not be loaded.</p>
              <Button className='go-action' onClick={baseTeams.reload}>
                Retry team choices
              </Button>
            </Notice>
          )}
          <label>
            Players per team
            <select
              name='rosterSize'
              value={rosterSize}
              onChange={(event) => setRosterSize(Number(event.target.value))}
            >
              {Array.from({ length: 11 }, (_, i) => i + 5).map((count) => (
                <option key={count} value={count}>
                  {count} players
                </option>
              ))}
            </select>
          </label>
          <Notice>
            {humanSlots} human {humanSlots === 1 ? 'team' : 'teams'} ·{' '}
            {cpuTeamCount} CPU {cpuTeamCount === 1 ? 'team' : 'teams'} ·{' '}
            {rosterSize} players per team. You occupy one human slot. CPU teams
            are included in the automatic draft.
          </Notice>
          <div className='go-form-row'>
            <label>
              Draft date and time
              <input
                type='datetime-local'
                name='draftStartAt'
                defaultValue={dates.draft}
                required
              />
            </label>
            <label>
              Season starts
              <input
                type='datetime-local'
                name='seasonStartAt'
                defaultValue={dates.season}
                required
              />
            </label>
          </div>
          <p className='go-small go-muted'>
            Times use your local timezone. You can start the automatic draft
            early once all human members have chosen a team.
          </p>
          <label className='go-checkbox'>
            <input type='checkbox' name='isPrivate' defaultChecked />
            <span>
              Private league{' '}
              <small>
                Only invited members can join. Uncheck to accept public join
                requests.
              </small>
            </span>
          </label>
          {error && <Notice error>{error}</Notice>}
          <div className='go-actions'>
            <Button type='submit' className='go-action go-primary'>
              {busy ? 'Creating league…' : 'Create league'}
            </Button>
            <Link to='/leagues' className='go-inline-link'>
              Cancel
            </Link>
          </div>
        </fieldset>
      </form>
    </div>
  )
}
