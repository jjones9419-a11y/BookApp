# My Book Catalogue (Android PWA)

## Included
- ISBN barcode scanning using the Android browser camera (where BarcodeDetector is supported)
- Google Books lookup for title, author, description, cover, publisher, year and categories
- Manual add/edit, book details and notes
- Grid/bookshelf and list views, search and sorting
- Local device storage, JSON backup and restore
- Offline app shell after first visit

## Install on Android
A Progressive Web App must be served from HTTPS for camera access and installation. The simplest route:
1. Create a free GitHub account if you do not already have one.
2. Create a new public repository, e.g. `my-book-catalogue`.
3. Upload all four files in this folder to the repository root.
4. In the repository, open Settings -> Pages. Choose deploy from branch, select `main` and `/ (root)`, then Save.
5. Wait for GitHub Pages to publish the HTTPS address.
6. Open that address in Chrome on your Android phone.
7. Tap Chrome's three-dot menu -> Install app (or Add to Home screen).

## Storage and privacy
Your catalogue is stored in this browser on this phone using localStorage. It is not uploaded to an account. Book lookups send the ISBN to Google Books and use its public Books API. Book cover images may load from Google's image servers. Export a JSON backup regularly; clearing Chrome site data can erase the catalogue.

## Notes
- Barcode scanning requires camera permission and a supported Android browser. If the scanner is unavailable, type the ISBN into the scan dialog.
- Book lookup requires an internet connection. You can still add books manually while offline.
- This is a starter app, not a Play Store APK. It installs from its HTTPS website as a home-screen app.
