export default {
    fetch(request, env) {
        const url = new URL(request.url)
        const pageRead = request.method === "GET" || request.method === "HEAD"
        const adminAlias = /^\/(?:pr\/|admin\/?)$/i.test(url.pathname)
        if (url.hostname === "songs.thatako.net") {
            if (!pageRead || /^\/api(?:\/|$)/i.test(url.pathname)) return new Response("Gone", { status: 410 })
            return Response.redirect("https://songs.tp.aitji.xyz" + (adminAlias ? "/pr" : url.pathname) + url.search, 301)
        }
        if (pageRead && adminAlias) return Response.redirect(url.origin + "/pr" + url.search, 301)

        // Forward the original request and SSE response without buffering.
        if (url.pathname.startsWith("/api/")) return env.API.fetch(request)
        // With html_handling = none, / is not an implicit index document.
        if (url.pathname === "/") {
            url.pathname = "/index.html"
            return env.ASSETS.fetch(new Request(url, request))
        }
        return env.ASSETS.fetch(request)
    },
}
