/**
 * Types mirroring the RinSetu FastAPI backend contract exactly (backend/main.py).
 */

export type Lang = 'en' | 'hi'
export type Category = 'SC' | 'ST' | 'OBC' | 'GEN'
export type Gender = 'F' | 'M' | 'O'

export type ProjectType =
  | 'small_business'
  | 'trade'
  | 'services'
  | 'manufacturing'
  | 'agriculture'
  | 'higher_education'
  | 'vocational_training'

export type EducationStatus = 'not_applicable' | 'pursuing' | 'vocational'

export type CoreScheme = 'micro_finance' | 'term_loan' | 'educational_loan' | 'not_eligible'

// ---------- /recommend ----------
export interface RecommendRequest {
  project_type: ProjectType
  estimated_cost: number
  annual_income: number
  education_status: EducationStatus
  lang?: Lang
  category?: Category | null
  gender?: Gender | null
}

export interface RecommendResponse {
  recommended_scheme: CoreScheme
  official_name: string | null
  interest_rate: string | null
  rate_min: number | null
  rate_max: number | null
  default_rate: number | null
  max_limit: number | null
  max_project_cost: number | null
  max_loan_amount: number | null
  financing_share: number | null
  eligible_loan_amount: number | null
  funding_gap: number | null
  moratorium: string | null
  moratorium_months: number | null
  tenure_max_months: number | null
  default_tenure_months: number | null
  channel_partners: string[]
  reasoning_code: string
  reasoning: string
  confidence_score: number
  decision_source: string
  decision_explanation: string
  class_probabilities: Record<string, number> | null
  policy: {
    income_ceiling: number
    micro_finance_max_project_cost: number
    term_loan_max_project_cost: number
    financing_share: number
  }
  inputs: {
    project_type: string
    estimated_cost: number
    annual_income: number
    education_status: string
    category: string | null
    gender: string | null
  }
  warnings: string[]
  lang: Lang
  related_schemes: MatchedScheme[]
  nodal_corporation: Corporation | null
  excluded_schemes: ExcludedScheme[]
}

// ---------- /calculate-emi ----------
export interface CalculateEmiRequest {
  scheme: CoreScheme
  principal: number
  tenure_months: number
  annual_rate_percent?: number
  moratorium_months: number
  include_schedule?: boolean
}

export interface ScheduleRow {
  month: number
  phase: 'moratorium' | 'repayment'
  emi: number
  principal_component: number
  interest_component: number
  outstanding_balance: number
}

export interface CalculateEmiResponse {
  scheme: CoreScheme
  principal: number
  annual_rate_percent: number
  moratorium_months: number
  moratorium_interest: number
  effective_principal: number
  tenure_months: number
  total_months: number
  monthly_emi: number
  total_interest: number
  total_payment: number
  interest_share_percent: number
  scheme_rate_range: string | null
  rate_note: string | null
  schedule: ScheduleRow[]
}

// ---------- /locate-partners ----------
export interface LocatePartnersRequest {
  user_lat: number
  user_lon: number
  recommended_scheme: CoreScheme
  radius_km: number
  lang?: Lang
}

export type FundStatus = 'healthy' | 'high_npa' | 'overdue'

export interface Partner {
  partner_id: string
  name: string
  category: 'SCA' | 'PSB' | 'RRB' | 'NBFC-MFI' | string
  institution: string
  town: string
  district: string
  state: string
  address: string
  scheme_types_handled: string[]
  latitude: number
  longitude: number
  fund_utilization_status: FundStatus
  npa_percent: number
  overdue_months: number
  fund_utilisation_percent: number
  last_review: string
  distance_km: number
  rank: number
  status_label: string
  eligible_for_disbursement: boolean
  exclusion_reason: string | null
}

// ---------- schemes / chat ----------
export interface MatchedScheme {
  id: string
  name: string
  name_en: string
  short: string
  agency: string
  agency_short: string
  ministry: string
  categories: string[]
  women_only: boolean
  kind: string
  purpose: string
  max_amount: number | null
  max_amount_display: string | null
  amount_note: string | null
  rate_note: string | null
  rate_min: number | null
  rate_max: number | null
  tenure_note: string | null
  moratorium_note: string | null
  income_ceiling: number | null
  income_note: string | null
  share_note: string | null
  apply_via: string[]
  eligibility: string[]
  documents: string[]
  tags: string[]
  core_scheme: string | null
  state: string | null
  source_url: string | null
  confidence: string
  score?: number
  why?: string[]
  fit?: 'best' | 'eligible' | 'consider'
  needs_category_confirmation?: boolean
}

export interface ExcludedScheme {
  id: string
  name: string
  reason: string
}

export interface Corporation {
  short: string
  name: string
  sca_odisha: string
}

export interface MatchResponse {
  profile: Record<string, unknown>
  corporation: Corporation | null
  schemes: MatchedScheme[]
  total_matched: number
  excluded: ExcludedScheme[]
  channels: MatchedScheme[]
  lang: Lang
}

export interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
  engine?: string
  scheme_ids?: string[]
  suggestions?: string[]
}

export interface ChatRequest {
  message: string
  lang: Lang
  profile: Record<string, unknown>
  history: { role: 'user' | 'assistant'; content: string }[]
}

export interface ChatResponse {
  reply: string
  engine: string
  intents: string[]
  scheme_ids: string[]
  suggestions: string[]
}

// ---------- identity sandbox ----------
export interface OtpSendResponse {
  txn_id: string
  aadhaar_masked: string
  otp_sent_to: string
  mobile_matches_aadhaar: boolean | null
  expires_in_seconds: number
  sandbox: boolean
  source: string
  message: string
  demo_otp?: string
}

export interface OtpVerifyResponse {
  txn_id: string
  verified: boolean
  aadhaar_masked: string
  aadhaar_last4: string
  name: string | null
  gender: string | null
  dob: string | null
  state: string | null
  district: string | null
  address: string | null
  source: string
  sandbox: boolean
  verified_at: string
}

export interface CategoryCertificate {
  found: boolean
  verified: boolean
  category: Category | null
  certificate_number?: string
  issuing_authority?: string
  issue_date?: string
  valid_till?: string
  state?: string
  district?: string
  holder_name?: string
  portal?: string
  document_type?: string
  category_label?: string
  source: string
  sandbox: boolean
  message: string
}

export interface DemoIdentity {
  aadhaar_number: string
  aadhaar_display: string
  name: string
  gender: string | null
  mobile: string
  district: string | null
  state: string | null
  category: Category | null
  category_note: string | null
}

// ---------- accounts ----------
export interface User {
  id: number
  name: string
  email: string | null
  phone: string
  phone_masked: string
  gender: string | null
  dob: string | null
  state: string | null
  district: string | null
  aadhaar_verified: boolean
  aadhaar_masked: string | null
  aadhaar_verified_at: string | null
  category: Category | null
  category_label: string | null
  category_verified: boolean
  category_source: string | null
  category_certificate_no: string | null
  category_issuer: string | null
  category_issue_date: string | null
  created_at: string | null
}

export interface AuthResponse {
  token: string
  user: User
}

export interface RegisterRequest {
  name: string
  phone: string
  password: string
  email?: string
  aadhaar_txn_id?: string
  category_declared?: Category
  gender?: Gender
}

// ---------- assessment record (stored per user) ----------
export interface AssessmentRecord {
  id: string
  createdAt: string
  updatedAt?: string
  status: 'in_progress' | 'completed'
  projectInfo?: RecommendRequest
  recommendation?: RecommendResponse
  loanInput?: CalculateEmiRequest
  emiResult?: CalculateEmiResponse
  partners?: Partner[]
  selectedPartner?: Partner | null
  searchLocation?: { latitude: number; longitude: number; label?: string; radius_km: number } | null
  applicant?: {
    name: string
    category: Category | null
    category_verified: boolean
    aadhaar_masked: string | null
    aadhaar_verified: boolean
  }
  lang?: Lang
}

export interface HealthResponse {
  status: string
  version?: string
  sandbox?: boolean
  chat_engine?: string
}

export interface MetaResponse {
  project_types: ProjectType[]
  education_statuses: EducationStatus[]
  schemes: Record<string, Record<string, unknown>>
  partners: {
    total_partners: number
    by_category: Record<string, number>
    by_status: Record<string, number>
    coverage: { lat_min: number; lat_max: number; lon_min: number; lon_max: number; state: string }
    demo_location: { latitude: number; longitude: number; label: string }
  }
  demo_location: { latitude: number; longitude: number; label: string }
  sandbox: boolean
  languages: Lang[]
}
