const base = (import.meta.env.VITE_API_BASE_URL || '/api/v1').replace(/\/$/, '')
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}
const readable = (message: unknown): string | undefined => {
  if (typeof message !== 'string' || !message.trim()) return undefined
  if (
    /failed query|violates .*constraint|invalid input syntax|ECONNREFUSED|ETIMEDOUT/i.test(
      message,
    )
  )
    return 'Those details could not be saved or loaded. Please refresh and try again.'
  try {
    const issues: unknown = JSON.parse(message)
    if (Array.isArray(issues))
      return 'Some details are invalid. Please check your entries and try again.'
  } catch {
    /* Most server messages are ordinary text. */
  }
  return message
}
export async function api<T>(
  path: string,
  options: { method?: string; body?: unknown; signal?: AbortSignal } = {},
): Promise<T> {
  const controller = new AbortController()
  const cancel = () => controller.abort()
  if (options.signal?.aborted) controller.abort()
  options.signal?.addEventListener('abort', cancel, { once: true })
  const timeout = window.setTimeout(cancel, 15000)
  try {
    const response = await fetch(`${base}${path}`, {
      method: options.method || 'GET',
      credentials: 'include',
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        ...(options.body !== undefined
          ? { 'Content-Type': 'application/json' }
          : {}),
      },
      body:
        options.body === undefined ? undefined : JSON.stringify(options.body),
    })
    if (response.status === 204) return undefined as T
    const isJson = response.headers
      .get('content-type')
      ?.includes('application/json')
    const payload = isJson
      ? ((await response.json()) as {
          data?: T
          message?: unknown
          success?: boolean
        })
      : undefined
    if (!response.ok || payload?.success === false) {
      if (
        response.status === 401 &&
        !['/auth/sign-in', '/auth/sign-up'].includes(path)
      )
        window.dispatchEvent(new Event('gameover:session-expired'))
      throw new ApiError(
        readable(payload?.message) ||
          (response.status === 401
            ? 'Your session has expired. Please sign in again.'
            : [502, 503, 504].includes(response.status)
              ? 'The app cannot reach its server right now. Please try again shortly.'
              : response.status === 404
                ? 'This page or item is no longer available.'
                : 'The request could not be completed. Please try again.'),
        response.status,
      )
    }
    if (!payload || !('data' in payload))
      throw new ApiError(
        'The server returned an unexpected response. Please try again.',
        response.status,
      )
    return payload.data as T
  } catch (error) {
    if (options.signal?.aborted) throw error
    if (error instanceof ApiError) throw error
    throw new ApiError(
      controller.signal.aborted
        ? 'The request timed out. Please try again.'
        : 'Unable to connect. Check your connection and try again.',
      0,
    )
  } finally {
    window.clearTimeout(timeout)
    options.signal?.removeEventListener('abort', cancel)
  }
}
export const errorMessage = (error: unknown) =>
  error instanceof Error
    ? error.message
    : 'Something went wrong. Please try again.'
export const leaguePath = (id: string, suffix = '') =>
  `/myleague/${encodeURIComponent(id)}${suffix}`
