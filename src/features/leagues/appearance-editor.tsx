import { useRef, useState } from 'react'
import type { RosterPlayer } from '../../api/types'
import { api, errorMessage, leaguePath } from '../../api/client'
import { Button } from 'design/primitive'
import { Notice } from './ui'
import IllustratedAvatar from './illustrated-avatar'
import {
  avatarTraits,
  hairStyles,
  beardStyles,
  type AvatarTraits,
} from './avatar-model'

const choices = {
  skin: ['Deep brown', 'Dark brown', 'Brown', 'Tan', 'Light tan', 'Light'],
  hairColor: ['Black', 'Dark brown', 'Brown', 'Golden brown', 'Grey'],
  face: ['Face 1', 'Face 2', 'Face 3', 'Face 4'],
  brows: ['Brow 1', 'Brow 2', 'Brow 3'],
  eyes: ['Eye 1', 'Eye 2', 'Eye 3'],
  mouth: ['Mouth 1', 'Mouth 2', 'Mouth 3'],
  background: ['Charcoal', 'Slate', 'Graphite', 'Midnight'],
} as const
const label = (text: string) =>
  text.replaceAll('-', ' ').replace(/^./, (c) => c.toUpperCase())
export default function AppearanceEditor({
  player,
  leagueId,
  onSaved,
  onBusy,
}: {
  player: RosterPlayer
  leagueId: string
  onSaved: (appearance: Partial<AvatarTraits> | null) => void
  onBusy: (busy: boolean) => void
}) {
  const [draft, setDraft] = useState<AvatarTraits>(() => avatarTraits(player))
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const pending = useRef(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const update = (change: Partial<AvatarTraits>) => {
    setDraft((value) => ({ ...value, ...change }))
    setMessage('')
  }
  const save = async (appearance: AvatarTraits | null) => {
    if (pending.current) return
    pending.current = true
    setBusy(true)
    onBusy(true)
    setError('')
    setMessage('')
    try {
      await api(
        leaguePath(leagueId, `/roster/player/${player.id}/appearance`),
        { method: 'PATCH', body: { appearance } }
      )
      onSaved(appearance)
      if (!appearance) setDraft(avatarTraits({ ...player, appearance: null }))
      setMessage(
        appearance
          ? 'Appearance saved for this player in this league.'
          : 'Default illustration restored.'
      )
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      pending.current = false
      setBusy(false)
      onBusy(false)
    }
  }
  return (
    <details
      className='go-portrait-editor'
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary>Edit illustrated appearance</summary>
      {open && (
        <form
          className='go-form'
          onSubmit={(event) => {
            event.preventDefault()
            void save(draft)
          }}
        >
          <p className='go-small go-muted'>
            Match the player using the reusable drawing parts. Preview changes
            below, then save. No image generation is used. Settings apply to
            this league.
          </p>
          {player.photoUrl && (
            <p className='go-small go-muted'>
              Custom artwork is currently displayed on the roster. These
              settings change the illustration underneath it; clear the portrait
              URL to display it.
            </p>
          )}
          <span className='go-player-portrait go-player-portrait-large go-appearance-preview'>
            <IllustratedAvatar player={{ ...player, appearance: draft }} />
          </span>
          <fieldset disabled={busy} className='go-appearance-fields'>
            <legend className='go-sr-only'>
              Illustrated appearance settings
            </legend>
            <label>
              Hair style
              <select
                aria-label='Hair style'
                value={draft.hair}
                onChange={(event) =>
                  update({ hair: event.target.value as AvatarTraits['hair'] })
                }
              >
                {hairStyles.map((value) => (
                  <option key={value} value={value}>
                    {label(value)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Facial hair
              <select
                aria-label='Facial hair'
                value={draft.beard}
                onChange={(event) =>
                  update({ beard: event.target.value as AvatarTraits['beard'] })
                }
              >
                {beardStyles.map((value) => (
                  <option key={value} value={value}>
                    {label(value)}
                  </option>
                ))}
              </select>
            </label>
            {(Object.keys(choices) as (keyof typeof choices)[]).map((key) => (
              <label key={key}>
                {
                  {
                    skin: 'Skin shade',
                    hairColor: 'Hair colour',
                    face: 'Face shape',
                    brows: 'Eyebrows',
                    eyes: 'Eyes',
                    mouth: 'Expression',
                    background: 'Background',
                  }[key]
                }
                <select
                  aria-label={
                    {
                      skin: 'Skin shade',
                      hairColor: 'Hair colour',
                      face: 'Face shape',
                      brows: 'Eyebrows',
                      eyes: 'Eyes',
                      mouth: 'Expression',
                      background: 'Background',
                    }[key]
                  }
                  value={draft[key]}
                  onChange={(event) =>
                    update({ [key]: Number(event.target.value) })
                  }
                >
                  {choices[key].map((text, index) => (
                    <option key={text} value={index}>
                      {text}
                    </option>
                  ))}
                </select>
              </label>
            ))}
            <label>
              Headband
              <select
                aria-label='Headband'
                value={String(draft.headband)}
                onChange={(event) =>
                  update({ headband: event.target.value === 'true' })
                }
              >
                <option value='false'>Off</option>
                <option value='true'>On</option>
              </select>
            </label>
          </fieldset>
          {error && <Notice error>{error}</Notice>}
          {message && (
            <p role='status' className='go-small'>
              {message}
            </p>
          )}
          <div className='go-appearance-actions'>
            <Button type='submit' className='go-action' disabled={busy}>
              {busy ? 'Saving…' : 'Save appearance'}
            </Button>
            <button
              type='button'
              className='go-text-button'
              disabled={busy}
              onClick={() => void save(null)}
            >
              Restore default illustration
            </button>
          </div>
        </form>
      )}
    </details>
  )
}
