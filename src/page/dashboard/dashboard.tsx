import { useState } from 'react'
import { CONFERENCE } from 'config'
import { scoreTeams, stats, rankings, rankingColumns, standings, teamStats, games, leaders, standingsColumns, statColumns } from 'mock'
import { Play, User } from 'lucide-react'
import { Card, DataTable, CardDefault, Button, Tabs } from 'design/primitive'
import { BadgeTeam } from 'component/shared/badge'

import { DashboardCalendar, DashboardLeagueLeader } from './section'

function DashboardPage() {
  const [conference, setConference] = useState('all')
  return (
    <div className={'dashboard-page'}>

      <section className={'score-strip'}>
        <div className={'score-board'}>
          {scoreTeams.map((team) => (
            <div key={team.abbr} className={`score-team score-team-${team.color}`}>
              <BadgeTeam mark={team.mark} color={team.color} />
              <span>{team.abbr}</span>
              {team.favorite && <span className={'score-star'}>*</span>}
              <strong>{team.score}</strong>
            </div>
          ))}
        </div>
        <button className={'score-next'} aria-label={'Next score'}>▶</button>
      </section>

      <section className={'dashboard-stats-grid'}>
        {stats.map((stat) => (
          <Card key={stat.label} className={'metric-card'}>
            <div className={'metric-header'}>
              <span>{stat.label}</span>
              {stat.trend && <span className={`metric-trend metric-trend-${stat.tone}`}>{stat.trend}</span>}
            </div>
            <strong>{stat.value}</strong>
          </Card>
        ))}
      </section>

      <section className={'dashboard-actions'}>
        <Button className={'button-1 '} label={'start_draft'} icon={<Play aria-hidden={true} />} />
        <Button className={'button-2'} label={'invite_user'} icon={<User aria-hidden={true}/>}/>
      </section>

      <section className={'dashboard-content-grid'}>
        <CardDefault className={'power-panel'} title={'power_rankings'}>
          <div className={'dashboard-list'}>
            <DataTable columns={rankingColumns} data={rankings}  showHeader={true} />
          </div>
        </CardDefault>

        <CardDefault className={'standings-panel'} title={'standings'}>
          <div className={'panel-header'}>
            <Tabs value={conference} onValueChange={setConference} items={CONFERENCE}/>
          </div>
          <div className={'standings-table'}>
            <DataTable
              columns={standingsColumns}
              data={standings}
              getRowKey={(team) => team.team}
              rowClassName={'standings-row'}
              showHeader={false}
            />
          </div>
        </CardDefault>

        <div className={'dashboard-side-grid'}>
          <CardDefault className={'card'} title={'team_stats'}>
            <div className={'stat-table'}>
              <DataTable columns={statColumns} data={teamStats} getRowKey={(item) => item.label} rowClassName={'stat-row'} />
            </div>
          </CardDefault>
          <DashboardLeagueLeader teamStat={teamStats}/>
          <DashboardCalendar games={games} />
        </div>
      </section>

      <section className={'leader-ticker'}>
        <span>PPG</span>
        {leaders.map((leader) => <strong key={leader}>{leader}</strong>)}
      </section>
    </div>
  )
}

export default DashboardPage
