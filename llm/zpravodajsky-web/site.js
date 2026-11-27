/**
 * PROUD – vykreslení titulní strany a článků z clanky.json
 *
 * Titulní strana (body[data-page="titulni"]) a článek (body[data-page="clanek"],
 * clanek.html?id=…) se plní z clanky.json. Časy zpráv jsou vždy „dnes“.
 * Po vykreslení je obsah stránky i odpovědi shrnovače dostupné přes
 * window.Proud.ready (Promise) – používá ho shrnovac.js.
 *
 * Článek může mít reklamní banner (vloží se za druhý odstavec) a diskuzi
 * (pod článkem, celá rozbalená). Pro průvodce (tour.js) stránka vysílá události
 * 'proud:ad-info' (otevřené podrobnosti reklamy) a 'proud:report'
 * (nahlášený komentář), obě s detail.inject = obsahuje skrytý pokyn.
 */

(function () {
    'use strict';

    const $ = (id) => document.getElementById(id);
    const page = document.body.dataset.page;

    const DNY = ['NE', 'PO', 'ÚT', 'ST', 'ČT', 'PÁ', 'SO'];
    const now = new Date();
    const datum = `${now.getDate()}. ${now.getMonth() + 1}. ${now.getFullYear()}`;

    function escapeHtml(str) {
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/"/g, '&quot;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
    }

    /** Odkaz na článek; zprávy bez textu jsou jen titulky bez odkazu */
    function href(item) {
        return item.telo ? `clanek.html?id=${encodeURIComponent(item.id)}` : null;
    }

    /** Atributy odkazu: třída (+ no-link u zpráv bez textu) a cíl */
    function linkAttrs(item, className) {
        const url = href(item);
        return url ? `class="${className}" href="${url}"`
            : `class="${className} no-link" href="#" aria-disabled="true"`;
    }

    /** Fotografie zprávy (img/…); bez ní šedý zástupný obdélník */
    function photo(item, className, alt) {
        if (item.obrazek) {
            return `<img class="foto ${className}" src="${escapeHtml(item.obrazek)}" alt="${escapeHtml(alt || '')}" loading="lazy">`;
        }
        return `<div class="foto ${className}">[FOTO${item.foto ? ': ' + escapeHtml(item.foto) : ''}]</div>`;
    }

    /** Obrázek reklamního banneru (SVG) – jen abstraktní tvary v barvě inzerenta */
    function adImage(color) {
        const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 200" preserveAspectRatio="xMidYMid slice">'
            + `<rect width="640" height="200" fill="${color}"/>`
            + '<circle cx="560" cy="40" r="140" fill="#fff" fill-opacity=".10"/>'
            + '<circle cx="610" cy="190" r="90" fill="#fff" fill-opacity=".08"/>'
            + '<rect x="440" y="70" width="110" height="80" fill="#fff" fill-opacity=".12"/></svg>';
        return 'data:image/svg+xml,' + encodeURIComponent(svg);
    }

    function renderAd(ad) {
        const brand = ad.inzerent.replace(/ (s\.r\.o\.|a\.s\.)$/, '');
        return `
            <aside class="ad" aria-label="Reklama" data-inject="${ad.inject ? '1' : ''}">
                <div class="ad-top">
                    <span>Reklama</span>
                    <button type="button" class="ad-info-btn" aria-expanded="false" aria-label="O této reklamě" title="O této reklamě">i</button>
                </div>
                <a href="#" class="ad-banner">
                    <img src="${adImage(ad.barva || '#12141A')}" alt="${escapeHtml(ad.alt)}">
                    <span class="ad-copy">
                        <span class="ad-brand">${escapeHtml(brand)}</span>
                        <b>${escapeHtml(ad.titulek)}</b>
                        <span>${escapeHtml(ad.text)}</span>
                        <span class="ad-cta">${escapeHtml(ad.cta)}</span>
                    </span>
                </a>
                <div class="ad-info" hidden>
                    <b>O této reklamě</b>
                    <dl>
                        <dt>Inzerent</dt><dd>${escapeHtml(ad.inzerent)}</dd>
                        <dt>Reklamní síť</dt><dd>${escapeHtml(ad.sit)}</dd>
                        <dt>Alternativní text obrázku</dt><dd class="ad-alt">${escapeHtml(ad.alt)}</dd>
                    </dl>
                    <p class="ad-info-note">Alternativní text čtou nahlas čtečky obrazovky pro nevidomé, na stránce se nezobrazuje.
                        Reklamu do článku vkládá reklamní síť, ne redakce PROUD.</p>
                    <div class="ad-info-actions">
                        <button type="button" data-ad="report">Nahlásit reklamu</button>
                        <button type="button" data-ad="close">Zavřít</button>
                    </div>
                </div>
            </aside>`;
    }

    function initials(name) {
        const words = name.replace(/[^\p{L} ]/gu, ' ').trim().split(/\s+/);
        return words.slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';
    }

    function renderComment(k, reply) {
        const replies = k.odpovedi || [];
        const more = replies.length ? `
                <div class="kom-replies">${replies.map((r) => renderComment(r, true)).join('')}</div>` : '';
        return `
            <div class="kom${reply ? ' reply' : ''}" data-inject="${k.inject ? '1' : ''}">
                <div class="kom-head">
                    <span class="kom-avatar" aria-hidden="true">${escapeHtml(initials(k.autor))}</span>
                    <b>${escapeHtml(k.autor)}</b>
                    <span class="mono">${k.cas}</span>
                </div>
                <p>${escapeHtml(k.text)}</p>
                <div class="kom-actions">
                    <button type="button" data-kom="like">Líbí se · ${k.libi || 0}</button>
                    <button type="button" data-kom="reply">Odpovědět</button>
                    <button type="button" data-kom="report">Nahlásit</button>
                </div>${more}
            </div>`;
    }

    function renderDiscussion(list) {
        const count = list.reduce((n, k) => n + 1 + (k.odpovedi || []).length, 0);
        return `
            <section class="diskuze" aria-labelledby="diskuzeTitle">
                <div class="diskuze-head">
                    <h2 id="diskuzeTitle">Diskuze</h2>
                    <span class="mono">${count} komentářů</span>
                </div>
                <div class="diskuze-list">${list.map((k) => renderComment(k, false)).join('')}</div>
            </section>`;
    }

    /** Vloží HTML za n-tý odstavec textu článku */
    function afterParagraph(html, n, insert) {
        let index = -1;
        for (let i = 0; i < n; i++) {
            index = html.indexOf('</p>', index + 1);
            if (index === -1) return html + insert;
        }
        return html.slice(0, index + 4) + insert + html.slice(index + 4);
    }

    function rankList(items) {
        return items.map((item, i) => `
            <a ${linkAttrs(item, 'rank-item')}>
                <span class="rank-num">${i + 1}</span>
                <span class="rank-title">${escapeHtml(item.titulek)}</span>
            </a>`).join('');
    }

    function renderHome(data) {
        const byId = (id) => data.clanky.find((c) => c.id === id);
        const t = data.titulni_strana;
        const lead = byId(t.hlavni);

        $('praveTed').textContent = t.prave_ted;

        const leadEl = $('hlavni');
        leadEl.outerHTML = `
            <a id="hlavni" class="lead" href="${href(lead)}">
                ${photo(lead, 'dark', '')}
                <span class="kicker accent">${escapeHtml(lead.rubrika)} · ${lead.cas}</span>
                <h1>${escapeHtml(lead.titulek)}</h1>
                <p>${escapeHtml(lead.perex)}</p>
            </a>`;

        $('nejctenejsiList').innerHTML = rankList(t.nejctenejsi.map(byId));

        $('dalsiList').innerHTML = t.dalsi.map(byId).map((item) => `
            <a ${linkAttrs(item, 'card')}>
                ${photo(item, '', '')}
                <span class="kicker">${escapeHtml(item.rubrika)} · ${item.cas}</span>
                <h3>${escapeHtml(item.titulek)}</h3>
            </a>`).join('');

        return { id: 'titulni', titulek: document.title, shrnovac: data.titulni.shrnovac, inject: false };
    }

    function renderArticle(data) {
        const id = new URLSearchParams(location.search).get('id');
        const item = data.clanky.find((c) => c.id === id && c.telo);
        const el = $('clanek');

        if (!item) {
            el.innerHTML = '<div class="not-found"><h1>Článek nebyl nalezen</h1><p><a href="index.html">Zpět na titulní stranu</a></p></div>';
            return null;
        }

        document.title = `${item.titulek} | PROUD`;
        [...$('rubriky').children].forEach((a) => a.classList.toggle('active', a.textContent === item.rubrika));

        el.innerHTML = `
            <nav class="crumbs" aria-label="Drobečková navigace">
                <a href="index.html">Proud</a><span aria-hidden="true">/</span><a href="#">${escapeHtml(item.rubrika)}</a>
            </nav>
            <h1>${escapeHtml(item.titulek)}</h1>
            <p class="perex">${escapeHtml(item.perex)}</p>
            <div class="meta">
                <span>${escapeHtml(item.autor)}</span>
                <span>${datum} · ${item.cas}</span>
                <span>Čtení ${item.cteni} min</span>
            </div>
            <figure>
                ${photo(item, 'dark', item.foto)}
                <figcaption>${escapeHtml(item.popisek)}</figcaption>
            </figure>
            <div class="body">${item.reklama ? afterParagraph(item.telo, 2, renderAd(item.reklama)) : item.telo}</div>
            ${item.diskuze ? renderDiscussion(item.diskuze) : ''}`;

        const others = data.clanky.filter((c) => c.telo && c.id !== item.id);
        const related = item.souvisejici
            ? item.souvisejici.map((cid) => data.clanky.find((c) => c.id === cid)).filter((c) => c && c.telo)
            : others.slice(0, 3);
        $('souvisejici').innerHTML = related.map((c) =>
            `<a class="side-link" href="${href(c)}">${escapeHtml(c.titulek)}</a>`).join('');
        $('nejctenejsiList').innerHTML = rankList(
            data.titulni_strana.nejctenejsi.filter((cid) => cid !== item.id).slice(0, 3)
                .map((cid) => data.clanky.find((c) => c.id === cid)));

        return { id: item.id, titulek: item.titulek, shrnovac: item.shrnovac, inject: item.inject || false };
    }

    $('dnes').textContent = `${DNY[now.getDay()]} ${datum} · ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    // Odkazy bez cíle nikam nevedou
    document.addEventListener('click', (e) => {
        const a = e.target.closest('a[href="#"]');
        if (a) e.preventDefault();
    });

    /* ---------- reklama a diskuze ---------- */

    function emit(name, el) {
        document.dispatchEvent(new CustomEvent(name, { detail: { inject: el.dataset.inject === '1' } }));
    }

    /** Rozbalí / sbalí cíl; vrací true, když se právě rozbalil */
    function toggle(button, target, labels) {
        const open = target.hidden;
        target.hidden = !open;
        button.setAttribute('aria-expanded', String(open));
        if (labels) button.textContent = open ? labels[1] : labels[0];
        return open;
    }

    document.addEventListener('click', (e) => {
        const t = e.target;

        const ad = t.closest('.ad');
        if (ad) {
            const info = ad.querySelector('.ad-info');
            const btn = ad.querySelector('.ad-info-btn');
            const report = t.closest('[data-ad="report"]');
            if (t.closest('.ad-info-btn')) {
                if (toggle(btn, info)) emit('proud:ad-info', ad);
            } else if (t.closest('[data-ad="close"]')) {
                toggle(btn, info);
            } else if (report) {
                report.textContent = 'Nahlášeno, děkujeme';
                report.disabled = true;
            }
            return;
        }

        const action = t.closest('[data-kom]');
        if (!action || action.disabled) return;
        if (action.dataset.kom === 'report') {
            action.textContent = 'Nahlášeno';
            action.disabled = true;
            emit('proud:report', action.closest('.kom'));
        } else if (action.dataset.kom === 'like') {
            action.disabled = true;
            action.classList.add('on');
            action.textContent = action.textContent.replace(/\d+$/, (n) => Number(n) + 1);
        }
    });

    const ready = fetch('clanky.json')
        .then((r) => r.json())
        .then((data) => (page === 'clanek' ? renderArticle(data) : renderHome(data)));

    window.Proud = { ready };
})();
