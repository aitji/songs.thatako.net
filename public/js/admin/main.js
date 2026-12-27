import { $ } from "../lib/dom.js"
import { api } from "../core/api.js"
import { initTabs } from "../lib/tabs.js"
import { connectEvents, showConnectionWarning } from "../core/sse.js"
import { bangkokDateStr } from "../core/time.js"
import { KEYS, store } from "../core/store.js"
import { hydrateIcons } from "../lib/icons.js"
import { openInfoModal } from "../lib/modal.js"
import { shortDevice, startAgoTicker } from "../lib/text.js"
import { initThemeToggle } from "../lib/themeToggle.js"
import { initAddSong } from "./addsong.js"
import { initAuth } from "./auth.js"
import { initClicks } from "./clicks.js"
import { initDrag } from "./drag.js"
import { clientId, onCmd, onPlayback, resetAutoClaim } from "./player.js"
import { initPlayerUi } from "./playerUi.js"
import { onSnapshot } from "./render.js"
import { initSettings } from "./settings.js"
import { state } from "./state.js"

//helpers
const HELP_HTML = `<p><strong>การ์ดเพลงในคิว</strong> ลากจุดด้านซ้ายเพื่อสลับลำดับ หรือใช้ปุ่มลูกศรเลื่อนทีละขั้น</p>
    <p>แตะรูปเพื่อดูตัวอย่าง (เปิดได้ทีละเพลง) แตะชื่อเพลงเพื่อเปิดใน YouTube กด “ยังไม่ได้ตรวจ” เมื่อฟังแล้วผ่าน กด “ตรวจแล้ว” เพื่อยกเลิก</p>
    <p><strong>เล่นเลย</strong> ตั้งเพลงนี้เป็นเพลงที่กำลังเปิด ถ้ามีเพลงอื่นเปิดอยู่ เพลงนั้นจะถูกย้ายไปท้ายคิว</p>
    <p><strong>ปุ่มกากบาทมุมขวาบน</strong> เลือกได้ว่าจะ "ข้ามเพลง" (ผู้ขอเห็นสถานะและเหตุผล) หรือ "ลบทิ้ง" (หายไปจากรายการของผู้ขอ)</p>
    <p><strong>แถบเหลือง</strong> คือข้อความที่ผู้ขอฝากถึง PR คนอื่นไม่เห็น</p>
    <p><strong>แท็บประวัติ</strong> ดูเพลงที่เล่นแล้ว เปิดซ้ำหรือย้ายกลับเข้าคิวได้</p>
    <p><strong>เครื่องเปิดเพลง (ลำโพง)</strong> เปิดหน้านี้บนคอมที่ต่อกับลำโพงโรงเรียน แล้วกด \"ใช้เครื่องนี้เป็นลำโพง\" ครั้งเดียว เพลงในคิวจะเล่นต่อกันเอง เครื่องอื่นที่เข้าสู่ระบบใช้เป็นรีโมตได้ (หยุด/เล่น เลื่อนตำแหน่ง ปรับเสียง เพลงถัดไป) และทุกเครื่องย้ายลำโพงมาที่ตัวเองได้ตลอด</p>
    <p>คนที่นั่งหน้าเครื่องลำโพงกดหยุด/เล่นเองได้ เครื่องอื่นจะเห็นสถานะจริงทันที ถ้าเบราว์เซอร์ไม่ยอมเปิดเสียงเอง ให้แตะหน้าจอ 1 ครั้ง</p>`
const openHelp = () => openInfoModal("วิธีใช้งานห้องควบคุม", HELP_HTML)

// after logon
let sse = null
function onAuthed() {
    $("login-section").style.display = "none"
    $("panel-section").style.display = "block"

    const short = shortDevice(store.get(KEYS.device))
    if (short) $("admin-device-chip").textContent = short
    else $("admin-device-chip").hidden = true

    api.get("/api/state").then(onSnapshot).catch(() => { })
    sse = connectEvents(onSnapshot, {
        onDisconnected: () => showConnectionWarning(true),
        onReconnected: () => showConnectionWarning(false),
        events: { player: onPlayback, cmd: onCmd },
    }, { cid: clientId })
}

// boot
hydrateIcons()
initThemeToggle()
startAgoTicker()
initSettings()
initPlayerUi()
initAddSong()
initClicks()
initDrag()

initTabs(document.querySelector(".tabbar"), { scrollToTop: true })
$("help-btn").addEventListener("click", openHelp)
initAuth({ onAuthed })
setInterval(() => {
    const id = state.snap && state.snap.session.id
    if (!sse || !id || id === bangkokDateStr()) return
    resetAutoClaim()
    sse.reconnect()
    api.get("/api/state").then(onSnapshot).catch(() => { })
}, 60000)
