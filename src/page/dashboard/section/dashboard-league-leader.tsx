import { CardDefault, DataTable, type TableColumn } from 'design/primitive'

type TeamStatType = {
    label: string,
    rank : string,
    value: string
}

const columns = [
  { id: 'label', accessor: 'label', width: '1fr' },
  { id: 'rank', accessor: 'rank', width: 'auto', align: 'end' },
  { id: 'value', accessor: 'value', width: 'auto', align: 'end' },
] satisfies TableColumn<TeamStatType>[]

const DashboardLeagueLeader = ({ teamStat }: { teamStat: TeamStatType[] }) => {
  return (
    <CardDefault className={'leader-panel'} title={'league_leaders'}>
      <div className={'stat-table'}>
        <DataTable
          columns={columns}
          data={teamStat}
          getRowKey={(item) => item.label}
          rowClassName={'stat-row'}
        />
      </div>
    </CardDefault>
  )
}

export default DashboardLeagueLeader