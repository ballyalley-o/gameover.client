import { createRoot } from 'react-dom/client'
import IllustratedAvatar from '../../src/features/leagues/illustrated-avatar'
import { avatarIdentity } from '../../src/features/leagues/avatar-model'
import '../../src/design/token/css/global.css'
import '../../src/styles/workflow.css'
const players = Array.from({ length: 16 }, (_, i) => ({
  name: `Player ${String(i + 1).padStart(2, '0')}`,
  playerId: String(200100 + i),
}))
createRoot(document.getElementById('root')!).render(
  <main
    style={{
      maxWidth: '1100px',
      margin: '0 auto',
      padding: '32px',
      color: '#F2EED8',
    }}
  >
    <p className='go-eyebrow'>GameOver / Illustrated roster</p>
    <h1 style={{ fontSize: '32px', margin: '12px 0 8px' }}>
      Every player gets a character.
    </h1>
    <p style={{ color: '#9A9990', marginBottom: '24px' }}>
      Reusable local illustrations · sample identities
    </p>
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(4, minmax(0,1fr))',
        gap: '16px',
      }}
    >
      {players.map((player) => (
        <article
          key={player.playerId}
          data-gallery-player={avatarIdentity(player)}
          style={{
            border: '1px solid #35352f',
            borderRadius: '8px',
            overflow: 'hidden',
            background: '#161719',
          }}
        >
          <div style={{ aspectRatio: '1' }}>
            <IllustratedAvatar player={player} />
          </div>
          <h2 style={{ padding: '10px 14px', fontSize: '16px' }}>
            {player.name}
          </h2>
        </article>
      ))}
    </div>
  </main>
)
