import { createPortal } from 'react-dom'
import { useState, type ReactNode } from 'react'
import { Badge } from '../exhibition/badges'
import { colors } from '../exhibition/kits'
import IllustratedAvatar from './illustrated-avatar'

const aliases: Record<string, string> = {
  bulls: 'CHI',
  lakers: 'LAL',
  celtics: 'BOS',
  rockets: 'HOU',
  magic: 'ORL',
  suns: 'PHX',
  supersonics: 'SEA',
  jazz: 'UTA',
  '76ers': 'PHI',
  pistons: 'DET',
  blazers: 'POR',
  knicks: 'NYK',
  spurs: 'SAS',
  pho: 'PHX',
}
export function Club({
  name = '',
  code = '',
}: {
  name?: string
  code?: string
}) {
  const word = name.trim().split(' ').at(-1) || ''
  const id =
    aliases[word.toLowerCase()] ||
    aliases[code.toLowerCase()] ||
    code.toUpperCase() ||
    word.toUpperCase()
  return (
    <span className='club-mark' aria-hidden>
      {Object.hasOwn(colors, id) ? (
        <Badge id={id} />
      ) : (
        word.slice(0, 3).toUpperCase()
      )}
    </span>
  )
}
export function Bio({
  player,
  children,
  styleName = '',
  team,
}: {
  player: { name: string; id?: string; playerId?: string | null }
  children?: ReactNode
  styleName?: string
  team?: string
}) {
  const [open, setOpen] = useState(false)
  const data = Object.entries<unknown>(player)
    .flatMap<[string, unknown]>(([key, v]) =>
      key === 'averages'
        ? Object.entries(v as Record<string, number>)
        : [[key, v]],
    )
    .filter(
      ([key, v]) =>
        !['name', 'photoUrl', 'id', 'team', 'movement'].includes(key) &&
        !key.endsWith('Id') &&
        (typeof v === 'number' || typeof v === 'string' || Array.isArray(v)),
    )
  return (
    <>
      <button
        type='button'
        className={'bio-link ' + styleName}
        aria-label={'View profile for ' + player.name}
        onClick={() => {
          setOpen(true)
        }}
      >
        {children ?? player.name}
      </button>
      {open &&
        createPortal(
          <dialog
            onClose={() => setOpen(false)}
            ref={(node) => {
              if (node && !node.open) node.showModal()
            }}
            className='bio-card go-panel'
            aria-label={player.name}
          >
            <form method='dialog'>
              <button className='go-text-button'>Close</button>
            </form>
            {open && (
              <div className='bio-face'>
                <IllustratedAvatar
                  player={{ ...player, playerId: player.playerId ?? player.id }}
                />
              </div>
            )}
            <h2>{player.name}</h2>
            {team && (
              <p>
                <Club name={team} />
                {team}
              </p>
            )}
            <dl>
              {data.map(([key, v]) => (
                <div key={key}>
                  <dt>{key.replace(/([A-Z])/g, ' $1')}</dt>
                  <dd>
                    {Array.isArray(v)
                      ? v.join(' / ')
                      : key.endsWith('Pct')
                        ? (Number(v) * 100).toFixed(1) + '%'
                        : String(v)}
                  </dd>
                </div>
              ))}
            </dl>
          </dialog>,
          document.body,
        )}
    </>
  )
}
