import assert from "node:assert/strict"
import { randomUUID } from "node:crypto"
import { readFile } from "node:fs/promises"
import { test } from "node:test"
import { build } from "esbuild"
import { Miniflare, Response } from "miniflare"

const origin = "https://songs.tp.aitji.xyz"
const previous = "https://songs.thatako.net"

// Keep every request inside Miniflare, including Turnstile and video metadata.
async function external(request) {
    const url = new URL(request.url)
    if (url.hostname === "challenges.cloudflare.com") {
        const action = (await request.formData()).get("response")
        const hostname = action === "wrong-host" ? new URL(previous).hostname : new URL(origin).hostname
        return Response.json({ success: true, action: action === "wrong-host" ? "login" : action, hostname })
    }
    if (url.hostname === "www.youtube.com") return Response.json({ title: "Test video" })
    return new Response(null, { status: 404 })
}

async function* events(response) {
    assert.match(response.headers.get("Content-Type"), /^text\/event-stream/)
    let buffer = ""
    for await (const chunk of response.body.pipeThrough(new TextDecoderStream())) {
        buffer += chunk
        let end
        while ((end = buffer.indexOf("\n\n")) !== -1) {
            const frame = buffer.slice(0, end)
            buffer = buffer.slice(end + 2)
            if (!frame.startsWith("event: ")) continue
            const [name, data] = frame.split("\n")
            yield { name: name.slice(7), data: JSON.parse(data.slice(6)) }
        }
    }
}

test("web binding, student requests, admin controls and live updates", { timeout: 20000 }, async (t) => {
    const password = randomUUID()
    const api = await build({ entryPoints: ["src/index.ts"], bundle: true, format: "esm", write: false })
    const mf = new Miniflare({ workers: [
        {
            name: "web", modules: true, script: await readFile("../web.js", "utf8"),
            serviceBindings: { API: "api" }, outboundService: external,
            assets: {
                directory: "../public", workerName: "web", binding: "ASSETS",
                routerConfig: { invoke_user_worker_ahead_of_assets: true, has_user_worker: true },
                assetConfig: { html_handling: "none", not_found_handling: "404-page" },
            },
        },
        {
            name: "api", modules: true, script: api.outputFiles[0].text, compatibilityDate: "2024-09-23",
            bindings: { ALLOWED_ORIGIN: origin, ADMIN_PASSWORD: password, SESSION_SECRET: randomUUID(), TURNSTILE_SECRET: randomUUID() },
            d1Databases: ["DB"], durableObjects: { MORNING_ROOM: { className: "MorningRoom", useSQLite: true } },
            outboundService: external,
        },
    ] })
    t.after(() => mf.dispose())
    const db = await mf.getD1Database("DB", "api")
    const schema = (await readFile("schema.sql", "utf8")).replace(/--.*/g, "").replace(/\s+/g, " ")
    await db.exec(schema.replaceAll(";", ";\n"))

    const request = (path, headers = {}, body) => mf.dispatchFetch(origin + "/api/" + path, {
        headers, method: body === undefined ? "GET" : "POST", body: body && JSON.stringify(body),
    })
    const post = (path, body, headers) => request(path, { Origin: origin, "Content-Type": "application/json", ...headers }, body)

    for (const path of [previous + "/pr", previous + "/pr/", previous + "/admin", origin + "/admin/", origin + "/PR/"]) {
        for (const method of ["GET", "HEAD"]) {
            const redirect = await mf.dispatchFetch(path + "?tab=a", { method, redirect: "manual" })
            assert.equal(redirect.status, 301)
            assert.equal(redirect.headers.get("Location"), origin + "/pr?tab=a")
        }
    }
    for (const path of ["/api", "/api/health", "/api/events"]) {
        assert.equal((await mf.dispatchFetch(previous + path, { redirect: "manual" })).status, 410)
    }
    assert.equal((await mf.dispatchFetch(previous + "/pr", { method: "POST", redirect: "manual" })).status, 410)
    assert.ok((await (await mf.dispatchFetch(origin + "/")).text()).includes(origin + "/"))
    assert.match(await (await mf.dispatchFetch(origin + "/PR")).text(), /login-form/)
    assert.equal((await mf.dispatchFetch(origin + "/missing-page")).status, 404)
    assert.equal((await request("health")).status, 200)
    assert.equal((await mf.dispatchFetch("https://api.songs.thatako.net/api/health")).status, 403)
    assert.equal((await request("state", { Origin: previous })).status, 403)
    assert.equal((await request("admin/logout", {}, null)).status, 403)
    assert.equal((await post("admin/settings", null)).status, 401)
    for (const turnstileToken of ["wrong-host", "request", ""]) {
        assert.equal((await post("admin/login", { password, turnstileToken })).status, 403)
    }
    const login = await post("admin/login", { password, turnstileToken: "login" })
    assert.equal(login.status, 200)
    const cookie = login.headers.get("Set-Cookie")
    for (const flag of ["HttpOnly", "Secure", "SameSite=Lax"]) assert.ok(cookie.includes(flag))
    const admin = { Cookie: cookie.split(";")[0] }
    assert.equal((await (await request("admin/me", admin)).json()).authed, true)
    const { session } = await (await request("state")).json()
    assert.equal(session.openAt, Date.parse(session.id + "T06:30:00+07:00"))
    assert.equal(session.closeAt, Date.parse(session.id + "T07:45:00+07:00"))
    assert.equal(session.requestCap, 2)

    const settings = { openAt: Date.now() - 60000, closeAt: Date.now() + 60000, requestCap: 1, autoplay: false }
    assert.equal((await post("admin/settings", { ...settings, requestOpen: false }, admin)).status, 200)
    const student = { deviceId: "dev_test", youtubeUrl: "example1234", note: "private", turnstileToken: "request" }
    assert.equal((await (await post("requests", student)).json()).error, "requests_closed")
    assert.equal((await post("admin/settings", { requestOpen: true }, admin)).status, 200)

    const stream = events(await request("events"))
    const player = events(await request("events?cid=test", admin))
    try {
        assert.equal((await stream.next()).value.name, "state")
        assert.equal((await player.next()).value.name, "state")
        assert.equal((await player.next()).value.name, "player")
        const add = await post("requests", student)
        assert.equal(add.status, 201)
        const { request: song } = await add.json()
        assert.equal(song.title, "Test video")
        const publicSong = (await stream.next()).value.data.queue[0]
        assert.equal(publicSong.id, song.id)
        assert.ok(!("deviceId" in publicSong || "note" in publicSong))
        assert.equal((await player.next()).value.data.queue[0].note, student.note)
        const capped = await post("requests", { ...student, youtubeUrl: "another1234" })
        assert.equal((await capped.json()).error, "cap_reached")
        assert.equal((await post("admin/player/claim", { clientId: "test" }, admin)).status, 200)
        assert.equal((await player.next()).value.data.online, true)
        assert.equal((await post("admin/queue/" + song.id + "/play", null, admin)).status, 200)
        assert.equal((await stream.next()).value.data.nowPlaying.id, song.id)
        assert.equal((await post("admin/logout", null, admin)).status, 200)
    } finally {
        await stream.return()
        await player.return()
    }
})
