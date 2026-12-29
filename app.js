const $ = (id) => document.getElementById(id);

// Theme: the inline script in <head> applies a stored choice before first paint.
const root = document.documentElement;
const toggle = $("theme-toggle");
const isDark = () => (root.dataset.theme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")) === "dark";
const labelToggle = () => (toggle.textContent = isDark() ? "Açık tema" : "Koyu tema");
toggle.addEventListener("click", () => {
    const next = isDark() ? "light" : "dark";
    root.dataset.theme = next;
    root.style.colorScheme = next;
    try {
        localStorage.setItem("color-scheme", next);
    } catch {
        // Storage can be blocked; the choice then lasts until reload.
    }
    labelToggle();
});
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", labelToggle);
labelToggle();

const tabs = [...document.querySelectorAll('[role="tab"]')];
function selectTab(tab) {
    for (const t of tabs) {
        const selected = t === tab;
        t.setAttribute("aria-selected", String(selected));
        t.tabIndex = selected ? 0 : -1;
        $(t.getAttribute("aria-controls")).hidden = !selected;
    }
}
tabs.forEach((tab, i) => {
    tab.addEventListener("click", () => selectTab(tab));
    tab.addEventListener("keydown", (event) => {
        const target = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[event.key];
        if (target === undefined) return;
        event.preventDefault();
        const next = tabs[(target + tabs.length) % tabs.length];
        selectTab(next);
        next.focus();
    });
});

for (const button of document.querySelectorAll("[data-copy]")) {
    const label = button.textContent;
    button.addEventListener("click", async () => {
        try {
            await navigator.clipboard.writeText($(button.dataset.copy).textContent);
            button.textContent = "Kopyalandı";
        } catch {
            button.textContent = "Kopyalanamadı";
        }
        setTimeout(() => (button.textContent = label), 1500);
    });
}

// The CKAN portal sends no CORS headers, so the browser has to use JSONP.
let requestId = 0;
function jsonp(url) {
    return new Promise((resolve, reject) => {
        const name = `izmirSearch${++requestId}`;
        const script = document.createElement("script");
        const finish = (settle, value) => {
            clearTimeout(timer);
            script.remove();
            window[name] = () => {}; // A late response must not throw.
            settle(value);
        };
        const timer = setTimeout(() => finish(reject, new Error("timeout")), 10000);
        window[name] = (data) => finish(resolve, data);
        script.onerror = () => finish(reject, new Error("network"));
        script.src = `${url}&callback=${name}`;
        document.head.append(script);
    });
}

const PORTAL = "https://acikveri.bizizmir.com";
const status = $("search-status");
const results = $("search-results");
let latest = 0;
async function search(query) {
    const current = ++latest;
    results.replaceChildren();
    status.textContent = "Aranıyor…";
    try {
        const data = await jsonp(`${PORTAL}/api/3/action/package_search?rows=6&q=${encodeURIComponent(query)}`);
        if (current !== latest) return;
        if (!data.success) throw new Error("ckan");
        const { count, results: datasets } = data.result;
        status.textContent = count
            ? `${count} veri seti bulundu${count > datasets.length ? `, ilk ${datasets.length} tanesi:` : ":"}`
            : `“${query}” için veri seti yok. Daha kısa bir sözcük deneyin.`;
        for (const dataset of datasets) {
            const link = document.createElement("a");
            link.href = `${PORTAL}/dataset/${encodeURIComponent(dataset.name)}`;
            link.textContent = dataset.title || dataset.name;
            const size = document.createElement("span");
            size.textContent = `${dataset.num_resources || 0} dosya`;
            const item = document.createElement("li");
            item.append(link, size);
            results.append(item);
        }
    } catch {
        if (current === latest) status.textContent = "Veri portalına ulaşılamadı. Biraz sonra yeniden deneyin.";
    }
}
$("search-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const query = $("search-input").value.trim();
    if (query) search(query);
});
for (const button of document.querySelectorAll("[data-query]")) {
    button.addEventListener("click", () => {
        $("search-input").value = button.dataset.query;
        search(button.dataset.query);
    });
}
