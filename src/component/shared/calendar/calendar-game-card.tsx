import { BadgeTeam } from "component/shared/badge"
import { cn } from "utility"

type _GameType = {
    opponent: string
    mark    : string
    meta    : string
    result  : string
}

const CalendarGameCard = ({ game }: { game: _GameType }) => {
    const isWon = game && game.result === 'W'
    return (
        <div key={game.opponent} className={'game-card'}>
            <strong>{game.opponent}</strong>
            <BadgeTeam mark={game.mark} />
            <div className={'flex justify-between align-middle'}>
                <h2>{game.meta}</h2>
                <h2 className={cn(`text-(--color-palette-${isWon ? 'success' : 'error'})`)}>{game.result}</h2>
            </div>
        </div>
    )
}

export default CalendarGameCard