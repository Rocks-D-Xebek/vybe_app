# VYBE rules

Expo SDK 58 / React Native / TypeScript app for Android (`in.vibenews.vybe`). AI server: one PHP file in `backend/`. Accounts and challenges: Supabase (`supabase/migrations`). Website: `web/site`.

## How to work (Karpathy guidelines; full text in the `karpathy-guidelines` skill)

1. **Think first.** State assumptions. If a request can mean two things, ask. If there is a simpler way, say so.
2. **Keep it simple.** Only what was asked. No extra options, layers or handling for things that cannot happen.
3. **Small changes.** Touch only the lines the task needs. Match the existing style. Mention unrelated problems, don't fix them silently.
4. **Prove it.** Decide how to check the work before starting, then check it.

## Save tokens

- Search for the part you need; don't read whole large files or print long logs.
- Edit files in place; don't rewrite them.
- Run independent checks together, once, after a group of changes.

## Project rules

- The owner is not a developer: plain words, short answers, simple examples.
- Never put keys or passwords in the repo or chat. The Gemini key lives only in the server's `config.php`.
- Check with `npx tsc --noEmit`. A push to `main` builds the phone app on GitHub; add `[skip ci]` when the app did not change.
- Database changes go in a new numbered migration with tests in `supabase/tests`. Never edit one that is already live.
- Store text and launch checklist: `docs/play-store/LISTING.md`. Only describe what works.
