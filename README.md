# APUSHify

AP US History study app for Units 1–9 (1491–present). Practice multiple-choice questions, review missed questions, study flashcards, and track accuracy across five categories: Domestic Policy, Foreign Policy, Acts, Supreme Court Cases, and Other.

## What it does

- Sign in with Google, set a school on first launch, and keep a study streak. One streak freeze can save a missed day.
- Try a sample without an account. Guests get offline questions and cards.
- Home shows a next-review unit, quick links, and study stats. When questions are due, Review serves those saved missed questions.
- Practice generates five APUSH-style questions at a time from shared notes, with explanations, a cached Deep Dive, and seen-question filtering so questions do not repeat. It prefetches the next set at 3 remaining.
- Cards generates a five-card deck. Mark each card Got it or Again. Decks are saved so you can reopen them, and Again cards go to a Review cards queue.
- Progress shows XP levels for each unit, a weekly activity chart, per-category accuracy, and a unit sheet with accuracy, weak skills, and focus drills.
- Me stores Marlo's look, the streak badge, avatar, school, theme, Quiet mode, and (for admins) the note importer. The Wardrobe sells hats, shirts, and bottoms for tokens earned by studying.
- Progress, wallet, mastery, saved decks, streak, and stats sync to Firestore for signed-in users.
- A Report button after each answer sends bad questions to admins.

Questions and cards are generated through the local server. It tries Groq free models first, then OpenRouter free models. The endpoint needs a Firebase sign-in token and allows 20 requests per minute per user by default.

## Run locally

1. Install dependencies: `npm install`
2. Copy `.env.example` to `.env` and fill in `OPENROUTER_API_KEY` and/or `GROQ_API_KEY`.
3. Publish `firestore.rules` in the Firebase console. Cloud sync and question reports need it.
4. Start the app: `npm run dev`
5. Open `http://localhost:3000`
