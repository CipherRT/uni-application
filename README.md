# Uni/27

My Fall 2027 university application planner as an Android app: deadlines as a "now playing" queue, every school, a calendar, documents to collect and money. 1-bit dither meets Fukibokashi, with Tora the tiger cub.

## Get the app

1. On your phone, open this repo's **Releases** and download `Uni27.apk` from the newest build.
2. Open it. Android asks to allow installs from your browser or Files app once.
3. To update, install the newer APK over the old one. Your progress stays, because every build is signed with the same key.

Everything is saved on the phone. Use the **C** button (top right) to copy a backup now and then.

## How it's built

- `www/` is the whole app: plain HTML, CSS and JavaScript, no build step. `www/data.js` holds the schools, dates and documents. Edit it to update the facts.
- Capacitor wraps `www/` into an Android app.
- `.github/workflows/android.yml` builds the APK on every push to `main` and publishes it as a release.
- `android-extras/` holds the icon and the fixed debug signing key. This is a personal app, not a Play Store build.

To try it on a computer, open `www/index.html` in a browser.
