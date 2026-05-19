import React from 'react'
import { cn, transl, type LocaleKey } from 'utility'

const Button = ({ className, label, icon }: { className: string, label: LocaleKey, icon?: React.ReactNode }) => {
  return (
    <button className={cn('button', className)}>
        <span>{transl(label)}</span>
        {icon}
    </button>
  )
}

export default Button