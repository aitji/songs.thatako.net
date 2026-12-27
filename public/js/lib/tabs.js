export function initTabs(list, { scrollToTop = false } = {}) {
    const tabs = [...list.querySelectorAll('[role="tab"]')]
    function select(selected) {
        for (const tab of tabs) {
            const active = tab === selected
            tab.setAttribute("aria-selected", String(active))
            tab.tabIndex = active ? 0 : -1
            document.getElementById(tab.getAttribute("aria-controls")).hidden = !active
        }
        if (scrollToTop) window.scrollTo({ top: 0 })
    }

    tabs.forEach((tab, i) => {
        tab.addEventListener("click", () => select(tab))
        tab.addEventListener("keydown", (e) => {
            const index = {
                ArrowLeft: (i + tabs.length - 1) % tabs.length,
                ArrowRight: (i + 1) % tabs.length,
                Home: 0, End: tabs.length - 1,
            }[e.key]
            if (index === undefined) return
            e.preventDefault()
            select(tabs[index])
            tabs[index].focus({ preventScroll: true })
        })
    })
    return select
}
