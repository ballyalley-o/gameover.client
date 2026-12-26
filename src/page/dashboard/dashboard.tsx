import {Link} from 'react-router-dom'
import LeagueCatalog from '../../features/leagues/catalog'
import { PageHeading } from '../../features/leagues/ui'
import { useSession } from '../../session/context'
export default function DashboardPage() {
  const { user } = useSession()
  return (
    <div className='go-stack'>
      <PageHeading
        eyebrow='Your GameOver'
        title={`Welcome back, ${user?.firstname || 'coach'}.`}
      >
        Build a league. Claim your team. Get ready for the draft.
      </PageHeading>
      <Link className='go-link-button' to='/classic'>Classic leagues · play locally</Link><LeagueCatalog dashboard />
    </div>
  )
}
