# Saanidhya Temple Events

A portrait-first temple events app. Guests can RSVP in a phone browser, and admins can use a shared six-digit PIN to post events and see attendee names. Convex stores events, responses, and short-lived admin sessions.

## Run locally

Install dependencies and set the Convex deployment URL in `.env.local`:

```dotenv
VITE_CONVEX_URL=https://your-deployment.convex.cloud
```

Run the app and Convex development deployment in separate terminals:

```bash
npm run dev
npx convex dev
```

Set the shared PIN on the Convex development deployment. The command prompts for the value so it does not appear in shell history:

```bash
npx convex env set ADMIN_PASSWORD
```

The PIN is checked by Convex and is never included in the web app. Admin sessions expire after seven days; locking the admin page revokes the current session.

Six-digit PINs are easy to guess, and this flow does not rate-limit failed attempts. Use it only for a small trusted admin group; use stronger authentication for sensitive attendee data.

## Deploy the web app to Vercel

1. Deploy the Convex functions and schema to a production Convex deployment with `npx convex deploy`.
2. Set `ADMIN_PASSWORD` in that production deployment's Convex environment to your six-digit PIN. Use `npx convex env set --prod ADMIN_PASSWORD` to set it interactively.
3. Import this repository into Vercel. Vercel detects Vite; the build command is `npm run build` and the output directory is `dist`.
4. Add `VITE_CONVEX_URL` to the Vercel project's Environment Variables, using the production deployment's `https://...convex.cloud` URL, then redeploy.

The `vercel.json` rewrite lets direct links such as `/admin` load the React app. Vercel hosts the static web app; Convex runs the shared database and admin checks separately.

## Android

The same portrait-first UI can also be packaged with Capacitor. Install Android Studio and JDK 21, set `VITE_CONVEX_URL`, then run:

```bash
npm run android:run
```

Other Android commands:

```bash
npm run android:sync
npm run android:open
```

## Preview without Convex

```bash
npm run dev
```

Without `VITE_CONVEX_URL`, the app uses local preview events and saves RSVPs on that device. Admin tools require Convex.

## Stack

- React, TypeScript, and Vite
- Convex for shared events, attendance, and PIN-protected admin access
- Capacitor for Android packaging
