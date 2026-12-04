# ClaimShield AI

A consumer medical claim denial analyzer and appeal letter generator.

Paste a denial notice, Explanation of Benefits or itemized hospital bill. ClaimShield
names the denial type, shows the historical overturn rate, cites the federal rule that
governs it, lists the documents to attach, and drafts a ready-to-send appeal letter.

## What is in here

```
index.html      the page: hero, analyzer, how it works, denial types,
                assistant, deadlines, FAQ, footer
styles.css      design system: ink + mint palette, Instrument Serif display,
                reveal animations, print styles for the letter
app.js          loader, scroll reveals, counters, analyzer UI, copy/download/print
assistant.js    on-page assistant (fixed, reviewed playbook, no generative model)
lib/analyze.js  the denial playbook: 5 categories, keyword + CARC code matching,
                appeal letter builder (shared by every entry point)
api/analyze.js  POST /api/analyze -> JSON analysis (Vercel serverless function)
api/health.js   GET  /api/health  -> { status: "ok" }
server.js       local dev server on port 3000, same routes as production
assets/         favicon
```

No dependencies, no build step.

## Run locally

```
npm start          # http://localhost:3000
```

## Deploy

The Vercel project `claimshield-ai` is linked to this GitHub repo
(Nasty-Developer/claimshield-ai, production branch `main`), so pushing to `main`
deploys automatically.

Live: https://claimshield-ai-tanustore.vercel.app

## API

```
POST /api/analyze
{
  "text": "…",          // required, the denial notice text
  "patientName": "", "insurer": "", "claimNumber": "",
  "serviceDate": "", "amount": "", "denialCode": "CO-197"
}

200 -> {
  category, categoryKey, categoryShort,
  overturnRate, overturnLow, overturnHigh,
  plainEnglish, legalCitation,
  issues[], checklist[], documents[], appealLetter
}
400 -> { error: "Missing claim text" | "Invalid JSON payload" }
405 -> { error: "Method not allowed" }
```

`denialCode` accepts a CARC code and is used as a hint (197/15 prior auth,
50 medical necessity, 96/16 administrative, 97 duplicate). The notice text wins
when they disagree.

## The assistant

`assistant.js` is a rule-based assistant over a written playbook: denial
categories, deadlines, ERISA, external review, denial codes, documents, surprise
billing, privacy, and what it cannot answer. It deliberately does not use a
generative model, so citations are never invented. When a user pastes a denial it
calls `/api/analyze` and reports the category.

## Disclaimer

General information and document drafts, not legal or medical advice. Not
affiliated with any insurer.
