import React, { useEffect, useState } from 'react'
import Header from './components/Header'
import Hero from './components/Hero'
import SpendingTrajectory from './components/SpendingTrajectory'
import VerticalCAGR from './components/VerticalCAGR'
import IndustryProblems from './components/IndustryProblems'
import Solutions from './components/Solutions'
import ImplementationStrategy from './components/ImplementationStrategy'
import { CTASection, Footer } from './components/CTASection'
import EducationPage from './components/EducationPage'
import AutomationsPage from './components/AutomationsPage'
import WorkforcePage from './components/WorkforcePage'
import AboutPage from './components/AboutPage'
import ContactPage from './components/ContactPage'

const VALID_PAGES = ['home', 'education', 'automations', 'workforce', 'about', 'contact']

function pageFromHash() {
  if (typeof window === 'undefined') return 'home'
  const hash = window.location.hash.replace(/^#\/?/, '')
  return VALID_PAGES.includes(hash) ? hash : 'home'
}

export default function App() {
  const [page, setPage] = useState(pageFromHash)

  const navigate = (next) => {
    setPage(next)
    if (next === 'home') {
      if (window.location.hash) {
        window.history.replaceState(null, '', window.location.pathname + window.location.search)
      }
    } else if (window.location.hash !== '#' + next) {
      window.location.hash = next
    }
  }

  useEffect(() => {
    const onHash = () => setPage(pageFromHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  return (
    <div className="min-h-screen bg-[#050B18] text-slate-100 selection:bg-[#E8B4A0] selection:text-[#050B18] font-sans antialiased">
      <Header page={page} onNavigate={navigate} />
      <main>
        {page === 'home' && (
          <>
            <Hero onNavigate={navigate} />
            <SpendingTrajectory />
            <VerticalCAGR />
            <IndustryProblems />
            <Solutions />
            <ImplementationStrategy />
            <CTASection onNavigate={navigate} />
          </>
        )}
        {page === 'education' && <EducationPage onNavigate={navigate} />}
        {page === 'automations' && <AutomationsPage onNavigate={navigate} />}
        {page === 'workforce' && <WorkforcePage onNavigate={navigate} />}
        {page === 'about' && <AboutPage onNavigate={navigate} />}
        {page === 'contact' && <ContactPage onNavigate={navigate} />}
      </main>
      <Footer onNavigate={navigate} />
    </div>
  )
}
