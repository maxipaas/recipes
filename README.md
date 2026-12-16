# Rezeptbuch

Eine schlichte Rezepte-App als PWA: Rezeptbuch zum Durchblättern, gemeinsame Einkaufsliste
und Einlesen von Rezepten aus TikTok-Link, Screenshot oder Text.

**Stand:** Stufe 5 (Rezepte aus Screenshots und Text mit Claude Haiku einlesen, Link von TikTok, Instagram & Co. als Quelle; die App ruft diese Seiten nie selbst ab; gemeinsame Einkaufsliste mit Zusammenrechnen, Rezepte-Dropdown, eigenen Listen, Live-Abgleich und Abhaken ohne Netz; Rezeptbuch zum Blättern; Rezepte von Hand anlegen).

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
6. **Einlesen mit Claude:** Auf platform.claude.com einen API Key anlegen. In Supabase unter **Edge Functions → Secrets** als `ANTHROPIC_API_KEY` speichern (nie in die App oder ins Repo). Dann die Funktion `extract-recipe` aus `supabase/functions/extract-recipe/index.ts` anlegen und bei ihr „Verify JWT with legacy secret“ ausschalten: Sie prüft die Anmeldung selbst, dazu Haushalt und eine Nutzungsgrenze pro Person.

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
