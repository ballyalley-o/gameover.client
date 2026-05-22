import './style.css'

const BadgeTeam = ({ mark, color = 'dark' }: { mark: string, color?: string }) => (
  <div className={`team-badge team-badge-${color}`}>{mark}</div>
)

export default BadgeTeam