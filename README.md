# Traky

Traky is an independent TV and movie tracker for Android. Find shows and films, see upcoming releases, and log what you've watched. It does not stream video or include public reviews. TV metadata and artwork are provided by TVmaze and Trakt where available; Traky uses Trakt but is not endorsed or certified by Trakt.

## Download

Get the latest signed APK from [GitHub Releases](https://github.com/AnalogCadence/Traky/releases/latest). Install updates over an existing release signed with the same certificate.

## Run

Use Node 22+ and Expo SDK 56. Run `npm ci`, then `npm start`. Use `npm test` for the test suite. Settings → Appearance lets you choose White, Dark Grey or Pitch Black. Traky has an animated, monochrome glass-inspired navigation dock.

## Trakt

Connect from Profile → Settings. Traky uses system browser authentication, PKCE and secure device token storage. It does not ask for a Trakt password or client secret. Two-way sync applies to new matched-title actions while connected; older local activity and private notes are not uploaded.

Android uses its registered HTTPS App Link and public OAuth client ID. Retaining the current production signing certificate is required for verified links and in-place updates. The optional web preview uses its own authorized origin.

## Notifications

In Profile → Settings → Notifications, enable Traky Announcements to opt into developer messages; new episode alerts are a separate preference. Announcements are delivered through Firebase Cloud Messaging on supported Android devices. No analytics SDK or server credentials are included, and no Trakt data, watch history, or user account IDs are uploaded to Firebase. FCM processes the device registration identifier needed to route messages. The Firebase client configuration identifies this public Android app and cannot send messages. Keep the local `google-services.json` file out of Git; the Android compile workflow restores it from an encrypted GitHub Actions secret.

For authorized developers, use Firebase Console → Messaging → Create campaign → Firebase Notification messages. Select **Topic**, enter `traky-announcements`, and set the Android notification channel to `traky-announcements` (or the custom data field `channelId` with that value). Do not target All users; topic targeting respects completed opt-outs. Disabling announcements may require a connection to finish unsubscribing; Android notification settings can silence the channel immediately. Use a test device before sending announcements.

## Builds and releases

Android Actions compile checks produce a candidate artifact for verification only, not for installation. Install only the production-signed APK in Releases. Use the manual **Traky Android sign and release** workflow with a successful native compile-check run ID to sign with the protected `android-production-signing` environment. Select Publish only when a new release is intended. The signing secrets are encrypted by GitHub, restricted to `main`, and are never stored in source code. The public source contains no signing credentials or user records.
