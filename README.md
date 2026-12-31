# [Morning song queue](https://songs.tp.aitji.xyz/)

morning song queue / student request + PR control

- `public/` and `web.js` serve the [student form](https://songs.tp.aitji.xyz/) and [admin controls](https://songs.tp.aitji.xyz/pr) on `morning-song-queue-web`.
- `/api/*` goes to `morning-song-queue-api` through the `API` service binding, including the live `/api/events` stream.
- `worker/` uses the existing `morning-song-queue` D1 database and one `MORNING_ROOM` Durable Object per Bangkok date.

## local dev

```bash
# api :8787 + web :5173 (first run: setup auto)
npm run dev
# same / phone on same wifi -> http://<pc-ip>:5173
npm run dev:lan
```

The first run creates an ignored `worker/.dev.vars` with a local admin password. Keep `DEV=1` local. The dev server uses port 8787 for the API.

## checks and deployment

Run from the repository root with Node 22 or newer.

```sh
npm --prefix worker ci
npm --prefix worker run typecheck
npm --prefix worker test
npm --prefix worker run deploy -- --dry-run
npm run deploy:web -- --dry-run
```

The test runs both Workers with isolated D1 and Durable Object state. It simulates Turnstile and video metadata locally.

Use `npm --prefix worker run deploy` for the API and `npm run deploy:web` for the web Worker. Check Cloudflare Workers Builds for automatic web deployments on pushes to `main`. Keep the production Turnstile widget authorized for `songs.tp.aitji.xyz`. The API has no public domain.

The domain switch requires a new admin login. Browser device IDs stay on the previous origin, so switch between Bangkok school sessions. The queue and history stay in D1. The existing weekly retention workflow continues to use the Bangkok date.
