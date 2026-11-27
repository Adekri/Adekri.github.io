/* ============================================================
   Průvodce úkolem „Nastavení multifaktorového ověření“.
   1. Biometrické ověření (okno Windows, otisk prstu).
   2. Ověřovací kódy: QR kód → aplikace v telefonu → opsat kód.
   Krok, kde student pracuje se stránkou i telefonem zároveň
   (skenování QR kódu), nepoužívá driver.js (ten by telefon
   zakryl), ale panel „mise“ v rohu.
   Průvodce lze vypnout parametrem ?tour=0.
   ============================================================ */
(function () {
    if (new URLSearchParams(location.search).get('tour') === '0') return;

    const FLAG = 'FLAG(UmimNastavitMFA)';
    const TOTAL_STEPS = 12;
    const NO_PROGRESS = ' '; // driver.js neumí počítadlo u jednoho kroku vypnout, tak ho nahradíme mezerou
    // Krok „rozhlédni se“: bublina sedí v rohu a stránka se neztmaví (viz tour.css).
    const LOOK = { popoverClass: 'zk-tour zk-corner', nextBtnText: 'Začít', doneBtnText: 'Začít' };

    const driver = window.driver.js.driver;
    let tour = null;
    let phase = null;

    /* ---------- pomocné funkce ---------- */

    // driver.js po skončení vrací fokus na prvek, který ho měl předtím, a prohlížeč
    // by k němu stránku odroloval. Polohu stránky proto vrátíme zpět.
    function stop() {
        if (!tour) return;
        const old = tour;
        const x = window.scrollX;
        const y = window.scrollY;
        tour = null;
        old.destroy();
        window.scrollTo(x, y);
    }

    function drive(steps) {
        stop();
        mission.hide();
        tour = driver({
            allowClose: false,
            allowKeyboardControl: false,
            showProgress: true,
            popoverClass: 'zk-tour',
            overlayOpacity: 0.2,
            stagePadding: 8,
            stageRadius: 10,
            nextBtnText: 'Další',
            doneBtnText: 'Další',
            steps
        });
        tour.drive();
    }

    function step(number, element, title, description, extra) {
        return {
            element,
            popover: Object.assign({
                title,
                description,
                progressText: number ? `${number} / ${TOTAL_STEPS}` : NO_PROGRESS,
                showButtons: ['next']
            }, extra)
        };
    }

    // Krok, ve kterém student kliká na stránce; tlačítko v bublině není.
    function action(number, element, title, description, side) {
        return step(number, element, title, description, { showButtons: [], side });
    }

    // Krok v okně nastavení kódů: bublina sedí vpravo dole přes spodní, prázdnou
    // část telefonu, aby nezakryla okno ani kód nahoře v telefonu.
    function inDialog(number, title, description) {
        return step(number, '#totpForm .modal-content', title, description,
            { showButtons: [], popoverClass: 'zk-tour zk-corner zk-phone-tip' });
    }

    /* ---------- panel „mise“ (nebrání práci se stránkou) ---------- */

    document.addEventListener('click', (event) => {
        const toggle = event.target.closest('.zk-mission-toggle');
        if (toggle) toggle.closest('.zk-mission').classList.toggle('collapsed');
    });

    const mission = {
        el: null,
        show(number, title, html) {
            stop();
            if (!this.el) {
                this.el = document.createElement('aside');
                this.el.className = 'zk-mission zk-tour';
                document.body.appendChild(this.el);
            }
            this.el.innerHTML = `<div class="zk-mission-head"><b>${title}</b><span>${number} / ${TOTAL_STEPS}</span>`
                + '<button type="button" class="zk-mission-toggle" aria-label="Skrýt úkol" title="Skrýt / zobrazit">–</button></div>'
                + `<div class="zk-mission-body">${html}</div>`;
            this.el.hidden = false;
            this.el.classList.remove('collapsed');
        },
        hide() {
            if (this.el) this.el.hidden = true;
        }
    };

    /* ---------- 1.–6. biometrické ověření ---------- */

    function startIntro() {
        phase = 'intro';
        drive([step(1, undefined, 'Multifaktorové ověření',
            'Samotné heslo může uniknout nebo ho někdo uhodne. Multifaktorové ověření (MFA) proto k heslu přidá další důkaz, že jste to vy:'
            + '<ul class="zk-list">'
            + '<li><b>něco, co znáte</b> – heslo, PIN,</li>'
            + '<li><b>něco, co máte</b> – telefon, USB klíč,</li>'
            + '<li><b>něco, čím jste</b> – otisk prstu, obličej.</li></ul>'
            + 'Nastavíte si dvě metody: otisk prstu a ověřovací kódy v telefonu.'
            + '<div class="zk-note">Stránka je výuková kopie části IS VUT „Můj účet“.</div>',
            Object.assign({ onNextClick: startAdd }, LOOK))]);
    }

    function startAdd() {
        phase = 'add';
        drive([action(2, '#addMFAbutton', 'Přidejte ověření',
            'Klikněte na <b>Přidat multifaktorové ověření</b>.', 'bottom')]);
    }

    function startBio() {
        phase = 'bio';
        drive([action(3, '#methodBio', 'Biometrické ověření',
            'Začněte otiskem prstu (<b>něco, čím jste</b>). Klikněte na <b>Nastavit</b>.', 'right')]);
    }

    function startWindows() {
        phase = 'bio-win';
        drive([action(4, '#biometricPromptModal .modal-content', 'Okno systému Windows',
            'Toto okno neukazuje stránka VUT, ale samotný systém Windows (Windows Hello). '
            + 'Klíč pro přihlášení se uloží do tohoto počítače.<br><br>Klikněte na <b>Pokračovat</b>.', 'right')]);
    }

    function startFinger() {
        phase = 'bio-scan';
        drive([action(5, '#biometricScanModal .modal-content', 'Přiložte prst',
            'Ve skutečnosti byste teď přiložili prst ke čtečce otisků. Tady stačí <b>kliknout na otisk prstu</b> (nebo stisknout klávesu <b>O</b>).', 'right')]);
    }

    function startBioDone() {
        phase = 'bio-done';
        drive([step(6, '#table-of-devices', 'První metoda je hotová',
            'Biometrické ověření přibylo v tabulce. Funguje ale jen na <b>tomto počítači</b> – otisk prstu ověřuje Windows a nikam se neposílá.'
            + '<br><br>Na jiném počítači se ověříte telefonem. Proto si nastavíte i ověřovací kódy.',
            { side: 'top', onNextClick: startTotp })]);
    }

    /* ---------- 7.–12. ověřovací kódy ---------- */

    function startTotp() {
        phase = 'totp';
        drive([action(7, '#methodTotp', 'Ověřovací kódy',
            'Teď <b>něco, co máte</b>: telefon s ověřovací aplikací. Klikněte na <b>Nastavit</b>.', 'right')]);
    }

    function startInstall() {
        phase = 'install';
        drive([inDialog(8, 'Ověřovací aplikace',
            'Ve skutečnosti byste si teď do telefonu stáhli ověřovací aplikaci. '
            + 'V této simulaci ji už máte v <b>telefonu vpravo</b>.<br><br>Klikněte na <b>Další</b>.')]);
    }

    function startScan() {
        phase = 'scan';
        mission.show(9, 'Naskenujte QR kód',
            'V telefonu vpravo klikněte na modré <b>tlačítko se skenerem</b> vpravo dole a namiřte telefon na QR kód.'
            + '<div class="zk-note">QR kód obsahuje <b>tajný klíč</b>, který zná jen VUT a váš telefon. '
            + 'Když skenování nejde, klikněte na stránce na <b>Nedaří se naskenovat QR kód?</b> a klíč opište do telefonu přes <b>Enter code manually</b>.</div>');
    }

    function startPhoneCode() {
        phase = 'phone-code';
        drive([step(10, '#phone', 'Kód v telefonu',
            'Aplikace teď ukazuje 6místný kód a každých 30 sekund vytvoří nový.',
            { side: 'left', onNextClick: () => startCode(2) })]);
    }

    function startCode(totpStep) {
        phase = 'code';
        drive([inDialog(11, 'Potvrďte spojení', totpStep === 2
            ? 'Klikněte na <b>Další</b>.'
            : 'Opište do pole kód, který právě ukazuje telefon, a klikněte na <b>Další</b>.'
            + '<div class="zk-note">Když kód mezitím vyprší, opište nový.</div>')]);
    }

    function startName() {
        phase = 'name';
        drive([inDialog(12, 'Pojmenujte zařízení',
            'Podle názvu později poznáte, které zařízení je které (třeba <b>Můj telefon</b>). Klikněte na <b>Dokončit</b>.')]);
    }

    /* ---------- závěr s FLAGem ---------- */

    function flagStep() {
        return step(0, undefined, 'Úkol splněn',
            'V tabulce teď máte dvě metody. Kdo zná jen vaše heslo, se bez nich nepřihlásí.'
            + `<div class="zk-flag"><code>${FLAG}</code>`
            + '<button type="button" class="zk-btn" data-copy-flag>Kopírovat</button></div>'
            + '<b>Co si zapamatovat:</b><ul class="zk-list">'
            + '<li>Ověřovací kód nikomu nesdělujte, ani „technické podpoře“. Kdo ho má, přihlásí se s vaším heslem jako vy.</li>'
            + '<li>QR kód a tajný klíč nikomu neukazujte – kdo je má, vytvoří si stejné kódy.</li>'
            + '<li>Mějte nastavené aspoň dvě metody, abyste se přihlásili i po ztrátě telefonu.</li></ul>',
            {
                popoverClass: 'zk-tour zk-wide',
                doneBtnText: 'Zavřít',
                nextBtnText: 'Zavřít',
                onNextClick: () => { stop(); showFlagChip(); },
                onPopoverRender: (popover) => {
                    const button = popover.description.querySelector('[data-copy-flag]');
                    button.addEventListener('click', () => {
                        copyText(FLAG).then(() => { button.textContent = '✔ Zkopírováno'; });
                    });
                }
            });
    }

    function finish() {
        phase = 'done';
        // chvíli počkat, ať okno nezavře dokončení kliku nebo stisku klávesy, kterým student úkol dokončil
        setTimeout(() => drive([flagStep()]), 400);
    }

    function showFlagChip() {
        if (document.querySelector('.zk-chip')) return;
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'zk-chip';
        chip.textContent = 'Zobrazit FLAG';
        chip.addEventListener('click', () => drive([flagStep()]));
        document.body.appendChild(chip);
    }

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

    /* ---------- napojení na události stránky a telefonu ---------- */

    const on = (name, handler) => document.addEventListener(name, handler);

    on('mfa:methods', () => { if (phase === 'add') startBio(); });
    on('mfa:bio-open', () => { if (phase === 'bio') startWindows(); });
    on('mfa:bio-scan', () => { if (phase === 'bio-win') startFinger(); });
    on('mfa:bio-cancel', () => { if (phase === 'bio-win' || phase === 'bio-scan') startBio(); });
    on('mfa:bio-done', () => { if (phase === 'bio-scan') startBioDone(); });

    // Kroky okna nastavení kódů se řídí tím, který krok je otevřený, ne předchozí
    // fází průvodce – průvodce se tak neztratí, ani když student klikne jinak.
    const inTotp = () => phase && !['intro', 'add', 'done'].includes(phase) && !phase.startsWith('bio');
    on('mfa:totp-step', (event) => {
        if (!inTotp()) return;
        const s = event.detail.step;
        if (s === 1) startInstall();
        else if (s === 2) (MFA.scanned ? startPhoneCode() : startScan());
        else if (s === 3) startCode(3);
        else if (s === 4) startName();
    });
    on('phone:account', () => { if (phase === 'scan') startPhoneCode(); });
    on('mfa:totp-cancel', () => { if (phase !== 'done') startTotp(); });
    // Závěrečné okno s FLAGem se ukáže hned po dokončení, ať je průvodce kdekoli.
    on('mfa:totp-done', () => { if (phase !== 'done') finish(); });

    setTimeout(startIntro, 400);
})();
