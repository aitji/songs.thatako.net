export default {
    fetch(request, env) {
        const url = new URL(request.url)
        if (url.hostname === "songs.thatako.net") {
            if (request.method !== "GET" && request.method !== "HEAD") return new Response("Gone", { status: 410 })
            return Response.redirect("https://songs.tp.aitji.xyz" + url.pathname + url.search, 302)
        }

        // Forward the original request and SSE response without buffering.
        if (url.pathname.startsWith("/api/")) return env.API.fetch(request)
        return env.ASSETS.fetch(request)
    },
}
