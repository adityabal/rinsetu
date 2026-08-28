import React, { useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { Menu, X, LogOut, LayoutDashboard, UserCircle2, ShieldCheck } from 'lucide-react'
import { useAuth } from '@/context/AuthContext'
import { useT } from '@/i18n/LanguageContext'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { LogoMark } from './Logo'
import { GovBar } from './GovBar'

export function Navbar() {
  const { isAuthenticated, user, logout } = useAuth()
  const t = useT()
  const navigate = useNavigate()
  const location = useLocation()
  const [open, setOpen] = useState(false)
  const onLanding = location.pathname === '/'

  async function handleLogout() {
    await logout()
    setOpen(false)
    navigate('/')
  }

  const navLink = ({ isActive }: { isActive: boolean }) =>
    `border-b-2 px-1 pb-1 text-[13.5px] font-medium transition-colors ${isActive ? 'border-saffron-500 text-ink-900' : 'border-transparent text-ink-600 hover:border-ink-300 hover:text-ink-900'}`
  const anchor = 'border-b-2 border-transparent px-1 pb-1 text-[13.5px] font-medium text-ink-600 transition-colors hover:border-ink-300 hover:text-ink-900'

  return (
    <header className="sticky top-0 z-40">
      <GovBar />
      <div className="border-b border-ink-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-[68px] max-w-7xl items-center justify-between gap-6 px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-3" aria-label="RinSetu home">
            <LogoMark className="h-10 w-10" />
            <span className="flex flex-col leading-none">
              <span className="flex items-baseline gap-2">
                <span className="text-[20px] font-bold tracking-tight text-navy-900">RinSetu</span>
                <span className="text-[13px] font-medium text-saffron-700">ऋण सेतु</span>
              </span>
              <span className="mt-1 hidden text-[11px] text-ink-500 sm:block">{t.landing.heroKicker}</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-6 md:flex" aria-label="Primary">
            <NavLink to="/" end className={navLink}>{t.nav.home}</NavLink>
            {onLanding ? (
              <>
                <a href="#services" className={anchor}>{t.landing.servicesTitle}</a>
                <a href="#how-it-works" className={anchor}>{t.nav.howItWorks}</a>
                <a href="#schemes" className={anchor}>{t.nav.schemes}</a>
              </>
            ) : null}
            {isAuthenticated && <NavLink to="/dashboard" className={navLink}>{t.common.dashboard}</NavLink>}
          </nav>

          <div className="hidden items-center gap-2 md:flex">
            {isAuthenticated && user ? (
              <>
                <Link to="/profile" className="flex items-center gap-2 rounded-md border border-ink-200 bg-white px-2.5 py-1.5 text-[13px] font-medium text-ink-800 hover:bg-ink-50">
                  <UserCircle2 className="h-4 w-4 text-ink-500" />
                  <span className="max-w-[10rem] truncate">{user.name}</span>
                  {user.category && (
                    <Badge tone={user.category_verified ? 'success' : 'warning'} size="xs">
                      {user.category_verified && <ShieldCheck className="h-3 w-3" />}
                      {user.category}
                    </Badge>
                  )}
                </Link>
                <Button size="sm" variant="ghost" icon={<LogOut className="h-4 w-4" />} onClick={handleLogout} aria-label={t.common.logout} />
              </>
            ) : (
              <>
                <Link to="/login"><Button size="sm" variant="outline">{t.landing.ctaSignIn}</Button></Link>
                <Link to="/register"><Button size="sm">{t.common.register}</Button></Link>
              </>
            )}
          </div>

          <button className="rounded-md p-2 text-ink-700 hover:bg-ink-100 md:hidden" onClick={() => setOpen((v) => !v)} aria-label="Toggle menu" aria-expanded={open}>
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {open && (
          <div className="border-t border-ink-200 bg-white px-4 py-3 md:hidden">
            <div className="flex flex-col gap-1">
              <Link to="/" onClick={() => setOpen(false)} className="rounded-md px-3 py-2.5 text-sm font-medium text-ink-700 hover:bg-ink-50">{t.nav.home}</Link>
              {onLanding && (
                <>
                  <a href="#services" onClick={() => setOpen(false)} className="rounded-md px-3 py-2.5 text-sm font-medium text-ink-700 hover:bg-ink-50">{t.landing.servicesTitle}</a>
                  <a href="#how-it-works" onClick={() => setOpen(false)} className="rounded-md px-3 py-2.5 text-sm font-medium text-ink-700 hover:bg-ink-50">{t.nav.howItWorks}</a>
                  <a href="#schemes" onClick={() => setOpen(false)} className="rounded-md px-3 py-2.5 text-sm font-medium text-ink-700 hover:bg-ink-50">{t.nav.schemes}</a>
                </>
              )}
              {isAuthenticated ? (
                <>
                  <Link to="/dashboard" onClick={() => setOpen(false)} className="flex items-center gap-2 rounded-md px-3 py-2.5 text-sm font-medium text-ink-700 hover:bg-ink-50">
                    <LayoutDashboard className="h-4 w-4" /> {t.common.dashboard}
                  </Link>
                  <Link to="/profile" onClick={() => setOpen(false)} className="flex items-center gap-2 rounded-md px-3 py-2.5 text-sm font-medium text-ink-700 hover:bg-ink-50">
                    <UserCircle2 className="h-4 w-4" /> {t.common.profile}
                  </Link>
                  <button className="flex items-center gap-2 rounded-md px-3 py-2.5 text-left text-sm font-medium text-danger-600 hover:bg-danger-50" onClick={handleLogout}>
                    <LogOut className="h-4 w-4" /> {t.common.logout}
                  </button>
                </>
              ) : (
                <>
                  <Link to="/login" onClick={() => setOpen(false)} className="rounded-md px-3 py-2.5 text-sm font-medium text-ink-700 hover:bg-ink-50">{t.landing.ctaSignIn}</Link>
                  <Link to="/register" onClick={() => setOpen(false)} className="rounded-md px-3 py-2.5 text-sm font-medium text-navy-700 hover:bg-navy-50">{t.common.register}</Link>
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </header>
  )
}
