# Barista Till (iPhone & Android app)

The outlet app for the Barista × Student Pass coffee programme. Till staff sign in, pick their outlet, scan a student's Coffee Redeem QR, check the ticket and press **Confirm & serve**. It talks to the same API as the web till at `/barista/till`.

- Expo SDK 58 · React Native · TypeScript
- Signs in with a token kept in the phone's secure keychain (no cookies). The server only hands out that token when the request carries `X-Client: barista-till-app`.
- API address: `app.json` → `expo.extra.apiUrl` (default: the live site).

## Try it on a phone (no store needed)

```bash
cd mobile/barista-till
npm install
npx expo start
```

Scan the QR it prints with the **Expo Go** app (iPhone camera or Android Expo Go). Expo Go must support SDK 58.

## Build store apps

Builds run on Expo's cloud service (EAS), so no Xcode or Android Studio is needed.

1. Create a free account at expo.dev, then `npm install -g eas-cli` and `eas login`.
2. Link the project once: `eas init` (writes the project id into `app.json`).
3. **Test build for Android** (an `.apk` you can install directly):
   `eas build --profile preview --platform android`
4. **Store builds**:
   `eas build --profile production --platform all`
5. **Submit**:
   `eas submit --platform ios` (needs an Apple Developer account, USD 99/year)
   `eas submit --platform android` (needs a Google Play developer account, USD 25 once)

Bundle id / package: `lk.studentpass.baristatill`. Change it in `app.json` before the first store upload if you want a different one; it can't change afterwards.

## Before going to the stores

- **Artwork:** `assets/icon.png`, the Android icon and the splash logo are upscaled from barista.lk's small logo. Ask Barista for official high-resolution artwork (1024×1024 icon, vector logo) and replace them.
- **Permission to use the Barista brand** in a store listing should be covered by your agreement with Barista.
- Test scanning on a real iPhone and Android phone.

## Checks

```bash
npx tsc --noEmit
npx expo lint
npx expo-doctor
```
