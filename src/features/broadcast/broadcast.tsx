import type { CSSProperties, ReactNode } from 'react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Bio, Club } from '../../features/leagues/identity'
import { api, errorMessage } from '../../api/client'
import type { GameDetail, LiveGame, Side } from '../../api/season-types'
import IllustratedAvatar from '../leagues/illustrated-avatar'
import { arena, HEIGHT, WIDTH } from './arena'
import { paint, scene } from './court'
import {
  commentary,
  periodName,
  opposite,
  scoreboard,
  timeText,
  timing,
} from './timeline'
import './broadcast.css'

interface Props {
  local?: (finish: boolean) => LiveGame | null
  initial: LiveGame
  path: string
  gameId: string
  onBack?: () => void
  backTo: string
  backLabel: string
  caption: string
  uniforms: Record<Side, string>
  badges?: Record<Side, ReactNode>
  canManage: boolean
  onFinal: () => void
}

function resume(key: string, live: LiveGame) {
  const fallback = {
    seconds: 0,
    paused: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    speed: 1,
  }
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) || 'null')
    if (
      saved?.sequence === live.play.sequence &&
      Number.isFinite(saved.seconds)
    )
      return {
        seconds: Math.max(
          0,
          Math.min(saved.seconds, timing(live.play).duration),
        ),
        paused: !!saved.paused,
        speed: [1, 2, 4].includes(saved.speed) ? saved.speed : 1,
      }
  } catch {
    /* A private browser may deny session storage. */
  }
  return fallback
}

function useBroadcast({
  local,
  initial,
  path,
  gameId,
  canManage,
  onFinal,
}: Props) {
  const key = 'gameover:watch:' + gameId
  const [live, setLive] = useState(initial)
  const [playback, setPlayback] = useState(() => resume(key, initial))
  const [error, setError] = useState('')
  const [confirming, setConfirming] = useState(false)
  const [finishing, setFinishing] = useState(false)
  const [finishError, setFinishError] = useState('')
  const pending = useRef(false)
  const { seconds, speed } = playback
  const paused = playback.paused || confirming
  const { duration } = timing(live.play)
  const done = seconds >= duration
  const sequence = live.play.sequence

  const finishGame = async () => {
    if (!canManage || !confirming || pending.current) return
    pending.current = true
    setFinishing(true)
    setFinishError('')
    try {
      if (local) local(true)
      else await api(path + '/finish', { method: 'POST' })
      onFinal()
    } catch (cause) {
      setFinishError(errorMessage(cause))
      pending.current = false
      setFinishing(false)
    }
  }

  const latest = useRef({ sequence, ...playback })
  useEffect(() => {
    latest.current = { sequence, ...playback }
  }, [sequence, playback])
  useEffect(() => {
    const save = () => {
      try {
        sessionStorage.setItem(key, JSON.stringify(latest.current))
      } catch {
        /* Server still saves every possession. */
      }
    }
    // Snapshot on exit, including client-side navigation.
    window.addEventListener('pagehide', save)
    return () => {
      save()
      window.removeEventListener('pagehide', save)
    }
  }, [key])
  useEffect(() => {
    if (paused || done || error) return
    let last = performance.now(),
      frame = 0
    const draw = (now: number) => {
      if (document.hidden) last = now
      if (now - last >= 1000 / 35) {
        const delta = (Math.min(now - last, 150) / 1000) * speed
        last = now
        setPlayback((prev) => ({
          ...prev,
          seconds: Math.min(duration, prev.seconds + delta),
        }))
      }
      frame = requestAnimationFrame(draw)
    }
    frame = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frame)
  }, [duration, speed, paused, done, error, sequence])

  useEffect(() => {
    if (!done || paused || error) return
    const controller = new AbortController()
    let timer = 0
    const next = async () => {
      const signal = controller.signal
      try {
        const game = local
          ? { live: local(false), result: null }
          : canManage
            ? await api<GameDetail['game']>(path + '/advance', {
                method: 'POST',
                body: { sequence },
                signal,
              })
            : (await api<GameDetail>(path, { signal })).game
        if (signal.aborted) return
        if (game.result || (local && !game.live)) {
          onFinal()
          return
        }
        if (!game.live)
          throw new Error('Game unavailable. Return to the schedule.')
        if (game.live.play.sequence === sequence) {
          timer = window.setTimeout(() => void next(), 3000)
          return
        }
        setLive(game.live)
        setPlayback((prev) => ({ ...prev, seconds: 0 }))
      } catch (cause) {
        if (!signal.aborted) setError(errorMessage(cause))
      }
    }
    void next()
    return () => {
      controller.abort()
      window.clearTimeout(timer)
    }
  }, [local, canManage, path, sequence, done, error, paused, onFinal])

  return {
    live,
    seconds,
    speed,
    paused,
    done,
    error,
    confirming,
    finishing,
    finishError,
    finishGame,
    askFinish: () => {
      setFinishError('')
      setConfirming(true)
    },
    cancelFinish: () => setConfirming(false),
    retry: () => setError(''),
    toggle: () => setPlayback((prev) => ({ ...prev, paused: !prev.paused })),
    changeSpeed: (speed: number) => setPlayback((prev) => ({ ...prev, speed })),
  }
}

function Court({
  live,
  seconds,
  uniforms,
}: {
  live: LiveGame
  seconds: number
  uniforms: Props['uniforms']
}) {
  const [floor] = useState(arena)
  const canvas = useRef<HTMLCanvasElement>(null)
  const [selected, select] = useState<string>()
  const frame = useMemo(() => scene(live, seconds), [live, seconds])
  const focus = live.box.home.players
    .concat(live.box.away.players)
    .find((p) => p.playerId === selected)
  const portrait = useMemo(
    () => focus && { name: focus.name, ...focus.avatar },
    [focus],
  )
  const p = live.play
  const { end, finish } = timing(p)
  const shooter = live.box[p.side].players[p.shooter]
  const points = focus === shooter ? scoreboard(p, seconds).points : 0
  const board = Number(
    seconds >= end &&
      !!p.rebound &&
      live.box[p.rebound.side].players[p.rebound.player] === focus,
  )
  const assist = Number(
    seconds >= finish &&
      p.assist &&
      live.box[p.side].players[p.passer] === focus,
  )
  useEffect(() => {
    const ctx = canvas.current?.getContext('2d')
    if (ctx) paint(ctx, floor, frame, seconds, live, uniforms, selected)
  }, [floor, frame, seconds, live, uniforms, selected])
  return (
    <div
      className='tv-court'
      role='group'
      aria-label='Interactive basketball court'
    >
      <canvas ref={canvas} width={WIDTH} height={HEIGHT} aria-hidden='true' />
      {frame.players.map((o) => {
        const player = live.box[o.side].players[o.index]
        return (
          <button
            key={player.playerId}
            type='button'
            className='tv-sprite'
            title={player.name}
            aria-label={player.name + ', ' + live.box[o.side].name}
            aria-pressed={selected === player.playerId}
            style={{
              left: (o.x / WIDTH) * 100 + '%',
              top: ((o.y - 12 - o.jump) / HEIGHT) * 100 + '%',
              zIndex: Math.round(o.y),
            }}
            onClick={() =>
              select(selected === player.playerId ? undefined : player.playerId)
            }
          />
        )
      })}
      {focus && (
        <div className='tv-player'>
          <Bio player={focus} styleName='go-box-player'>
            {portrait && (
              <IllustratedAvatar
                player={portrait}
                jersey={
                  live.box.home.players.includes(focus)
                    ? uniforms.home
                    : uniforms.away
                }
              />
            )}
            <span>
              <b>{focus.name}</b> {focus.position} · {focus.points + points} PTS
              · {focus.rebounds + board} REB · {focus.assists + assist} AST
            </span>{' '}
          </Bio>
          <button
            onClick={() => select(undefined)}
            aria-label={'Close player details for ' + focus.name}
          >
            ✕
          </button>
        </div>
      )}
    </div>
  )
}

export function Broadcast(props: Props) {
  const {
    live,
    seconds,
    speed,
    paused,
    done,
    error,
    retry,
    confirming,
    finishing,
    finishError,
    finishGame,
    askFinish,
    cancelFinish,
    toggle,
    changeSpeed,
  } = useBroadcast(props)
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (confirming) dialog.current?.showModal()
    else dialog.current?.close()
  }, [confirming])
  const { box, play: p } = live
  const { clock, shot, points } = scoreboard(p, seconds)
  const cues = useMemo(
    () =>
      [p, ...live.recent].flatMap((play) =>
        commentary(box, play)
          .reverse()
          .map((cue) => ({ ...cue, current: play === p })),
      ),
    [p, live, box],
  )
  const events = cues
    .filter((row) => !row.current || row.at <= seconds)
    .slice(0, 12)
  const possession =
    seconds >= timing(p).end ? (p.rebound?.side ?? opposite(p.side)) : p.side
  const team = (side: Side) => (
    <div className={'tv-team tv-' + side}>
      {props.badges?.[side] ?? <Club name={box[side].name} />}
      <div>
        <small>
          {side.toUpperCase()}{' '}
          {possession === side ? (side === 'home' ? '◀' : '▶') : ''}
        </small>
        <strong>{box[side].name}</strong>
      </div>
      <b aria-label={side + ' score'}>
        {box[side].score + (p.side === side ? points : 0)}
      </b>
    </div>
  )
  return (
    <section
      className='tv'
      aria-label='Live game'
      style={
        {
          '--home-kit': props.uniforms.home,
          '--away-kit': props.uniforms.away,
        } as CSSProperties
      }
    >
      <header className='tv-heading'>
        {props.onBack ? (
          <button className='go-text-button' onClick={props.onBack}>
            ← {props.backLabel}
          </button>
        ) : (
          <Link to={props.backTo}>← {props.backLabel}</Link>
        )}
        <span>{props.caption}</span>
      </header>
      <div className='tv-frame'>
        <header className='tv-title'>
          <h1>
            GAMEOVER <span>Sports Network</span>
          </h1>
          <strong>
            {error
              ? 'OFFLINE'
              : paused
                ? 'Ⅱ PAUSED'
                : done && !props.canManage
                  ? 'WAITING'
                  : '● LIVE'}
          </strong>
        </header>
        <div className='tv-controls'>
          <button
            type='button'
            onClick={toggle}
            aria-label={paused ? 'Play' : 'Pause'}
          >
            {paused ? '▶ Play' : 'Ⅱ Pause'}
          </button>
          <div role='group' aria-label='Simulation speed'>
            {[1, 2, 4].map((n) => (
              <button
                key={n}
                type='button'
                aria-pressed={speed === n}
                onClick={() => changeSpeed(n)}
              >
                {n}×
              </button>
            ))}
          </div>
          {props.canManage && (
            <button type='button' className='tv-finish' onClick={askFinish}>
              Simulate to end
            </button>
          )}
          <span>
            {props.canManage
              ? 'Select a player for stats'
              : 'Watching the league owner’s game'}
          </span>
        </div>
        {props.canManage && (
          <dialog
            className='tv-confirm'
            ref={dialog}
            aria-labelledby='tv-finish-title'
            aria-describedby='tv-finish-detail'
            onCancel={(event) => {
              event.preventDefault()
              if (!finishing) cancelFinish()
            }}
          >
            <h2 id='tv-finish-title'>Simulate the rest of this game?</h2>
            <p id='tv-finish-detail'>
              Keep the current score and player stats, play out the remaining
              time and save the final result. You can’t undo this.
            </p>
            {finishError && <p role='alert'>{finishError}</p>}
            <div>
              <button type='button' disabled={finishing} onClick={cancelFinish}>
                Cancel
              </button>
              <button
                type='button'
                disabled={finishing}
                onClick={() => void finishGame()}
              >
                {finishing
                  ? 'Simulating…'
                  : finishError
                    ? 'Retry'
                    : 'Finish game'}
              </button>
            </div>
          </dialog>
        )}
        <div className='tv-scoreboard' aria-label='Scoreboard' role='group'>
          {team('home')}
          <div className='tv-time'>
            <div>
              <small>{periodName(p.period)}</small>
              <b aria-label='Game clock'>{timeText(clock)}</b>
            </div>
            <div>
              <small>SHOT</small>
              <b aria-label='Shot clock'>
                {shot === null ? '–' : String(shot).padStart(2, '0')}
              </b>
            </div>
          </div>
          {team('away')}
        </div>
        <Court live={live} seconds={seconds} uniforms={props.uniforms} />
        <section className='tv-feed' aria-label='Live play-by-play'>
          <h2>
            Play-by-play <small>Possession {p.sequence}</small>
          </h2>
          {error && (
            <div role='alert'>
              {error} <button onClick={retry}>Retry</button>
            </div>
          )}
          {done && !props.canManage && (
            <p>Waiting for the league owner to advance the game.</p>
          )}
          <ol>
            {events.map((row, i) => (
              <li key={row.key}>
                <time>{row.clock}</time>
                <b className={'tv-' + row.side}>{row.tag}</b>
                <span aria-live={i === 0 ? 'polite' : undefined}>
                  {row.text}
                </span>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </section>
  )
}
