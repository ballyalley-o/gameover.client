import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
export function Notice({
  children,
  error = false,
}: {
  children: ReactNode
  error?: boolean
}) {
  return (
    <div
      className={`go-notice${error ? ' go-error' : ''}`}
      role={error ? 'alert' : 'status'}
    >
      {children}
    </div>
  )
}
export function Loading({
  children = 'Loading your league…',
}: {
  children?: ReactNode
}) {
  return <Notice>{children}</Notice>
}
export function PageHeading({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string
  title: string
  children?: ReactNode
}) {
  return (
    <header className='go-heading'>
      <span className='go-eyebrow'>{eyebrow}</span>
      <h1>{title}</h1>
      {children && <p>{children}</p>}
    </header>
  )
}
export function LeagueNav({ id }: { id: string }) {
  return (
    <nav className='go-subnav' aria-label='League'>
      <Link to={`/leagues/${id}`}>League overview</Link>
      <Link to={`/leagues/${id}/roster`}>Your roster</Link>
      <Link to={`/leagues/${id}/lineup`}>Your lineup</Link>
      <Link to={`/leagues/${id}/trades`}>Trades</Link>
      <Link to={`/leagues/${id}/season`}>Schedule & standings</Link>
      <Link to={`/leagues/${id}/statistics`}>Statistics & awards</Link>
      <Link to='/leagues'>All leagues</Link>
    </nav>
  )
}
