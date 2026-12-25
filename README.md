# Traky

Traky is an independent TV tracker. Find series, see upcoming episodes, and log what you've watched. It does not stream video or include public reviews. TV metadata and available artwork are credited in the app to TVmaze and Trakt; Traky uses Trakt but is not endorsed or certified by Trakt.

## Run

Use Node 22+ and Expo SDK 56. Run `npm ci`, then `npm start`. Use `npm test` for the test suite. Settings → Appearance lets you choose White, Dark Grey or Pitch Black. iOS 26 uses native Liquid Glass; Android has its own animated, neutral glass-inspired dock.

## Trakt

Connect from Profile → Settings. Traky uses system browser authentication, PKCE and secure device token storage. It does not ask for a Trakt password or client secret. Two-way sync applies to new matched-title actions while connected; older local activity and private notes are not uploaded.

Android uses its registered HTTPS App Link and public OAuth client ID. The app must retain the original signing certificate for verified links and in-place updates. iOS currently uses development authentication and its separate development callback. iOS releases remain unpublished until production login has been validated. The optional web preview uses its own authorized origin.

## Builds and releases

Android Actions compile checks produce a candidate artifact for verification only, not for installation. Install only the production-signed APK in Releases. Use the manual **Traky Android sign and release** workflow with a successful native compile-check run ID to sign with the protected `android-production-signing` environment. Select Publish only when a new release is intended. The signing secrets are encrypted by GitHub, restricted to `main`, and are never stored in source code. iPhone builds are manual and saved as drafts until production Trakt login is verified. The public source contains no signing credentials or user records.
