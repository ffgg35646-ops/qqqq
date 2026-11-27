# أثَر — Image & Video Forensics

Arabic RTL web application for inspecting image and video files.

## Features
- Upload a single image or video (up to 100 MB).
- Extract image EXIF, GPS, IPTC and XMP metadata.
- Display embedded GPS coordinates on a Google Maps map when present.
- Sample up to eight frames from uploaded videos in the browser for visual review.
- Optional AI vision analysis for scene descriptions, visible text, landmarks and tentative geographic clues.
- Export a JSON investigation report.
- Clearly separates embedded GPS evidence from visual location hypotheses.

## Run locally
```bash
npm install
npm run dev
```

## Optional AI visual analysis
Copy `.env.example` to `.env.local` and set:
```env
OPENAI_API_KEY=your_key
OPENAI_VISION_MODEL=gpt-4o-mini
```
Without this key, EXIF and GPS extraction still work; AI visual analysis is disabled. Never expose the API key in client-side code.

## Deploy
Import this repository into Vercel. Add the environment variables above in the project's server environment settings if AI analysis is required.

## Important limitations
- GPS is reported as confirmed only when coordinates are embedded in the file metadata.
- Visual location candidates are hypotheses, not verified coordinates.
- Video analysis currently samples up to eight frames in the browser; it does not perform full-motion object tracking or audio transcription.
- Files are processed in the request and are not saved to a permanent media store by this starter application.
