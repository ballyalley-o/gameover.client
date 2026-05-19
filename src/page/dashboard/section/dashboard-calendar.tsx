import { CardDefault } from "design/primitive"
import { CalendarGameCard } from "component/shared/calendar"

type Game = {
   opponent: string
   mark    : string
   meta    : string
   result  : string
}

const DashboardCalendarHeader = ({ month }: { month: string }) => {
  return (
      <div className={'flex justify-end align-middle'}>
        <h1 className={'text-4xl text-(--color-palette-text-secondary)'}>{month}</h1>
      </div>
  )
}

const DashboardCalendar = ({ games }: { games: Game[] } ) => {
  return (
      <CardDefault className={'calendar-panel'} title={'calendar'}>
        <DashboardCalendarHeader month={'May'} />
        <div className={'game-card-row'}>
          {games.map((game) => <CalendarGameCard game={game} />)}
        </div>
      </CardDefault>
  )
}

export default DashboardCalendar