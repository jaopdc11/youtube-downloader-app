# YouTube Downloader

Web front end for downloading a YouTube video as MP4 (up to 720p) or its audio as MP3 (192 kbps).
Live at [youtubedl.jaopd.dev](https://youtubedl.jaopd.dev).

Built with React 19, TypeScript, Vite and Tailwind CSS 3.3.2. The interface is in Brazilian Portuguese.

## Development

```bash
npm install
npm run dev
```

| Variable | Default | Purpose |
|---|---|---|
| `VITE_API_URL` | `https://baixar.api.jaopd.dev` | Base URL of the download API |

Copy `.env.example` to `.env.local` to override it.

## Structure

| Path | Role |
|---|---|
| `src/api/baixar.ts` | The only module that talks to the API |
| `src/useDownload.ts` | Download lifecycle: request, progress, cancel, success, error |
| `src/link.ts` | Accepts and normalizes YouTube links |
| `src/analytics.ts` | Custom analytics events |
| `src/components/` | Form, status panel and icons |

## API

`POST /download` with `{ url, downloadType: "audio" | "video", finalName?, jobId? }` returns the file.
Errors are JSON with a `detail` message; 429 and 503 include `Retry-After`, shown as a countdown.
While the request is open, `GET /progress/{jobId}` is polled every 1.5 s for queue position, stage,
title and percentage. Aborting the request cancels the job on the server.

Service limits: 15 minutes and 350 MB per video, one download at a time and 6 per hour per IP.

## Analytics

Page views come from the self-hosted script in `index.html` (app `youtubedl`). Custom events:
`pedido_download`, `download_sucesso`, `download_erro` and `download_cancelado`, carrying only the
format, the duration in seconds and the error category. The video link, title and file name are never sent.

## Deploy

Every push to `main` builds the site and publishes it to GitHub Pages through
`.github/workflows/deploy.yml`. The custom domain lives in `public/CNAME`.

## Use

Download only content you have the right to download. This project is not affiliated with YouTube.
