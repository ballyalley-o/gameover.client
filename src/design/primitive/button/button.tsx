import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { cn, transl, type LocaleKey } from 'utility'

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  label?: LocaleKey
  icon?: ReactNode
}
const Button = ({
  className,
  label,
  icon,
  children,
  type = 'button',
  ...props
}: ButtonProps) => (
  <button {...props} type={type} className={cn('button', className)}>
    <span>{label ? transl(label) : children}</span>
    {icon}
  </button>
)
export default Button
