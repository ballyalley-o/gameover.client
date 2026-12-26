import { Bio } from '../../features/leagues/identity'
import { useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api, errorMessage, leaguePath } from '../../api/client'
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
import { PlayerPortrait } from '../../features/leagues/player-profile'

const positions = ['PG', 'SG', 'SF', 'PF', 'C'] as const
type Slot = {
  playerId: string
  position: (typeof positions)[number] | 'BENCH'
  minutes: number
}
interface LineupData {
  team: LeagueTeam
  roster: RosterPlayer[]
  lineup: Slot[] | null
  issues: string[]
  cpuTeams: { id: string; name: string; ready: boolean }[]
}
export default function LineupPage() {
  const { leagueId = '' } = useParams()
  return <LineupBody key={leagueId} leagueId={leagueId} />
}
function LineupBody({ leagueId }: { leagueId: string }) {
  const { user } = useSession()
  const league = useQuery<League>(leaguePath(leagueId))
  const teams = useQuery<LeagueTeam[]>(leaguePath(leagueId, '/team'))
  const team = teams.data?.find((t) => t.ownerUserId === user?.id)
  const data = useQuery<LineupData>(
    team ? leaguePath(leagueId, `/lineup/${team.id}`) : null,
  )
  if (league.loading || teams.loading || data.loading)
    return <Loading>Loading your lineup…</Loading>
  const error = league.error || teams.error || data.error
  if (error)
    return (
      <div className='go-stack'>
        <Notice error>{error}</Notice>
        <Button
          className='go-action'
          onClick={() => {
            league.reload()
            teams.reload()
            data.reload()
          }}
        >
          Try again
        </Button>
      </div>
    )
  if (!team || !data.data)
    return (
      <div className='go-stack'>
        <LeagueNav id={leagueId} />
        <Notice>Choose your team before setting its lineup.</Notice>
        <Link to={`/leagues/${leagueId}`}>Choose a team →</Link>
      </div>
    )
  if (data.data.roster.length < 5)
    return (
      <div className='go-stack'>
        <LeagueNav id={leagueId} />
        <PageHeading eyebrow='Your team' title='Your lineup is waiting.'>
          Draft at least five active players before setting a starting lineup.
        </PageHeading>
        <Link className='go-link-button' to={`/leagues/${leagueId}`}>
          Go to your league →
        </Link>
      </div>
    )
  return (
    <LineupEditor
      key={team.id}
      data={data.data}
      leagueId={leagueId}
      finished={league.data?.status === 'finished'}
      canPrepareCpu={
        league.data?.ownerUserId === user?.id || user?.role === 'admin'
      }
    />
  )
}
function LineupEditor({
  data,
  leagueId,
  finished,
  canPrepareCpu,
}: {
  data: LineupData
  leagueId: string
  finished: boolean
  canPrepareCpu: boolean
}) {
  const [slots, setSlots] = useState<Slot[]>(
    () =>
      data.lineup || [
        ...positions.map((position) => ({
          playerId: '',
          position,
          minutes: 0,
        })),
        ...data.roster.map((p) => ({
          playerId: p.id,
          position: 'BENCH' as const,
          minutes: 0,
        })),
      ],
  )
  const [saved, setSaved] = useState(!!data.lineup && data.issues.length === 0)
  const [busy, setBusy] = useState(false)
  const pending = useRef(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [cpuTeams, setCpuTeams] = useState(data.cpuTeams)
  const map = new Map(data.roster.map((p) => [p.id, p]))
  const total = slots.reduce((sum, slot) => sum + slot.minutes, 0)
  const issues: string[] = []
  if (
    slots.slice(0, 5).some((s) => !map.has(s.playerId)) ||
    new Set(slots.map((s) => s.playerId)).size !== slots.length ||
    slots.length !== data.roster.length
  )
    issues.push(
      'Choose five different starters and include every roster player once.',
    )
  if (
    slots.some(
      (s) => !Number.isInteger(s.minutes) || s.minutes < 0 || s.minutes > 48,
    ) ||
    slots.slice(0, 5).some((s) => s.minutes < 1)
  )
    issues.push('Give each starter 1–48 minutes; bench players may have zero.')
  if (total !== 240) issues.push('Allocate exactly 240 team minutes.')
  if (
    slots.some(
      (s) =>
        map.get(s.playerId)?.status === 'Inactive' &&
        (s.position !== 'BENCH' || s.minutes > 0),
    )
  )
    issues.push('Inactive players need zero bench minutes.')
  const change = (next: Slot[]) => {
    setSlots(next)
    setSaved(false)
    setMessage('')
    setError('')
  }
  const setStarter = (index: number, playerId: string) => {
    const next = slots.map((s) => ({ ...s }))
    const other = next.findIndex((s) => s.playerId === playerId)
    if (other === index || other < 0) return
    const old = next[index].playerId
    next[index].playerId = playerId
    next[other].playerId = old
    change(next.filter((s, i) => i < 5 || !!s.playerId))
  }
  const minutes = (index: number, value: string) =>
    change(
      slots.map((s, i) =>
        i === index ? { ...s, minutes: value === '' ? 0 : Number(value) } : s,
      ),
    )
  const move = (index: number, direction: number) => {
    const next = [...slots]
    const target = index + direction
    if (target < 5 || target >= next.length) return
    ;[next[index], next[target]] = [next[target], next[index]]
    change(next)
  }
  const action = async (kind: 'save' | 'auto' | 'cpu') => {
    if (pending.current) return
    pending.current = true
    setBusy(true)
    setError('')
    setMessage('')
    try {
      if (kind === 'cpu') {
        await api(leaguePath(leagueId, '/lineup/cpu/auto'), { method: 'POST' })
        const fresh = await api<LineupData>(
          leaguePath(leagueId, `/lineup/${data.team.id}`),
        )
        setCpuTeams(fresh.cpuTeams)
        setMessage('CPU lineups are ready.')
      } else {
        const result = await api<{ lineup: Slot[] }>(
          leaguePath(
            leagueId,
            `/lineup/${data.team.id}${kind === 'auto' ? '/auto' : ''}`,
          ),
          {
            method: kind === 'auto' ? 'POST' : 'PUT',
            ...(kind === 'save' ? { body: { lineup: slots } } : {}),
          },
        )
        setSlots(result.lineup)
        setSaved(true)
        setMessage(
          kind === 'auto' ? 'Best lineup selected and saved.' : 'Lineup saved.',
        )
      }
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      pending.current = false
      setBusy(false)
    }
  }
  return (
    <div className='go-stack'>
      <LeagueNav id={leagueId} />
      <PageHeading
        eyebrow={`${data.team.city} ${data.team.name}`}
        title='Set your lineup'
      >
        Pick your starting five, order your bench, and share 240 minutes across
        your rotation.
      </PageHeading>
      {finished && (
        <Notice>
          This league has finished. Your saved lineup is read only.
        </Notice>
      )}
      <div className='go-lineup-toolbar go-panel'>
        <div>
          <span className='go-eyebrow'>Team minutes</span>
          <strong className='go-lineup-total' aria-live='polite'>
            {total} / 240
          </strong>
          <span className='go-small go-muted'>
            {saved ? 'Saved lineup' : 'Not saved'}
          </span>
        </div>
        <div className='go-appearance-actions'>
          <Button
            className='go-action'
            disabled={busy || finished}
            onClick={() => void action('auto')}
          >
            Auto-select best lineup
          </Button>
          <Button
            className='go-action'
            disabled={busy || finished || !!issues.length}
            onClick={() => void action('save')}
          >
            {busy ? 'Saving…' : 'Save lineup'}
          </Button>
        </div>
      </div>
      <p className='go-small go-muted'>
        Auto-select saves immediately, balancing overall ratings with position
        fit. Bench order is your substitution priority. Minutes are a rotation
        plan for a 48-minute game; each player can play up to 48.
      </p>
      {error && <Notice error>{error}</Notice>}
      {message && <Notice>{message}</Notice>}
      {!saved && (
        <div className='go-notice'>
          <strong>Before saving</strong>
          <ul>
            {issues.length ? (
              issues.map((issue) => <li key={issue}>{issue}</li>)
            ) : (
              <li>Your changes are ready to save.</li>
            )}
          </ul>
        </div>
      )}
      <section className='go-stack' aria-labelledby='starting-five'>
        <h2 id='starting-five'>Starting five</h2>
        <div className='go-lineup-starters'>
          {slots.slice(0, 5).map((slot, index) => {
            const player = map.get(slot.playerId)
            return (
              <article
                className='go-panel go-lineup-starter'
                key={slot.position}
              >
                <span className='go-eyebrow'>{slot.position}</span>
                {player && (
                  <Bio player={player} styleName='go-lineup-player'>
                    <PlayerPortrait player={player} />
                    <div>
                      <strong>{player.name}</strong>
                      <small className='go-muted'>
                        {player.position?.join(' / ')} · {player.overall ?? '—'}{' '}
                        OVR
                      </small>
                    </div>
                  </Bio>
                )}
                <label>
                  Starter at {slot.position}
                  <select
                    aria-label={`Starter at ${slot.position}`}
                    value={slot.playerId}
                    disabled={busy || finished}
                    onChange={(event) => setStarter(index, event.target.value)}
                  >
                    <option value='' disabled>
                      Choose a player
                    </option>
                    {data.roster
                      .filter((p) => p.status !== 'Inactive')
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} · {p.position?.join('/')} ·{' '}
                          {p.overall ?? '—'}
                        </option>
                      ))}
                  </select>
                </label>
                {player && !player.position?.includes(slot.position) && (
                  <p className='go-small go-muted'>
                    Playing outside listed positions.
                  </p>
                )}
                <label>
                  Minutes at {slot.position}
                  <input
                    aria-label={`Minutes at ${slot.position}`}
                    type='number'
                    min='1'
                    max='48'
                    step='1'
                    value={slot.minutes}
                    disabled={busy || finished}
                    onChange={(event) => minutes(index, event.target.value)}
                  />
                </label>
              </article>
            )
          })}
        </div>
      </section>
      <section className='go-stack' aria-labelledby='bench-rotation'>
        <h2 id='bench-rotation'>Bench rotation</h2>
        {slots.length === 5 ? (
          <Notice>
            Your roster has five players. All five need 48 minutes.
          </Notice>
        ) : (
          <div className='go-panel go-lineup-bench'>
            {slots.slice(5).map((slot, offset) => {
              const player = map.get(slot.playerId)
              const index = offset + 5
              if (!player) return null
              return (
                <div className='go-lineup-bench-row' key={slot.playerId}>
                  <Bio player={player} styleName='go-lineup-player'>
                    <span className='go-muted'>{offset + 1}</span>
                    <PlayerPortrait player={player} />
                    <div>
                      <strong>{player.name}</strong>
                      <small className='go-muted'>
                        {player.position?.join(' / ')} · {player.overall ?? '—'}{' '}
                        OVR{player.status === 'Inactive' ? ' · Inactive' : ''}
                      </small>
                    </div>
                  </Bio>
                  <label>
                    Minutes
                    <input
                      aria-label={`Minutes for ${player.name}`}
                      type='number'
                      min='0'
                      max='48'
                      step='1'
                      value={slot.minutes}
                      disabled={
                        busy || finished || player.status === 'Inactive'
                      }
                      onChange={(event) => minutes(index, event.target.value)}
                    />
                  </label>
                  <div className='go-lineup-order'>
                    <button
                      className='go-text-button'
                      aria-label={`Move ${player.name} up`}
                      disabled={busy || finished || offset === 0}
                      onClick={() => move(index, -1)}
                    >
                      ↑
                    </button>
                    <button
                      className='go-text-button'
                      aria-label={`Move ${player.name} down`}
                      disabled={busy || finished || index === slots.length - 1}
                      onClick={() => move(index, 1)}
                    >
                      ↓
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </section>
      {cpuTeams.length > 0 && (
        <section className='go-panel go-stack'>
          <h2>CPU lineups</h2>
          <p>
            {cpuTeams.filter((t) => t.ready).length} / {cpuTeams.length} teams
            ready
          </p>
          {cpuTeams.map((t) => (
            <p key={t.id} className='go-small'>
              {t.name} · {t.ready ? 'Ready' : 'Needs a lineup'}
            </p>
          ))}
          {canPrepareCpu && cpuTeams.some((t) => !t.ready) && (
            <Button
              className='go-action'
              disabled={busy || finished}
              onClick={() => void action('cpu')}
            >
              Auto-select CPU lineups
            </Button>
          )}
        </section>
      )}
      <Link className='go-link-button' to={`/leagues/${leagueId}/season`}>
        Schedule & standings →
      </Link>
    </div>
  )
}
