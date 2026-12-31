import type { Env } from "./types"
import { isDev } from "./http/cors"

const VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify"
const TOKEN_MAX = 2048

export type CaptchaResult = "ok" | "skipped" | "missing" | "failed"

export const checkTurnstile = async (env: Env, token: unknown, ip: string, action: string, origin?: string): Promise<CaptchaResult> => {
    if (!env.TURNSTILE_SECRET) return isDev(env) ? "skipped" : "failed"
    if (typeof token !== "string" || !token || token.length > TOKEN_MAX) return "missing"

    const form = new FormData()
    form.set("secret", env.TURNSTILE_SECRET)
    form.set("response", token)
    if (ip !== "unknown") form.set("remoteip", ip)

    try {
        const res = await fetch(VERIFY_URL, { method: "POST", body: form, signal: AbortSignal.timeout(5000) })
        const data = (await res.json()) as { success?: boolean; action?: string; hostname?: string }
        if (!data.success || !origin) return "failed"
        if (isDev(env)) return "ok"
        return data.action === action && data.hostname === new URL(origin).hostname ? "ok" : "failed"
    } catch { return "failed" }
}

export const captchaError = (r: CaptchaResult): string | null =>
    r === "ok" ||
        r === "skipped"
        ? null : r === "missing"
            ? "captcha_required"
            : "captcha_failed"
