import { Play, LocalMode, LeagueDraft } from './features/play'
import Trades from './page/league/trades'
import ExhibitionPage from './features/exhibition/exhibition'
import SeasonPage from './page/league/season'
import StatisticsPage from './page/league/statistics'
import GameResultPage from './page/league/game-result'
import LineupPage from './page/team/lineup'
import { createBrowserRouter, Navigate } from 'react-router-dom'
import App from './app'
import AuthPage from './page/auth/auth'
import DashboardPage from './page/dashboard/dashboard'
import LeaguePage from './page/league/league'
import CreateLeague from './page/league/create-league'
import LeagueDetail from './page/league/league-detail'
import TeamPage from './page/team/league'
import NotFound from './page/not-found'

export default createBrowserRouter([
  { path: '/play', element: <Play /> },
  { path: '/classic/:mode?', element: <LocalMode /> },
  { path: '/sign-in', element: <AuthPage key='sign-in' mode='sign-in' /> },
  { path: '/sign-up', element: <AuthPage key='sign-up' mode='sign-up' /> },
  {
    path: '/',
    element: <App />,
    errorElement: (
      <main className='go-entry'>
        <NotFound />
      </main>
    ),
    children: [
      { index: true, element: <Navigate to='/dashboard' replace /> },
      { path: 'dashboard', element: <DashboardPage /> },
      { path: 'exhibition/:gameId?', element: <ExhibitionPage /> },
      { path: 'leagues', element: <LeaguePage /> },
      { path: 'leagues/new', element: <CreateLeague /> },
      { path: 'leagues/:leagueId', element: <LeagueDetail /> },
      { path: 'leagues/:leagueId/roster', element: <TeamPage /> },
      { path: 'leagues/:leagueId/lineup', element: <LineupPage /> },
      { path: 'leagues/:leagueId/classic-draft', element: <LeagueDraft /> },
      { path: 'leagues/:leagueId/trades', element: <Trades /> },
      { path: 'leagues/:leagueId/season', element: <SeasonPage /> },
      { path: 'leagues/:leagueId/statistics', element: <StatisticsPage /> },
      { path: 'leagues/:leagueId/games/:gameId', element: <GameResultPage /> },
      { path: 'league/:section', element: <Navigate to='/leagues' replace /> },
      { path: 'team/:section', element: <Navigate to='/leagues' replace /> },
      { path: 'draft-room', element: <Navigate to='/leagues' replace /> },
      { path: 'player-stat', element: <Navigate to='/leagues' replace /> },
      { path: '*', element: <NotFound /> },
    ],
  },
])
