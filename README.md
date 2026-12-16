# Rezeptbuch

Eine schlichte Rezepte-App als PWA: Rezeptbuch zum Durchblättern, gemeinsame Einkaufsliste
und Einlesen von Rezepten aus TikTok-Link, Screenshot oder Text.

**Stand:** Stufe 3 (gemeinsame Einkaufsliste mit Zusammenrechnen, Rezepte-Dropdown, eigenen Listen, Live-Abgleich und Abhaken ohne Netz; Rezeptbuch zum Blättern; Rezepte von Hand anlegen).

## Technik

- Vite, React, TypeScript, `vite-plugin-pwa`
- Supabase (Login, Postgres mit RLS, Realtime, Storage)
- Claude API für das Einlesen, nur serverseitig in einer Edge Function

## Supabase einrichten

1. Projekt auf supabase.com anlegen (Region Frankfurt).
2. **SQL Editor** → die Dateien aus `supabase/migrations/` der Reihe nach ausführen, jede als eigene Query.
3. **Authentication → Emails:** eigenes SMTP einrichten (der eingebaute Versand ignoriert eigene Vorlagen) und in der Vorlage „Magic Link or OTP“ `{{ .Token }}` aufnehmen. Die App meldet per Code an, weil ein Link auf dem iPhone in Safari statt in der PWA landen würde.
   **Authentication → Sign In / Providers → Email:** „Confirm email“ ausschalten. Der Code beweist schon, dass die Adresse stimmt.
4. **Authentication → URL Configuration:** Site URL auf die Adresse der App setzen.
5. **Settings → API:** URL und anon-Schlüssel in `.env` eintragen.

## Lokal starten

```bash
npm install
cp .env.example .env   # Supabase-Werte eintragen
npm run dev
```

Tests: `npm test`

Icons neu erzeugen (aus `public/logo.svg`): `npm run icons`

## Aufs iPhone

In Safari öffnen → Teilen → „Zum Home-Bildschirm“.
