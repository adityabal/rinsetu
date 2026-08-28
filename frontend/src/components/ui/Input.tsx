import React from 'react'

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string
  error?: string
  hint?: string
  prefix?: string
  suffix?: React.ReactNode
  optionalLabel?: string
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, hint, prefix, suffix, optionalLabel, className = '', id, ...rest }, ref) => {
    const inputId = id || rest.name
    return (
      <div className="w-full">
        {label && (
          <label htmlFor={inputId} className="label-base">
            {label}
            {optionalLabel && <span className="ml-1 font-normal text-ink-400">({optionalLabel})</span>}
          </label>
        )}
        <div className="relative">
          {prefix && (
            <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-sm font-medium text-ink-500">
              {prefix}
            </span>
          )}
          <input
            id={inputId}
            ref={ref}
            aria-invalid={!!error}
            className={`input-base ${prefix ? 'pl-8' : ''} ${suffix ? 'pr-16' : ''} ${
              error ? 'border-danger-500 focus:border-danger-500 focus:ring-danger-100' : ''
            } ${className}`}
            {...rest}
          />
          {suffix && <span className="pointer-events-none absolute inset-y-0 right-3 flex items-center text-xs text-ink-500">{suffix}</span>}
        </div>
        {hint && !error && <p className="mt-1.5 text-xs leading-relaxed text-ink-500">{hint}</p>}
        {error && <p className="mt-1.5 text-xs font-medium text-danger-600">{error}</p>}
      </div>
    )
  },
)
Input.displayName = 'Input'
