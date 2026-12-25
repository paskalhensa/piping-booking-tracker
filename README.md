# Booking Tracker

A mobile-first Progressive Web App (PWA) for tracking bookings across four categories: **Hotel**, **Car**, **Registration**, and **Tickets**. Built with vanilla JavaScript and Firebase.

## Features

- **Four booking categories** — Hotel, Mobil (Car), Registrasi (Registration), Tiket (Tickets), each with tailored fields and color-coded cards
- **Google Sign-In** — Firebase Authentication with Google provider
- **CRUD operations** — Add, edit, delete; check once to mark done (grey, sinks to bottom), check again to complete into history
- **Card ordering** — active cards newest-added first; cards marked done sink below and keep event-date order
- **Bold text** — select text in Details, Notes, or an action step and press Ctrl+B (stored as `**text**`)
- **Search** — Real-time filtering across guest name, location, sales, and code
- **Activity log** — Per-booking one-line steps (e.g. `12 Des : Advise`), editable; long steps wrap onto the next line
- **Notes** — Inline editable notes on each booking
- **History view** — Toggle between active and completed bookings
- **Export/Import** — Export all data as JSON, formatted Word (.docx), or Excel (.xlsx, one sheet per tab); import from JSON backup
- **Offline support** — Service worker with cache-first strategy and Firestore persistent local cache
- **Installable PWA** — Manifest with icons, standalone mode, portrait orientation

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | Vanilla JavaScript (ES Modules), HTML, CSS |
| Auth & DB | Firebase Auth + Firestore (CDN v12.12.1) |
| Date picker | Flatpickr (CDN v4.6.13) |
| DOCX export | docx.js (CDN v8.5.0, loaded on demand) |
| Excel export | SheetJS (CDN v0.18.5, loaded on demand) |
| Offline | Service Worker + Firestore persistent cache |
| Build | None — served as static files |

## Project Structure

```
├── css/
│   └── styles.css          # All styles
├── js/
│   ├── app.js              # Entry point, event wiring, modals
│   ├── config.js           # Booking type definitions, DOCX & Excel column configs
│   ├── export.js           # JSON, DOCX & Excel export/import
│   ├── firebase.js         # Firebase init, auth, Firestore
│   ├── md.js               # Bold (**text**) ↔ HTML helpers for contenteditable fields
│   ├── services.js         # Firestore CRUD operations
│   ├── store.js            # In-memory state
│   └── ui.js               # Card rendering, history, form rendering
├── index.html              # Single-page app shell
├── manifest.json           # PWA manifest
├── sw.js                   # Service worker
├── icon-192.png            # PWA icon
└── icon-512.png            # PWA icon
```

## Getting Started

### Prerequisites

- A [Firebase](https://firebase.google.com/) project with **Authentication** (Google provider) and **Firestore** enabled
- Any static file server (Python, Node, nginx, etc.)

### Setup

1. Clone the repository
2. Update the Firebase config in [js/firebase.js](js/firebase.js) with your project's credentials
3. Serve the directory:

```bash
# Python 3
python -m http.server 8080

# Node
npx serve .

# Or deploy to Firebase Hosting
firebase deploy
```

4. Open `http://localhost:8080` in a browser (or local network for testing on mobile)

The app requires HTTPS or localhost for the service worker and PWA features to work.

## Firestore Data Model

Collection: `bookings`

| Field | Type | Description |
|---|---|---|
| `type` | `string` | `"hotel"`, `"mobil"`, `"registrasi"`, or `"tiket"` |
| `guest` | `string` | Guest/attendee name |
| `checkIn` | `string` | Check-in date (YYYY-MM-DD), empty for tiket |
| `checkOut` | `string` | Check-out date (YYYY-MM-DD), empty for tiket |
| `hotel` | `string` | Hotel name / location / event (label varies by type) |
| `sales` | `string` | Sales person |
| `code` | `string` | Region/division code |
| `notes` | `string` | Optional notes |
| `log` | `array` | One-line steps, e.g. `"12 Des : Advise"` |
| `done` | `boolean` | Completion status (true = archived to history) |
| `doneAt` | `string` | Completion date (YYYY-MM-DD) or null |
| `ready` | `boolean` | Marked done but not yet completed (grey, bottom of active list) |
| `readyAt` | `string` | Date marked done (YYYY-MM-DD) or null |
| `pendamping` | `string[]` | Companions (tiket type only) |
| `tiketDates` | `string[]` | Multiple dates (tiket type only) |
| `createdAt` | `number` | Added timestamp (ms epoch); orders active cards newest-first |

## Booking Types

| Type | Color | Date Fields | Extra Fields |
|---|---|---|---|
| Hotel | Blue | Check-in / Check-out | Hotel Name |
| Mobil | Red | Check-in / Check-out | Location |
| Registrasi | Yellow | Check-in / Check-out | Event |
| Tiket | Green | Multiple dates | Companions |
