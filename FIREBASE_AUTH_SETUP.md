# Firebase Google authentication setup

The current candidate portal contains a local preview login. These steps describe the production Firebase setup for replacing it with Google sign-in.

## 1. Create a Firebase project

1. Open the [Firebase Console](https://console.firebase.google.com/).
2. Select **Create a project**.
3. Name it for the site, such as `incozent-careers`.
4. Analytics can stay disabled for the first setup.

## 2. Register the web app

1. Open **Project settings**.
2. In **Your apps**, choose the web icon.
3. Register an app named `Incozent Careers`.
4. Copy the web configuration object. It is safe to expose this client configuration in the browser. Keep service-account keys private.

## 3. Enable Google sign-in

1. Open **Authentication → Sign-in method**.
2. Enable the **Google** provider.
3. Choose the support email and save.

## 4. Add authorized domains

In **Authentication → Settings → Authorized domains**, add each real hostname that serves the site, for example `incozent.in` and `www.incozent.in`. Add `localhost` only for local development. Do not add a domain that is not controlled by the project.

## 5. Install the Firebase web SDK

From the project directory, run:

```bash
npm install firebase
```

## 6. Create the Firebase client module

Create `my-app/src/lib/firebase.ts` and place the web config copied from Firebase in environment variables.

```ts
import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";

const app = initializeApp({
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
});

export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
```

Create a local `.env.local` file and add the values from the Firebase web config:

```text
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=...
VITE_FIREBASE_PROJECT_ID=...
VITE_FIREBASE_STORAGE_BUCKET=...
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...
```

Add `.env.local` to `.gitignore`. Never commit a Firebase service-account JSON file or an Admin SDK private key.

## 7. Connect the Google button

Use a popup on desktop and fall back to a redirect on mobile if needed:

```ts
import { signInWithPopup } from "firebase/auth";
import { auth, googleProvider } from "@/lib/firebase";

const result = await signInWithPopup(auth, googleProvider);
const idToken = await result.user.getIdToken();

await fetch("/api/candidate/session", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  credentials: "include",
  body: JSON.stringify({ idToken }),
});
```

The server must verify the ID token with the Firebase Admin SDK, then create the application session. Do not trust an email address sent directly by the browser. Store only the profile fields needed for candidate applications.

## 8. Create Firestore and publish the profile rules

Create a Cloud Firestore database in the Firebase console. Choose **Standard edition**, select a region close to your users, and start in production mode. Publish the rules from `firestore.rules` so each candidate can access only their own `candidateProfiles/{userId}` document.

The current Firebase console showed a temporary quota error while creating this database. Retry the setup after the project quota is available.

If you use the Firebase CLI, the rules can be deployed with:

```bash
npm install -g firebase-tools
firebase login
firebase use incozent-1d1b4
firebase init firestore
firebase deploy --only firestore:rules
```

## 9. Configure production environment variables

Add the Firebase values to the hosting provider's production environment. Use the same `VITE_` names used in `.env.local`, then rebuild and deploy the site. Add the production URL to Firebase's authorized domains before testing.

## 10. Test the complete flow

Test registration and sign-in with a test Google account, refresh the page, log out, sign back in, and confirm the profile persists. Also test a second account and verify that one account cannot read another account's profile.

