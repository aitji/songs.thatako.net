import { $ } from "../lib/dom.js"
import { api } from "../core/api.js"
import { initTabs } from "../lib/tabs.js"
import { connectEvents, showConnectionWarning } from "../core/sse.js"
import { hydrateIcons } from "../lib/icons.js"
import { openInfoModal } from "../lib/modal.js"
import { startAgoTicker } from "../lib/text.js"
import { initThemeToggle } from "../lib/themeToggle.js"
import { initForm } from "./form.js"
import { initManage, refreshMine } from "./manage.js"
import { renderLiveStatus, renderMine, renderSnapshot } from "./render.js"
import { initLeaveGuard } from "./rows.js"
import { onChange, setHighlight, setSnapshot } from "./state.js"

// helper
const HELP_HTML = `
    <p>คัดลอกลิงก์จากปุ่มแชร์ใน YouTube วางลิงก์แล้วกด “ขอเพลง” ทีม PR จะเลือกเพลงตามความเหมาะสมและเวลาที่เหลือ จึงอาจเปิดได้ไม่ครบทุกเพลง</p>
    <p><strong>ใครเห็นอะไรบ้าง</strong><br>ทุกคนเห็นเพลงและชื่อเล่นที่คุณระบุ ทั้งในคิว เพลงที่กำลังเปิด และเพลงที่เปิดแล้ว เฉพาะ PR เท่านั้นที่เห็นข้อความที่คุณฝากไว้</p>
    <p><strong>จัดการคำขอ</strong><br>ไปที่ “ของฉัน” เพื่อแก้ไขชื่อเล่นหรือข้อความได้ระหว่างรอคิวและระหว่างที่เพลงกำลังเปิด ลบได้เฉพาะเพลงที่ยังรอคิว</p>
    <dl>
        <dt>รอคิว</dt><dd>เพลงอยู่ในคิวและยังไม่ได้ตรวจ</dd>
        <dt>ผ่านรีวิว</dt><dd>PR ตรวจเพลงนี้แล้ว</dd>
        <dt>กำลังเปิด</dt><dd>เพลงกำลังเปิดอยู่ตอนนี้</dd>
        <dt>เปิดแล้ว</dt><dd>เพลงเปิดจบแล้ว</dd>
        <dt>ถูกข้าม</dt><dd>PR ข้ามเพลงนี้ หากระบุเหตุผลไว้ คุณจะเห็นใน “ของฉัน”</dd>
    </dl>`

// boot
hydrateIcons()
initThemeToggle()
startAgoTicker()
initLeaveGuard()
initManage()

const selectTab = initTabs(document.querySelector(".tabbar"), { scrollToTop: true })
initTabs(document.querySelector(".seg"))
$("help-btn").addEventListener("click", () => openInfoModal("วิธีใช้งาน", HELP_HTML))

const form = initForm({
    onSent: async (req) => {
        setHighlight(req.id)
        await refreshMine()
        selectTab($("tab-me"))
        $("tab-me").focus({ preventScroll: true })
        setTimeout(() => setHighlight(null), 4000)
    },
})

const renderAll = () => { renderLiveStatus(); renderSnapshot(); renderMine(); form.refresh() }
onChange(renderAll)

const onSnapshot = (snap) => { setSnapshot(snap); refreshMine() }
api.get("/api/state").then(onSnapshot).catch(() => { })
connectEvents(onSnapshot, {
    onDisconnected: () => showConnectionWarning(true),
    onReconnected: () => showConnectionWarning(false),
})
setInterval(() => { renderLiveStatus(); form.refresh() }, 30000) // open/close clock
