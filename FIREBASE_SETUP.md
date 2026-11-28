# Firebase Setup (optional cloud backup)

Pocket Money Tracker works fully offline with no account needed. Signing in via
the **Account** tab additionally backs up your entries and loans to Firebase so
they sync across devices. This is entirely optional.

To enable it, create your own free Firebase project and fill in `.env`:

## 1. Create a Firebase project

Go to [console.firebase.google.com](https://console.firebase.google.com) → **Add project**
→ give it a name → you can disable Google Analytics, it's not needed.

## 2. Enable Email/Password sign-in

In the project console: **Authentication** → **Sign-in method** → enable the
**Email/Password** provider.

## 3. Create a Firestore database

**Firestore Database** → **Create database** → start in **production mode**
→ pick a region close to you.

## 4. Set security rules

Still in Firestore, go to the **Rules** tab and replace the contents with:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{uid} {
      allow read, write: if request.auth != null && request.auth.uid == uid;
    }
  }
}
```

This means each signed-in user can only read and write their own backup
document — nothing else is allowed. Click **Publish**.

## 5. Register a web app and get your config

**Project settings** (gear icon) → **General** → under "Your apps" click the
**Web** (`</>`) icon → register the app (no hosting setup needed) → Firebase
shows you a `firebaseConfig` object like:

```js
const firebaseConfig = {
  apiKey: "...",
  authDomain: "...",
  projectId: "...",
  storageBucket: "...",
  messagingSenderId: "...",
  appId: "...",
};
```

## 6. Fill in `.env`

Copy `.env.example` to `.env` in the project root, then map each value:

| `.env` variable                          | from `firebaseConfig` |
| ----------------------------------------- | ---------------------- |
| `EXPO_PUBLIC_FIREBASE_API_KEY`            | `apiKey`                |
| `EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN`        | `authDomain`            |
| `EXPO_PUBLIC_FIREBASE_PROJECT_ID`         | `projectId`             |
| `EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET`     | `storageBucket`         |
| `EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID`| `messagingSenderId`     |
| `EXPO_PUBLIC_FIREBASE_APP_ID`             | `appId`                 |

These are public client-side identifiers, not secrets — Firebase security
comes from the rules in step 4, not from hiding these values. They're still
kept out of git (`.env` is gitignored) to keep your project ID private.

Restart `expo start` after editing `.env` — env vars are inlined when the
app bundle is built.

That's it — open the **Account** tab in the app, create an account or sign
in, and your data will start syncing.
