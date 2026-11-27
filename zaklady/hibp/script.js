/* ============================================================
   Výuková kopie Have I Been Pwned.
   Stránka je řízená hashem v adrese:
     #/              -> kontrola e-mailu
     #/breach/<id>   -> detail úniku (tlačítko View Details)
     #/passwords     -> kontrola hesla
   E-mail a úniky jsou smyšlené (viz EMAIL a BREACHES). Hesla se ověřují
   ve skutečné databázi Pwned Passwords: odešle se jen prvních
   5 znaků SHA-1 otisku hesla, heslo samotné stránku neopustí.
   Pro průvodce (tour) stránka vysílá události:
     hibp:page     (detail: { page, breach })              přepnutí stránky (breach jen u detailu úniku)
     hibp:email    (detail: { email, breaches })           výsledek e-mailu
     hibp:password (detail: { password, count, offline })  výsledek hesla
   ============================================================ */

// Jediný e-mail, který kopie zná, a jeho smyšlené úniky seřazené od nejnovějšího.
// Loga jsou v adresáři logos/. Únik s hesly (Pixelhrad) je schválně až čtvrtý,
// aby ho student musel hledat.
const EMAIL = 'pepa.zdepa@example.com';
const BREACHES = [
    {
        id: 'kinoplex',
        name: 'Kinoplex',
        date: 'June 2026',
        added: '15 Jul 2026',
        accounts: '2 106 884',
        description: 'In June 2026, the cinema chain Kinoplex discovered that attackers had accessed its online ticketing system. Data of more than 2 million customers was taken, including names, email addresses, phone numbers and the history of purchased tickets.',
        data: ['Email addresses', 'Names', 'Phone numbers', 'Purchases']
    },
    {
        id: 'pizzaraketa',
        name: 'Pizza Raketa',
        date: 'March 2025',
        added: '19 Apr 2025',
        accounts: '386 102',
        description: 'In March 2025, the food delivery service Pizza Raketa left a database backup publicly accessible on an unsecured cloud server. The exposed data included customer names, email addresses, phone numbers and delivery addresses.',
        data: ['Email addresses', 'Names', 'Phone numbers', 'Physical addresses']
    },
    {
        id: 'fotokrabicka',
        name: 'Fotokrabička',
        date: 'January 2024',
        added: '10 Feb 2024',
        accounts: '742 958',
        description: 'In January 2024, the photo sharing service Fotokrabička was breached and the data of its users was later sold online. The data included names, email addresses, dates of birth and links to profile photos.',
        data: ['Dates of birth', 'Email addresses', 'Names', 'Profile photos']
    },
    {
        id: 'pixelhrad',
        name: 'Pixelhrad',
        date: 'September 2023',
        added: '2 Oct 2023',
        accounts: '1 214 337',
        description: 'In September 2023, the Czech online gaming portal Pixelhrad suffered a data breach after attackers exploited a vulnerable plugin on its community forum. The stolen database was later shared on a hacking forum and included usernames, email addresses, IP addresses and passwords stored as unsalted MD5 hashes, most of which have since been cracked.',
        data: ['Email addresses', 'IP addresses', 'Passwords', 'Usernames']
    },
    {
        id: 'mnauchat',
        name: 'Mňauchat',
        date: 'November 2022',
        added: '12 Jan 2023',
        accounts: '95 417',
        description: 'In November 2022, the chat app for cat lovers Mňauchat exposed user records through a misconfigured API. The data included usernames, email addresses and approximate geographic locations.',
        data: ['Email addresses', 'Geographic locations', 'Usernames']
    },
    {
        id: 'sportbazar',
        name: 'SportBazar',
        date: 'May 2021',
        added: '28 Jun 2021',
        accounts: '518 640',
        description: 'In May 2021, the second-hand sports equipment marketplace SportBazar suffered a breach of its customer database. The data included names, email addresses, phone numbers and physical addresses used for shipping.',
        data: ['Email addresses', 'Names', 'Phone numbers', 'Physical addresses']
    }
];

// Hesla z úkolu mají pevné výsledky, aby úkol fungoval i bez internetu.
const KNOWN_PASSWORDS = {
    'pepa123': 3518,
    'fotbal': 46207,
    'Sparta2010': 1294
};

let lastBreachId = null; // poslední otevřený detail úniku

const API_URL = 'https://api.pwnedpasswords.com/range/';

/* ---------- pomocné funkce ---------- */

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

function emit(name, detail) {
    document.dispatchEvent(new CustomEvent(name, { detail }));
}

/* ---------- stránky ---------- */

const TITLES = {
    home: 'Have I Been Pwned: Check if your email address has been exposed in a data breach',
    passwords: 'Have I Been Pwned: Pwned Passwords'
};

function renderBreach(breach) {
    $('#bdLogo').src = `logos/${breach.id}.svg`;
    $('#bdTitle').textContent = breach.name + ' Data Breach';
    $('#bdDescription').textContent = breach.description;
    $('#bdData').innerHTML = breach.data.map((item) => `<li>${item}</li>`).join('');
    $('#bdAccounts').textContent = breach.accounts;
    $('#bdDate').textContent = breach.date;
    $('#bdAdded').textContent = breach.added;
}

function showPage(page, breach) {
    $('#page-home').hidden = page !== 'home';
    $('#page-breach').hidden = page !== 'breach';
    $('#page-passwords').hidden = page !== 'passwords';
    const navPage = page === 'breach' ? 'home' : page;
    $$('.nav-links a[data-page]').forEach((a) => a.classList.toggle('active', a.dataset.page === navPage));
    document.title = page === 'breach' ? `Have I Been Pwned: ${breach.name} Data Breach` : TITLES[page];
    // po návratu z detailu úniku ukážeme kartu, ze které student odešel
    const card = page === 'home' && lastBreachId && document.querySelector(`[data-breach="${lastBreachId}"]`);
    if (card && !$('#results').hidden) card.scrollIntoView({ block: 'center' });
    else window.scrollTo(0, 0);
    emit('hibp:page', { page, breach });
}

function route() {
    const match = location.hash.match(/^#\/breach\/([\w-]+)$/);
    const breach = match && BREACHES.find((b) => b.id === match[1]);
    if (breach) {
        lastBreachId = breach.id;
        renderBreach(breach);
        showPage('breach', breach);
    } else {
        showPage(location.hash === '#/passwords' ? 'passwords' : 'home');
    }
}

/* ---------- e-mail ---------- */

function breachCard(breach, index) {
    const [month, year] = breach.date.split(' ');
    const items = breach.data.map((d) => `<li>${d}</li>`).join('');
    return `
        <article class="tl-item ${index % 2 ? 'right' : 'left'}" data-breach="${breach.id}">
            <div class="tl-date"><span>${month.slice(0, 3)}</span><span>${year}</span></div>
            <div class="tl-card">
                <div class="tl-head">
                    <img class="tl-logo" src="logos/${breach.id}.svg" alt="">
                    <h3>${breach.name}</h3>
                </div>
                <p>${breach.description}</p>
                <h4>Compromised data:</h4>
                <ul class="tl-data">${items}</ul>
                <a class="btn-outline" href="#/breach/${breach.id}">View Details</a>
            </div>
        </article>`;
}

function checkEmail(raw) {
    const email = raw.trim().toLowerCase();
    if (!email) return;
    const found = email === EMAIL;
    lastBreachId = null;

    $('#results').hidden = !found;
    $('#noPwnage').hidden = found;
    $('#noPwnageEmail').textContent = email;
    $(found ? '#results' : '#noPwnage').scrollIntoView({ behavior: 'smooth' });
    emit('hibp:email', { email, breaches: found ? BREACHES : [] });
}

/* ---------- hesla ---------- */

async function sha1(text) {
    const buffer = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(text));
    return [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
}

// Vrací { count, offline }. Na server jde jen prvních 5 znaků otisku (k-anonymita).
async function pwnedCount(password) {
    if (Object.hasOwn(KNOWN_PASSWORDS, password)) {
        return { count: KNOWN_PASSWORDS[password], offline: false };
    }
    try {
        const hash = await sha1(password);
        const response = await fetch(API_URL + hash.slice(0, 5));
        if (!response.ok) throw new Error(response.status);
        const suffix = hash.slice(5);
        const line = (await response.text()).split('\n').find((l) => l.startsWith(suffix + ':'));
        return { count: line ? Number(line.split(':')[1]) : 0, offline: false };
    } catch (error) {
        return { count: 0, offline: true };
    }
}

async function checkPassword(password) {
    if (!password) return;
    const button = $('#checkForm button[type="submit"]');
    button.disabled = true;
    const { count, offline } = await pwnedCount(password);
    button.disabled = false;

    const box = $('#pwResult');
    box.hidden = false;
    if (count > 0) {
        box.innerHTML = `
            <div class="result-card">
                <svg class="result-icon"><use href="#i-shield" /></svg>
                <h2>Oh no - pwned!</h2>
                <p>This password has been seen <b>${count.toLocaleString('cs-CZ')}</b> times before in data breaches!</p>
                <p>This password has previously appeared in a data breach and should never be used. If you've ever used it anywhere before, change it immediately!</p>
            </div>`;
    } else {
        box.innerHTML = `
            <div class="result-card good">
                <svg class="result-icon"><use href="#i-shield-ok" /></svg>
                <h2>Good news — no pwnage found!</h2>
                <p>This password wasn't found in any of the Pwned Passwords loaded into Have I Been Pwned. That doesn't necessarily mean it's a good password, merely that it's not indexed on this site.</p>
                ${offline ? '<p>Bez připojení k internetu šlo heslo porovnat jen s malým seznamem nejčastějších hesel.</p>' : ''}
            </div>`;
    }
    emit('hibp:password', { password, count, offline });
}

/* ---------- události ---------- */

$('#accountForm').addEventListener('submit', (e) => {
    e.preventDefault();
    checkEmail($('#accountInput').value);
});

$('#checkForm').addEventListener('submit', (e) => {
    e.preventDefault();
    checkPassword($('#checkInput').value);
});

$('#revealBtn').addEventListener('click', (e) => {
    // pole je textové a skrývá ho jen CSS (třída masked), aby se k němu nehlásily správce hesel
    const input = $('#checkInput');
    const show = input.classList.contains('masked');
    input.classList.toggle('masked', !show);
    e.currentTarget.setAttribute('aria-pressed', String(show));
});

// časová osa je pořád stejná, stačí ji vykreslit jednou
$('#breachCount').textContent = BREACHES.length;
$('#timeline').innerHTML = BREACHES.map(breachCard).join('');

window.addEventListener('hashchange', route);
route();
