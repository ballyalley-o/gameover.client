import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { api, ApiError, errorMessage } from '../api/client'
import type { User, Registration } from '../api/types'
import { SessionContext, type Session } from './context'
export default function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<
    Pick<Session, 'user' | 'status' | 'error'>
  >({ user: null, status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const generation = useRef(0)
  useEffect(() => {
    const controller = new AbortController()
    const current = ++generation.current
    const expired = () => {
      ++generation.current
      setState({ user: null, status: 'ready' })
    }
    window.addEventListener('gameover:session-expired', expired)
    void api<User>('/auth/account', { signal: controller.signal })
      .then((user) => {
        if (current === generation.current && !controller.signal.aborted)
          setState({ user, status: 'ready' })
      })
      .catch((error) => {
        if (current !== generation.current || controller.signal.aborted) return
        if (error instanceof ApiError && error.status === 401)
          setState({ user: null, status: 'ready' })
        else
          setState({ user: null, status: 'error', error: errorMessage(error) })
      })
    return () => {
      controller.abort()
      window.removeEventListener('gameover:session-expired', expired)
    }
  }, [attempt])
  const authenticate = useCallback(async (path: string, body: unknown) => {
    ++generation.current
    await api(path, { method: 'POST', body })
    // Verify the protected cookie works; never persist the response token in browser storage.
    const user = await api<User>('/auth/account')
    setState({ user, status: 'ready' })
  }, [])
  const signIn = useCallback(
    (email: string, password: string) =>
      authenticate('/auth/sign-in', { email, password }),
    [authenticate]
  )
  const signUp = useCallback(
    (input: Registration) => authenticate('/auth/sign-up', input),
    [authenticate]
  )
  const signOut = useCallback(async () => {
    await api('/auth/sign-out', { method: 'POST' })
    ++generation.current
    setState({ user: null, status: 'ready' })
  }, [])
  const retry = useCallback(() => {
    setState({ user: null, status: 'loading' })
    setAttempt((value) => value + 1)
  }, [])
  return (
    <SessionContext.Provider
      value={{ ...state, signIn, signUp, signOut, retry }}
    >
      {children}
    </SessionContext.Provider>
  )
}
