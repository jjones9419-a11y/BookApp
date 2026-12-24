# My Book Catalogue (Android PWA)

A private, on-device book catalogue Progressive Web App. Scan ISBN barcodes, look up book details, track reading status, ratings and notes — everything stays on your phone.

## Features

- **ISBN barcode scanning** (Android Chrome / supported browsers via BarcodeDetector)
- **Automatic metadata lookup** – Google Books first, Open Library fallback
- Cover images from Open Library (with Google fallback)
- Manual add / edit with full details and notes
- Reading statuses: To Read · Reading · Read · To Buy
- Ratings (for finished books), start & finish dates
- Grid and list views
- Search, genre filter, and sorting
- Dark mode
- Long-press quick actions and swipe between library views
- Local storage only (with safety copy)
- JSON backup & restore
- Offline app shell after first visit
- Shop links for books marked “To Buy”

## Install on Android

A Progressive Web App must be served from **HTTPS** for camera access and installation.

1. Create a free GitHub account (if needed).
2. Create a new public repository (or use this one).
3. Upload **all** the project files to the repository root.
4. In the repository go to **Settings → Pages**.
5. Under “Build and deployment” choose **Deploy from a branch**.
6. Select branch `main` and folder `/ (root)`, then Save.
7. Wait a minute or two for GitHub Pages to publish.
8. Open the HTTPS address in **Chrome** on your Android phone.
9. Tap the three-dot menu → **Install app** (or Add to Home screen).

## Files

| File | Purpose |
|------|---------|
| `index.html` | App shell & structure |
| `app.js` | All application logic |
| `style.css` | Styling (light + dark) |
| `sw.js` | Service worker (offline shell + cover caching) |
| `manifest.webmanifest` | PWA manifest |
| `icon.png` / `icon.svg` | App icons |

## Storage & Privacy

- Your entire catalogue lives in **this browser on this device** (localStorage).
- Nothing is uploaded to any account.
- ISBN lookups go to the public Google Books and Open Library APIs.
- Cover images are loaded from Open Library / Google.
- Export a JSON backup regularly. Clearing site data in Chrome will erase the catalogue.

## Tips

- If live barcode scanning is unavailable, just type the ISBN into the scan dialog.
- You can still add books manually while offline.
- The app is a starter / personal tool — it is not a Play Store APK.

## Data schema (for reference)

Each book is stored roughly like this:

```json
{
  "id": "uuid",
  "title": "...",
  "author": "...",
  "description": "...",
  "genre": "Fiction, Mystery",
  "year": "2020",
  "publisher": "...",
  "isbn": "978...",
  "format": "Paperback",
  "status": "To Read | Reading | Read | To Buy",
  "rating": 1-5 or null,
  "startedAt": "YYYY-MM-DD",
  "finishedAt": "YYYY-MM-DD",
  "notes": "...",
  "cover": "https://...",
  "added": 1710000000000
}
```

---

Enjoy your library!
