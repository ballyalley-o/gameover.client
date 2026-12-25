export const colors: Record<string, [string, string]> = {
  CHI: ['#bf1734', '#ff4857'],
  LAL: ['#57259b', '#ae7dff'],
  BOS: ['#087147', '#38de8c'],
  HOU: ['#b91d41', '#ff554b'],
  ORL: ['#1956b0', '#5cb6ff'],
  PHX: ['#802f9c', '#ff6934'],
  SEA: ['#07644d', '#43db8d'],
  UTA: ['#5739a5', '#38ccd2'],
  PHI: ['#25499a', '#548bff'],
  DET: ['#164eab', '#489fff'],
  POR: ['#ad1733', '#ff4637'],
  NYK: ['#164baa', '#ff8840'],
  SAS: ['#374c68', '#9ef0ea'],
}
export function teamColor(id: string) {
  return colors[id.split('-')[0]][0]
}
export function kits(home: string, away: string) {
  const first = teamColor(home),
    second = teamColor(away)
  const group = (id: string) =>
    ['CHI', 'POR', 'HOU'].includes(id.split('-')[0])
      ? 'red'
      : ['BOS', 'SEA'].includes(id.split('-')[0])
        ? 'green'
        : 'cool'
  return {
    home: first,
    away:
      group(home) === group(away)
        ? group(home) === 'red'
          ? '#284bb7'
          : '#bd263d'
        : second,
  }
}
