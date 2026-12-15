import { useState, type FormEvent } from 'react'
import { Orbs } from '../components/Orbs'
import { supabase } from '../lib/supabase'
import { errorText } from '../lib/auth'

export function Login() {
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [step, setStep] = useState<'email' | 'code'>('email')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function sendCode(e: FormEvent) {
    e.preventDefault()
    if (!supabase) return
    setBusy(true)
    setError(null)
    const { error } = await supabase.auth.signInWithOtp({ email: email.trim() })
    setBusy(false)
    if (error) return setError(errorText(error))
    setStep('code')
  }

  async function verify(e: FormEvent) {
    e.preventDefault()
    if (!supabase) return
    setBusy(true)
    setError(null)
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email' })
    setBusy(false)
    if (error) setError(errorText(error))
    // Bei Erfolg schaltet AuthProvider weiter.
  }

  return (
    <>
      <Orbs variant="rezeptbuch" />
      <main className="page page--centered">
        <h1 className="page-title">Rezeptbuch</h1>
        {step === 'email' ? (
          <form className="card glass stack" onSubmit={sendCode}>
            <p className="page-lead">Melde dich mit deiner E-Mail an. Du bekommst einen Code zum Eintippen.</p>
            <label className="field-label" htmlFor="email">E-Mail</label>
            <input id="email" className="field glass" type="email" autoComplete="email" inputMode="email"
              required value={email} onChange={(e) => setEmail(e.target.value)} />
            <button className="btn-primary" disabled={busy}>{busy ? 'Sende …' : 'Code schicken'}</button>
            {error && <p className="error" role="alert">{error}</p>}
          </form>
        ) : (
          <form className="card glass stack" onSubmit={verify}>
            <p className="page-lead">Wir haben dir einen Code an <b>{email}</b> geschickt.</p>
            <label className="field-label" htmlFor="code">Code aus der E-Mail</label>
            <input id="code" className="field glass field--code" inputMode="numeric" autoComplete="one-time-code"
              pattern="[0-9]{6,8}" maxLength={8} required value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
            <button className="btn-primary" disabled={busy}>{busy ? 'Prüfe …' : 'Anmelden'}</button>
            <button type="button" className="btn-ghost" onClick={() => { setStep('email'); setCode(''); setError(null) }}>
              Andere E-Mail
            </button>
            {error && <p className="error" role="alert">{error}</p>}
          </form>
        )}
      </main>
    </>
  )
}
