import React from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { Navbar } from './Navbar'
import { Footer } from './Footer'
import { BackendStatusBanner } from './BackendStatusBanner'
import { ChatDrawer, ChatLauncher } from '@/components/chat/ChatAssistant'

export function AppShell() {
  const { pathname } = useLocation()
  const minimalFooter = pathname.startsWith('/assessment') || pathname.startsWith('/report') || pathname.startsWith('/dashboard') || pathname.startsWith('/profile')
  return (
    <div className="flex min-h-screen flex-col bg-ink-50">
      <Navbar />
      <BackendStatusBanner />
      <main id="main" className="flex-1">
        <Outlet />
      </main>
      <ChatLauncher />
      <ChatDrawer />
      {minimalFooter ? (
        <footer className="border-t border-ink-200 bg-white px-4 py-4 text-center text-xs text-ink-500 print:hidden">
          RinSetu · SIH 2026 · SIH26092 · Guidance only — final terms are decided by the channel partner.
        </footer>
      ) : (
        <Footer />
      )}
    </div>
  )
}
