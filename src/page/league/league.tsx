import LeagueCatalog from '../../features/leagues/catalog'
import { PageHeading } from '../../features/leagues/ui'
export default function LeaguePage() {
  return (
    <div className='go-stack'>
      <PageHeading eyebrow='League lounge' title='Find your next season'>
        Your leagues, invitations and a place in the next draft.
      </PageHeading>
      <LeagueCatalog />
    </div>
  )
}
