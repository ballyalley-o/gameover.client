import { Link } from 'react-router-dom'
export default function NotFound() {
  return (
    <section className='go-panel go-empty'>
      <h1>That page isn’t in the playbook.</h1>
      <Link className='go-inline-link' to='/leagues'>
        Back to your leagues →
      </Link>
    </section>
  )
}
