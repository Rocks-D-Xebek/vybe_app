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

SOLO CHALLENGES AND BADGES
Walk, run, lift, stretch, drink water and log meals to unlock badges.

TRACK YOUR DAY
Water, workouts, weight, sleep and mood in one place, with streaks and XP levels. Use the app without an account, or sign in to back up your progress.

VYBE PREMIUM
Get a personal AI food and workout plan, challenge anyone in any country, create group battles and play without monthly limits. Premium is a subscription billed through Google Play. Cancel any time in Play Store > Payments & subscriptions.

IMPORTANT
VYBE is not a medical device and does not diagnose, treat, cure or prevent any medical condition. Calories, nutrition and AI advice are estimates and can be wrong. Talk to a doctor or another qualified professional for medical advice, diagnosis or treatment, and before you change your diet or exercise.

Privacy: https://govybe.fit/privacy
Help: support@govybe.fit
```

**Graphics in this folder:** `icon-512.png`, `feature-graphic-1024x500.png`.
**Screenshots still needed:** at least 2, better 5-6, taken on a phone with the final app: Home, food scan result, food calculator, Mr. Vyb, Race, Community. Use your own real data, not other people's names or photos.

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

## Data safety answers

Collected means it leaves the phone. All data is encrypted on the way (HTTPS). People can ask for deletion.

| Data | Collected | Shared | Why | Optional? |
|---|---|---|---|---|
| Name, email | Yes | No | Account | Yes, the app works without an account |
| User IDs (username) | Yes | No | Account, social features | Yes |
| City and country typed by the user | Yes | No | Local challenges | Yes. Not phone location: no location permission |
| Health info and fitness info | Yes | No | App features, backup | Yes |
| Photos (food, fridge, label, avatar) | Yes, processed and not stored by us | No | App features | Yes |
| Messages to Mr. Vyb | Yes, as other user content | No | App features | Yes |
| Purchase history | Yes, once Premium is live | No | Premium | Yes |

Supabase, Google Gemini and RevenueCat work for us as service providers, so this is not "sharing" in Google's form. That holds only if the Gemini key is on the **paid tier**: Google may use free-tier content to improve its products. Check this before launch, and recheck this table if a service is added.

## Launch checklist

- [ ] Working Gemini key in the server's `config.php`, with billing switched on
- [ ] `supabase/migrations/0002_safety.sql` run on the live database (report, block, private invite codes)
- [ ] Website uploaded with `/delete-account`
- [ ] App tested on a phone: Google sign-in, email sign-in, food scan, invite link, challenge, report, block, delete account
- [ ] Supabase reachable on Jio and Airtel mobile data
- [ ] Own email sender (SMTP) in Supabase: the built-in one only sends a few emails per hour
- [ ] **Decide the Play Console account type first.** Google says "Health apps, such as medical apps and human subjects research apps" must use an *organization* account, and elsewhere counts fitness and nutrition trackers as health apps. It does not say clearly whether a non-medical tracker is included. An organization account needs a registered business and a free D-U-N-S number. Ask Google in writing before paying: https://support.google.com/googleplay/android-developer/gethelp (rule: https://support.google.com/googleplay/android-developer/answer/13634885)
- [ ] Play Console developer account, identity checked
- [ ] RevenueCat key in `app.json`, products made in Play Console
- [ ] Store build: `npx eas-cli build -p android --profile production` (turns off the Premium test switch automatically)
- [ ] The Google Play signing key needs no change for Google sign-in, because VYBE signs in through the browser
- [ ] Reviewer login: an email account reviewers can open without your phone
- [ ] Personal accounts only: closed test with 12 or more testers opted in for 14 days in a row, then apply for production
- [ ] Screenshots
- [ ] Check new reports regularly: Supabase > Table Editor > `user_reports`
