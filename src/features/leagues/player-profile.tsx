import AppearanceEditor from './appearance-editor'
import type { AvatarTraits } from './avatar-model'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { RosterPlayer } from '../../api/types'
import { api, errorMessage, leaguePath } from '../../api/client'
import { Button } from 'design/primitive'
import { Notice } from '../../features/leagues/ui'
import IllustratedAvatar from './illustrated-avatar'
import { portraitSources } from './portrait-source'
export function PlayerPortrait({
  player,
  large = false,
}: {
  player: RosterPlayer
  large?: boolean
}) {
  const [failed, setFailed] = useState<string[]>([])
  const source = portraitSources(player).find(
    (candidate) => !failed.includes(candidate)
  )
  return (
    <span
      className={`go-player-portrait${large ? ' go-player-portrait-large' : ''}`}
      aria-hidden={!large}
    >
      {source ? (
        <img
          key={source}
          src={source}
          alt={large ? `${player.name} portrait` : ''}
          loading={large ? 'eager' : 'lazy'}
          referrerPolicy='no-referrer'
          onError={() =>
            setFailed((previous) =>
              previous.includes(source) ? previous : [...previous, source]
            )
          }
        />
      ) : (
        <IllustratedAvatar player={player} compact={!large} />
      )}
    </span>
  )
}
export default function PlayerProfile({
  player,
  leagueId,
  canEdit,
  onClose,
  onSaved,
  onAppearanceSaved,
}: {
  player: RosterPlayer
  leagueId: string
  canEdit: boolean
  onClose: () => void
  onAppearanceSaved: (appearance: Partial<AvatarTraits> | null) => void
  onSaved: (url: string | null) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [busy, setBusy] = useState(false)
  const [appearanceBusy, setAppearanceBusy] = useState(false)
  const [error, setError] = useState('')
  const inFlight = useRef(false)
  useEffect(() => {
    const current = dialog.current
    const trigger =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null
    current?.showModal()
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      current?.close()
      document.body.style.overflow = overflow
      trigger?.focus()
    }
  }, [])
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (inFlight.current) return
    const value = String(
      new FormData(event.currentTarget).get('photoUrl')
    ).trim()
    inFlight.current = true
    setBusy(true)
    setError('')
    try {
      await api(leaguePath(leagueId, `/roster/player/${player.id}/portrait`), {
        method: 'PATCH',
        body: { photoUrl: value || null },
      })
      onSaved(value || null)
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      inFlight.current = false
      setBusy(false)
    }
  }
  const height =
    player.heightInches == null
      ? 'Not recorded'
      : `${Math.floor(player.heightInches / 12)}′ ${player.heightInches % 12}″`
  const ratings = [
    ['Offense', player.offense],
    ['Defense', player.defense],
    ['Passing', player.passing],
    ['Rebounding', player.rebounding],
    ['Stamina', player.stamina],
    ['Basketball IQ', player.iq],
  ] as const
  return (
    <dialog
      ref={dialog}
      className='go-player-dialog'
      aria-labelledby='player-title'
      onCancel={(event) => {
        event.preventDefault()
        if (!busy && !appearanceBusy) onClose()
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget && !busy && !appearanceBusy)
          onClose()
      }}
    >
      <div className='go-player-dialog-inner'>
        <button
          className='go-player-close'
          autoFocus
          disabled={busy || appearanceBusy}
          onClick={onClose}
          aria-label='Close player profile'
        >
          ×
        </button>
        <header className='go-profile-header'>
          <PlayerPortrait player={player} large />
          <div>
            <span className='go-eyebrow'>Player profile</span>
            <h2 id='player-title'>{player.name}</h2>
            <p>
              {player.position?.join(' / ')} ·{' '}
              {player.archetype?.replaceAll('_', ' ') ||
                'Archetype not recorded'}
            </p>
            <span className='go-profile-overall'>
              {player.overall ?? '—'} <small>OVR</small>
            </span>
          </div>
        </header>
        <dl className='go-profile-facts'>
          <div>
            <dt>Height</dt>
            <dd>{height}</dd>
          </div>
          <div>
            <dt>Weight</dt>
            <dd>
              {player.weightLbs == null
                ? 'Not recorded'
                : `${player.weightLbs} lb`}
            </dd>
          </div>
          <div>
            <dt>Status</dt>
            <dd>{player.status || 'Not recorded'}</dd>
          </div>
          <div>
            <dt>Recorded salary</dt>
            <dd>
              {player.salary == null
                ? 'Not recorded'
                : new Intl.NumberFormat(undefined, {
                    style: 'currency',
                    currency: 'USD',
                    maximumFractionDigits: 0,
                  }).format(player.salary)}
            </dd>
          </div>
          {player.draftPick != null && (
            <div>
              <dt>Draft pick</dt>
              <dd>
                #{player.draftPick}
                {player.draftRound ? ` · Round ${player.draftRound}` : ''}
              </dd>
            </div>
          )}
        </dl>
        <section className='go-stack'>
          <h3>Player ratings</h3>
          <dl className='go-player-ratings'>
            {ratings.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>
                  {value ?? '—'}
                  {value != null && (
                    <meter aria-label={label} min={0} max={100} value={value} />
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </section>
        {canEdit && (
          <AppearanceEditor
            player={player}
            leagueId={leagueId}
            onSaved={onAppearanceSaved}
            onBusy={setAppearanceBusy}
          />
        )}
        {canEdit && (
          <details className='go-portrait-editor'>
            <summary>Edit portrait</summary>
            <form className='go-form' onSubmit={(event) => void save(event)}>
              <label>
                Portrait image URL
                <input
                  type='url'
                  name='photoUrl'
                  placeholder='https://…'
                  defaultValue={player.photoUrl || ''}
                  disabled={busy || appearanceBusy}
                />
              </label>
              <p className='go-small go-muted'>
                Use a direct HTTPS image link for custom artwork. Leave blank to
                use the illustrated avatar or featured player artwork.
              </p>
              {error && <Notice error>{error}</Notice>}
              <Button
                type='submit'
                className='go-action'
                disabled={busy || appearanceBusy}
              >
                {busy ? 'Saving…' : 'Save portrait'}
              </Button>
            </form>
          </details>
        )}
      </div>
    </dialog>
  )
}
