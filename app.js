(function () {
    const toggleBtn = document.getElementById("theme-toggle");
    if (toggleBtn) {
        toggleBtn.addEventListener("click", () => {
            const current =
                document.documentElement.getAttribute("data-theme") ||
                (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
            const next = current === "dark" ? "light" : "dark";
            document.documentElement.setAttribute("data-theme", next);
            document.documentElement.style.colorScheme = next;
            const meta = document.querySelector('meta[name="color-scheme"]');
            if (meta) meta.content = next;
            try {
                localStorage.setItem("color-scheme", next);
            } catch {
                // ignore storage errors
            }
        });
    }

    const tabs = Array.from(document.querySelectorAll(".sdk-tab"));
    const panels = Array.from(document.querySelectorAll(".sdk-panel"));
    tabs.forEach((tab) => {
        tab.addEventListener("click", () => {
            const target = tab.getAttribute("data-sdk");
            tabs.forEach((t) => {
                const isSelected = t === tab;
                t.classList.toggle("active", isSelected);
                t.setAttribute("aria-selected", String(isSelected));
            });
            panels.forEach((panel) => {
                const match = panel.getAttribute("data-panel") === target;
                panel.classList.toggle("active", match);
                panel.hidden = !match;
            });
        });
    });

    document.querySelectorAll("[data-copy-target]").forEach((btn) => {
        btn.addEventListener("click", async () => {
            const targetId = btn.getAttribute("data-copy-target");
            const el = targetId ? document.getElementById(targetId) : null;
            if (!el) return;
            try {
                await navigator.clipboard.writeText((el.textContent || "").trim());
                const prev = btn.textContent;
                btn.textContent = "Kopyalandı";
                setTimeout(() => {
                    btn.textContent = prev;
                }, 1500);
            } catch {
                // clipboard blocked
            }
        });
    });

    function jsonp(url) {
        return new Promise((resolve, reject) => {
            const cbName = "__izmir_org_cb_" + Date.now() + "_" + Math.floor(Math.random() * 1e6);
            const script = document.createElement("script");
            const timer = setTimeout(() => {
                cleanup();
                reject(new Error("İstek zaman aşımına uğradı."));
            }, 10000);

            function cleanup() {
                clearTimeout(timer);
                try {
                    delete window[cbName];
                } catch {
                    window[cbName] = undefined;
                }
                if (script.parentNode) script.parentNode.removeChild(script);
            }

            window[cbName] = (data) => {
                cleanup();
                resolve(data);
            };
            script.onerror = () => {
                cleanup();
                reject(new Error("CKAN portalına bağlanılamadı."));
            };
            script.src = url + (url.includes("?") ? "&" : "?") + "callback=" + cbName;
            document.head.appendChild(script);
        });
    }

    const form = document.getElementById("ckan-form");
    const input = document.getElementById("ckan-query");
    const statusEl = document.getElementById("ckan-status");
    const resultsEl = document.getElementById("ckan-results");

    async function runCkanSearch(query) {
        if (!statusEl || !resultsEl) return;
        statusEl.textContent = "acikveri.bizizmir.com sorgulanıyor: " + query + "...";
        resultsEl.innerHTML = "";
        try {
            const url = "https://acikveri.bizizmir.com/api/3/action/package_search?rows=6&q=" + encodeURIComponent(query);
            const data = await jsonp(url);
            if (!data || !data.success || !data.result) {
                throw new Error("Geçersiz CKAN yanıtı.");
            }
            const items = data.result.results || [];
            statusEl.textContent =
                "Toplam " + data.result.count + " veri seti bulundu (ilk " + items.length + " gösteriliyor).";

            if (items.length === 0) {
                const empty = document.createElement("p");
                empty.textContent = "Eşleşen veri seti bulunamadı.";
                resultsEl.appendChild(empty);
                return;
            }

            items.forEach((pkg) => {
                const card = document.createElement("article");
                card.className = "result-card";

                const heading = document.createElement("h4");
                const link = document.createElement("a");
                link.href = "https://acikveri.bizizmir.com/dataset/" + encodeURIComponent(pkg.name);
                link.target = "_blank";
                link.rel = "noopener noreferrer";
                link.textContent = pkg.title || pkg.name;
                heading.appendChild(link);

                const meta = document.createElement("div");
                meta.className = "result-meta";
                meta.textContent = pkg.name + " · " + (pkg.num_resources || 0) + " kaynak";

                card.appendChild(heading);
                card.appendChild(meta);
                resultsEl.appendChild(card);
            });
        } catch (err) {
            statusEl.textContent = "Hata: " + (err && err.message ? err.message : String(err));
        }
    }

    if (form && input) {
        form.addEventListener("submit", (event) => {
            event.preventDefault();
            const q = input.value.trim();
            if (q) runCkanSearch(q);
        });
        document.querySelectorAll(".chip[data-query]").forEach((chip) => {
            chip.addEventListener("click", () => {
                const q = chip.getAttribute("data-query") || "";
                input.value = q;
                runCkanSearch(q);
            });
        });
    }
})();
