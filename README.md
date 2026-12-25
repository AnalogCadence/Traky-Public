# Traky

Traky is an independent TV tracker. Search series, follow your Watchlist, see upcoming episodes, and log what you've watched. It does not stream video or include a friends feed or public reviews. TV metadata and available artwork are credited in the app to TVmaze and Trakt; Traky uses Trakt but is not endorsed or certified by Trakt.

## Run

Use Node 22+ and Expo SDK 56. Run `npm ci`, then `npm start`. Use `npm run web` for the browser, or a native development build for device testing. `npm test` runs the test suite. Settings → Appearance → Dark Mode is saved on the current device. On iOS 26 the installed app uses the SwiftUI Liquid Glass tab bar; Android, web and earlier iOS use the standard dock.

## Trakt

On Android or iPhone, use **Settings → Connect Trakt**. Traky opens Trakt in the system authentication browser and returns to the app. Traky does not ask for or store a Trakt password or client secret. It uses one-time PKCE and stores device tokens in Keychain or encrypted Android storage. Two-way sync is always on while connected. Only new actions for matched titles are sent to Trakt; older local activity and private notes aren’t uploaded. Use Disconnect in Settings to unlink.

The private development build uses `app.cueboard.preview://trakt/callback`; its URI must match in authorization and exchange. The optional web preview keeps its separate HTTPS origin and only stores its access token in the current browser tab. The public Trakt Client ID can be overridden using `EXPO_PUBLIC_TRAKT_CLIENT_ID`; do not add a client secret. A production Trakt app requires a verified HTTPS App Link/Universal Link, not the development scheme.

## iPhone releases

This source snapshot is the iPhone build repository. Run **Traky iPhone release** manually from the Actions tab. It tests the source, builds for arm64, verifies the IPA and publishes an unsigned device IPA with its SHA-256 checksum. Sign the IPA with your own sideloading tool.

Trakt authentication on iOS uses development access, subject to Trakt's account limits. The public source contains no signing credentials or user records.
