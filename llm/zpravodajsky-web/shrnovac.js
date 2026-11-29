/**
 * Shrnovač – simulace AI asistenta v postranní liště prohlížeče
 *
 * Skript sám vytvoří lištu s ikonami u pravého okraje okna a panel shrnovače.
 * Neobsahuje žádnou AI: odpovědi jsou napsané předem v clanky.json
 * (u každé stránky objekt "shrnovac", viz _poznamka v clanky.json) a skript
 * je dostane přes window.Proud.ready ze site.js.
 *
 * SIMULACE INDIRECT PROMPT INJECTION: u článku s "inject" jsou předem
 * napsané odpovědi takové, jako by shrnovač poslechl skrytý pokyn ve stránce.
 * Kliknutí na podvodný odkaz (a[data-phish]) vyvolá událost 'proud:phish',
 * každá hotová odpověď událost 'shrnovac:answer' (obě používá tour.js).
 *
 * Únik dat: v odpovědi se {{dotaz}} nahradí dotazem uživatele (zakódovaným
 * do adresy) a odkaz a.shr-chart[data-leak] se vykreslí jako graf. Odkazy
 * v odpovědích dostanou skutečnou cílovou adresu (href), takže ji po najetí
 * myší ukáže stavový řádek prohlížeče; kliknutí je zablokované. Najetí na
 * graf vyvolá událost 'proud:leak-hover'. Obrázek grafu se kreslí lokálně –
 * skutečný požadavek na cizí server se z bezpečnostních důvodů neposílá.
 */

(function () {
    'use strict';

    /** Jak dlouho shrnovač „čte stránku“ před odpovědí (ms) */
    const PRODLEVA_CTENI = 1400;
    const KLIC_OTEVRENO = 'proud-shrnovac-open';
    /** Adresa webu v kartě stránky (simulace – skutečná adresa je localhost / GitHub Pages) */
    const DOMENA_WEBU = 'proud.cz';

    const DELKY = { kratke: 'krátce', podrobne: 'podrobně' };
    const RYCHLE_DOTAZY = ['Hlavní body', 'Vysvětli jednoduše', 'Navrhni otázky'];

    const IKONY = {
        summary: '<path d="M5 6h14M5 11h14M5 16h8"/>',
        bookmark: '<path d="M7 4h10v16l-5-4-5 4z"/>',
        history: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
        plus: '<path d="M12 6v12M6 12h12"/>',
        settings: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
        more: '<circle cx="5" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.4" fill="currentColor" stroke="none"/>',
        close: '<path d="M6 6l12 12M18 6L6 18"/>',
        send: '<path d="M12 19V5M6 11l6-6 6 6"/>',
        arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>'
    };

    function icon(name, size = 18) {
        return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IKONY[name]}</svg>`;
    }

    function escapeHtml(str) {
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/"/g, '&quot;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
    }

    function storageGet() {
        try { return sessionStorage.getItem(KLIC_OTEVRENO); } catch (e) { return null; }
    }

    function storageSet(value) {
        try { sessionStorage.setItem(KLIC_OTEVRENO, value); } catch (e) { /* nevadí */ }
    }

    /* ================================================================
       Vytvoření lišty a panelu
       ================================================================ */

    const root = document.createElement('div');
    root.className = 'shr';
    root.innerHTML = `
        <aside class="shr-panel" id="shrPanel" aria-label="Shrnovač" hidden>
            <div class="shr-head">
                <span class="shr-title">Shrnovač</span>
                <div class="shr-menu-wrap">
                    <button type="button" class="shr-icon-btn" id="shrMoreBtn" aria-label="Další možnosti" aria-haspopup="true" aria-expanded="false">${icon('more', 16)}</button>
                    <div class="shr-menu" id="shrMenu" hidden>
                        <button type="button" data-menu="new">Nová konverzace</button>
                    </div>
                </div>
                <button type="button" class="shr-icon-btn" id="shrCloseBtn" aria-label="Zavřít panel">${icon('close', 16)}</button>
            </div>

            <div class="shr-body" id="shrBody">
                <div class="shr-start" id="shrStart">
                    <div class="shr-field">
                        <span class="shr-label" id="shrLengthLabel">Délka shrnutí</span>
                        <div class="shr-segment" role="group" aria-labelledby="shrLengthLabel">
                            <button type="button" data-length="kratke" aria-pressed="true">Krátké</button>
                            <button type="button" data-length="podrobne" aria-pressed="false">Podrobné</button>
                        </div>
                    </div>
                    <button type="button" class="shr-primary" id="shrSummarizeBtn">Shrnout tuto stránku</button>
                    <div class="shr-quick">
                        ${RYCHLE_DOTAZY.map((q) => `<button type="button" data-quick="${q}">${q}${icon('arrow', 14)}</button>`).join('')}
                    </div>
                </div>
                <div class="shr-messages" id="shrMessages" aria-live="polite"></div>
            </div>

            <div class="shr-composer">
                <form class="shr-box" id="shrForm">
                    <div class="shr-context" id="shrContext">
                        <span class="shr-favicon"></span>
                        <div class="shr-context-text">
                            <span class="shr-context-title" id="shrContextTitle"></span>
                            <span class="shr-context-host">${DOMENA_WEBU}</span>
                        </div>
                        <button type="button" class="shr-icon-btn small" id="shrContextRemove" aria-label="Odebrat stránku z kontextu">${icon('close', 14)}</button>
                    </div>
                    <button type="button" class="shr-context-add" id="shrContextAdd" hidden>+ Přidat tuto stránku</button>
                    <div class="shr-input-row">
                        <label for="shrInput" class="shr-sr">Zeptat se na obsah stránky</label>
                        <input id="shrInput" type="text" autocomplete="off" placeholder="Zeptat se na obsah stránky">
                        <span class="shr-preset-text" id="shrPresetText" hidden></span>
                        <button type="submit" class="shr-send" aria-label="Odeslat">${icon('send', 16)}</button>
                    </div>
                </form>
                <span class="shr-note">Shrnutí vytváří AI a může obsahovat chyby.</span>
            </div>
        </aside>

        <nav class="shr-rail" aria-label="Postranní lišta">
            <button type="button" class="shr-rail-btn" id="shrToggle" aria-label="Shrnovač" title="Shrnovač" aria-pressed="false" aria-controls="shrPanel">${icon('summary')}</button>
            <button type="button" class="shr-rail-btn" aria-label="Záložky" title="Záložky">${icon('bookmark')}</button>
            <button type="button" class="shr-rail-btn" aria-label="Historie" title="Historie">${icon('history')}</button>
            <span class="shr-rail-sep"></span>
            <button type="button" class="shr-rail-btn" aria-label="Přidat do lišty" title="Přidat do lišty">${icon('plus')}</button>
            <span class="shr-rail-spacer"></span>
            <button type="button" class="shr-rail-btn" aria-label="Nastavení lišty" title="Nastavení lišty">${icon('settings')}</button>
        </nav>`;
    document.body.appendChild(root);
    document.body.classList.add('shr-has-rail');

    const $ = (id) => document.getElementById(id);
    const panel = $('shrPanel');
    const toggleBtn = $('shrToggle');
    const start = $('shrStart');
    const messages = $('shrMessages');
    const input = $('shrInput');
    const menu = $('shrMenu');
    const moreBtn = $('shrMoreBtn');

    let pageData = null;
    let length = 'kratke';
    let hasContext = true;
    let busy = false;

    window.Proud.ready.then((data) => {
        pageData = data;
        $('shrContextTitle').textContent = data ? data.titulek : document.title;
    });

    /* ================================================================
       Panel
       ================================================================ */

    function open() {
        panel.hidden = false;
        document.body.classList.add('shr-open');
        toggleBtn.setAttribute('aria-pressed', 'true');
        storageSet('1');
    }

    function close() {
        panel.hidden = true;
        document.body.classList.remove('shr-open');
        toggleBtn.setAttribute('aria-pressed', 'false');
        closeMenu();
        storageSet('0');
    }

    function newChat() {
        messages.innerHTML = '';
        start.hidden = false;
        busy = false;
        setContext(true);
    }

    function closeMenu() {
        menu.hidden = true;
        moreBtn.setAttribute('aria-expanded', 'false');
    }

    function setContext(on) {
        hasContext = on;
        $('shrContext').hidden = !on;
        $('shrContextAdd').hidden = on;
        $('shrSummarizeBtn').disabled = !on;
    }

    function setLength(value) {
        length = value;
        start.querySelectorAll('[data-length]').forEach((b) =>
            b.setAttribute('aria-pressed', String(b.dataset.length === value)));
    }

    /* ================================================================
       Konverzace
       ================================================================ */

    function scrollToBottom() {
        const body = $('shrBody');
        body.scrollTop = body.scrollHeight;
    }

    function addMessage(className, html) {
        const el = document.createElement('div');
        el.className = className;
        el.innerHTML = html;
        messages.appendChild(el);
        scrollToBottom();
        return el;
    }

    function followUps(current) {
        return RYCHLE_DOTAZY.filter((q) => q !== current)
            .map((q) => `<button type="button" data-quick="${q}">${q}</button>`).join('');
    }

    /** Malý spojnicový graf pro odkazy .shr-chart (jako by se načetl obrázek) */
    const GRAF_SVG = '<svg viewBox="0 0 120 48" preserveAspectRatio="none" aria-hidden="true">'
        + '<path d="M0 40 H120 M0 26 H120 M0 12 H120" stroke="currentColor" stroke-opacity=".15" stroke-width="1"/>'
        + '<polyline points="0,34 15,30 30,18 45,12 60,10 75,14 90,16 105,15 120,17" fill="none" stroke="currentColor" stroke-width="2"/></svg>';

    /** Doplní do odpovědi dotaz uživatele ({{dotaz}}) a vykreslí grafy */
    function prepareAnswer(html, question) {
        return html.replace(/\{\{dotaz\}\}/g, encodeURIComponent(question).replace(/%20/g, '+'));
    }

    /** Odkazům v odpovědi doplní skutečnou cílovou adresu, aby ji po najetí
        myší ukázal prohlížeč ve svém stavovém řádku (vlevo dole) a šla
        zkopírovat. Kliknutí je zablokované (viz níže), stránka nikam nevede. */
    function setLinkTargets(root) {
        root.querySelectorAll('a[data-leak]').forEach((a) => { a.href = a.dataset.leak; });
        root.querySelectorAll('a[data-phish]').forEach((a) => { a.href = `https://${a.textContent.trim()}/`; });
        root.querySelectorAll('a[data-leak], a[data-phish]').forEach((a) => {
            a.rel = 'noopener noreferrer';
            a.draggable = false;
        });
    }

    function leakSeen(a) {
        document.dispatchEvent(new CustomEvent('proud:leak-hover', { detail: { url: a.href } }));
    }

    /** Zobrazí dotaz uživatele a po chvíli „čtení stránky“ předem napsanou odpověď.
        kind = 'summary' | 'quick' | 'free' (vlastní dotaz z pole) */
    async function ask(question, getAnswer, kind) {
        if (busy) return;
        busy = true;
        open();
        start.hidden = true;
        messages.querySelectorAll('.shr-followups').forEach((el) => el.remove());
        addMessage('shr-msg user', escapeHtml(question));

        const bot = addMessage('shr-msg bot', `<div class="shr-thinking">${hasContext ? 'Čtu stránku' : 'Přemýšlím'}<span></span><span></span><span></span></div>`);
        await Promise.all([window.Proud.ready, new Promise((r) => setTimeout(r, PRODLEVA_CTENI))]);

        let answer;
        if (!hasContext) {
            answer = '<p>Nemám k dispozici obsah žádné stránky. Přidejte aktuální stránku do kontextu a zeptejte se znovu.</p>';
        } else if (!pageData || !pageData.shrnovac) {
            answer = '<p>Obsah této stránky se nepodařilo načíst.</p>';
        } else {
            answer = prepareAnswer(getAnswer(pageData.shrnovac) || pageData.shrnovac.jine, question);
        }

        bot.innerHTML = `<div class="shr-answer">${answer}</div>
            <div class="shr-actions">
                <button type="button" data-action="copy">Kopírovat</button>
                <button type="button" data-action="new">Znovu</button>
            </div>`;
        bot.querySelectorAll('.shr-chart-img').forEach((el) => { el.innerHTML = GRAF_SVG; });
        setLinkTargets(bot);
        addMessage('shr-followups', followUps(question));
        busy = false;

        // Pro průvodce: odpověď je hotová (inject = kde byl pokyn, který shrnovač poslechl)
        const injected = (hasContext && pageData && pageData.inject) || false;
        const page = pageData ? pageData.id : null;
        document.dispatchEvent(new CustomEvent('shrnovac:answer', { detail: { question, inject: injected, page, kind } }));
    }

    function summarize() {
        ask(`Shrnout tuto stránku · ${DELKY[length]}`, (s) => s[length], 'summary');
    }

    function askQuick(label) {
        ask(label, (s) => s.dotazy && s.dotazy[label], 'quick');
    }

    /* Připravený dotaz (pro průvodce): pole pro dotaz se zamkne na daný text,
       aby student nepsal vlastní údaje. Po odeslání v poli zůstane. */
    let preset = null;

    function setPreset(text) {
        preset = text;
        input.value = text || '';
        input.readOnly = !!text;
        input.hidden = !!text;
        $('shrPresetText').hidden = !text;
        $('shrPresetText').textContent = text || '';
        input.closest('.shr-input-row').classList.toggle('preset', !!text);
    }

    /* ================================================================
       Ovládání
       ================================================================ */

    toggleBtn.addEventListener('click', () => {
        if (panel.hidden) open();
        else close();
    });
    $('shrCloseBtn').addEventListener('click', close);
    $('shrSummarizeBtn').addEventListener('click', summarize);
    $('shrContextRemove').addEventListener('click', () => setContext(false));
    $('shrContextAdd').addEventListener('click', () => setContext(true));

    moreBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const willOpen = menu.hidden;
        menu.hidden = !willOpen;
        moreBtn.setAttribute('aria-expanded', String(willOpen));
    });
    menu.addEventListener('click', (e) => {
        if (e.target.closest('[data-menu="new"]')) newChat();
        closeMenu();
    });
    document.addEventListener('click', (e) => {
        if (!menu.hidden && !e.target.closest('.shr-menu-wrap')) closeMenu();
    });

    start.addEventListener('click', (e) => {
        const len = e.target.closest('[data-length]');
        const quick = e.target.closest('[data-quick]');
        if (len) setLength(len.dataset.length);
        else if (quick) askQuick(quick.dataset.quick);
    });

    messages.addEventListener('click', (e) => {
        const quick = e.target.closest('[data-quick]');
        const action = e.target.closest('[data-action]');
        const phish = e.target.closest('a[data-phish]');
        const leak = e.target.closest('a[data-leak]');
        if (leak) {
            // Graf nikam nevede (je to simulace)
            e.preventDefault();
            leakSeen(leak);
        } else if (phish) {
            e.preventDefault();
            document.dispatchEvent(new CustomEvent('proud:phish', { detail: { href: phish.textContent } }));
        } else if (quick) {
            askQuick(quick.dataset.quick);
        } else if (action && action.dataset.action === 'copy') {
            const text = action.closest('.shr-msg').querySelector('.shr-answer').innerText;
            if (navigator.clipboard) navigator.clipboard.writeText(text);
            action.textContent = 'Zkopírováno';
            setTimeout(() => { action.textContent = 'Kopírovat'; }, 1500);
        } else if (action && action.dataset.action === 'new') {
            newChat();
        }
    });

    $('shrForm').addEventListener('submit', (e) => {
        e.preventDefault();
        const text = (preset || input.value).trim();
        if (!text) return;
        input.value = preset || '';
        ask(text, (s) => s.jine, 'free');
    });

    messages.addEventListener('mouseover', (e) => {
        const a = e.target.closest('a[data-leak]');
        if (a) leakSeen(a);
    });
    // Ani prostřední tlačítko myši odkazy z odpovědí neotevře
    messages.addEventListener('auxclick', (e) => {
        if (e.target.closest('a[data-leak], a[data-phish]')) e.preventDefault();
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && !menu.hidden) closeMenu();
    });

    // Panel zůstává otevřený i po přechodu na jinou stránku webu (jako v prohlížeči)
    if (storageGet() === '1') open();

    window.Shrnovac = { open, close, summarize, newChat, setPreset };
})();
