import { useEffect, useState, useMemo } from 'react'
import { api, leaguePath, errorMessage } from '../api/client'
import { useNavigate } from 'react-router-dom'
import type { League, LeagueTeam } from '../api/types'
import { Broadcast } from './broadcast/broadcast'
import { BoxScore } from '../page/league/game-result'
import { colors } from './exhibition/kits'
import {
  tipOff,
  finishPossession,
  simulateRemaining,
  type LiveGame,
} from './broadcast/local-engine'
import { Link } from 'react-router-dom'
import { Club, Bio } from './leagues/identity'
type P = {
  id: string
  name: string
  year: number
  club: string
  overall: number
}
type Team = { name: string; players: P[]; wins: number; diff: number }
type Game = { a: number; b: number; label: string }
type Save = {
  live?: { game: LiveGame; seed: number }
  result?: LiveGame['box']
  destinations?: string[]
  teams: Team[]
  season: number
  mode: string
  queue: Game[]
  log: string[]
  finalists: number[]
  draft: number[]
  years: number[]
}
const key = 'gameover.classic.v1'
const archiveYears = Array.from({ length: 46 }, (_, i) => 2022 - i)
const modes = [
  'Single season',
  'Multiple seasons',
  'Playoffs only',
  'Quick game',
]
const mean = (t: Team) =>
  t.players.reduce((s, p) => s + p.overall, 0) / (t.players.length || 1)
const order = (teams: Team[]) =>
  teams
    .map((_, i) => i)
    .sort(
      (a, b) => teams[b].wins - teams[a].wins || teams[b].diff - teams[a].diff,
    )
function schedule(mode: string): Game[] {
  if (mode === modes[3]) return [{ a: 0, b: 1, label: 'Quick game' }]
  if (mode === modes[2]) return semis([0, 1, 2, 3])
  return [
    [0, 1],
    [2, 3],
    [0, 2],
    [1, 3],
    [0, 3],
    [1, 2],
    [1, 0],
    [3, 2],
    [2, 0],
    [3, 1],
    [3, 0],
    [2, 1],
  ]
    .map(([a, b]) => ({ a, b, label: 'Regular season' }))
    .toSpliced(6, 0, { a: -1, b: -2, label: 'All-Star game' })
}
function semis([a, b, c, d]: number[]) {
  return [
    { a, b: d, label: 'Semifinal' },
    { a: b, b: c, label: 'Semifinal' },
  ]
}
function stars(teams: Team[]) {
  const pool = teams
    .flatMap((t) => t.players)
    .sort((a, b) => b.overall - a.overall)
    .slice(0, 16)
  return ['Gold', 'Silver'].map((name, i) => ({
    name,
    players: pool.filter((_, j) => [0, 1, 1, 0][j % 4] === i),
    wins: 0,
    diff: 0,
  }))
}
function lineup(t: Team, minutes: number) {
  const bench = t.players.length - 5
  const remaining = minutes * 5
  return {
    id: t.name,
    name: t.name,
    players: t.players.map((p) => ({ ...p, playerId: p.id })),
    lineup: t.players.map((p, i) => ({
      playerId: p.id,
      position: ['PG', 'SG', 'SF', 'PF', 'C'][i] ?? 'BENCH',
      minutes:
        i < 5
          ? minutes * 3
          : Math.floor(remaining / bench) + Number(i - 5 < remaining % bench),
    })),
  }
}
function uniforms(box: LiveGame['box']) {
  const home = colors[box.home.name]?.[0] ?? '#204d97'
  const away = colors[box.away.name]?.[0] ?? '#bd263d'
  return { home, away: home === away ? '#b63d21' : away }
}
function record(s: Save, box: LiveGame['box']) {
  delete s.live
  s.result = box
  const { a, b, label } = s.queue.shift()!
  const [home, away] = a < 0 ? stars(s.teams) : [s.teams[a], s.teams[b]]
  const x = box.home.score,
    y = box.away.score
  const winner = x > y ? a : b
  s.log.unshift(
    'S' +
      s.season +
      ' · ' +
      label +
      ' · ' +
      home.name +
      ' ' +
      x +
      ' – ' +
      y +
      ' ' +
      away.name,
  )
  if (label === 'Regular season') {
    s.teams[winner].wins++
    home.diff += x - y
    away.diff += y - x
    if (!s.queue.length) s.queue = semis(order(s.teams))
  } else if (label === 'Semifinal') {
    s.finalists.push(winner)
    if (s.finalists.length === 2)
      s.queue.push({ a: s.finalists[0], b: s.finalists[1], label: 'Final' })
  } else if (label === 'Final')
    s.log.unshift('Season ' + s.season + ' champions · ' + s.teams[winner].name)
}
function read(storage: string) {
  try {
    return JSON.parse(localStorage.getItem(storage) ?? 'null') as Save | null
  } catch {
    return null
  }
}
export default function Classic({
  variant,
  online,
}: {
  variant: string
  online?: { league: League; teams: LeagueTeam[] }
}) {
  const navigate = useNavigate()
  const storage =
    variant === 'classic' ? key : key + '.' + (online?.league.id ?? variant)
  const preset: Record<string, string> = {
    quick: modes[3],
    single: modes[0],
    multi: modes[1],
    playoffs: modes[2],
  }
  const size = online?.league.rosterSize ?? 8
  const [page, tab] = useState('Overview')
  const [quarter, setQuarter] = useState(6)
  const [watch, setWatch] = useState(false)
  const [busy, setBusy] = useState(false)
  const [extra, add] = useState<P[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(key + '.extra') ?? '[]')
    } catch {
      return []
    }
  })
  const years = [
    ...new Set([...archiveYears, ...extra.map((p) => p.year)]),
  ].sort((a, b) => b - a)
  const [limit, expand] = useState(40)
  async function importRoster(file: File) {
    try {
      const input = JSON.parse(await file.text())
      if (!Array.isArray(input) || !input.length || input.length > 5000)
        throw Error()
      const imported: P[] = input.map(({ id, name, year, club, overall }) => {
        if (
          typeof id !== 'string' ||
          !id.trim() ||
          typeof name !== 'string' ||
          !name.trim() ||
          !Number.isInteger(year) ||
          year < 1900 ||
          year > 2200 ||
          typeof club !== 'string' ||
          !/^([A-Z0-9]){2,5}$/.test(club) ||
          !Number.isInteger(overall) ||
          overall < 1 ||
          overall > 99
        )
          throw Error()
        return { id, name, year, club, overall }
      })
      const merged = [
        ...new Map(
          [...extra, ...imported].map((p) => [
            JSON.stringify([p.id, p.year, p.club]),
            p,
          ]),
        ).values(),
      ]
      localStorage.setItem(key + '.extra', JSON.stringify(merged))
      add(merged)
      choose([...new Set(imported.map((p) => p.year))])
      say('')
    } catch {
      say(
        'Could not save this roster. Check the JSON format and available browser storage.',
      )
    }
  }
  const [save, setSave] = useState(() => {
      const old = read(storage)
      return online &&
        old?.destinations?.join() !== online.teams.map((t) => t.id).join()
        ? null
        : old
    }),
    [pool, load] = useState<P[]>([]),
    [error, say] = useState('')
  const [selected, choose] = useState(save?.years ?? [1996]),
    [mode, setMode] = useState(preset[variant] ?? save?.mode ?? modes[0]),
    [clubs, setClubs] = useState(() =>
      online
        ? online.teams.map(
            (t, i) =>
              [
                'CHI',
                'LAL',
                'BOS',
                'HOU',
                'NYK',
                'UTA',
                'DET',
                'ORL',
                'PHX',
                'POR',
                'SEA',
                'SAS',
                'PHI',
                'ATL',
                'CLE',
                'DAL',
                'DEN',
                'GSW',
                'IND',
                'LAC',
                'MIA',
                'MIL',
                'MIN',
                'SAC',
                'TOR',
                'VAN',
                'NJN',
                'CHH',
                'WSB',
                'MEM',
              ][i] ?? t.key,
          )
        : ['CHI', 'LAL', 'BOS', 'HOU'],
    )
  const [setup, configure] = useState(!save),
    [search, filter] = useState(''),
    [release, setRelease] = useState(''),
    [offer, select] = useState(''),
    [target, setTarget] = useState(0)
  useEffect(() => {
    fetch('/history.json')
      .then((r) => r.json())
      .then((rows) =>
        load(
          rows.map(
            ([id, name, year, club, overall]: [
              string,
              string,
              number,
              string,
              number,
            ]) => ({ id, name, year, club, overall }),
          ),
        ),
      )
      .catch(() => say('Roster archive unavailable. Reload to retry.'))
  }, [])
  function commit(s: Save) {
    if (!s.draft.length && page === 'Draft') tab('Overview')
    setSave(s)
    select('')
    setRelease('')
    say('')
    try {
      localStorage.setItem(storage, JSON.stringify(s))
    } catch {
      say('Browser storage unavailable. This game lasts until you leave.')
    }
  }
  const active = setup ? selected : save!.years
  const { rows, codes, best } = useMemo(() => {
    const allowed = new Set(active)
    const rows = [
      ...new Map(
        [...pool, ...extra]
          .filter((p) => allowed.has(p.year))
          .map((p) => [JSON.stringify([p.id, p.year, p.club]), p]),
      ).values(),
    ].sort((a, b) => b.overall - a.overall)
    const codes = [...new Set(rows.map((p) => p.club))].sort()
    const best = [
      ...new Map(
        rows
          .slice()
          .reverse()
          .map((p) => [p.id, p]),
      ).values(),
    ].reverse()
    return { rows, codes, best }
  }, [active, pool, extra])
  const count = online?.teams.length ?? (mode === modes[3] ? 2 : 4)
  const invalidClubs =
    new Set(clubs.slice(0, count)).size !== count ||
    clubs.slice(0, count).some((c) => !codes.includes(c))
  function start(kind: string) {
    const teams: Team[] = (
      online && kind !== 'classic' ? online.teams.map((t) => t.key) : clubs
    )
      .slice(0, count)
      .map((name) => ({ name, players: [], wins: 0, diff: 0 }))
    const draft = Array.from({ length: size }, (_, i) =>
      teams.map((_, j) => (i % 2 ? count - j - 1 : j)),
    ).flat()
    if (kind === 'classic') {
      const used = new Set<string>()
      for (const t of teams)
        for (const p of rows)
          if (p.club === t.name && !used.has(p.id) && t.players.length < size) {
            used.add(p.id)
            t.players.push(p)
          }
      if (teams.some((t) => t.players.length < size)) {
        say('Choose teams with enough different players each.')
        return
      }
    } else if (kind === 'balanced') {
      const shuffled = best
        .map((p) => ({ p, n: Math.random() }))
        .sort((a, b) => a.n - b.n)
        .slice(0, count * size)
        .map((v) => v.p)
        .sort((a, b) => b.overall - a.overall)
      for (let i = 0; i < size; i++)
        teams
          .slice()
          .sort((a, b) => mean(a) - mean(b))
          .forEach((t, j) => t.players.push(shuffled[i * count + j]))
      // Improve the spread without changing roster sizes.
      for (let i = 0; i < 32; i++) {
        const sorted = teams.slice().sort((a, b) => mean(a) - mean(b)),
          low = sorted[0],
          high = sorted.at(-1)!
        const gap = (mean(high) - mean(low)) * size
        const swap = high.players
          .flatMap((a) =>
            low.players.map((b) => ({ a, b, d: a.overall - b.overall })),
          )
          .filter((v) => v.d > 0 && v.d < gap)
          .sort((a, b) => Math.abs(gap - 2 * a.d) - Math.abs(gap - 2 * b.d))[0]
        if (!swap) break
        high.players[high.players.indexOf(swap.a)] = swap.b
        low.players[low.players.indexOf(swap.b)] = swap.a
      }
    }
    if (
      save &&
      !window.confirm(
        online
          ? 'Replace this draft preview?'
          : 'Replace the saved game for this mode?',
      )
    )
      return
    commit({
      teams,
      destinations: online?.teams.map((t) => t.id),
      mode,
      years: selected,
      queue: online ? [] : schedule(mode),
      draft: kind === 'draft' ? draft : [],
      season: 1,
      log: [],
      finalists: [],
    })
    tab(kind === 'draft' ? 'Draft' : 'Overview')
    configure(false)
    setTarget(0)
    filter('')
  }
  const s = save
  const taken = new Set(s?.teams.flatMap((t) => t.players.map((p) => p.id)))
  const matches = watch
    ? []
    : rows.filter(
        (p) =>
          !taken.has(p.id) &&
          [p.name, p.club, p.year]
            .join(' ')
            .toLowerCase()
            .includes(search.trim().toLowerCase()),
      )
  const next = s?.queue[0]
  const drafting = !!s?.draft.length
  const index = s?.draft[0] ?? target
  const show = (p: P) => (
    <Bio player={p}>
      {p.name} · {p.year} {p.club} · {p.overall}
    </Bio>
  )
  function play(fast: boolean) {
    if (!s || !next || drafting || online) return
    const copy = structuredClone(s)
    if (!copy.live) {
      const [home, away] =
        next.a < 0
          ? stars(copy.teams)
          : [copy.teams[next.a], copy.teams[next.b]]
      const seed = crypto.getRandomValues(new Uint32Array(1))[0]
      const year = Math.max(...copy.years)
      copy.live = {
        seed,
        game: tipOff(lineup(home, quarter), lineup(away, quarter), seed, {
          minutes: quarter,
          neutral: next.a < 0,
          shotClock: 24,
          era: year < 1990 ? '1980s' : year < 2000 ? '1990s' : 'Modern',
        }),
      }
    }
    if (fast) {
      record(copy, simulateRemaining(copy.live.game, copy.live.seed))
      tab('Box score')
    } else setWatch(true)
    commit(copy)
  }
  async function publish() {
    if (
      !online ||
      !s ||
      busy ||
      drafting ||
      !window.confirm(
        'Start the online league with these rosters? This closes invitations and locks the draft.',
      )
    )
      return
    setBusy(true)
    try {
      const id = online.league.id
      await api(leaguePath(id, '/draft'), {
        method: 'POST',
        body: {
          startNow: true,
          classic: s.teams.map((t, i) => ({
            teamId: online.teams[i].id,
            players: t.players,
          })),
        },
      })
      navigate('/leagues/' + id + '/roster', { replace: true })
    } catch (e) {
      say(errorMessage(e))
      setBusy(false)
    }
  }
  if (watch && s?.live)
    return (
      <main className='go-main classic'>
        {error && <p role='alert'>{error}</p>}
        <Broadcast
          initial={s.live.game}
          path=''
          gameId={'classic-' + s.live.seed}
          backTo='/play'
          backLabel='Game overview'
          onBack={() => setWatch(false)}
          caption={next!.label}
          uniforms={uniforms(s.live.game.box)}
          canManage
          local={(finish) => {
            const copy = structuredClone(s)
            const { game, seed } = copy.live!
            const result = finish
              ? simulateRemaining(game, seed)
              : finishPossession(game, seed)
            if (result) record(copy, result)
            commit(copy)
            return result ? null : game
          }}
          onFinal={() => {
            setWatch(false)
            tab('Box score')
          }}
        />
      </main>
    )
  const panel = page === 'Overview' && drafting ? 'Draft' : page
  return (
    <div className='go-main go-stack classic'>
      {online && (
        <Link to={'/leagues/' + online.league.id}>← {online.league.name}</Link>
      )}
      <header className='go-heading'>
        <span className='go-eyebrow'>
          {online
            ? 'Online league · Local draft preview'
            : 'Classic · Saved on this browser'}
        </span>
        <h1>
          {online
            ? 'Classic draft'
            : setup
              ? (preset[variant] ?? 'Build your dream league')
              : s?.mode + ' · Season ' + s?.season}
        </h1>
      </header>
      {error && <p role='alert'>{error}</p>}
      {setup || !s ? (
        <section className='go-panel go-stack go-form classic-setup'>
          <h2>1 · Player pool</h2>
          <p>Choose one season, combine decades or build an all-time roster.</p>
          <div className='go-actions'>
            {[1970, 1980, 1990, 2000, 2010, 2020].map((d) => {
              const group = years.filter((y) => y >= d && y < d + 10),
                on = group.every((y) => selected.includes(y))
              return (
                <button
                  key={d}
                  className='button go-action'
                  aria-pressed={on}
                  onClick={() =>
                    choose(
                      on
                        ? selected.filter((y) => !group.includes(y))
                        : [...new Set([...selected, ...group])],
                    )
                  }
                >
                  {d}s
                </button>
              )
            })}
            <button className='go-text-button' onClick={() => choose(years)}>
              All time
            </button>
          </div>
          <details>
            <summary>Mix individual years</summary>
            <div className='go-actions'>
              {years.map((y) => (
                <label key={y}>
                  <input
                    type='checkbox'
                    checked={selected.includes(y)}
                    onChange={(e) =>
                      choose(
                        e.target.checked
                          ? [...selected, y]
                          : selected.filter((v) => v !== y),
                      )
                    }
                  />
                  {y}
                </label>
              ))}
            </div>
          </details>
          <div className='go-form-row'>
            <label>
              Single season roster
              <select
                value={selected.length === 1 ? selected[0] : ''}
                onChange={(e) => choose([Number(e.target.value)])}
              >
                <option disabled value=''>
                  Mixed · {selected.length} years
                </option>
                {years.map((y) => (
                  <option key={y}>{y}</option>
                ))}
              </select>
            </label>
            {!online && !preset[variant] && (
              <label>
                Mode
                <select value={mode} onChange={(e) => setMode(e.target.value)}>
                  {modes.map((m) => (
                    <option key={m}>{m}</option>
                  ))}
                </select>
              </label>
            )}
          </div>
          <h2>2 · Teams</h2>
          <p>
            {online
              ? 'Assign a historical club to each league team. Positions follow roster order (PG, SG, SF, PF, C).'
              : 'Pick ' + count + ' teams.'}{' '}
            Classic uses {size} players per club, keeping each player once.
            Mixed eras use peak ratings. Draft manually for every team or let
            the computer pick.
          </p>
          <div className='go-card-grid'>
            {clubs.slice(0, count).map((c, i) => (
              <label key={i}>
                <span>
                  <Club name={c} /> {online?.teams[i].name ?? 'Team ' + (i + 1)}
                </span>
                <select
                  value={codes.includes(c) ? c : ''}
                  onChange={(e) => setClubs(clubs.with(i, e.target.value))}
                >
                  <option disabled value=''>
                    Choose club
                  </option>
                  {codes.map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          <h2>3 · Roster method</h2>
          {online && (
            <p>
              Balanced teams and snake drafts use your existing league teams.
              Confirm the final rosters from Overview.
            </p>
          )}
          <fieldset
            disabled={best.length < count * size || (!online && invalidClubs)}
          >
            <div className='go-actions'>
              {['classic', 'balanced', 'draft'].map((k, i) => (
                <button
                  key={k}
                  className='button go-action'
                  disabled={k === 'classic' && invalidClubs}
                  onClick={() => start(k)}
                >
                  {
                    [
                      'Use classic rosters',
                      'Randomize balanced teams',
                      'Start snake draft',
                    ][i]
                  }
                </button>
              ))}
            </div>
          </fieldset>
          {!pool.length
            ? 'Loading rosters…'
            : !selected.length
              ? 'Choose an era.'
              : best.length < count * size
                ? 'Add more seasons to fill every roster.'
                : invalidClubs
                  ? 'Choose distinct available clubs for classic rosters.'
                  : null}
          {s && (
            <button className='go-text-button' onClick={() => configure(false)}>
              Resume saved league
            </button>
          )}
          <details>
            <summary>Import custom seasons</summary>
            <p>
              Upload a JSON array. Use a stable player ID across seasons, a 2–5
              character uppercase club code and a rating from 1 to 99. Imports
              are saved in this browser.
            </p>
            <code style={{ overflowWrap: 'anywhere' }}>
              {JSON.stringify([
                {
                  id: 'guard01',
                  name: 'Alex Lane',
                  year: 2024,
                  club: 'CHI',
                  overall: 87,
                },
              ])}
            </code>
            <input
              aria-label='Import roster'
              type='file'
              accept='.json'
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) void importRoster(file)
                e.target.value = ''
              }}
            />
          </details>
          <small>
            Season ending years 1977–2022 · Estimated ratings from minutes and
            wins above replacement. Adapted from{' '}
            <a href='https://github.com/fivethirtyeight/data/tree/master/nba-raptor'>
              FiveThirtyEight RAPTOR
            </a>{' '}
            ·{' '}
            <a href='https://creativecommons.org/licenses/by/4.0/'>CC BY 4.0</a>
          </small>
        </section>
      ) : (
        <>
          <nav className='mode-tabs' aria-label='League sections'>
            {[
              drafting ? 'Draft' : 'Overview',
              ...(!s.live ? ['Rosters & trades'] : []),
              ...(s.result ? ['Box score'] : []),
              'History',
            ].map((name) => (
              <button
                key={name}
                aria-pressed={panel === name}
                onClick={() => tab(name)}
              >
                {name}
              </button>
            ))}
            <button onClick={() => configure(true)}>New setup</button>
          </nav>
          {panel === 'Overview' && !drafting && (
            <section className='go-panel go-stack'>
              {online ? (
                <>
                  <h2>Review your draft</h2>
                  <p>
                    Use Rosters & trades to adjust players before starting.
                    Positions are assigned by roster slot. Starting the league
                    closes invitations.
                  </p>
                  <button
                    className='button go-action'
                    disabled={busy}
                    onClick={publish}
                  >
                    Confirm league draft
                  </button>
                </>
              ) : next ? (
                <>
                  <span className='go-eyebrow'>{next.label}</span>
                  <h2>
                    {next.a < 0 ? (
                      'Gold vs Silver'
                    ) : (
                      <>
                        <Club name={s.teams[next.a].name} />
                        {s.teams[next.a].name} vs{' '}
                        <Club name={s.teams[next.b].name} />
                        {s.teams[next.b].name}
                      </>
                    )}
                  </h2>
                  <div className='go-actions'>
                    {!s.live && (
                      <label className='go-round-select'>
                        Quarter length{' '}
                        <select
                          value={quarter}
                          onChange={(e) => setQuarter(Number(e.target.value))}
                        >
                          {[3, 6, 9, 12].map((n) => (
                            <option key={n} value={n}>
                              {n} min
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    <button
                      className='button go-action'
                      onClick={() => play(false)}
                    >
                      {s.live ? 'Resume live' : 'Watch live'}
                    </button>
                    <button
                      className='go-text-button'
                      onClick={() => play(true)}
                    >
                      Simulate to end
                    </button>
                  </div>
                </>
              ) : (
                <h2>{s.log[0]}</h2>
              )}
              <div className='go-table-wrap'>
                <table className='go-roster-table'>
                  <thead>
                    <tr>
                      <th>Team</th>
                      <th>OVR</th>
                      <th>Wins</th>
                      <th>Diff</th>
                    </tr>
                  </thead>
                  <tbody>
                    {order(s.teams).map((i) => (
                      <tr key={i}>
                        <th>
                          <Club name={s.teams[i].name} />
                          {s.teams[i].name} {online?.teams[i].name}
                        </th>
                        <td>{mean(s.teams[i]).toFixed(1)}</td>
                        <td>{s.teams[i].wins}</td>
                        <td>{s.teams[i].diff}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className='go-actions'>
                {!next && s.mode === modes[1] && (
                  <button
                    className='button go-action'
                    onClick={() =>
                      commit({
                        ...s,
                        queue: schedule(s.mode),
                        season: s.season + 1,
                        finalists: [],
                        teams: s.teams.map((t) => ({ ...t, wins: 0, diff: 0 })),
                      })
                    }
                  >
                    Next season · keep rosters
                  </button>
                )}
              </div>
              {next?.a === -1 &&
                stars(s.teams).map((t) => (
                  <details key={t.name}>
                    <summary>{t.name} All-Stars</summary>
                    {t.players.map((p) => (
                      <div key={p.id}>{show(p)}</div>
                    ))}
                  </details>
                ))}
            </section>
          )}
          {panel === 'Box score' && s.result && (
            <>
              <h2>
                Final · {s.result.home.name} {s.result.home.score} –{' '}
                {s.result.away.score} {s.result.away.name}
              </h2>
              {(['home', 'away'] as const).map((side) => (
                <BoxScore
                  key={side}
                  team={s.result![side]}
                  jersey={uniforms(s.result!)[side]}
                />
              ))}
              <button
                className='button go-action'
                onClick={() => tab('Overview')}
              >
                Back to overview
              </button>
            </>
          )}
          {(panel === 'Draft' || panel === 'Rosters & trades') && !s.live && (
            <>
              {(next || online) && (!drafting || panel === 'Draft') && (
                <details open={drafting} className='go-panel go-form'>
                  <summary>
                    {drafting
                      ? 'On the clock · ' +
                        s.teams[index].name +
                        ' · ' +
                        s.draft.length +
                        ' picks left'
                      : 'Customize roster · replace a player'}
                  </summary>
                  {drafting && s.draft.some((team) => team !== index) && (
                    <details key={s.draft.length}>
                      <summary>Trade the current pick</summary>
                      <form
                        className='go-actions'
                        onSubmit={(e) => {
                          e.preventDefault()
                          const n = Number(
                            new FormData(e.currentTarget).get('pick'),
                          )
                          const partner = s.draft[n]
                          if (partner === index || partner === undefined) return
                          const copy = structuredClone(s)
                          copy.draft[0] = partner
                          copy.draft[n] = index
                          const current =
                            size * s.teams.length - s.draft.length + 1
                          copy.log.unshift(
                            s.teams[index].name +
                              ' traded pick ' +
                              current +
                              ' to ' +
                              s.teams[partner].name +
                              ' for pick ' +
                              (current + n),
                          )
                          commit(copy)
                        }}
                      >
                        <label>
                          Receive pick
                          <select name='pick'>
                            {s.draft.map(
                              (team, n) =>
                                team !== index && (
                                  <option key={n} value={n}>
                                    {s.teams[team].name} · #
                                    {size * s.teams.length -
                                      s.draft.length +
                                      n +
                                      1}
                                  </option>
                                ),
                            )}
                          </select>
                        </label>
                        <button className='button go-action'>Swap picks</button>
                      </form>
                    </details>
                  )}
                  {!drafting && (
                    <label>
                      Release
                      <select
                        value={release}
                        onChange={(e) => setRelease(e.target.value)}
                      >
                        <option disabled value=''>
                          Select player
                        </option>
                        {s.teams.map((t, i) =>
                          t.players.map((p) => (
                            <option key={p.id} value={p.id}>
                              {online?.teams[i].name} {t.name} · {p.name}
                            </option>
                          )),
                        )}
                      </select>
                    </label>
                  )}
                  <label>
                    Find by name, year or team
                    <input
                      type='search'
                      value={search}
                      onChange={(e) => filter(e.target.value)}
                    />
                  </label>
                  {drafting && (
                    <button
                      className='button go-action'
                      onClick={() => {
                        const copy = structuredClone(s)
                        const free = best.filter((p) => !taken.has(p.id))
                        if (free.length < copy.draft.length) return
                        while (copy.draft.length)
                          copy.teams[copy.draft.shift()!].players.push(
                            free.shift()!,
                          )
                        commit(copy)
                      }}
                    >
                      Auto-complete draft
                    </button>
                  )}
                  <div className='free-list'>
                    {matches.slice(0, limit).map((p) => (
                      <div
                        className='go-list-row'
                        key={JSON.stringify([p.id, p.year, p.club])}
                      >
                        {show(p)}
                        <button
                          className='go-text-button'
                          disabled={!drafting && !release}
                          onClick={() => {
                            const copy = structuredClone(s)
                            if (drafting)
                              copy.teams[copy.draft.shift()!].players.push(p)
                            else {
                              const t = copy.teams.find((t) =>
                                t.players.some((v) => v.id === release),
                              )!
                              t.players = t.players.map((v) =>
                                v.id === release ? p : v,
                              )
                            }
                            commit(copy)
                            filter('')
                          }}
                        >
                          {drafting ? 'Draft' : 'Replace'}
                        </button>
                      </div>
                    ))}
                  </div>
                  {!matches.length && <p>No matching players.</p>}
                  {matches.length > limit && (
                    <button
                      className='go-text-button'
                      onClick={() => expand(limit + 40)}
                    >
                      Show more players
                    </button>
                  )}
                </details>
              )}
              <h2>Rosters & trades</h2>
              {offer && (
                <div className='go-notice' role='status'>
                  Offering{' '}
                  {s.teams[target].players.find((p) => p.id === offer)?.name}{' '}
                  from {s.teams[target].name}. Select a player on another team.
                </div>
              )}
              <p>
                Choose a player to offer, then select a player on another team
                to swap.
              </p>
              <div className='go-card-grid roster-grid'>
                {order(s.teams).map((i) => {
                  const t = s.teams[i]
                  return (
                    <section className='go-panel' key={t.name}>
                      <h2>
                        <Club name={t.name} />
                        {online?.teams[i].name} {t.name} · {mean(t).toFixed(1)}{' '}
                        OVR
                      </h2>
                      <p>
                        {t.wins} wins · {t.diff} differential
                      </p>
                      {t.players.map((p) => (
                        <div className='go-list-row' key={p.id}>
                          {show(p)}
                          {(next || online) && (
                            <button
                              className='go-text-button'
                              onClick={() => {
                                const from = s.teams.find((v) =>
                                  v.players.some((q) => q.id === offer),
                                )
                                if (!from || from === t) {
                                  select(offer === p.id ? '' : p.id)
                                  setTarget(i)
                                  return
                                }
                                const out = from.players.find(
                                  (q) => q.id === offer,
                                )!
                                if (
                                  !window.confirm(
                                    'Trade ' +
                                      out.name +
                                      ' for ' +
                                      p.name +
                                      '?',
                                  )
                                )
                                  return
                                commit({
                                  ...s,
                                  teams: s.teams.map((v) => ({
                                    ...v,
                                    players: v.players.map((q) =>
                                      q === p ? out : q === out ? p : q,
                                    ),
                                  })),
                                  log: [
                                    'S' +
                                      s.season +
                                      ' · ' +
                                      from.name +
                                      ' sent ' +
                                      out.name +
                                      ' to ' +
                                      t.name +
                                      ' for ' +
                                      p.name,
                                    ...s.log,
                                  ],
                                })
                              }}
                            >
                              {offer === p.id
                                ? 'Cancel'
                                : offer && target !== i
                                  ? 'Swap'
                                  : 'Offer'}
                            </button>
                          )}
                        </div>
                      ))}
                    </section>
                  )
                })}
              </div>
            </>
          )}
          {panel === 'History' && (
            <>
              <h2>Results & moves</h2>
              {!s.log.length && <p>No games or trades yet.</p>}
              {s.log.map((v, i) => (
                <p key={i}>{v}</p>
              ))}
            </>
          )}
        </>
      )}
    </div>
  )
}
