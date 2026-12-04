# ClaimShield AI

Consumer medical claim denial analyzer and appeal letter generator.

Paste a denial notice, EOB or itemized bill and the app classifies the denial
type, shows the historical overturn rate and the applicable legal protection,
gives a plain-English explanation, a step-by-step action plan, and a
ready-to-send appeal letter (copy or download as .txt).

## Structure

```
index.html      single-page app (inline CSS + JS, includes an offline fallback)
lib/analyze.js  denial classification and appeal-letter generation (shared)
api/analyze.js  POST /api/analyze  -> JSON analysis (Vercel serverless function)
api/health.js   GET  /api/health   -> { status: "ok" }
server.js       local dev server on port 3000, same routes as production
vercel.json     clean URLs, no-store on /api/*
```

No dependencies, no build step.

## Run locally

```
npm start          # http://localhost:3000
```

## Deploy

The Vercel project `claimshield-ai` is linked to this GitHub repo
(Nasty-Developer/claimshield-ai, production branch `main`), so pushing to
`main` deploys automatically.

Live: https://claimshield-ai-tanustore.vercel.app

## API

```
POST /api/analyze
{ "text": "...", "patientName": "", "insurer": "", "claimNumber": "", "serviceDate": "", "amount": "" }

200 -> { category, overturnRate, plainEnglish, legalCitation, issues[], checklist[], appealLetter }
400 -> { error: "Missing claim text" | "Invalid JSON payload" }
405 -> { error: "Method not allowed" }
```
