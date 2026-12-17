import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import { App } from './App'
import { AuthProvider } from './lib/auth'
import './styles/global.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)

/** Start-Animation aus index.html: kurz zeigen, dann öffnet sich die App per Kreis. */
const splash = document.getElementById('splash')
if (splash) {
  const SHOW_MS = 1300 // ab Seitenaufruf gerechnet, inklusive Hereinspringen und Winken
  setTimeout(() => {
    splash.classList.add('splash--out')
    const remove = () => splash.remove()
    splash.addEventListener('animationend', (e) => { if (e.target === splash) remove() })
    setTimeout(remove, 900)
  }, Math.max(0, SHOW_MS - performance.now()))
}
