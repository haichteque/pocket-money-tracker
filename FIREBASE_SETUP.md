# Firebase Setup (optional cloud backup)

Pocket Money Tracker works fully offline with no account needed. Signing in via
the **Account** tab additionally backs up your entries and loans to Firebase and
keeps them in sync across devices, including deletions. This is entirely optional.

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

Still in Firestore, go to the **Rules** tab, replace the contents with the
contents of [`firestore.rules`](./firestore.rules) from this repo, and click
**Publish**.

Each signed-in user can only read and write their own records
(`users/{uid}/entries/*` and `users/{uid}/loans/*`) — nothing else is allowed.

> **Upgrading from an earlier version of this guide?** Older instructions used
> a rule for a single `users/{uid}` document. Data is now stored as one
> document per entry/loan, so you must publish the new rules or the Account
> tab will report a permission error. The old `users/{uid}` document is no
> longer used and can be deleted from the Firestore console.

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

## How sync behaves

- Changes sync in both directions in real time while you're signed in.
- Deletions sync too. Deletion markers are kept for 180 days; a device that
  stays offline longer than that and still holds a deleted record could bring
  it back.
- The newest edit to a record wins (based on device clocks). If the same entry
  is edited on two devices at once, the later edit replaces the earlier one.
- Signing in on a device that already holds another account's data clears that
  data first, so accounts never mix. Data is safe in the cloud of the account it
  belonged to.
- The Account tab shows whether sync is working, and why if it isn't.
