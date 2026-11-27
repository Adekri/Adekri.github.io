/* ============================================================
   Výuková kopie stránky „Multifaktorové ověření“ (Můj účet VUT).
   Vzhled je původní (vutis/css), logika je zjednodušená.
   Student si nastaví dvě metody:
     1. biometrické ověření (okna Windows Hello, místo prstu klik na otisk),
     2. ověřovací kódy (TOTP) s aplikací v simulovaném telefonu (phone.js).
   Kódy jsou skutečné TOTP (RFC 6238), QR kód jde naskenovat
   i opravdovou ověřovací aplikací.
   Pro průvodce (tour.js) stránka vysílá události:
     mfa:methods          zobrazily se metody MFA
     mfa:bio-open         otevřelo se okno Windows „Uložení klíče“
     mfa:bio-scan         okno Windows čeká na otisk prstu
     mfa:bio-cancel       okno Windows zavřeno bez uložení
     mfa:bio-done         biometrické ověření přidáno
     mfa:totp-step        krok nastavení kódů (detail: { step })
     mfa:totp-cancel      nastavení kódů zavřeno
     mfa:totp-done        ověřovací kódy přidány (detail: { device })
   ============================================================ */

const $ = (sel) => document.querySelector(sel);

function emit(name, detail) {
    document.dispatchEvent(new CustomEvent(name, { detail }));
}

/* ---------- okna, rozbalování a nabídky ve stylu Bootstrapu ----------
   Bootstrap JS stránka nenačítá: jeho okna drží fokus v sobě, takže by
   nešlo psát do telefonu. Stačí přepínat jeho třídy. */

const MODAL_ANIMATION = 300; // ms, než okno doklouže na místo (průvodce čeká)

function openModal(modal) {
    modal.style.display = 'block';
    modal.offsetHeight; // přepočet stylů, aby proběhla animace
    modal.classList.add('show');
    document.body.classList.add('modal-open');
    if (!$('.modal-backdrop')) document.body.insertAdjacentHTML('beforeend', '<div class="modal-backdrop fade show"></div>');
}

function closeModal(modal) {
    modal.classList.remove('show');
    modal.style.display = 'none';
    if (!document.querySelector('.modal.show')) {
        $('.modal-backdrop')?.remove();
        document.body.classList.remove('modal-open');
    }
}

// Tlačítka „Zrušit“, „Storno“ a křížek.
document.querySelectorAll('[data-bs-dismiss="modal"]').forEach((btn) => btn.addEventListener('click', () => {
    const modal = btn.closest('.modal');
    closeModal(modal);
    emit(modal.id === 'totpForm' ? 'mfa:totp-cancel' : 'mfa:bio-cancel');
}));

document.addEventListener('click', (e) => {
    // rozbalení (menu vlevo, metody MFA, „Nedaří se naskenovat QR kód?“)
    const toggle = e.target.closest('[data-bs-toggle="collapse"]');
    if (toggle) {
        const open = $(toggle.dataset.bsTarget).classList.toggle('show');
        toggle.classList.toggle('collapsed', !open);
        toggle.setAttribute('aria-expanded', open);
    }
    // nabídky v hlavičce (Další, Nástroje); klik jinam je zavře
    const dropdown = e.target.closest('[data-bs-toggle="dropdown"]');
    document.querySelectorAll('.dropdown-menu.show').forEach((menu) => {
        if (!dropdown || menu !== dropdown.nextElementSibling) menu.classList.remove('show');
    });
    if (dropdown) dropdown.nextElementSibling.classList.toggle('show');
});

/* ---------- TOTP: kód z tajného klíče a aktuálního času ---------- */

const BASE32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function randomSecret() {
    return [...crypto.getRandomValues(new Uint8Array(16))].map((n) => BASE32[n % 32]).join('');
}

function base32ToBytes(text) {
    const bits = [...text.toUpperCase()].map((ch) => BASE32.indexOf(ch).toString(2).padStart(5, '0')).join('');
    const bytes = [];
    for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2));
    return new Uint8Array(bytes);
}

// Číslo 30sekundového okna; kód se mění, když se změní okno.
function timeStep(now = Date.now()) {
    return Math.floor(now / 1000 / 30);
}

async function totp(secret, step) {
    const key = await crypto.subtle.importKey('raw', base32ToBytes(secret), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
    const counter = new DataView(new ArrayBuffer(8));
    counter.setUint32(4, step);
    const hmac = new Uint8Array(await crypto.subtle.sign('HMAC', key, counter.buffer));
    const offset = hmac[19] & 0xf;
    const code = ((hmac[offset] & 0x7f) << 24) | (hmac[offset + 1] << 16) | (hmac[offset + 2] << 8) | hmac[offset + 3];
    return String(code % 1000000).padStart(6, '0');
}

// Sdílené s telefonem (phone.js). Tajný klíč vzniká jednou za načtení stránky,
// takže po zavření a novém otevření okna zůstane účet v telefonu platný.
const MFA = {
    account: '123456@vut.cz',
    issuer: 'VUT',
    secret: randomSecret(),
    scanned: false,   // telefon už účet přidal
    totp,
    timeStep
};

/* ---------- tabulka zařízení ---------- */

function addDevice(method, device) {
    const row = document.createElement('tr');
    row.innerHTML = `
        <td>${method}</td>
        <td></td>
        <td>${new Date().toLocaleString('cs-CZ')}</td>
        <td><span class="fa-solid fa-check text-success"></span> Aktivní</td>
        <td class="text-nowrap">
            <a class="btn btn-outline-secondary btn-sm" style="cursor: default;"><span class="fa-light fa-pencil"></span></a>
            <button class="btn btn-outline-danger btn-sm" style="cursor: default;"><span class="fa-light fa-ban"></span></button>
            <a class="btn btn-outline-danger btn-sm" style="cursor: default;"><span class="fa-light fa-trash"></span></a>
        </td>`;
    row.children[1].textContent = device; // název zadal student
    $('#table-of-devices tbody').appendChild(row);
}

/* ---------- metody ---------- */

// Rozbalení obstará obecný posluchač na document, který běží až po tomto.
$('#addMFAbutton').addEventListener('click', () => setTimeout(() => {
    if ($('#collapseMfaMethods').classList.contains('show')) emit('mfa:methods');
}));

/* ---------- biometrické ověření (okna Windows) ---------- */

$('#btnBiometrics').addEventListener('click', () => {
    openModal($('#biometricPromptModal'));
    setTimeout(() => emit('mfa:bio-open'), MODAL_ANIMATION);
});

$('#biometricConfirmBtn').addEventListener('click', () => {
    closeModal($('#biometricPromptModal'));
    openModal($('#biometricScanModal'));
    setTimeout(() => emit('mfa:bio-scan'), MODAL_ANIMATION);
});

function fingerprintDone() {
    closeModal($('#biometricScanModal'));
    $('#btnTotp').className = 'btn btn-outline-success'; // ověřovací kódy jdou nastavit až teď
    addDevice('Biometrické ověření', 'Windows');
    emit('mfa:bio-done');
}

$('#fingerprint').addEventListener('click', fingerprintDone);
document.addEventListener('keydown', (e) => {
    if ((e.key === 'o' || e.key === 'O') && $('#biometricScanModal').classList.contains('show')) fingerprintDone();
});

/* ---------- ověřovací kódy (4 kroky) ---------- */

const totpModal = $('#totpForm');
let totpStep = 1;

function showTotpStep(step) {
    totpStep = step;
    totpModal.querySelectorAll('.modal-body[data-step]').forEach((el) => {
        el.style.display = Number(el.dataset.step) === step ? 'block' : 'none';
    });
    totpModal.querySelectorAll('.stepper .step').forEach((li) => {
        const n = Number(li.dataset.step);
        li.classList.toggle('completed', n < step);
        li.classList.toggle('active', n === step);
    });
    $('#totpNextBtn').textContent = step === 4 ? 'Dokončit' : 'Další';
    if (step === 3) setTimeout(() => $('#codeInput').focus(), 50);
    if (step === 4) setTimeout(() => $('#deviceInput').focus(), 50);
    emit('mfa:totp-step', { step });
}

// QR kód ve formátu, kterému rozumí skutečné ověřovací aplikace.
const otpauth = `otpauth://totp/${MFA.issuer}:${encodeURIComponent(MFA.account)}?secret=${MFA.secret}&issuer=${MFA.issuer}`;
new QRCode($('#qr'), { text: otpauth, width: 160, height: 160, correctLevel: QRCode.CorrectLevel.M });
$('#accountName').textContent = `${MFA.issuer}: ${MFA.account}`;
$('#secret').textContent = MFA.secret;

$('#btnTotp').addEventListener('click', () => {
    if ($('#btnTotp').classList.contains('disabled')) return;
    $('#codeInput').value = '';
    $('#codeInput').classList.remove('is-invalid');
    $('#deviceInput').value = '';
    $('#scanError').hidden = true;
    $('#phone').hidden = false; // telefon s aplikací už pak zůstane vidět
    document.body.classList.add('phone-open'); // okno se posune doleva, ať ho telefon nezakrývá
    totpStep = 1;
    showTotpStep(1);
    openModal(totpModal);
});

// Server zná stejný tajný klíč, a tak si kód spočítá sám. Toleruje i předchozí
// a následující okno, kdyby hodiny telefonu trochu ujížděly nebo kód právě vypršel.
async function codeIsValid(code) {
    const now = timeStep();
    const valid = await Promise.all([now - 1, now, now + 1].map((step) => totp(MFA.secret, step)));
    return valid.includes(code);
}

function codeError(text) {
    $('#codeError').textContent = text;
    $('#codeInput').classList.add('is-invalid');
}

$('#totpNextBtn').addEventListener('click', async () => {
    if (totpStep === 2 && !MFA.scanned) {
        $('#scanError').hidden = false;
        return;
    }
    if (totpStep === 3) {
        const code = $('#codeInput').value.replace(/\s/g, '');
        if (!/^\d{6}$/.test(code)) return codeError('Kód musí mít 6 číslic.');
        if (!(await codeIsValid(code))) return codeError('Kód není platný. Opište aktuální kód z aplikace.');
        $('#codeInput').classList.remove('is-invalid');
    }
    if (totpStep === 4) {
        const device = $('#deviceInput').value.trim() || 'Nové zařízení';
        closeModal(totpModal);
        $('#btnTotp').className = 'btn btn-outline-secondary disabled';
        addDevice('Ověřovací kódy', device);
        emit('mfa:totp-done', { device });
        return;
    }
    showTotpStep(totpStep + 1);
});

// Enter v poli funguje jako „Další“. preventDefault zruší zbytek stisku, jinak by
// „klikl“ i na tlačítko v bublině průvodce, které se mezitím otevře.
['#codeInput', '#deviceInput'].forEach((sel) => $(sel).addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    $('#totpNextBtn').click();
}));

// Telefon přidal účet: chybová hláška u QR kódu už neplatí.
document.addEventListener('phone:account', () => {
    $('#scanError').hidden = true;
});
