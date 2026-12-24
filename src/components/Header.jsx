import React, { useState } from 'react'
import { ArrowRight, Menu, X } from 'lucide-react'

const NAV_ITEMS = [
  { id: 'home', label: 'Home' },
  { id: 'education', label: 'AI in Education' },
  { id: 'automations', label: 'AI Automations' },
  { id: 'campaign', label: 'AI Prompt Engineering', href: '/free-intro/' },
  { id: 'prompt', label: 'Prompt Generator', href: '/prompt' },
  { id: 'connect', label: 'Strykr Connect', href: '/connect' },
  { id: 'contact', label: 'Contact' },
]

export default function Header({ page, onNavigate }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  const go = (id) => {
    onNavigate(id)
    setMobileMenuOpen(false)
    window.scrollTo({ top: 0 })
  }

  return (
    <header className="sticky top-0 z-50 bg-[#050B18]/45 backdrop-blur-2xl backdrop-saturate-150 border-b border-white/10 shadow-[0_8px_30px_rgba(0,0,0,0.25),inset_0_1px_0_rgba(255,255,255,0.06)]">
      {/* Top Banner — scrolling messages */}
      <div className="top-marquee overflow-hidden bg-gradient-to-r from-[#0A1628] via-[#10223B] to-[#0A1628] border-b border-white/5">
        <div className="top-marquee-track py-2 text-xs sm:text-sm font-medium text-slate-300">
          {[0, 1].map((dup) => (
            <span
              key={dup}
              className={dup ? 'top-marquee-dup inline-flex items-center' : 'inline-flex items-center'}
              aria-hidden={dup ? true : undefined}
            >
              <span className="px-6">
                Have an expensive workflow, revenue gap, or workforce constraint?{' '}
                <button
                  onClick={() => go('contact')}
                  tabIndex={dup ? -1 : undefined}
                  className="text-[#E8B4A0] hover:underline inline-flex items-center gap-1 font-semibold transition-colors"
                >
                  Start with a 30-minute Operational Constraint Review
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </span>
              <span className="text-[#E8B4A0]">•</span>
              <span className="px-6">
                <a
                  href="/free-intro/"
                  tabIndex={dup ? -1 : undefined}
                  className="text-[#E8B4A0] hover:underline inline-flex items-center gap-1 font-semibold transition-colors"
                >
                  AI Prompt Engineering — free live workshop session, every Wed–Fri. Reserve your spot
                  <ArrowRight className="w-3.5 h-3.5" />
                </a>
              </span>
              <span className="text-[#E8B4A0]">•</span>
            </span>
          ))}
        </div>
      </div>

      {/* Main Navbar */}
      <div className="max-w-[88rem] mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20">

          {/* Logo */}
          <button onClick={() => go('home')} className="flex items-center gap-3 group">
            <img src="/logo-mark-white.png" alt="StRyKr Ai logo" width="411" height="334" className="h-9 w-auto group-hover:scale-105 transition-transform" />
            <span className="text-xl font-bold tracking-tight text-white flex items-center gap-1.5">
              <span><span className="text-[#E8B4A0]">S</span><span className="font-serif italic font-normal">t</span><span className="text-[#E8B4A0]">R</span><span className="font-serif italic font-normal">y</span><span className="text-[#E8B4A0]">K</span><span className="font-serif italic font-normal">r</span></span> <span className="font-serif italic font-normal text-[#E8B4A0]">Ai</span>
            </span>
          </button>

          {/* Desktop Navigation */}
          <nav className="hidden min-[1120px]:flex items-center gap-1">
            {NAV_ITEMS.map((item) => {
              const cls = `px-2 min-[1400px]:px-3 py-2.5 text-[13px] min-[1400px]:text-sm font-medium whitespace-nowrap rounded-full transition-all backdrop-blur-sm ${
                page === item.id
                  ? 'font-semibold text-white bg-[#2FC4B7]/15 border border-[#2FC4B7]/30 shadow-[0_0_20px_rgba(47,196,183,0.15)]'
                  : 'text-slate-300 hover:text-white hover:bg-white/5 border border-transparent'
              }`
              return item.href ? (
                <a key={item.id} href={item.href} className={cls}>{item.label}</a>
              ) : (
                <button key={item.id} onClick={() => go(item.id)} className={cls}>{item.label}</button>
              )
            })}
          </nav>

          {/* Right Action Button */}
          <div className="hidden xl:flex items-center">
            <button
              onClick={() => go('contact')}
              className="px-5 py-2.5 rounded-full text-xs whitespace-nowrap font-semibold btn-rose-glow transition-all duration-300"
            >
              Discuss a Business Constraint
            </button>
          </div>

          {/* Mobile menu button */}
          <div className="min-[1120px]:hidden flex items-center">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/5"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="min-[1120px]:hidden bg-[#0A1426] border-b border-white/10 px-4 pt-2 pb-6 space-y-2">
          {NAV_ITEMS.map((item) => {
            const cls = `block w-full text-left px-3 py-2 rounded-md text-base font-medium transition-colors ${
              page === item.id ? 'text-white bg-white/10' : 'text-slate-300 hover:text-white hover:bg-white/5'
            }`
            return item.href ? (
              <a key={item.id} href={item.href} className={cls}>{item.label}</a>
            ) : (
              <button key={item.id} onClick={() => go(item.id)} className={cls}>{item.label}</button>
            )
          })}
          <button
            onClick={() => go('contact')}
            className="block w-full text-center mt-4 px-5 py-3 rounded-full text-sm font-semibold btn-rose-glow"
          >
            Discuss a Business Constraint
          </button>
        </div>
      )}
    </header>
  )
}

