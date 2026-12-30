# Setup: Firebase and publishing

Done once. Use the Google account that should own the madrasa's data. No bank card is needed; if a page
asks for billing, stop, because this app does not use it. Console wording may differ slightly.

## Firebase

1. **Project.** https://console.firebase.google.com → create a project. Google Analytics is not needed.
   Leave it on the **Spark** (free) plan.
2. **Sign-in.** Authentication → Get started → Sign-in method → **Google** → Enable → Save.
3. **Allowed site.** Authentication → Settings → Authorized domains → add `enamulhaque028.github.io`.
4. **Database.** Firestore Database → Create database → Standard edition, default name, location `asia-south1`
   (Mumbai, closest to Bangladesh; it cannot be changed later) → **production mode**.
5. **App settings.** Project settings → Your apps → Web (`</>`) → register, without Firebase Hosting. Copy
   the `firebaseConfig` values into `src/config/firebase.ts` in place of `null`. They are not secret.
6. **Rules.** Firestore → Rules → replace everything with the contents of `firestore.rules` → Publish.
   Repeat whenever that file changes: publishing the website does not update the rules.
7. **First admin.** Firestore → Data → Start collection `members`. Document ID: the admin's Google email in
   small letters. Fields: `email` (string, the same), `name` (string), `role` (string, `admin`),
   `active` (**boolean**, `true`). Everyone else is added inside the app.

## GitHub Pages

1. Free accounts can publish only from a **public** repository. The code is public; the data is not.
2. Repository → Settings → Pages → Source: **GitHub Actions**.
3. Push to `main`. The workflow tests, builds and publishes to `https://enamulhaque028.github.io/madrasa-os/`.

## If something goes wrong

| What you see | Fix |
|---|---|
| "This account does not have access" | Check step 7: exact email in small letters, `active` is a boolean |
| `auth/unauthorized-domain` in the browser console | Step 3 |
| The sign-in window does not open | Allow pop-ups for the site |
| Pages do not load, permission errors | Step 6: publish the rules |
