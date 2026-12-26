import { useParams } from 'react-router-dom'
import { leaguePath } from '../../api/client'
import type { Season } from '../../api/season-types'
import { useQuery } from '../../api/use-query'
import { LeagueNav, Loading, Notice, PageHeading } from '../../features/leagues/ui'
import SeasonStatistics from './season-statistics'

export default function StatisticsPage() {
  const { leagueId = '' } = useParams()
  return <StatisticsBody key={leagueId} leagueId={leagueId} />
}

function StatisticsBody({ leagueId }: { leagueId: string }) {
  const query = useQuery<Season>(leaguePath(leagueId, '/season'))
  const data = query.data

  return (
    <div className='go-stack'>
      <LeagueNav id={leagueId} />
      {query.loading ? <Loading>Loading season statistics…</Loading> :
        query.error || !data ? (
          <>
            <Notice error>{query.error || 'Season unavailable.'}</Notice>
            <button className='go-action' onClick={query.reload}>Try again</button>
          </>
        ) : (
          <>
            <PageHeading eyebrow={data.league.name} title='Statistics & awards'>
              Explore player leaderboards, award races, and ranking history.
            </PageHeading>
            <SeasonStatistics
              leagueId={leagueId}
              canManage={data.canManage}
              locked={data.games.some(game => game.status === 'completed' || game.inProgress)}
            />
          </>
        )}
    </div>
  )
}
