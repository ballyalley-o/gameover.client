import { cn, type LocaleKey } from 'utility'

import './style.css'

export type TabItem = {
    label: string | LocaleKey
    value: string
}

interface TabsProps {
    items         : TabItem[]
    value         : string
    onValueChange : (value: string) => void
    className    ?: string
}

const Tabs = ({ items, value, onValueChange, className }: TabsProps) => {
  return (
    <div role={'tablist'} className={cn('tabs', className)}>
        {items.map((_item) => {
            const active = _item.value === value
            const cl     = cn('tabs-trigger', active && 'tabs-trigger-active')
            return (
                <button
                    type={'button'}
                    role={'tab'}
                    aria-selected={active}
                    onClick={() => onValueChange(_item.value)}
                    className={cl}>
                    {_item.label}
                </button>
            )
        })}
    </div>
  )
}

export default Tabs