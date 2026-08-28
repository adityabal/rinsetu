import React from 'react'
import { Loader2 } from 'lucide-react'

type Variant = 'primary' | 'accent' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'link'
type Size = 'xs' | 'sm' | 'md' | 'lg'

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  size?: Size
  loading?: boolean
  icon?: React.ReactNode
  iconRight?: React.ReactNode
}

const variantClasses: Record<Variant, string> = {
  primary: 'bg-navy-700 text-white hover:bg-navy-800 active:bg-navy-900 shadow-sm disabled:bg-ink-200 disabled:text-ink-400 disabled:shadow-none',
  accent: 'bg-saffron-500 text-white hover:bg-saffron-600 active:bg-saffron-700 shadow-sm disabled:bg-ink-200 disabled:text-ink-400 disabled:shadow-none',
  secondary: 'bg-ink-900 text-white hover:bg-ink-800 shadow-sm disabled:bg-ink-200 disabled:text-ink-400',
  outline: 'border border-ink-300 bg-white text-ink-800 hover:bg-ink-50 hover:border-ink-400 disabled:text-ink-400 disabled:hover:bg-white',
  ghost: 'text-ink-700 hover:bg-ink-100 disabled:text-ink-400',
  danger: 'bg-danger-600 text-white hover:bg-danger-700 disabled:bg-ink-200',
  link: 'text-navy-700 underline-offset-4 hover:underline px-0 disabled:text-ink-400',
}

const sizeClasses: Record<Size, string> = {
  xs: 'text-xs px-2.5 py-1.5 gap-1.5 rounded-md',
  sm: 'text-[13px] px-3 py-2 gap-1.5 rounded-md',
  md: 'text-sm px-4 py-2.5 gap-2 rounded-lg',
  lg: 'text-[15px] px-5 py-3 gap-2 rounded-lg',
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = 'primary', size = 'md', loading = false, icon, iconRight, className = '', children, disabled, type = 'button', ...rest }, ref) => (
    <button
      ref={ref}
      type={type}
      className={`inline-flex select-none items-center justify-center whitespace-nowrap font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-navy-300 focus-visible:ring-offset-1 disabled:cursor-not-allowed ${variantClasses[variant]} ${variant === 'link' ? 'text-sm' : sizeClasses[size]} ${className}`}
      disabled={disabled || loading}
      {...rest}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : icon}
      {children}
      {!loading && iconRight}
    </button>
  ),
)
Button.displayName = 'Button'
