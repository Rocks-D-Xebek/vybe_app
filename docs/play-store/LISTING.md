# VYBE on Google Play: text to copy and answers to give

Only describe what works in the build you upload. Update this file when features change.

## Store listing

**App name** (max 30): `VYBE: AI Food & Fitness`

**Short description** (max 80): `Snap meals, count calories, race friends and train with an AI coach.`

**Full description** (max 4000):

```
Move different.

VYBE turns eating better and moving more into a game you play with your friends.

SNAP YOUR FOOD
Take a photo of your meal and get an estimate of calories, protein, carbs and fat. Scan a barcode or a nutrition label, or just type what you ate. Check the result and fix it before you save.

FOOD CALCULATOR
Pick a food, choose the amount in pieces, bowls, cups or grams, and see the nutrition change.

MR. VYB, YOUR AI COACH
Ask for a quick workout, a high-protein snack or ideas from what is in your fridge.

RACE YOUR FRIENDS
Add friends by @username or an invite link. Start a 1v1 challenge, log your progress and climb the leaderboard.

GPS RUNS, WALKS AND RIDES
Measure your distance and pace, even with your phone locked. Results go straight into your live challenges. Watch your route draw itself in neon while you move. It stays on your phone and is deleted when you finish.

WATCHES AND HEALTH APPS
Connect Health Connect to bring in steps, workouts, sleep and weight from apps that share with it.

REMINDERS THAT KNOW YOUR DAY
Switch on reminders that show the calories, protein and water you have left, and your duel score.

BADGES AND LEVELS
Win 3D badges for challenges and duels. Take them from Bronze to Silver, Gold and Diamond.

SHARE YOUR PROGRESS
Post photos that only your VYBE friends can see. Or share photos and videos to other apps with the VYBE logo on them.

BATTLE VIDEOS
Record a set of push-ups or squats and get a clip with your score on it, ready to share.

SOLO CHALLENGES AND BADGES
Walk, run, lift, stretch, drink water and log meals to unlock badges.

TRACK YOUR DAY
Water, workouts, weight, sleep and mood in one place, with streaks and XP levels. Use the app without an account, or sign in to back up your progress.

IMPORTANT
VYBE is not a medical device and does not diagnose, treat, cure or prevent any medical condition. Calories, nutrition and AI advice are estimates and can be wrong. Talk to a doctor or another qualified professional for medical advice, diagnosis or treatment, and before you change your diet or exercise.

Privacy: https://govybe.fit/privacy
Help: support@govybe.fit
```

**Add this paragraph only when Premium can really be bought** (version 1 launches without it):

```
VYBE PREMIUM
Get a personal AI food and workout plan, challenge anyone in any country, create group battles and play without monthly limits. Premium is a subscription billed through Google Play. Cancel any time in Play Store > Payments & subscriptions.
```

**Graphics in this folder:** `icon-512.png`, `feature-graphic-1024x500.png`.
**Screenshots:** six in `screenshots/` (1080 x 1920), made from the app's browser version with made-up demo data. Add one of Mr. Vyb and one food scan from a phone once the AI key works, and replace any that look different on the phone.

**Category:** Health & Fitness. **Contact email:** support@govybe.fit. **Website:** https://govybe.fit

## App content answers

| Section | Answer |
|---|---|
| Privacy policy | https://govybe.fit/privacy |
| Account deletion link | https://govybe.fit/delete-account (must be live first) |
| Ads | No ads |
| App access | Some features need sign-in. Give Google's reviewers a test login (see checklist) |
| Target audience | 13 and over. Choose only age groups 13-15, 16-17 and 18+. Choosing 18+ only is simpler to review |
| Health apps declaration | Activity and fitness; Nutrition and weight management; also sleep and stress/mood if those boxes are offered. Not a medical device |
| AI-generated content | Yes. People can report an answer with "Report" under each Mr. Vyb message |
| User interaction | Yes: usernames, names, challenges. People can report and block |
| News / government / financial features | No |

**Foreground service (location):** Play Console will ask about this. Choose "user-initiated location sharing / fitness tracking". Answer: *"The user taps Start to measure a run, walk or ride. VYBE shows a notification while it counts distance, including with the screen locked, and stops when the user taps Finish or Discard."* Google also wants a short screen recording of this: start a run, lock and unlock the phone, tap Finish.

**Health Connect (in "Health apps"):** VYBE only reads. Paste one reason for each type:

| Type | Reason |
|---|---|
| Steps | *Shows today's steps against the user's daily step goal on the Home screen.* |
| Exercise | *Adds workouts from the user's watch or other apps to their VYBE workout log, active minutes and calories, and lets them add a workout to a challenge.* |
| Sleep | *Shows hours slept on the Home screen, so the user does not have to type it.* |
| Weight | *Updates the weight trend and the calories-burned estimate, which depends on body weight.* |

Google reviews this and does not say how long it takes.

## Data safety answers

Collected means it leaves the phone. All data is encrypted on the way (HTTPS). People can ask for deletion.

| Data | Collected | Shared | Why | Optional? |
|---|---|---|---|---|
| Name, email | Yes | No | Account | Yes, the app works without an account |
| User IDs (username) | Yes | No | Account, social features | Yes |
| City and country typed by the user | Yes | No | Local challenges | Yes. Not phone location |
| Phone location (GPS runs) | No: used on the phone only, never sent. The distance counts as fitness info | No | Distance | Yes |
| Health info and fitness info | Yes | No | App features, backup | Yes |
| Photos (food, fridge, label, avatar) | Yes, processed and not stored by us | No | App features | Yes |
| AI avatar made from a selfie, if chosen as avatar | Yes, stored until changed or deleted | No: the user chooses to show it to other users | Social features | Yes |
| Photos posted to friends, captions, likes | Yes, stored until deleted | No: the user chooses to show them to friends | Social features | Yes |
| Messages to Mr. Vyb | Yes, as other user content | No | App features | Yes |
| Purchase history | Yes, once Premium is live | No | Premium | Yes |

Supabase, Google Gemini and RevenueCat work for us as service providers, so this is not "sharing" in Google's form. That holds only if the Gemini key is on the **paid tier**: Google may use free-tier content to improve its products. Check this before launch, and recheck this table if a service is added.

## Launch checklist

- [ ] Working Gemini key in the server's `config.php`, with billing switched on
- [x] `supabase/migrations/0002_safety.sql` run on the live database (report, block, private invite codes)
- [x] `supabase/migrations/0003_reps.sql` run on the live database
- [x] Website uploaded again: the privacy page covers GPS and battle videos
- [x] Website uploaded with the Health Connect text
- [x] `supabase/migrations/0004_feed.sql` run on the live database (friends' photos)
- [x] `supabase/migrations/0007_avatars.sql` run on the live database (AI avatars), and the website uploaded with the avatar and route text
- [ ] Live route, race track and AI avatar tested on a phone
- [x] Website uploaded with the friends' photos text (privacy and terms)
- [ ] Someone checks Supabase → Table Editor → `post_reports` and `user_reports` every day. To take a photo down, set `hidden` to true in `posts`
- [ ] Content rating form: say yes to "users can interact" and "users can share content"
- [ ] Post, like, report, delete and share with logo (photo and video) tested on a phone
- [ ] Health Connect tested on a phone with a watch or fitness app
- [ ] GPS run and battle video tested on a phone
- [x] Website uploaded with `/delete-account`
- [ ] App tested on a phone: Google sign-in, email sign-in, food scan, invite link, challenge, report, block, delete account
- [ ] Supabase reachable on Jio and Airtel mobile data
- [ ] Own email sender (SMTP) in Supabase: the built-in one only sends a few emails per hour
- [ ] **Account type.** The owner has a personal account (VibeNews is in closed testing there) and a D-U-N-S number.
  - Google may require an *organization* account for health apps, and does not say clearly whether a fitness tracker counts: https://support.google.com/googleplay/android-developer/answer/13634885
  - A personal account can be changed to an organization account. It needs a verified organization website and a payments profile whose name and address match D&B. It cannot be changed back: https://support.google.com/googleplay/android-developer/answer/16260648
  - Google says to wait at least 72 hours after the change before submitting a new app.
  - Google's pages do not say what happens to a running closed test. Ask support in Play Console before changing.
- [ ] RevenueCat key in `app.json`, products made in Play Console
- [ ] Store build: `npx eas-cli build -p android --profile production` (turns off the Premium test switch automatically)
- [ ] The Google Play signing key needs no change for Google sign-in, because VYBE signs in through the browser
- [ ] Reviewer login: an email account reviewers can open without your phone
- [ ] Personal accounts only: closed test with 12 or more testers opted in for 14 days in a row, then apply for production
- [x] Screenshots (six; a phone version is better if anything looks different)
- [ ] Check new reports regularly: Supabase > Table Editor > `user_reports`
