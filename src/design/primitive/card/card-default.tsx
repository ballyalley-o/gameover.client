import type { ReactNode } from 'react'
import { cn, transl, type LocaleKey } from 'utility'

export const CardHeader = ({ title }: { title: string }) => {
  return <h2 className={'card-header'}>{title}</h2>
}

const CardDefault = ({ children, className, title }: { children: ReactNode, title: LocaleKey,  className?: string }) => {
  return (
    <section className={cn('card', className)}>
      <CardHeader title={transl(title)} />
      {children}
    </section>
  )
}

export default CardDefault
