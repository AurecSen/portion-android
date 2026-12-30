# Setbook preview

Get [Setbook-preview.apk](https://github.com/AurecSen/portion-android/raw/refs/heads/setbook/Setbook-preview.apk) on Android. On a PC, open [Setbook-preview.html](Setbook-preview.html) by downloading it and opening the saved file in Chrome or Edge. Everything runs locally. A fresh copy starts with an empty log. The mobile preview is a separate Android package named Setbook Preview, so your regular app and training history stay in place.

## Using it

- Paste a routine with a day heading and one exercise per line. Try “Row 3 × 8–12 @ 20 kg, rest 90 sec”. Check the import, including skipped lines, and choose **Save & start**.
- For an unplanned session, tap **Pick exercises** and select them in order. Search also lets you create a new lift. Save a quick session as a routine when you finish.
- On the gym screen, tap a number to type, or use the plus and minus controls. Logging a set starts rest when more sets remain. The last set advances to the next unfinished lift. Undo takes you back to the set you just logged.
- On a complete lift the default rule checks the last set against the target. Assistance moves in the opposite direction. Below the minimum on two complete sessions at the same load, the suggestion drops one step. Use **Next weight** to override it.
- Data is local to the preview. It does not sync with the main app. The browser has a JSON export under **Plans → Preferences**. In the browser leave the page active for the timer. Android may delay alerts while asleep. These preview builds use disposable signing keys. Use test data.

## Verification

Run `node test.cjs` for the portable tests. Run `node mobile.cjs` with Chrome and playwright-core installed for the touch flow. Run `bash build.sh` on a Linux machine with JDK 17, Android SDK and build tools installed. Only the APK is used for distribution. There are no account keys, fitness services or network requests in the app.

This preview covers the revised workout flow. It handles training days, tables, lists, and common multiline prescriptions. Check any skipped lines before you train. It does not include the full long-form text importer or backup restoration from the main app.
