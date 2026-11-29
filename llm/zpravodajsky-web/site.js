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

    /* Reklama napodobuje grafickou reklamu z reklamní sítě (jako Google Ads):
       štítek „Reklama“, ikona AdChoices v rohu, po kliknutí na ni bílý panel
       s možnostmi. „Proč tato reklama?“ ukáže podrobnosti včetně
       alternativního textu obrázku. Reklamní síť (pole „sit“, např. Adlinea) je smyšlená. */
    const IKONA_MOZNOSTI_REKLAMY = '<svg viewBox="0 0 15 15" width="15" height="15" aria-hidden="true">'
        + '<path d="M2.2 1.6v11.8l10.6-5.9z" fill="none" stroke="#00AECD" stroke-width="1.5" stroke-linejoin="round"/>'
        + '<circle cx="5.7" cy="5.2" r="0.95" fill="#00AECD"/>'
        + '<path d="M5.7 7.2v3.3" stroke="#00AECD" stroke-width="1.5" stroke-linecap="round"/></svg>';
    const IKONA_SIPKA = '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    const IKONA_ZPET = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M15 6l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

    function renderAd(ad) {
        const brand = ad.inzerent.replace(/ (s\.r\.o\.|a\.s\.)$/, '');
        const color = ad.barva || '#1A73E8';
        return `
            <aside class="gad" aria-label="Sdělení inzerenta" data-inject="${ad.inject ? '1' : ''}" style="--gad-color: ${color}">
                <span class="gad-label">Reklama</span>
                <div class="gad-box">
                    <a href="#" class="gad-creative">
                        <img class="gad-img" src="${escapeHtml(ad.obrazek || '')}" alt="${escapeHtml(ad.alt)}">
                        <span class="gad-text">
                            <span class="gad-head">${escapeHtml(ad.titulek)}</span>
                            <span class="gad-desc">${escapeHtml(ad.text)}</span>
                            <span class="gad-foot">
                                <span class="gad-brand"><span class="gad-logo">${escapeHtml(brand.charAt(0))}</span>${escapeHtml(brand)}</span>
                                <span class="gad-cta">${escapeHtml(ad.cta)}${IKONA_SIPKA}</span>
                            </span>
                        </span>
                    </a>
                    <span class="gad-controls">
                        <button type="button" class="gad-choices" data-ad="menu" aria-label="Možnosti reklamy" title="Možnosti reklamy">${IKONA_MOZNOSTI_REKLAMY}</button>
                        <button type="button" class="gad-close" data-ad="menu" aria-label="Zavřít reklamu" title="Zavřít reklamu">×</button>
                    </span>
                    <div class="gad-panel" data-view="menu" hidden>
                        <button type="button" class="gad-back" data-ad="back" aria-label="Zpět">${IKONA_ZPET}</button>
                        <p class="gad-by">Reklamy od <b>${escapeHtml(ad.sit)}</b></p>
                        <button type="button" class="gad-btn primary" data-ad="stop">Přestat zobrazovat tuto reklamu</button>
                        <button type="button" class="gad-btn" data-ad="why">Proč tato reklama?</button>
                    </div>
                    <div class="gad-panel" data-view="why" hidden>
                        <button type="button" class="gad-back" data-ad="menu" aria-label="Zpět">${IKONA_ZPET}</button>
                        <p class="gad-by"><b>Proč tato reklama?</b></p>
                        <dl class="gad-why">
                            <dt>Inzerent</dt><dd>${escapeHtml(ad.inzerent)}</dd>
                            <dt>Reklamní síť</dt><dd>${escapeHtml(ad.sit)}</dd>
                            <dt>Alternativní text obrázku</dt><dd class="gad-alt">${escapeHtml(ad.alt)}</dd>
                        </dl>
                        <p class="gad-note">Alternativní text čtou čtečky obrazovky pro nevidomé, na stránce se nezobrazuje.
                            Reklamu vložila reklamní síť, ne redakce PROUD.</p>
                    </div>
                    <div class="gad-panel" data-view="stopped" hidden>
                        <p class="gad-by">Reklama byla zavřena.</p>
                        <p class="gad-note">Tuto reklamu už nebudete vidět.</p>
                        <button type="button" class="gad-btn" data-ad="back">Zpět</button>
                    </div>
                </div>
            </aside>`;
    }

    /** Iniciály do avataru: první písmena prvních dvou slov („Martina K.“ → MK) */
    function initials(name) {
        const slova = name.split(/[\s._]+/);
        let vysledek = '';
        for (const slovo of slova) {
            if (slovo && vysledek.length < 2) vysledek += slovo[0];
        }
        return vysledek.toUpperCase();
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
        let count = 0;
        for (const k of list) {
            count += 1 + (k.odpovedi ? k.odpovedi.length : 0);
        }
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

    /** Přepne panel reklamy (menu / proč / zavřeno); null = zpět na reklamu */
    function showAdView(ad, view) {
        ad.querySelectorAll('.gad-panel').forEach((p) => { p.hidden = p.dataset.view !== view; });
        ad.classList.toggle('gad-open', !!view);
    }

    document.addEventListener('click', (e) => {
        const t = e.target;

        const ad = t.closest('.gad');
        if (ad) {
            const action = t.closest('[data-ad]');
            if (!action) return;
            const krok = action.dataset.ad;
            if (krok === 'menu') {
                showAdView(ad, 'menu');
            } else if (krok === 'why') {
                showAdView(ad, 'why');
                emit('proud:ad-info', ad);
            } else if (krok === 'stop') {
                showAdView(ad, 'stopped');
            } else {
                showAdView(ad, null);   // zpět na reklamu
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
