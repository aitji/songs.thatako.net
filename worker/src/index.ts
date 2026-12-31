import type { Env } from "./types"
import { isAdmin } from "./auth"
import { CORS } from "./http/cors"
import { makeCtx } from "./http/ctx"
import { dispatch } from "./http/router"
import { publicRoutes } from "./routes/public"
import { adminAuthRoutes, adminRoutes } from "./routes/admin"
import { playerRoutes } from "./routes/player"
export { MorningRoom } from "./morningRoom"

export default {
    async fetch(req: Request, env: Env): Promise<Response> {
        const c = makeCtx(req, env)

        // During cutover only the previous frontend may call the old API host.
        const legacy = c.url.origin === "https://api.songs.thatako.net" && c.origin === "https://songs.thatako.net"
        if (!c.dev && !legacy && (c.url.origin !== "https://songs.tp.aitji.xyz" || (c.origin && c.origin !== c.url.origin))) {
            return c.fail("forbidden_origin", 403)
        }
        if (!c.origin && (req.headers.has("Origin") || req.method === "POST")) return c.fail("forbidden_origin", 403)

        // preflight
        if (req.method === "OPTIONS") {
            const headers = new Headers()
            CORS(headers, c.origin)
            return new Response(null, { status: 204, headers })
        }

        try {
            // public & login/logout/me
            const open = await dispatch([...publicRoutes, ...adminAuthRoutes], c)
            if (open) return open

            // pr only
            if (c.url.pathname.startsWith("/api/admin/")) {
                if (!(await isAdmin(req, env))) return c.fail("unauthorized", 401)
                const res = await dispatch([...adminRoutes, ...playerRoutes], c)
                if (res) return res
            }

            return c.fail("not_found", 404)
        } catch (err) {
            console.error(err)
            return c.fail("internal_error", 500)
        }
    },
}
