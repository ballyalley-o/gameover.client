import { Link, useParams } from 'react-router-dom'
import { BrandNavLogo } from 'component/shared/brand'
import { useSession } from '../session/context'
import { useQuery } from '../api/use-query'
import { leaguePath } from '../api/client'
import type { League, LeagueTeam } from '../api/types'
import { Notice, Loading } from './leagues/ui'
import Classic from './classic'
import { Club } from './leagues/identity'

export function PlayHeader() {
  const { user } = useSession()
  return (
    <header className='go-topbar play-header'>
      <BrandNavLogo />
      <nav className='go-subnav' aria-label='Game modes'>
        <Link to='/play'>Play</Link>
        <Link to='/classic'>Classic</Link>
        {user && (
          <>
            <Link to='/exhibition'>Exhibition</Link>
            <Link to='/dashboard'>My leagues</Link>
          </>
        )}
      </nav>
      <div className='go-account'>
        {user?.firstname ?? (
          <Link className='go-link-button' to='/sign-in'>
            Sign in
          </Link>
        )}
      </div>
    </header>
  )
}
export function Play() {
  const { user } = useSession()
  return (
    <div className='go-app'>
      <PlayHeader />
      <main className='classic go-main go-stack'>
        <header className='go-heading'>
          <span className='go-eyebrow'>GameOver · Play</span>
          <h1>Choose your mode</h1>
          <p>
            Play locally without an account. Each mode keeps its own save in
            this browser.
          </p>
        </header>
        <div className='mode-grid'>
          {[
            [
              'Classic',
              'Mix eras and build your own league with historical players.',
              '/classic',
              'CHI',
              'SEA',
            ],
            [
              'Exhibition',
              'Draft two teams, trade players and watch one matchup.',
              '/classic/quick',
              'LAL',
              'BOS',
            ],
            [
              'Single season',
              'Play a full schedule, All-Star game and playoffs.',
              '/classic/single',
              'DET',
              'POR',
            ],
            [
              'Multiple seasons',
              'Keep your roster and chase another championship.',
              '/classic/multi',
              'HOU',
              'ORL',
            ],
            [
              'Playoffs only',
              'Start in the semifinals and play for the title.',
              '/classic/playoffs',
              'UTA',
              'PHX',
            ],
          ].map(([title, copy, url, a, b]) => (
            <Link className='go-panel mode-card' key={url} to={url}>
              <span>
                <Club name={a} />
                <Club name={b} />
              </span>
              <h2>{title}</h2>
              <p>{copy}</p>
              <strong>Open mode →</strong>
            </Link>
          ))}
        </div>
        <div className='go-panel go-list-row'>
          <div>
            <h2>Online leagues</h2>
            <p>Play with friends or manage a shared season.</p>
          </div>
          <Link className='go-link-button' to={user ? '/leagues' : '/sign-up'}>
            {user ? 'Open leagues' : 'Create account'}
          </Link>
        </div>
      </main>
    </div>
  )
}
export function LocalMode() {
  const { mode = 'classic' } = useParams()
  return (
    <div className='go-app'>
      <PlayHeader />
      <Classic key={mode} variant={mode} />
    </div>
  )
}
export function LeagueDraft() {
  const { leagueId = '' } = useParams()
  const league = useQuery<League>(leaguePath(leagueId))
  const teams = useQuery<LeagueTeam[]>(leaguePath(leagueId, '/team'))
  const { user } = useSession()
  if (league.loading || teams.loading) return <Loading />
  if (
    !league.data ||
    !teams.data?.length ||
    league.data.ownerUserId !== user?.id ||
    league.data.status !== 'pending'
  )
    return (
      <Notice error>
        {league.error ||
          teams.error ||
          'Classic drafts are available to owners before the league starts.'}
      </Notice>
    )
  return (
    <Classic
      key={leagueId}
      variant='online'
      online={{
        league: league.data,
        teams: teams.data.slice().sort((a, b) => a.id.localeCompare(b.id)),
      }}
    />
  )
}
