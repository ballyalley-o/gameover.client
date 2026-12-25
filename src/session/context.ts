import { createContext, useContext } from 'react'
import type { User, Registration } from '../api/types'
export interface Session {
  user: User | null
  status: 'loading' | 'ready' | 'error'
  error?: string
  signIn: (email: string, password: string) => Promise<void>
  signUp: (input: Registration) => Promise<void>
  signOut: () => Promise<void>
  retry: () => void
}
export const SessionContext = createContext<Session | null>(null)
export function useSession() {
  const value = useContext(SessionContext)
  if (!value) throw new Error('Session provider is missing')
  return value
}
export const returnPath = (value: unknown) =>
  typeof value === 'string' &&
  value.startsWith('/') &&
  !value.startsWith('//') &&
  !/^\/sign-(in|up)/.test(value)
    ? value
    : '/dashboard'
