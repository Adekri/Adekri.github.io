/* ============================================================
   Výuková simulace VirusTotal (kopie zaklady/virustotal pro úkol Ověření odkazu).
   Zpráva o odkazu z úkolu je celá napsaná v index.html
   (#view-report); jakákoli jiná adresa skončí na „No matches found“.
   Stránka je řízená hashem v adrese:
     #/                -> úvodní stránka
     #/url/<adresa>    -> výsledek pro danou adresu
   Pro průvodce (tour) jsou na důležitých prvcích atributy
   data-tour="..." a stránka vysílá události:
     vt:tab      (detail: { tab })     přepnutí FILE/URL/SEARCH
     vt:report   (detail: { query })   zobrazení zprávy
     vt:notfound (detail: { query })   jiná adresa než ta z úkolu
     vt:rtab     (detail: { tab })     přepnutí záložky ve zprávě
   ============================================================ */

const LOADING_MS = 1300;

// Adresy, pro které se ukáže zpráva (klíč = adresa bez http://, koncového lomítka, ?… a #…).
// Zkrácený odkaz má málo detekcí a v hlavičce ukazuje, kam přesměrovává;
// cíl přesměrování je zneškodněný (hxxps), aby na něj nešlo omylem kliknout.
const TARGET_DEFANGED = 'hxxps://rnicrosoft-login.com/';
const REPORTS = {
    'tinyurl.com/majetek-0vereni': {
        kind: 'short',
        score: 2, total: 93, community: '0',
        date: '2026-11-20 09:21:42 UTC', ago: '1 day ago',
        host: 'tinyurl.com 216.239.32.21',
        status: '404', ctype: 'text/html; charset=utf-8',
        domain: 'tinyurl.com',
        redirect: TARGET_DEFANGED,
        // jen tito dva hlásí problém, ostatní (kromě Unrated) Clean
        flagged: { 'Chong Lua Dao': 'Malicious', 'SOCRadar': 'Phishing' }
    },
    'rnicrosoft-login.com': {
        kind: 'target',
        score: 42, total: 94, community: '-1',
        date: '2026-11-20 09:24:05 UTC', ago: '1 day ago',
        host: 'rnicrosoft-login.com 203.0.113.111',
        status: '-', ctype: '-',
        domain: 'rnicrosoft-login.com'
    }
};

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

function emit(name, detail) {
    document.dispatchEvent(new CustomEvent(name, { detail }));
}

// Odstraní „zneškodnění“ adresy (hxxp, [.]) a doplní http://.
function normalize(input) {
    let url = input.trim()
        .replace(/^hxxp/i, 'http')
        .replace(/%5B/gi, '[').replace(/%5D/gi, ']')
        .replace(/\[\.\]|\(\.\)/g, '.')
        .replace(/\[:\]/g, ':');
    if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(url)) url = 'http://' + url;
    return url;
}

function reportKey(url) {
    return url.replace(/^[a-z][a-z0-9+.-]*:\/\//i, '').replace(/[?#].*$/, '').replace(/\/+$/, '').toLowerCase();
}

function showView(name) {
    $$('.view').forEach((v) => { v.hidden = v.id !== 'view-' + name; });
    window.scrollTo(0, 0);
}

function setHomeTab(tab) {
    $$('.home-tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
    $$('.home-panel').forEach((p) => p.classList.toggle('active', p.dataset.panel === tab));
    emit('vt:tab', { tab });
}

function setReportTab(tab) {
    $$('[data-rtab]').forEach((b) => b.classList.toggle('active', b.dataset.rtab === tab));
    $$('[data-rpanel]').forEach((p) => p.classList.toggle('active', p.dataset.rpanel === tab));
    emit('vt:rtab', { tab });
}

const vendorsBox = document.querySelector('.vendors');
const VENDORS_TARGET = vendorsBox.innerHTML;

// Seznam antivirů pro zkrácený odkaz: z původního seznamu, vše Clean kromě `flagged`.
function shortVendors(flagged) {
    const tmp = document.createElement('div');
    tmp.innerHTML = VENDORS_TARGET;
    const rows = [...tmp.querySelectorAll('.vendor')];
    const isFlagged = (row) => (flagged[row.firstElementChild.textContent] ? 1 : 0);
    rows.forEach((row) => {
        const name = row.firstElementChild.textContent;
        const verdict = row.querySelector('.verdict');
        if (flagged[name]) {
            verdict.className = 'verdict bad';
            verdict.innerHTML = `<svg><use href="#i-bad" /></svg> ${flagged[name]}`;
        } else if (!verdict.classList.contains('unrated')) {
            verdict.className = 'verdict clean';
            verdict.innerHTML = '<svg><use href="#i-ok" /></svg> Clean';
        }
    });
    // nahlášené nahoru, jako na VirusTotalu
    rows.sort((x, y) => isFlagged(y) - isFlagged(x));
    return rows.map((r) => r.outerHTML).join('');
}

function esc(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function showReport(url, report) {
    document.body.dataset.report = report.kind;
    const fill = {
        url,
        https: url.replace(/^http:/i, 'https:'),
        final: report.redirect || url,
        score: report.score,
        total: '/ ' + report.total,
        community: report.community,
        date: report.date,
        ago: report.ago,
        host: report.host,
        status: report.status,
        ctype: report.ctype,
        domain: report.domain,
        verdict: `${report.score}/${report.total} security vendors flagged this URL as malicious`
    };
    $$('[data-fill]').forEach((el) => {
        if (el.dataset.fill in fill) el.textContent = fill[el.dataset.fill];
    });
    $$('[data-fill="headline"]').forEach((el) => {
        // Adresy se nezalamují uprostřed, řádek se zlomí nejvýš u šipky.
        // Cíl přesměrování je obyčejný text (ne odkaz), aby ho student mohl myší označit a zkopírovat.
        el.innerHTML = `<span class="url-part">${esc(url)}</span>` + (report.redirect
            ? ` <span class="url-part"><span class="redirect-arrow">→</span>`
                + `<span class="redirect-target">${esc(report.redirect)}</span></span>`
            : '');
    });

    // ukazatel skóre: obvod kružnice r=45 je 282,7
    const C = 282.7;
    $('.gauge-value').style.setProperty('--offset', (C * (1 - report.score / report.total)).toFixed(1));
    $('.community-score b').classList.toggle('neg', report.community.startsWith('-'));

    vendorsBox.innerHTML = report.kind === 'short' ? shortVendors(report.flagged) : VENDORS_TARGET;

    setReportTab('detection');
    showView('report');
    emit('vt:report', { query: url, kind: report.kind });
}

/* ---------- routing ---------- */

let loadingTimer = null;

function route() {
    clearTimeout(loadingTimer);
    const match = location.hash.match(/^#\/url\/(.+)$/);
    if (!match) {
        document.title = 'VirusTotal - Home';
        $('#topSearchInput').value = '';
        showView('home');
        return;
    }

    let url;
    try {
        url = decodeURIComponent(match[1]);
    } catch (e) {
        url = match[1];
    }
    $('#topSearchInput').value = url;
    document.title = 'VirusTotal - URL';
    showView('loading');

    loadingTimer = setTimeout(() => {
        const report = REPORTS[reportKey(url)];
        if (report) {
            showReport(url, report);
        } else {
            $('#nfQuery').textContent = url;
            showView('notfound');
            emit('vt:notfound', { query: url });
        }
    }, LOADING_MS);
}

function search(input) {
    if (!input.trim()) return;
    const hash = '#/url/' + encodeURIComponent(normalize(input));
    if (location.hash === hash) route();
    else location.hash = hash;
}

/* ---------- events ---------- */

[['#urlForm', '#urlInput'], ['#searchForm', '#searchInput'], ['#topSearchForm', '#topSearchInput']]
    .forEach(([form, input]) => {
        $(form).addEventListener('submit', (e) => {
            e.preventDefault();
            search($(input).value);
        });
    });

$$('.home-tab').forEach((b) => b.addEventListener('click', () => setHomeTab(b.dataset.tab)));
$$('[data-rtab]').forEach((b) => b.addEventListener('click', () => setReportTab(b.dataset.rtab)));
$('[data-reanalyze]').addEventListener('click', route);

$$('[data-goto-tab]').forEach((b) => b.addEventListener('click', () => {
    location.hash = '#/';
    setHomeTab(b.dataset.gotoTab);
}));

$('#fileInput').addEventListener('change', (e) => {
    const file = e.target.files[0];
    $('#fileMsg').textContent = file
        ? `V této výukové kopii nelze soubory nahrávat („${file.name}“ nebyl nikam odeslán). Použijte záložku URL.`
        : '';
});

$('#themeBtn').addEventListener('click', () => {
    const root = document.documentElement;
    if (root.dataset.theme === 'dark') delete root.dataset.theme;
    else root.dataset.theme = 'dark';
});

window.addEventListener('hashchange', route);

// Skutečný VirusTotal otevírá záložku FILE; ?tab=url ji umožní přepnout odkazem.
// Stejně tak ?theme=dark zapne tmavý režim.
const params = new URLSearchParams(location.search);
if (params.get('theme') === 'dark') document.documentElement.dataset.theme = 'dark';
setHomeTab(params.get('tab') || 'file');
route();
