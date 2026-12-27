import { $, esc } from "../lib/dom.js"
import { icon } from "../lib/icons.js"
import { agoSpan, shortDevice, whoOf } from "../lib/text.js"
import { watchUrl, YT_ID_RE, ytThumbnail } from "../lib/youtube.js"
import { showToast } from "../lib/toast.js"
import { isSpeaker } from "./player.js"
import { state } from "./state.js"

// helpers
const ytLink = (r, cls, inner, attrs = "") => `<a class="${cls}" href="${watchUrl(r.youtubeId)}" target="_blank" rel="noopener" ${attrs}>${inner}</a>`
const OPEN_LABEL = 'aria-label="เปิดใน YouTube"'
const noteStrip = (note) => (note ? `<div class="note-strip">${icon("note", 15)}<span>${esc(note)}</span></div>` : "")
const titleAnchor = (r) => ytLink(r, "s-title", `${esc(r.title || r.youtubeId)}${icon("external", 13)}`)
const thumbImg = (r) => `<img src="${esc(ytThumbnail(r.youtubeId))}" alt="" loading="lazy" />`
const removeBtn = `<button type="button" class="x-btn" data-act="remove" aria-label="เอาเพลงนี้ออก (ข้ามหรือลบ)" title="ข้ามหรือลบเพลงนี้">${icon("x", 20)}</button>`

export const devChip = (r) => (r.source === "admin" || !r.deviceId
    ? '<span class="chip pr">PR เพิ่มเอง</span>'
    : `<button type="button" class="chip dev" data-device="${esc(r.deviceId)}" title="ดูคำขอทั้งหมดของอุปกรณ์นี้">${esc(shortDevice(r.deviceId))}</button>`)
const metaLine = (r) => `<span class="who">${esc(whoOf(r))}</span> ${devChip(r)}`

const closePreview = (card) => {
    const box = card && card.querySelector(".song-preview")
    if (box) { box.innerHTML = ""; box.hidden = true }
}

export function togglePreview(card, r) {
    if (isSpeaker()) return showToast("เครื่องนี้เป็นลำโพงโรงเรียน ฟังตัวอย่างจากเครื่องอื่นแทนนะ (เสียงจะดังทั้งโรงเรียน)", "error")
    const queuePanel = $("admin-queue")
    const opening = state.previewId !== r.id
    queuePanel.querySelectorAll(".song").forEach(closePreview)
    state.previewId = null

    if (opening && YT_ID_RE.test(r.youtubeId || "")) {
        const box = card.querySelector(".song-preview")
        const iframe = document.createElement("iframe")
        iframe.src = `https://www.youtube.com/embed/${encodeURIComponent(r.youtubeId)}?autoplay=1&playsinline=1`
        iframe.setAttribute("allow", "autoplay; encrypted-media; picture-in-picture")
        iframe.setAttribute("allowfullscreen", "")
        iframe.title = `ตัวอย่าง ${r.title || ""}`
        box.appendChild(iframe)
        box.hidden = false
        state.previewId = r.id
    }
    queuePanel.querySelectorAll('[data-act="preview"]').forEach((btn) => {
        const open = btn.closest(".song").dataset.id === state.previewId
        btn.setAttribute("aria-expanded", String(open))
        btn.setAttribute("aria-label", open ? "ปิดตัวอย่าง" : "ดูตัวอย่าง")
        btn.querySelector(".ov").innerHTML = previewLabel(open)
    })
}

const previewLabel = (open) => open ? `${icon("x", 14)}ปิด` : `${icon("eye", 14)}ตัวอย่าง`

function renderQueueCard(card, r, idx, total) {
    card.querySelector(".song-rail").innerHTML = `
        <button type="button" class="rail-btn grip" data-act="grip" aria-label="ลากเพื่อสลับลำดับ" title="ลากเพื่อสลับลำดับ">${icon("grip", 20)}</button>
        <button type="button" class="rail-btn" data-act="up" aria-label="เลื่อนขึ้น" ${idx === 0 ? "disabled" : ""}>${icon("up", 22)}</button>
        <button type="button" class="rail-btn" data-act="down" aria-label="เลื่อนลง" ${idx === total - 1 ? "disabled" : ""}>${icon("down", 22)}</button>`
    const open = state.previewId === r.id
    card.querySelector(".s-top").innerHTML = `
        <button type="button" class="thumb-btn" data-act="preview" aria-label="${open ? "ปิดตัวอย่าง" : "ดูตัวอย่าง"}" aria-expanded="${open}">
            ${thumbImg(r)}
            <span class="ov">${previewLabel(open)}</span>
        </button>
        <div class="song-info">
            ${titleAnchor(r)}
            <div class="s-meta">${metaLine(r)} ${agoSpan(r.createdAt, "plain")}</div>
        </div>
        ${removeBtn}`
    card.querySelector(".s-rest").innerHTML = `
        ${noteStrip(r.note)}
        <div class="btn-row">
            <button type="button" class="btn small check" data-act="review" aria-pressed="${!!r.reviewed}" title="${r.reviewed ? "ยกเลิกเครื่องหมายตรวจแล้ว" : "ทำเครื่องหมายว่าตรวจแล้ว"}">
                ${r.reviewed ? icon("okc", 16) + "ตรวจแล้ว" : icon("circle", 16) + "ยังไม่ได้ตรวจ"}
            </button>
            <button type="button" class="btn small btn-play" data-act="play">${icon("play", 15)}เล่นเลย</button>
        </div>`
}

const queueSig = (r, idx, all) => JSON.stringify([r.title, r.nickname, r.note, r.reviewed, r.source, r.deviceId, r.createdAt, idx === 0, idx === all.length - 1])
function makeQueueCard() {
    const el = document.createElement("article")
    el.className = "song"
    el.innerHTML = '<div class="song-rail"></div><div class="song-main"><div class="s-top"></div><div class="song-preview" hidden></div><div class="s-rest"></div></div>'
    return el
}
function reconcileQueue(items) {
    const panel = $("admin-queue")
    const focus = panel.contains(document.activeElement) ? document.activeElement : null
    const focusId = focus?.closest(".song")?.dataset.id
    const keep = new Set(items.map((i) => i.id))
        ;[...panel.children].forEach((c) => { if (!c.dataset.id || !keep.has(c.dataset.id)) c.remove() })

    let prev = null
    items.forEach((r, idx) => {
        let el = [...panel.children].find((c) => c.dataset.id === r.id)
        if (!el) { el = makeQueueCard(); el.dataset.id = r.id }

        const sig = queueSig(r, idx, items)
        if (el.dataset.sig !== sig) { renderQueueCard(el, r, idx, items.length); el.dataset.sig = sig }

        const expected = prev ? prev.nextElementSibling : panel.firstElementChild
        if (expected !== el) panel.insertBefore(el, expected)
        if (r.id === focusId && focus.dataset.act && document.activeElement !== focus) {
            const target = el.querySelector(`[data-act="${focus.dataset.act}"]`)
            if (target?.disabled) el.querySelector(".rail-btn:not(.grip):enabled")?.focus()
            else target?.focus()
        }
        prev = el
    })
    if (state.previewId && !keep.has(state.previewId)) state.previewId = null
}
export function renderQueue(queue) {
    if (queue.length === 0) {
        $("admin-queue").innerHTML = `<p class="empty-hint">${icon("queue", 32)}<strong>คิวเพลงยังว่างอยู่</strong>รอคำขอจากนักเรียน หรือกด “เพิ่มเพลง”</p>`
        state.previewId = null
    } else reconcileQueue(queue)
}

// on-air
export function renderOnAir(r) {
    const el = $("admin-onair")
    el.classList.toggle("idle", !r)

    if (!r) {
        const auto = state.snap && state.snap.session.autoplay
        return el.innerHTML = `
<div class="onair-head">ยังไม่มีเพลงกำลังเปิด</div>
<div class="onair-idle-text">${auto ? "เมื่อมีเพลงในคิว ระบบจะดึงเพลงแรกมาเปิดให้เอง" : 'เลือกเพลงจากคิวแล้วกด "เล่นเลย"'}</div>`
    }

    el.innerHTML = `
<div class="onair-head"><span>กำลังเปิดอยู่</span><span class="eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span></div>
${removeBtn}
<div class="onair-song">
    ${ytLink(r, "thumb-link", `<img class="thumb" src="${esc(ytThumbnail(r.youtubeId))}" alt="" />`, OPEN_LABEL)}
    <div class="onair-text">
        ${ytLink(r, "onair-title", esc(r.title || r.youtubeId))}
        <div class="onair-meta s-meta">${metaLine(r)}</div>
    </div>
</div>
${noteStrip(r.note)}
<div class="onair-actions">
    <button type="button" class="btn done" data-act="played">${icon("check", 18)}เล่นจบแล้ว</button>
    <button type="button" class="btn" data-act="requeue">${icon("undo", 18)}กลับเข้าคิว</button>
</div>
${ytLink(r, "link-btn onair-open", `${icon("external", 15)}เปิดใน YouTube`)}`
}

// played tab
export const playedCard = (r) => `
<article class="song no-rail" data-id="${esc(r.id)}">
    <div class="song-main">
        <div class="s-top">
            ${ytLink(r, "thumb-btn", thumbImg(r), OPEN_LABEL)}
            <div class="song-info">
                ${titleAnchor(r)}
                <div class="s-meta">${metaLine(r)} ${r.playedAt ? agoSpan(r.playedAt, "played") : ""}</div>
            </div>
        </div>
        ${noteStrip(r.note)}
        <div class="btn-row">
            <button type="button" class="btn small" data-act="replay">${icon("play", 14)}เปิดอีกครั้ง</button>
            <button type="button" class="btn small" data-act="requeue">${icon("undo", 15)}กลับเข้าคิว</button>
        </div>
    </div>
</article>`
