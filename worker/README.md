## backend

The web Worker forwards these paths through a service binding. Production POST requests must include the web origin.

* /api/health (*)
* /api/requests (POST) `{deviceId, youtubeUrl, nickname?, note?, turnstileToken}`
* /api/state (GET)
* /api/events (GET)
* /api/requests/mine (GET)
* /api/requests/:id/update (POST) `{deviceId, nickname?, note?}`
* /api/requests/:id/remove (POST) `{deviceId}`

* /api/admin/login (POST) `{password, turnstileToken}`
* /api/admin/me (GET)
* /api/admin/logout (POST)

* /api/admin/settings (POST)
* /api/admin/settings/reset (POST)
* /api/admin/queue/add (POST)
* /api/admin/queue/reorder (POST) `{orderedIds}`
* /api/admin/queue/clear (POST) `{scope, deviceId?}`
* /api/admin/queue/:id/(skip|play|played|delete|requeue) (POST)
* /api/admin/queue/:id/review (POST) `{reviewed?}`
* /api/admin/device/dev_[DEVICE_ID]/requests (GET)

* /api/admin/player/claim (POST) `{clientId, label, force?}`
* /api/admin/player/release (POST) `{clientId}`
* /api/admin/player/report (POST) `{clientId, requestId, status, positionMs, durationMs, volume, muted, needsGesture, local?}`
* /api/admin/player/cmd (POST) `{clientId, type: play|pause|seek|volume|mute, value?, by}`
* /api/admin/player/ended (POST) `{requestId}`
* /api/admin/player/failed (POST) `{requestId, code}`
* /api/admin/player/next (POST)

secrets: `ADMIN_PASSWORD` `SESSION_SECRET` `TURNSTILE_SECRET` (`npx wrangler secret put <NAME>`)
Run `npm run dev` from the repository root for local development.

deploy with `cd worker; npm run deploy`