/* ============================================================
   Průvodce úkolem „Ověření odkazu“ – část schránka (kroky 1–4).
   Panel v rohu vede studenta: otevřít zprávu Správa majetku CIS ->
   najet myší na odkazy (neklikat) -> zkopírovat zkrácený odkaz
   tinyurl.com -> otevřít simulaci VirusTotal (virustotal/), kde
   pokračuje vlastní průvodce (kroky 5–12) a na konci je FLAG.
   Krok se drží v sessionStorage (VT se otevírá v nové záložce).
   Průvodce lze vypnout parametrem ?tour=0.
   ============================================================ */
(function () {
    if (new URLSearchParams(location.search).get('tour') === '0') return;
    if (!document.getElementById('messageList')) return;

    const EMAIL_ID = '2';                 // Správa majetku CIS
    const SHORT_HOST = 'tinyurl.com';
    const VIRUSTOTAL_URL = 'virustotal/index.html'; // simulace VirusTotal, vlastní průvodce
    const STORE_KEY = 'zk-overeni-odkazu-step';
    const TOTAL = 12; // kroky ve schránce i ve VirusTotalu dohromady

    const SHORT_URL = 'https://tinyurl.com/majetek-0vereni';

    let stepNo = 1;

    // Nabídka po kliknutí pravým tlačítkem se liší podle prohlížeče a jeho jazyka. `copy` je položka,
    // kterou má student vybrat. Převzato z photoshop/tour.js (při změně upravit obě místa).
    const MENU_SEPARATOR = '-';
    const CONTEXT_MENUS = {
        cs: {
            chromium: { copy: 'Kopírovat adresu odkazu', before: ['Otevřít odkaz na nové kartě', 'Uložit odkaz jako…'], after: ['Prozkoumat'] },
            edge: {
                copy: 'Kopírovat odkaz',
                before: ['Otevřít odkaz v okně InPrivate', MENU_SEPARATOR, 'Uložit odkaz jako…'],
                after: [MENU_SEPARATOR, 'Vizuální hledání']
            },
            brave: { copy: 'Kopírovat adresu odkazu', before: ['Otevřít odkaz v rozděleném zobrazení', MENU_SEPARATOR, 'Uložit odkaz jako…'], after: ['Kopírovat čistý odkaz'] },
            firefox: { copy: 'Zkopírovat odkaz', before: ['Přidat do záložek…', 'Uložit odkaz jako…'], after: ['Zkopírovat čistý odkaz'] },
            safari: { copy: 'Kopírovat odkaz', before: ['Otevřít odkaz', 'Otevřít odkaz v novém panelu'], after: [] }
        },
        sk: {
            chromium: { copy: 'Kopírovať adresu odkazu', before: ['Otvoriť odkaz na novej karte', 'Uložiť odkaz ako...'], after: ['Preskúmať'] },
            edge: {
                copy: 'Skopírovať prepojenie',
                before: ['Otvoriť prepojenie v novom okne', 'Otvoriť prepojenie v okne InPrivate', MENU_SEPARATOR, 'Uložiť prepojenie ako'],
                after: []
            },
            firefox: { copy: 'Kopírovať odkaz', before: ['Pridať odkaz medzi záložky…', 'Uložiť cieľ odkazu ako…'], after: ['Kopírovať čistý odkaz'] },
            safari: { copy: 'Kopírovať odkaz', before: ['Otvoriť odkaz'], after: [] }
        },
        en: {
            chromium: { copy: 'Copy link address', before: ['Open link in new tab', 'Save link as...'], after: ['Inspect'] },
            edge: {
                copy: 'Copy link',
                before: ['Open link in InPrivate window', MENU_SEPARATOR, 'Save link as'],
                after: [MENU_SEPARATOR, 'Visual search']
            },
            firefox: { copy: 'Copy Link', before: ['Bookmark Link…', 'Save Link As…'], after: ['Copy Clean Link'] },
            safari: { copy: 'Copy Link', before: ['Open Link', 'Open Link in New Tab'], after: [] }
        }
    };

    // Jazyk nabídky se bere z jazyka prohlížeče; ostatní jazyky nemáme, nejblíž je jim angličtina.
    function detectLanguage() {
        const language = (navigator.language || '').slice(0, 2).toLowerCase();
        return CONTEXT_MENUS[language] ? language : 'en';
    }

    // Pořadí je důležité: Edge má v identifikaci i „Chrome“ a Chrome i Edge i „Safari“.
    function detectBrowser() {
        const ua = navigator.userAgent;
        if (navigator.brave) return 'brave'; // v identifikaci se tváří jako Chrome
        if (/Edg(e|A|iOS)?\//.test(ua)) return 'edge';
        if (/Firefox\/|FxiOS\//.test(ua)) return 'firefox';
        if (/Safari\//.test(ua) && !/Chrome\/|Chromium\/|CriOS\/|OPR\//.test(ua)) return 'safari';
        return 'chromium'; // Chrome, Opera, Seznam prohlížeč…
    }

    const menus = CONTEXT_MENUS[detectLanguage()];
    const contextMenu = menus[detectBrowser()] || menus.chromium; // Brave známe jen česky, jinak je blízko Chromu
    const menuItemHtml = (item) => (item === MENU_SEPARATOR ? '<li class="zk-menu-sep"></li>' : `<li>${item}</li>`);
    const contextMenuHtml = '<ul class="zk-menu">'
        + contextMenu.before.map(menuItemHtml).join('')
        + `<li class="zk-menu-pick">${contextMenu.copy}</li>`
        + contextMenu.after.map(menuItemHtml).join('')
        + '</ul>';

    // Záloha, když kopírování přes nabídku nejde (např. touchpad bez pravého tlačítka)
    function copyText(text) {
        const legacy = () => {
            const area = document.createElement('textarea');
            area.value = text;
            area.style.position = 'fixed';
            area.style.opacity = '0';
            document.body.appendChild(area);
            area.select();
            document.execCommand('copy');
            area.remove();
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
            return navigator.clipboard.writeText(text).catch(legacy);
        }
        return Promise.resolve(legacy());
    }

    function load() {
        try { return Number(sessionStorage.getItem(STORE_KEY)) || 1; } catch (e) { return 1; }
    }

    function save() {
        try { sessionStorage.setItem(STORE_KEY, String(stepNo)); } catch (e) { /* nevadí */ }
    }

    function waitFor(selector, cb, tries) {
        tries = tries || 0;
        if (document.querySelector(selector)) { cb(); return; }
        if (tries > 24) return; // ~3,6 s
        setTimeout(() => waitFor(selector, cb, tries + 1), 150);
    }

    /* ---------- panel ---------- */

    const panel = document.createElement('aside');
    panel.className = 'zk-mission zk-tour';
    // Panel sedí vlevo nad seznamem složek, aby nezakrýval zprávu.
    Object.assign(panel.style, {
        left: '52px', right: 'auto', width: '300px', boxSizing: 'border-box',
        maxHeight: 'calc(100vh - 110px)', overflowY: 'auto'
    });

    panel.addEventListener('click', (event) => {
        if (event.target.closest('.zk-mission-toggle')) panel.classList.toggle('collapsed');
    });

    function render(title, html) {
        panel.innerHTML = '<div class="zk-mission-head">'
            + `<b>${title}</b><span>${stepNo} / ${TOTAL}</span>`
            + '<button type="button" class="zk-mission-toggle" aria-label="Skrýt úkol" title="Skrýt / zobrazit">–</button></div>'
            + `<div class="zk-mission-body">${html}</div>`;
        panel.classList.remove('collapsed');
        if (!panel.isConnected) document.body.appendChild(panel);
    }

    // Krátká zpráva nad obsahem kroku (varování / pochvala); stará se nahradí.
    function flash(html, cls) {
        const body = panel.querySelector('.zk-mission-body');
        const old = body.querySelector('[data-flash]');
        if (old) old.remove();
        panel.classList.remove('collapsed');
        body.insertAdjacentHTML('afterbegin', `<div class="${cls}" data-flash>${html}</div>`);
    }

    function go(n) {
        stepNo = n;
        save();
        STEPS[n]();
    }

    /* ---------- kroky ---------- */

    const hovered = new Set();

    const STEPS = {
        1() {
            render('Ověření odkazu',
                'Text odkazu v e-mailu může ukazovat jinou adresu, než kam odkaz skutečně vede. '
                + 'Ukážeme si, jak cíl odkazu ověřit, aniž byste na něj klikli.'
                + '<div class="zk-note" style="color:inherit;font-size:16px">Otevřete zprávu od <b>Správa majetku CIS</b>.</div>');
        },
        2() {
            hovered.clear();
            render('Kam odkazy vedou?',
                'Na odkazy ve zprávě <b>neklikejte</b>. Jen na ně najeďte myší: skutečná adresa se zobrazí '
                + 'v <b>levém dolním rohu</b> okna prohlížeče.'
                + '<ul class="zk-checklist">'
                + '<li data-link="short">Odkaz <b>vut.cz/intra/majetek</b></li>'
                + '<li data-link="other">Odkaz <b>zde</b> (podrobnosti objednávky)</li></ul>'
                + '<div data-info></div>');
        },
        3() {
            render('Zkopírujte zkrácený odkaz',
                'Odkaz s textem <b>vut.cz/intra/majetek</b> ve skutečnosti vede na <b>tinyurl.com</b>. '
                + 'Jde o <b>zkrácený odkaz</b>: z adresy nepoznáte, kam vás nakonec přesměruje.'
                + `<br><br>Klikněte na odkaz <b>pravým tlačítkem</b> a zvolte <b>${contextMenu.copy}</b>.`
                + contextMenuHtml
                + '<div class="zk-actions"><button type="button" class="zk-btn zk-btn-light" data-next>Odkaz mám zkopírovaný</button></div>'
                + '<div class="zk-note"><button type="button" class="zk-linkbtn" data-copy>Nejde to? Zkopírovat adresu za mě</button></div>');
            panel.querySelector('[data-next]').addEventListener('click', () => go(4));
            panel.querySelector('[data-copy]').addEventListener('click', () => {
                copyText(SHORT_URL).then(() => go(4));
            });
        },
        4() {
            render('Prověřte odkaz',
                'Zkopírovaný odkaz prověřte ve službě <b>VirusTotal</b>. Další postup najdete tam.'
                + `<a class="zk-site-link" href="${VIRUSTOTAL_URL}" target="_blank" rel="noopener">virustotal.com</a>`
                + '<div class="zk-note"><button type="button" class="zk-linkbtn" data-restart>Projít úkol znovu</button></div>');
            panel.querySelector('[data-restart]').addEventListener('click', () => go(1));
        }
    };

    /* ---------- napojení na schránku ---------- */

    const isShort = (link) => link.hostname === SHORT_HOST;

    // 1 -> 2: otevření správné zprávy
    document.addEventListener('click', (event) => {
        const item = event.target.closest('.message-item');
        if (!item) return;
        if (stepNo === 1) {
            if (item.dataset.emailId === EMAIL_ID) go(2);
            else flash('Tahle zpráva to není. Otevřete zprávu od <b>Správa majetku CIS</b>.', 'zk-warning');
        }
    });

    // 2 -> 3: najetí myší na odkazy
    document.addEventListener('mouseover', (event) => {
        if (stepNo !== 2) return;
        const link = event.target.closest('#messageBody a[href]');
        if (!link) return;
        const key = isShort(link) ? 'short' : 'other';
        if (hovered.has(key)) return;
        hovered.add(key);

        const li = panel.querySelector(`[data-link="${key}"]`);
        if (li) li.classList.add('done');
        const info = panel.querySelector('[data-info]');
        info.innerHTML = key === 'short'
            ? '<div class="zk-note">Text ukazuje <b>vut.cz</b>, ale odkaz vede na <b>tinyurl.com</b>.</div>'
            : '<div class="zk-note">Tento odkaz vede na neznámou doménu a stahuje soubor <b>.exe</b>, tedy program.</div>';

        if (hovered.has('short') && hovered.has('other')) setTimeout(() => go(3), 1800);
    });

    // 3 -> 4: volbu „Kopírovat adresu odkazu“ stránka nepozná, proto se pokračuje
    // až tlačítkem v panelu. Pravé tlačítko na zkráceném odkazu jen zvýrazní to tlačítko.
    document.addEventListener('contextmenu', (event) => {
        if (stepNo !== 3) return;
        const link = event.target.closest('#messageBody a[href]');
        const next = panel.querySelector('[data-next]');
        if (!link || !next) return;
        if (!isShort(link)) {
            flash('Tohle je jiný odkaz. Kopírujte odkaz <b>vut.cz/intra/majetek</b>.', 'zk-warning');
            return;
        }
        next.classList.remove('zk-btn-light');
        const old = panel.querySelector('[data-flash]');
        if (old) old.remove();
    });

    // Kliknutí na odkaz ve zprávě (script.js ho zablokuje)
    document.addEventListener('ol:blocked', () => {
        flash('Na odkazy ve zprávě neklikejte. Stačí na ně najet myší.', 'zk-warning');
    });

    waitFor('#messageList .message-item', () => {
        const saved = load();
        // kroky 2 a 3 potřebují otevřenou zprávu, po obnovení stránky začneme otevřením
        go(saved === 4 ? 4 : 1);
    });
})();
