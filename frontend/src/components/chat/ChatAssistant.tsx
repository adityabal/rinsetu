import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Bot, MessageSquareText, Send, Sparkles, Trash2, X, Cpu, Loader2 } from 'lucide-react'
import { sendChat } from '@/api/chat'
import { listSchemes } from '@/api/schemes'
import { useAuth } from '@/context/AuthContext'
import { useAssessment } from '@/context/AssessmentContext'
import { useLanguage } from '@/i18n/LanguageContext'
import { SchemeCard } from '@/components/schemes/SchemeCard'
import { Button } from '@/components/ui/Button'
import type { ChatMessage, MatchedScheme } from '@/types'

interface ChatContextValue {
  open: boolean
  setOpen: (v: boolean) => void
  toggle: () => void
}
const ChatContext = createContext<ChatContextValue | undefined>(undefined)

export function ChatProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  const value = useMemo(() => ({ open, setOpen, toggle: () => setOpen((v) => !v) }), [open])
  return <ChatContext.Provider value={value}>{children}</ChatContext.Provider>
}

export function useChat(): ChatContextValue {
  const ctx = useContext(ChatContext)
  if (!ctx) throw new Error('useChat must be used within ChatProvider')
  return ctx
}

/** Minimal renderer for the assistant's plain-text-with-bullets replies. */
function renderReply(text: string) {
  const blocks = text.split(/\n{2,}/)
  return blocks.map((block, bi) => {
    const lines = block.split('\n')
    const isBullets = lines.every((l) => /^\s*•\s/.test(l))
    const isNumbered = lines.every((l) => /^\s*\d+\.\s/.test(l))
    if (isBullets) return <ul key={bi}>{lines.map((l, i) => <li key={i}>{inline(l.replace(/^\s*•\s/, ''))}</li>)}</ul>
    if (isNumbered) return <ol key={bi}>{lines.map((l, i) => <li key={i}>{inline(l.replace(/^\s*\d+\.\s/, ''))}</li>)}</ol>
    return (
      <p key={bi}>
        {lines.map((l, i) => (
          <React.Fragment key={i}>
            {inline(l)}
            {i < lines.length - 1 && <br />}
          </React.Fragment>
        ))}
      </p>
    )
  })
}
function inline(s: string) {
  const parts = s.split(/(\*\*[^*]+\*\*)/g)
  return parts.map((p, i) => (p.startsWith('**') && p.endsWith('**') ? <strong key={i}>{p.slice(2, -2)}</strong> : <React.Fragment key={i}>{p}</React.Fragment>))
}

export function ChatLauncher() {
  const { open, toggle } = useChat()
  const { dict: t } = useLanguage()
  const { isAuthenticated } = useAuth()
  if (!isAuthenticated || open) return null
  return (
    <button
      type="button"
      onClick={toggle}
      className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full bg-navy-800 px-4 py-3 text-sm font-medium text-white shadow-pop transition-transform hover:-translate-y-0.5 hover:bg-navy-900 print:hidden"
      aria-label={t.chat.open}
    >
      <Sparkles className="h-4 w-4 text-saffron-400" /> {t.chat.open}
    </button>
  )
}

export function ChatDrawer() {
  const { open, setOpen } = useChat()
  const { dict: t, lang, fmt } = useLanguage()
  const { user, isAuthenticated } = useAuth()
  const { current } = useAssessment()
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [input, setInput] = useState('')
  const listRef = useRef<HTMLDivElement>(null)

  const schemes = useQuery({ queryKey: ['schemes-all', lang], queryFn: () => listSchemes(null, lang), enabled: isAuthenticated, staleTime: 10 * 60 * 1000 })
  const byId = useMemo(() => new Map((schemes.data ?? []).map((s) => [s.id, s])), [schemes.data])

  const rec = current.recommendation
  const profile = useMemo(() => ({
    name: user?.name?.split(' ')[0],
    category: user?.category ?? undefined,
    category_verified: user?.category_verified,
    category_source: user?.category_source,
    gender: user?.gender ?? undefined,
    state: user?.state ?? 'Odisha',
    project_type: current.projectInfo?.project_type,
    estimated_cost: current.projectInfo?.estimated_cost,
    annual_income: current.projectInfo?.annual_income,
    education_status: current.projectInfo?.education_status,
    recommended_scheme: rec?.recommended_scheme,
    recommendation: rec ? {
      confidence_score: rec.confidence_score, decision_source: rec.decision_source, reasoning: rec.reasoning,
      eligible_loan_amount: rec.eligible_loan_amount, interest_rate: rec.interest_rate, moratorium: rec.moratorium,
    } : undefined,
    emi: current.emiResult ? {
      monthly_emi: current.emiResult.monthly_emi, tenure_months: current.emiResult.tenure_months,
      annual_rate_percent: current.emiResult.annual_rate_percent, total_interest: current.emiResult.total_interest,
    } : undefined,
  }), [user, current, rec])

  const mutation = useMutation({
    mutationFn: (message: string) => sendChat({
      message, lang, profile,
      history: messages.slice(-8).map((m) => ({ role: m.role, content: m.content })),
    }),
    onSuccess: (res) => {
      setMessages((prev) => [...prev, { role: 'assistant', content: res.reply, engine: res.engine, scheme_ids: res.scheme_ids, suggestions: res.suggestions }])
    },
    onError: () => {
      setMessages((prev) => [...prev, { role: 'assistant', content: t.chat.error, engine: 'error', suggestions: [] }])
    },
  })

  const send = useCallback((text: string) => {
    const msg = text.trim()
    if (!msg || mutation.isPending) return
    setMessages((prev) => [...prev, { role: 'user', content: msg }])
    setInput('')
    mutation.mutate(msg)
  }, [mutation])

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages, mutation.isPending, open])

  if (!open || !isAuthenticated) return null

  const introSuggestions = lang === 'hi'
    ? ['यह योजना क्यों सुझाई गई?', 'मेरी श्रेणी की योजनाएँ दिखाएँ', 'कौन से दस्तावेज़ चाहिए?', 'आवेदन कैसे करें?']
    : ['Why was this scheme recommended?', 'Show schemes for my category', 'What documents do I need?', 'How do I apply?']
  const lastSuggestions = [...messages].reverse().find((m) => m.role === 'assistant')?.suggestions ?? introSuggestions
  const lastEngine = [...messages].reverse().find((m) => m.role === 'assistant')?.engine

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-ink-900/30 backdrop-blur-[1px] print:hidden" onClick={() => setOpen(false)}>
      <aside className="flex h-full w-full max-w-md flex-col bg-white shadow-pop animate-fade-up" onClick={(e) => e.stopPropagation()} role="dialog" aria-label={t.chat.title}>
        <header className="flex items-center justify-between gap-3 border-b border-ink-200 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-navy-800 text-white"><Bot className="h-5 w-5" /></span>
            <div>
              <p className="font-display text-[15px] font-semibold leading-tight text-ink-900">{t.chat.title}</p>
              <p className="text-[11.5px] text-ink-500">{t.chat.subtitle}</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button className="rounded-md p-1.5 text-ink-500 hover:bg-ink-100" onClick={() => setMessages([])} aria-label={t.chat.clear} title={t.chat.clear}><Trash2 className="h-4 w-4" /></button>
            <button className="rounded-md p-1.5 text-ink-500 hover:bg-ink-100" onClick={() => setOpen(false)} aria-label={t.common.close}><X className="h-4 w-4" /></button>
          </div>
        </header>

        <div ref={listRef} className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
          <div className="flex gap-2.5">
            <span className="mt-1 flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-md bg-navy-50 text-navy-700"><Sparkles className="h-3.5 w-3.5" /></span>
            <div className="prose-chat rounded-2xl rounded-tl-md bg-ink-50 px-3.5 py-2.5 text-[13.5px] leading-relaxed text-ink-800">
              {fmt(t.chat.intro, { name: user?.name ? ` ${user.name.split(' ')[0]}` : '' })}
            </div>
          </div>

          {messages.map((m, i) => (
            <div key={i} className={`flex gap-2.5 ${m.role === 'user' ? 'justify-end' : ''}`}>
              {m.role === 'assistant' && (
                <span className="mt-1 flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-md bg-navy-50 text-navy-700"><Sparkles className="h-3.5 w-3.5" /></span>
              )}
              <div className={`max-w-[88%] ${m.role === 'user' ? '' : 'flex-1'}`}>
                <div className={`prose-chat rounded-2xl px-3.5 py-2.5 text-[13.5px] leading-relaxed ${m.role === 'user' ? 'rounded-tr-md bg-navy-800 text-white' : 'rounded-tl-md bg-ink-50 text-ink-800'}`}>
                  {m.role === 'user' ? m.content : renderReply(m.content)}
                </div>
                {m.role === 'assistant' && m.scheme_ids && m.scheme_ids.length > 0 && (
                  <div className="mt-2 space-y-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-500">{t.chat.schemeRefs}</p>
                    {m.scheme_ids.slice(0, 3).map((id) => byId.get(id)).filter((s): s is MatchedScheme => !!s).map((s) => (
                      <SchemeCard key={s.id} scheme={s} compact />
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}

          {mutation.isPending && (
            <div className="flex items-center gap-2 text-[13px] text-ink-500"><Loader2 className="h-4 w-4 animate-spin" /> {t.chat.thinking}</div>
          )}
        </div>

        <div className="border-t border-ink-200 px-4 pb-4 pt-3">
          <div className="mb-2 flex flex-wrap gap-1.5">
            {lastSuggestions.slice(0, 4).map((s) => (
              <button key={s} type="button" onClick={() => send(s)} className="rounded-full border border-ink-200 bg-white px-2.5 py-1 text-[12px] text-ink-700 hover:border-navy-300 hover:bg-navy-50">
                {s}
              </button>
            ))}
          </div>
          <form
            className="flex items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault()
              send(input)
            }}
          >
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t.chat.placeholder}
              className="input-base"
              aria-label={t.chat.placeholder}
            />
            <Button type="submit" size="md" icon={<Send className="h-4 w-4" />} loading={mutation.isPending} aria-label={t.chat.send} />
          </form>
          <p className="mt-2 flex items-center gap-1 text-[10.5px] text-ink-400">
            <Cpu className="h-3 w-3" /> {lastEngine?.startsWith('llm') ? t.chat.engineLlm : t.chat.engineRules} · {t.chat.disclaimer}
          </p>
        </div>
      </aside>
    </div>
  )
}

export function AskAssistantButton({ label, className = '' }: { label?: string; className?: string }) {
  const { setOpen } = useChat()
  const { dict: t } = useLanguage()
  return (
    <Button variant="outline" size="sm" icon={<MessageSquareText className="h-4 w-4" />} onClick={() => setOpen(true)} className={className}>
      {label ?? t.chat.open}
    </Button>
  )
}
