import { useRef, useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { useSession, returnPath } from '../../session/context'
import { errorMessage } from '../../api/client'
import { Button } from 'design/primitive'
import { BrandNavLogo } from 'component/shared/brand'
import { Loading, Notice } from '../../features/leagues/ui'
export default function AuthPage({ mode }: { mode: 'sign-in' | 'sign-up' }) {
  const session = useSession()
  const location = useLocation()
  const target = returnPath((location.state as { from?: unknown } | null)?.from)
  const signup = mode === 'sign-up'
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const inFlight = useRef(false)
  if (session.status === 'loading')
    return (
      <main className='go-entry'>
        <Loading>Checking your session…</Loading>
      </main>
    )
  if (session.user) return <Navigate to={target} replace />
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (inFlight.current) return
    const data = new FormData(event.currentTarget)
    inFlight.current = true
    setBusy(true)
    setError('')
    try {
      const email = String(data.get('email')).trim()
      const password = String(data.get('password'))
      if (signup)
        await session.signUp({
          firstname: String(data.get('firstname')).trim(),
          lastname: String(data.get('lastname')).trim(),
          email,
          password,
        })
      else await session.signIn(email, password)
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      inFlight.current = false
      setBusy(false)
    }
  }
  return (
    <main className='go-entry'>
      <div className='go-auth-brand'>
        <BrandNavLogo />
        <span className='go-eyebrow'>Your league. Your legacy.</span>
        <h1>
          Build your team.
          <br />
          <span>Make your run.</span>
        </h1>
        <p>A place to bring your basketball league together.</p>
      </div>
      <section className='go-panel go-auth-panel' aria-labelledby='auth-title'>
        <span className='go-eyebrow'>
          {signup ? '01 / Join the game' : 'Welcome back'}
        </span>
        <h2 id='auth-title'>{signup ? 'Create your account' : 'Sign in'}</h2>
        <p className='go-muted'>
          {signup
            ? 'Your next season starts here.'
            : 'Pick up where your league left off.'}
        </p>
        {session.status === 'error' ? (
          <Notice error>
            <p>{session.error}</p>
            <Button className='go-action' onClick={session.retry}>
              Try connection again
            </Button>
          </Notice>
        ) : (
          <form
            onSubmit={(event) => void submit(event)}
            className='go-form'
            aria-busy={busy}
          >
            <fieldset disabled={busy}>
              {signup && (
                <div className='go-form-row'>
                  <label>
                    First name
                    <input
                      name='firstname'
                      autoComplete='given-name'
                      required
                      maxLength={255}
                    />
                  </label>
                  <label>
                    Last name <span className='go-muted'>(optional)</span>
                    <input
                      name='lastname'
                      autoComplete='family-name'
                      maxLength={255}
                    />
                  </label>
                </div>
              )}
              <label>
                Email address
                <input
                  type='email'
                  name='email'
                  autoComplete='email'
                  required
                  maxLength={255}
                />
              </label>
              <label>
                Password
                <input
                  type='password'
                  name='password'
                  autoComplete={signup ? 'new-password' : 'current-password'}
                  required
                  minLength={signup ? 8 : undefined}
                  maxLength={signup ? 72 : undefined}
                  aria-describedby={signup ? 'password-help' : undefined}
                />
              </label>
              {signup && (
                <p className='go-small go-muted' id='password-help'>
                  Use at least 8 characters, with uppercase and lowercase
                  letters, a number and a symbol. No spaces.
                </p>
              )}
              {error && <Notice error>{error}</Notice>}
              <Button type='submit' className='go-action go-primary go-full'>
                {busy ? 'Please wait…' : signup ? 'Create account' : 'Sign in'}
              </Button>
            </fieldset>
          </form>
        )}
        <p className='go-small'>
          {signup ? 'Already have an account?' : 'New to GameOver?'}{' '}
          <Link
            className='go-inline-link'
            to={signup ? '/sign-in' : '/sign-up'}
            state={{ from: target }}
          >
            {signup ? 'Sign in' : 'Create an account'}
          </Link>
        </p>
      </section>
    </main>
  )
}
