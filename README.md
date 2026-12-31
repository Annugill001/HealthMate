# Health Mate (Arogya)

A personal health tracking web app with a Spring Boot backend, plus lightweight Android and macOS wrappers that load the live app.

**Live Web App:** https://health-mate-nu-tan.vercel.app/

## Downloads

Pre-built installers are published on the [latest release](https://github.com/Annugill001/HealthMate/releases/tag/latest):

- **Android (`.apk`)**: [HealthMate-Android.apk](https://github.com/Annugill001/HealthMate/releases/download/latest/HealthMate-Android.apk) — open on your phone and allow installing from browser/files.
- **macOS (`.dmg`, Apple Silicon & Intel)**: [HealthMate-macOS.dmg](https://github.com/Annugill001/HealthMate/releases/download/latest/HealthMate-macOS.dmg) — drag **Health Mate** into **Applications**. On first launch, right-click → **Open** (or allow it in **System Settings → Privacy & Security**) because the build is unsigned.

Both wrappers point to the deployed web app, so web updates show up without reinstalling.

## Features

- **Daily Health Score:** Checklist-based score calculator (0–100) for water, meals, exercise, sleep, unwinding, and diet.
- **Medication Alarms:** 24-hour scheduled reminders with Web Audio beep loop, Web Speech voice prompt, banner alert, and browser notifications.
- **Sleep Tracker:** Live session timer that logs duration and sleep quality rating.
- **Symptom Checker & Health Chat:** Streams responses over Server-Sent Events (SSE) from the Spring Boot backend with short-term caching and quick fallback to standard JSON endpoints.
- **Nearby Hospitals:** Uses browser geolocation (with a fallback area coordinate) and OpenStreetMap Overpass/Nominatim to sort nearby hospitals and clinics by distance.
- **Health Records:** Local record table for prescriptions, lab reports, and symptom checks stored in `localStorage`.
- **Responsive Layout:** Adapts between desktop sidebar layout and mobile horizontal tab navigation.

## Project Structure

```text
HealthMate/
├── index.html, style.css, script.js   # Frontend (deployed on Vercel)
├── arogya-backend/                    # Java 21 + Spring Boot backend (deployed on Render)
│   └── src/main/java/com/arogya/
├── android-app/                       # Native Android WebView wrapper
├── macos-app/                         # Native Swift WKWebView macOS wrapper
├── database/schema.sql                # Reference SQL schema
└── .github/workflows/                 # App builds and backend keep-alive cron
```

## Tech Stack

- **Frontend:** HTML5, CSS3, Vanilla JavaScript (ES6+), Web Speech API, Web Audio API, Geolocation API, Notifications API
- **Backend:** Java 21, Spring Boot, Spring Data JPA, H2 in-memory DB, JDK `HttpClient` (HTTP/2), `SseEmitter`
- **Desktop / Mobile:** Android WebView (Gradle), macOS WKWebView (Swift, universal `arm64` + `x86_64`)
- **Hosting & CI:** Vercel (frontend), Render (backend + Docker), GitHub Actions (APK/DMG release builds and `/api/health` keep-alive ping)

## Running Locally

### 1. Clone the repo

```bash
git clone https://github.com/Annugill001/HealthMate.git
cd HealthMate
```

### 2. Frontend

Open `index.html` in a browser or serve it with any static server:

```bash
python3 -m http.server 8000
```

### 3. Backend

```bash
cd arogya-backend
export GEMINI_API_KEY="your-api-key"
mvn spring-boot:run
```

The backend exposes:
- `GET /api/health`
- `POST /api/symptoms/analyze` and `POST /api/symptoms/analyze/stream`
- `POST /api/support/chat` and `POST /api/support/chat/stream`

### 4. Build macOS DMG locally (optional)

```bash
cd macos-app
./build-dmg.sh
```

Output is written to `macos-app/build/HealthMate-macOS.dmg`.

## Author

Made by **Annu Gill**
