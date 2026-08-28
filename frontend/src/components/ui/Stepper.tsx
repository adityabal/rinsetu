import React from 'react'
import { Check } from 'lucide-react'

export interface Step {
  label: string
}

export function Stepper({ steps, activeStep, onStepClick }: { steps: Step[]; activeStep: number; onStepClick?: (i: number) => void }) {
  return (
    <ol className="flex w-full items-center" aria-label="Progress">
      {steps.map((step, i) => {
        const isComplete = i < activeStep
        const isActive = i === activeStep
        const clickable = !!onStepClick && isComplete
        return (
          <li key={step.label} className="flex flex-1 items-center last:flex-none">
            <button
              type="button"
              disabled={!clickable}
              onClick={() => clickable && onStepClick?.(i)}
              className={`group flex flex-shrink-0 items-center gap-2 ${clickable ? 'cursor-pointer' : 'cursor-default'}`}
            >
              <span
                className={`flex h-7 w-7 items-center justify-center rounded-full border text-[11px] font-semibold tabular transition-colors ${
                  isComplete
                    ? 'border-navy-700 bg-navy-700 text-white group-hover:bg-navy-800'
                    : isActive
                      ? 'border-navy-700 bg-white text-navy-800 ring-4 ring-navy-100'
                      : 'border-ink-300 bg-white text-ink-400'
                }`}
              >
                {isComplete ? <Check className="h-3.5 w-3.5" /> : i + 1}
              </span>
              <span className={`hidden text-[13px] font-medium md:block ${isActive ? 'text-ink-900' : isComplete ? 'text-ink-700' : 'text-ink-400'}`}>
                {step.label}
              </span>
            </button>
            {i < steps.length - 1 && <div className={`mx-3 h-px flex-1 ${isComplete ? 'bg-navy-600' : 'bg-ink-200'}`} />}
          </li>
        )
      })}
    </ol>
  )
}
