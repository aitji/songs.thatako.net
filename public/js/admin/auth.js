import { $, spinnerHtml } from "../lib/dom.js"
import { api } from "../core/api.js"
import { createCaptcha } from "../core/turnstile.js"

const LOGIN_ERR = {
    invalid_password: "รหัสผ่านไม่ถูกต้อง ลองอีกครั้ง",
    too_many_attempts: "ลองรหัสผ่านผิดหลายครั้งเกินไป กรุณารอสักครู่",
    captcha_required: "รอระบบตรวจสอบความปลอดภัยสักครู่ แล้วลองใหม่",
    captcha_failed: "ตรวจสอบความปลอดภัยไม่ผ่าน ลองอีกครั้งนะ",
}

// session check
export function initAuth({ onAuthed }) {
    const form = $("login-form")
    const pass = $("password-input")
    const btn = $("login-btn")
    const error = $("login-error")
    const label = $("login-btn-label")
    const captcha = createCaptcha({ action: "login" })
    let busy = false

    const showLogin = () => {
        $("login-section").style.display = ""
        pass.focus()
    }

    const clearError = () => {
        error.textContent = ""
        pass.classList.remove("is-error")
        pass.removeAttribute("aria-invalid")
    }
    pass.addEventListener("input", clearError)

    form.addEventListener("submit", async (e) => {
        e.preventDefault()
        if (busy || !pass.value) return

        const token = await captcha.ensure()
        if (!token) return // closed -> idle

        clearError()
        busy = true
        pass.disabled = true
        btn.disabled = true
        label.innerHTML = spinnerHtml("กำลังเข้าสู่ระบบ...")

        try {
            await api.post("/api/admin/login", { password: pass.value, turnstileToken: token })
            onAuthed()
        } catch (err) {
            if (err.code === "invalid_password") {
                pass.classList.add("is-error")
                pass.setAttribute("aria-invalid", "true")
                pass.value = ""
            }
            error.textContent = LOGIN_ERR[err.code] || "เข้าสู่ระบบไม่สำเร็จ ตรวจสอบการเชื่อมต่อแล้วลองอีกครั้ง"
        } finally {
            captcha.reset()
            busy = false
            pass.disabled = false
            btn.disabled = false
            label.textContent = "เข้าสู่ระบบ"
            if (pass.classList.contains("is-error")) pass.focus()
        }
    })

    $("logout-btn").addEventListener("click", async () => {
        await api.post("/api/admin/logout")
        location.reload()
    })

    api.get("/api/admin/me").then((r) => (r.authed ? onAuthed() : showLogin())).catch(showLogin)
}
