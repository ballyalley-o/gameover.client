import { Bio } from '../../features/leagues/identity'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api, errorMessage } from '../../api/client'
import { useQuery } from '../../api/use-query'
import type { GameDetail, Side } from '../../api/season-types'
import { Broadcast } from '../broadcast/broadcast'
import { BoxScore } from '../../page/league/game-result'
import { Loading, Notice } from '../leagues/ui'
import IllustratedAvatar from '../leagues/illustrated-avatar'
import { Badge } from './badges'
import { colors, kits } from './kits'
import './exhibition.css'

interface Team {
  id: string
  code: string
  name: string
  year: number
  champion: boolean
  series: string
  overall: number
  roster: {
    id: string
    name: string
    overall: number
    position: string
    injured: boolean
  }[]
}
interface Selection {
  id: string
  starters: number[]
}
interface Settings {
  home: Selection
  away: Selection
  era: string
  minutes: number
  shotClock: number
  playoffs: boolean
  neutral: boolean
  heal: boolean
}
interface Catalog {
  teams: Team[]
  recent: { id: string; finished: boolean; config: Settings }[]
}
type Match = Pick<GameDetail['game'], 'id' | 'live' | 'result'> & {
  config: Settings
}
const pick = (id: string) => ({ id, starters: [0, 1, 2, 3, 4] })
const defaults: Settings = {
  home: pick('CHI-1996'),
  away: pick('LAL-1987'),
  era: '1990s',
  minutes: 6,
  shotClock: 24,
  neutral: true,
  playoffs: true,
  heal: true,
}
const positions = ['PG', 'SG', 'SF', 'PF', 'C']
const short = (id: string) => id.replace('-', ' ’').replace(/’19/, '’')

function randomSelection(teams: Team[], current: string) {
  const pool = teams.filter((t) => t.id !== current)
  return pick(pool[Math.floor(Math.random() * pool.length)].id)
}

function SidePanel({
  side,
  teams,
  selection,
  rival,
  heal,
  jersey,
  change,
}: {
  side: Side
  teams: Team[]
  selection: Selection
  rival: string
  heal: boolean
  jersey: string
  change: (s: Selection) => void
}) {
  const team = teams.find((t) => t.id === selection.id)!
  const label = side === 'home' ? 'Home' : 'Away'
  const [editing, setEditing] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const available = teams.filter((t) => t.id !== rival)
  const clubs = Array.from(
    new Map(available.map((t) => [t.code, t.name])),
  ).sort((a, b) => a[1].localeCompare(b[1]))
  const years = available.filter((t) => t.code === team.code)
  const starters = selection.starters
  const order = [
    ...starters,
    ...team.roster.map((_, i) => i).filter((i) => !starters.includes(i)),
  ]
  const rating = Math.round(
    starters.reduce((sum, i) => sum + team.roster[i].overall, 0) / 5,
  )
  function replace(slot: number, index: number) {
    const next = [...starters]
    const current = next.indexOf(index)
    if (current >= 0) next[current] = next[slot]
    next[slot] = index
    change({ ...selection, starters: next })
  }
  return (
    <section
      className='ex-panel'
      aria-label={label + ' team'}
      style={
        {
          '--club': colors[team.code][0],
          '--accent': colors[team.code][1],
        } as CSSProperties
      }
    >
      <div className='ex-ribbon'>
        <h2>{label} team</h2>
        <button
          type='button'
          onClick={() => change(randomSelection(available, team.id))}
          aria-label={'Random ' + side + ' team'}
        >
          ⚄ Random
        </button>
      </div>
      <div className='ex-picks'>
        <select
          aria-label={label + ' team'}
          value={team.code}
          onChange={(e) => {
            const options = available.filter((t) => t.code === e.target.value)
            change(
              pick(
                (options.find((t) => t.year === team.year) ?? options.at(-1)!)
                  .id,
              ),
            )
          }}
        >
          {clubs.map(([code, name]) => (
            <option key={code} value={code}>
              {name}
            </option>
          ))}
        </select>
        <select
          aria-label={label + ' Finals year'}
          value={team.id}
          onChange={(e) => change(pick(e.target.value))}
        >
          {years.map((t) => (
            <option key={t.id} value={t.id}>
              {t.year}
            </option>
          ))}
        </select>
      </div>
      <div className='ex-team'>
        <Badge id={team.id} />
        <div>
          <strong>
            {team.code} <em>’{String(team.year).slice(-2)}</em>
          </strong>
          <div className='ex-rating'>
            {rating} <small>OVR</small>
          </div>
          <p>
            {team.champion ? 'Champions' : 'Finalists'} · {team.series}
          </p>
        </div>
      </div>
      <div className='ex-roster-toggle'>
        <button
          type='button'
          aria-expanded={expanded}
          aria-controls={side + '-roster'}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? '− Hide roster' : '+ View roster & edit lineup'}
          {!heal && <span>1 out</span>}
        </button>
      </div>
      <div
        id={side + '-roster'}
        className={expanded ? 'ex-roster' : 'ex-roster ex-folded'}
      >
        <div className='ex-sub'>
          <h3>Starting five</h3>
          <button
            type='button'
            aria-expanded={editing}
            onClick={() => setEditing(!editing)}
          >
            {editing ? 'Done' : 'Edit lineup'}
          </button>
        </div>
        {order.map((index, slot) => {
          const p = team.roster[index]
          const out = !heal && p.injured
          return (
            <div key={p.id}>
              {slot === 5 && <h3 className='ex-bench'>Bench</h3>}
              <div className={'ex-player' + (out ? ' ex-out' : '')}>
                <Bio player={p} team={team.name}>
                  <IllustratedAvatar
                    player={{ name: p.name, playerId: p.id }}
                    compact
                    jersey={jersey}
                  />
                </Bio>
                <small>{positions[slot] ?? p.position}</small>
                {editing && slot < 5 ? (
                  <select
                    aria-label={label + ' ' + positions[slot]}
                    value={index}
                    onChange={(e) => replace(slot, Number(e.target.value))}
                  >
                    {team.roster.map((r, i) => (
                      <option
                        key={r.id}
                        value={i}
                        disabled={r.injured && !heal}
                      >
                        {r.name} · {r.position}
                      </option>
                    ))}
                  </select>
                ) : (
                  <Bio player={p} team={team.name} />
                )}
                <b>{out ? 'OUT' : p.overall}</b>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}

function useStart() {
  const navigate = useNavigate()
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const lock = useRef(false)
  async function start(config: Settings, instant: boolean) {
    if (lock.current) return
    lock.current = true
    setPending(true)
    setError('')
    try {
      const match = await api<Match>('/exhibition', {
        method: 'POST',
        body: { config, instant },
      })
      navigate('/exhibition/' + match.id)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      lock.current = false
      setPending(false)
    }
  }
  return { error, pending, start }
}

function Setup({ catalog }: { catalog: Catalog }) {
  const { teams, recent } = catalog
  const [config, set] = useState<Settings>(() => recent[0]?.config ?? defaults)
  const { error, pending, start } = useStart()
  const jersey = kits(config.home.id, config.away.id)
  const [details, expand] = useState(false)
  const sidePanel = (side: Side) => (
    <SidePanel
      side={side}
      selection={config[side]}
      teams={teams}
      rival={config[side === 'home' ? 'away' : 'home'].id}
      heal={config.heal}
      jersey={jersey[side]}
      change={(s) => set({ ...config, [side]: s })}
    />
  )
  function toggle(key: 'heal' | 'neutral' | 'playoffs') {
    const next = { ...config, [key]: !config[key] }
    if (key === 'heal' && !next.heal) {
      for (const side of ['home', 'away'] as const) {
        const team = teams.find((t) => t.id === next[side].id)!
        const starters = [...next[side].starters]
        const slot = starters.findIndex((i) => team.roster[i].injured)
        if (slot !== -1)
          starters[slot] = team.roster.findIndex(
            (p, i) => !p.injured && !starters.includes(i),
          )
        next[side] = { ...next[side], starters }
      }
    }
    set(next)
  }
  const rival = teams.find(
    (t) =>
      t.year === Number(config.home.id.split('-')[1]) &&
      t.id !== config.home.id,
  )!
  return (
    <>
      <div className='ex-title'>
        <i />
        <h1>Exhibition Game</h1>
        <i />
      </div>
      <Link className="go-link-button" to="/classic/quick">Draft & trade Classic teams →</Link>
      <div className='ex-layout'>
        {sidePanel('home')}
        {sidePanel('away')}
        <aside className='ex-tools'>
          <section className='ex-panel ex-rules'>
            <div className='ex-ribbon'>
              <h2>Game settings</h2>
            </div>
            <div className='ex-settings'>
              <label>
                Playing style
                <select
                  value={config.era}
                  onChange={(e) => set({ ...config, era: e.target.value })}
                >
                  <option value='1980s'>1980s · Fast breaks</option>
                  <option value='1990s'>1990s · Half court</option>
                  <option value='Modern'>Modern · More threes</option>
                </select>
              </label>
              <fieldset>
                <legend>Quarter length · min</legend>
                <div className='ex-length'>
                  {[3, 6, 9, 12].map((n) => (
                    <button
                      key={n}
                      type='button'
                      aria-pressed={config.minutes === n}
                      onClick={() => set({ ...config, minutes: n })}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </fieldset>
              {(
                [
                  ['neutral', 'Neutral court'],
                  ['playoffs', 'Playoff intensity'],
                  ['heal', 'Heal injuries'],
                ] as const
              ).map(([key, text]) => (
                <label key={key} className='ex-check'>
                  <input
                    type='checkbox'
                    checked={config[key]}
                    onChange={() => toggle(key)}
                  />
                  {text}
                </label>
              ))}
              <button
                type='button'
                aria-expanded={details}
                className='ex-custom'
                onClick={() => expand(!details)}
              >
                {details ? '− Hide options' : '+ Customize'}
              </button>
              {details && (
                <div className='ex-extra'>
                  <label>
                    Shot clock
                    <select
                      value={config.shotClock}
                      onChange={(e) =>
                        set({ ...config, shotClock: Number(e.target.value) })
                      }
                    >
                      {[18, 24, 30].map((n) => (
                        <option key={n} value={n}>
                          {n} seconds
                        </option>
                      ))}
                    </select>
                  </label>
                  <p>
                    Neutral court removes home advantage. Playoff intensity
                    tightens the rotation and boosts defense. Healing makes one
                    injured reserve per side available.
                  </p>
                </div>
              )}
              <div className='ex-actions'>
                <button
                  className='ex-primary'
                  type='button'
                  disabled={pending}
                  onClick={() => void start(config, false)}
                >
                  ▶ Watch live
                </button>
                <button
                  type='button'
                  disabled={pending}
                  onClick={() => void start(config, true)}
                >
                  Simulate game
                </button>
              </div>
              {error && <Notice error>{error}</Notice>}
            </div>
          </section>
          <div className='ex-match'>
            <b>
              {short(config.home.id)} <em>VS</em> {short(config.away.id)}
            </b>
            <button
              onClick={() =>
                set({ ...config, home: config.away, away: config.home })
              }
            >
              ⇄ Swap sides
            </button>
            <button onClick={() => set({ ...config, away: pick(rival.id) })}>
              Match {rival.year} finalists
            </button>
            <button onClick={() => set(defaults)}>Reset setup</button>
          </div>
          {!!recent.length && (
            <section className='ex-history'>
              <h2>Recent games</h2>
              {recent.map((g) => (
                <Link key={g.id} to={'/exhibition/' + g.id}>
                  {short(g.config.home.id)} vs {short(g.config.away.id)}{' '}
                  <b>{g.finished ? 'Result' : 'Resume'} →</b>
                </Link>
              ))}
            </section>
          )}
        </aside>
      </div>
      <p className='ex-note'>
        Choose a franchise and its Finals year. Teams and series scores follow{' '}
        <a
          href='https://www.nba.com/news/history-nba-champions'
          target='_blank'
          rel='noreferrer'
        >
          NBA Finals history
        </a>{' '}
        from 1980–99. Players, injuries and ratings are fictional. Exhibitions
        don’t affect your league.
      </p>
    </>
  )
}

function Game({ match, reload }: { match: Match; reload: () => void }) {
  const { config, id, result, live } = match
  const { start, pending, error } = useStart()
  const uniforms = kits(config.home.id, config.away.id)
  const badges = {
    home: <Badge id={config.home.id} />,
    away: <Badge id={config.away.id} />,
  }
  const caption =
    config.era +
    ' · ' +
    config.minutes +
    ' min quarters · ' +
    config.shotClock +
    's clock'
  if (live)
    return (
      <Broadcast
        key={id}
        initial={live}
        path={'/exhibition/' + id}
        gameId={id}
        uniforms={uniforms}
        badges={badges}
        backTo='/exhibition'
        backLabel='Exhibition'
        caption={caption}
        canManage
        onFinal={reload}
      />
    )
  if (!result) return <Notice error>Game unavailable.</Notice>
  return (
    <div className='ex-result'>
      <Link to='/exhibition'>← Exhibition setup</Link>
      <section className='ex-panel' aria-label='Final score'>
        <div className='ex-ribbon'>
          <h1>
            Final score{result.overtime ? ' · ' + result.overtime + ' OT' : ''}
          </h1>
          <small>{caption}</small>
        </div>
        <div className='ex-final'>
          {(['home', 'away'] as const).map((side) => (
            <div key={side}>
              {badges[side]}
              <strong>{result[side].name}</strong>
              <b>{result[side].score}</b>
            </div>
          ))}
        </div>
        <div className='ex-actions'>
          <button
            className='ex-primary'
            disabled={pending}
            onClick={() => void start(config, false)}
          >
            ▶ Watch rematch
          </button>
          <button disabled={pending} onClick={() => void start(config, true)}>
            Simulate rematch
          </button>
        </div>
        {error && <Notice error>{error}</Notice>}
      </section>
      <BoxScore team={result.home} jersey={uniforms.home} />
      <BoxScore team={result.away} jersey={uniforms.away} />
    </div>
  )
}

export default function ExhibitionPage() {
  const { gameId } = useParams()
  const page = useRef<HTMLDivElement>(null)
  const query = useQuery<Catalog | Match>(
    gameId ? '/exhibition/' + gameId : '/exhibition',
  )
  useEffect(() => {
    if (!query.loading) {
      page.current?.focus({ preventScroll: true })
      window.scrollTo(0, 0)
    }
  }, [gameId, query.loading])
  return (
    <div ref={page} tabIndex={-1} className='ex-page'>
      {query.loading ? (
        <Loading>Loading exhibition…</Loading>
      ) : query.error || !query.data ? (
        <>
          <Notice error>{query.error || 'Exhibition unavailable.'}</Notice>
          <button onClick={query.reload}>Retry</button>
        </>
      ) : 'teams' in query.data ? (
        <Setup catalog={query.data} />
      ) : (
        <Game key={gameId} match={query.data} reload={query.reload} />
      )}
    </div>
  )
}
