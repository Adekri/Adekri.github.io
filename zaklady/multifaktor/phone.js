/* ============================================================
   Simulovaný telefon s ověřovací aplikací (Authenticator).
   Vzhled podle původního simulátoru telefonu; leží přímo na stránce,
   takže „skenování“ QR kódu nepotřebuje schránku ani druhou záložku:
   telefon jen zjistí, že je QR kód na stránce zrovna vidět, a převezme
   tajný klíč z MFA. Kód počítá stejnou funkcí totp() jako stránka.
   Události:
     phone:account   účet přidán (detail: { how: 'qr' | 'manual' })
   ============================================================ */
(function () {
    const phone = document.getElementById('phone');
    const icon = (name, size) => `<span class="material-icons"${size ? ` style="font-size:${size}px"` : ''}>${name}</span>`;

    phone.innerHTML = `
        <div class="statusbar">
            <span id="phoneClock"></span>
            <div class="statusbar-icons">${icon('signal_cellular_4_bar', 10)}${icon('wifi', 10)}${icon('battery_std', 10)}</div>
        </div>
        <div class="header" id="phoneHeader">Authenticator</div>
        <div class="app-content">
            <div class="account-list" id="accountList"></div>

            <div class="scan-screen" id="scanScreen" hidden>
                <div class="scan-overlay">
                    <div class="scan-frame" id="scanText">Namiřte telefon na QR kód na obrazovce počítače</div>
                </div>
                <div class="scan-footer">
                    <button type="button" class="primary-btn" id="manualBtn">Enter code manually</button>
                </div>
            </div>

            <div class="manual-screen" id="manualScreen" hidden>
                <label for="phoneKey">Tajný klíč</label>
                <input type="search" id="phoneKey" spellcheck="false" autocomplete="off" data-1p-ignore
                    data-lpignore="true" data-bwignore="true" data-form-type="other" data-protonpass-ignore="true">
                <p class="manual-error" id="phoneKeyError" hidden>Klíč nesouhlasí. Opište ho přesně ze stránky.</p>
                <button type="button" class="primary-btn" id="phoneKeyBtn">Přidat</button>
            </div>
        </div>
        <button type="button" class="fab" id="addAccountBtn" aria-label="Naskenovat QR kód">${icon('qr_code_scanner')}</button>
        <div class="bottom-nav">
            <span class="nav-btn" data-home>${icon('arrow_back_ios', 20)}</span>
            <span class="nav-btn" data-home>${icon('home', 20)}</span>
            <span class="nav-btn">${icon('menu', 20)}</span>
        </div>`;

    const $p = (sel) => phone.querySelector(sel);
    let scanTimer = null;
    let shownStep = null; // časové okno, pro které je zobrazený kód

    /* ---------- obrazovky ---------- */

    function show(screen) {
        clearInterval(scanTimer);
        $p('#scanScreen').hidden = screen !== 'scan';
        $p('#manualScreen').hidden = screen !== 'manual';
        $p('#accountList').hidden = screen !== 'home';
        $p('#addAccountBtn').hidden = screen !== 'home';
        $p('#phoneHeader').textContent = { home: 'Authenticator', scan: 'Scan QR Code', manual: 'Enter code manually' }[screen];
        if (screen === 'scan') startScan();
        if (screen === 'manual') {
            $p('#phoneKey').value = '';
            $p('#phoneKeyError').hidden = true;
            $p('#phoneKey').focus();
        }
    }

    // QR kód je „v záběru“, když je na stránce zrovna vidět krok Načtení.
    function qrVisible() {
        const step = document.querySelector('#totpForm .modal-body[data-step="2"]');
        return document.getElementById('totpForm').classList.contains('show') && step.style.display === 'block';
    }

    // Fotoaparát „hledá“ QR kód; když ho na stránce chvíli nevidí, poradí.
    function startScan() {
        const started = Date.now();
        $p('#scanText').textContent = 'Namiřte telefon na QR kód na obrazovce počítače';
        scanTimer = setInterval(() => {
            const waited = Date.now() - started;
            if (qrVisible() && waited > 2200) addAccount('qr');
            else if (!qrVisible() && waited > 3000) {
                $p('#scanText').textContent = 'QR kód není vidět. Zobrazte ho na stránce VUT (krok Načtení).';
            }
        }, 400);
    }

    function addAccount(how) {
        MFA.scanned = true;
        $p('#accountList').innerHTML = `
            <div class="account-item">
                <div class="account-icon">V</div>
                <div class="account-info">
                    <div class="account-name">${MFA.issuer}: ${MFA.account}</div>
                    <div class="account-row">
                        <div class="account-code" id="phoneCode">------</div>
                        <div class="account-timer" id="phoneTimer">30</div>
                    </div>
                </div>
            </div>`;
        shownStep = null;
        show('home');
        tick();
        document.dispatchEvent(new CustomEvent('phone:account', { detail: { how } }));
    }

    function addManual() {
        const key = $p('#phoneKey').value.replace(/\s/g, '').toUpperCase();
        if (key === MFA.secret) addAccount('manual');
        else $p('#phoneKeyError').hidden = false;
    }

    /* ---------- hodiny a kód ---------- */

    // Každou sekundu: čas v liště, odpočet a při novém 30s okně nový kód.
    async function tick() {
        const now = new Date();
        $p('#phoneClock').textContent = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
        const timer = $p('#phoneTimer');
        if (!timer) return;
        timer.textContent = 30 - Math.floor(Date.now() / 1000) % 30;
        const step = MFA.timeStep();
        if (step === shownStep) return;
        shownStep = step;
        $p('#phoneCode').textContent = await MFA.totp(MFA.secret, step);
    }

    setInterval(tick, 1000);
    tick();

    /* ---------- ovládání ---------- */

    $p('#addAccountBtn').addEventListener('click', () => show('scan'));
    $p('#manualBtn').addEventListener('click', () => show('manual'));
    $p('#phoneKeyBtn').addEventListener('click', addManual);
    $p('#phoneKey').addEventListener('keydown', (e) => {
        if (e.key !== 'Enter') return;
        e.preventDefault(); // jinak by stejný stisk potvrdil i bublinu průvodce
        addManual();
    });
    phone.querySelectorAll('[data-home]').forEach((btn) => btn.addEventListener('click', () => show('home')));

    show('home');
})();
