
type _GameType = {
    opponent: string
    mark    : string
    meta    : string
    result  : string
}

const TeamBadge = ({ mark, color = 'dark' }: { mark: string, color?: string }) => (
  <div className={`team-badge team-badge-${color}`}>{mark}</div>
)

const CalendarGameCard = ({ game }: { game: _GameType }) => {
  return (
    <div key={game.opponent} className={"game-card"}>
      <strong>{game.opponent}</strong>
      <TeamBadge mark={game.mark} />
      <small>{game.meta}</small>
      <span>
        <h2 className={"text-6xl"}>{game.result}</h2>
      </span>
    </div>
  )
}

export default CalendarGameCard