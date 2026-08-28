import { z } from 'zod'

export const PROJECT_TYPES = [
  'small_business', 'trade', 'services', 'manufacturing', 'agriculture', 'higher_education', 'vocational_training',
] as const
export const EDUCATION_STATUSES = ['not_applicable', 'pursuing', 'vocational'] as const

export const projectInfoSchema = z.object({
  project_type: z.enum(PROJECT_TYPES, { errorMap: () => ({ message: 'Please select a project type.' }) }),
  estimated_cost: z
    .number({ invalid_type_error: 'Enter the estimated cost.' })
    .positive('Estimated cost must be greater than zero.')
    .max(100_000_000, 'That amount looks too large — please check it.'),
  annual_income: z
    .number({ invalid_type_error: 'Enter the annual family income.' })
    .nonnegative('Income cannot be negative.')
    .max(100_000_000, 'That amount looks too large — please check it.'),
  education_status: z.enum(EDUCATION_STATUSES, { errorMap: () => ({ message: 'Please select an education status.' }) }),
})
export type ProjectInfoFormValues = z.infer<typeof projectInfoSchema>

export const loanInputSchema = z.object({
  principal: z.number({ invalid_type_error: 'Enter a loan amount.' }).positive('Loan amount must be greater than zero.'),
  annual_rate_percent: z
    .number({ invalid_type_error: 'Enter an interest rate.' })
    .min(0, 'Interest rate cannot be negative.')
    .max(100, 'Interest rate looks too high — please check it.'),
  tenure_months: z
    .number({ invalid_type_error: 'Enter the tenure in months.' })
    .int('Tenure must be a whole number of months.')
    .min(1, 'Tenure must be at least 1 month.')
    .max(600, 'Tenure looks too long — please check it.'),
  moratorium_months: z
    .number({ invalid_type_error: 'Enter the moratorium in months.' })
    .int('Moratorium must be a whole number of months.')
    .min(0, 'Moratorium cannot be negative.')
    .max(60, 'Moratorium cannot exceed 60 months.'),
})
export type LoanInputFormValues = z.infer<typeof loanInputSchema>
