import { Component, StrictMode, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/hind-siliguri/400.css'
import '@fontsource/hind-siliguri/500.css'
import '@fontsource/hind-siliguri/600.css'
import '@fontsource/hind-siliguri/700.css'
import '@fontsource/noto-serif-bengali/700.css'
import './ui/theme.css'
import { App } from './app/App'
import { dictionaries } from './ui/i18n'

class CrashGuard extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() {
    if (!this.state.failed) return this.props.children
    const t = dictionaries[document.documentElement.lang === 'en' ? 'en' : 'bn']
    return <main className="grid min-h-dvh place-items-center p-6 text-center"><div><h1 className="mb-4 text-xl font-bold">{t['err.crash']}</h1><button type="button" className="btn-main" onClick={() => location.reload()}>{t['err.reload']}</button></div></main>
  }
}

createRoot(document.getElementById('root')!).render(<StrictMode><CrashGuard><App /></CrashGuard></StrictMode>)
