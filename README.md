# APUSHify

AP US History study app for Units 1–9 (1491–present). Practice multiple-choice questions, review flashcards, and track accuracy across five categories: Domestic Policy, Foreign Policy, Acts, Supreme Court Cases, and Other.

## What it does

- Sign in, set a school on first launch, and keep a study streak.
- Home shows a next-review unit, quick links, and which of the nine units have been practiced.
- Practice generates five APUSH-style questions at a time from shared notes, with explanations and a deeper historical write-up.
- Cards generates a matching flashcard deck you can flip through.
- Growth shows overall accuracy, a focus recommendation, and per-unit and per-category stats.
- Profile stores the avatar, school, theme, and an admin note importer.

Questions and cards are generated through the local server, which rotates Gemini keys and can fall back to OpenRouter.

## Run locally

1. Install dependencies: `npm install`
2. Copy `.env.example` to `.env` and fill in `GEMINI_API_KEY` (optional backup keys and `OPENROUTER_API_KEY`).
3. Start the app: `npm run dev`
4. Open `http://localhost:3000`
