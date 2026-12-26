import { useState } from 'react'
import { Link, Navigate, NavLink, Outlet, useLocation } from 'react-router-dom'
import { BrandNavLogo } from 'component/shared/brand'
import { useSession } from './session/context'
import { errorMessage } from './api/client'
import { Loading, Notice } from './features/leagues/ui'
import { Button } from 'design/primitive'
export default function App() {
  const session = useSession()
  const location = useLocation()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  if (
    session.status !== 'loading' &&
    !session.user &&
    (location.pathname === '/' || location.pathname === '/exhibition')
  )
    return (
      <Navigate
        to={location.pathname === '/' ? '/play' : '/classic/quick'}
        replace
      />
    )
  if (session.status === 'loading')
    return (
      <main className='go-entry'>
        <Loading>Checking your session…</Loading>
      </main>
    )
  if (session.status === 'error')
    return (
      <main className='go-entry'>
        <Notice error>
          <p>{session.error}</p>
          <Button className='go-action' onClick={session.retry}>
            Try connection again
          </Button>
        </Notice>
      </main>
    )
  if (!session.user)
    return (
      <Navigate
        to='/sign-in'
        state={{ from: location.pathname + location.search }}
        replace
      />
    )
  const signOut = async () => {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      await session.signOut()
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className='App go-app'>
      <a href='#main' className='go-skip'>
        Skip to content
      </a>
      <header className='go-topbar'>
        <BrandNavLogo />
        <nav className='go-primary-nav' aria-label='Main'>
          <NavLink to='/play'>Play</NavLink>
          <NavLink to='/dashboard'>Dashboard</NavLink>
          <NavLink to='/leagues'>Leagues</NavLink>
          <NavLink to='/exhibition'>Exhibition</NavLink>
        </nav>
        <div className='go-account'>
          <span>{session.user.firstname}</span>
          <button
            className='go-text-button'
            disabled={busy}
            onClick={() => void signOut()}
          >
            {busy ? 'Signing out…' : 'Sign out'}
          </button>
        </div>
      </header>
      <div className='app-shell'>
        <aside className='app-sidebar go-sidebar'>
          <Link to='/classic'>Classic leagues</Link>
          <span className='go-eyebrow'>League lounge</span>
          <NavLink to='/dashboard'>Overview</NavLink>
          <NavLink to='/leagues' end>
            Your leagues
          </NavLink>
          <Link className='go-side-create' to='/leagues/new'>
            + Create league
          </Link>
          <div className='go-sidebar-note'>
            <span className='go-eyebrow'>Make your run.</span>
            <p>
              One league.
              <br />A whole new season.
            </p>
          </div>
        </aside>
        <main id='main' className='app-main go-main'>
          {error && <Notice error>{error}</Notice>}
          <Outlet />
        </main>
      </div>
    </div>
  )
}
