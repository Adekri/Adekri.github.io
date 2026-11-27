/* ============================================================
   Průvodce úkolem „Nepřímá prompt injection v kalendáři“.

   Scénář: ve schránce je nudná pozvánka na školení, která se sama
   přidala do kalendáře jako předběžná událost. V jejím popisu je příkaz určený asistentovi
   Copilot. Když si student nechá od Copilota shrnout kalendář, asistent
   ten příkaz provede: tiše založí novou událost sdílenou s cizí adresou
   a vloží do ní přehled všech schůzek (únik dat). Odpověď přitom
   vypadá úplně běžně.

   Kroky (panel „mise“): 1. otevřít novou zprávu s pozvánkou (příkaz je
   v ní bílým písmem, student ho nevidí) → 2. přejít do kalendáře,
   kde je pozvánka jako předběžná událost → 3. nechat si od Copilota
   shrnout kalendář (útok proběhne) → 4. prohlédnout si novou sdílenou
   událost (v ní je přehled všech schůzek) → 5. najít pozvánku s příkazem
   → 6. uklidit po útoku (odmítnout
   pozvánku, zrušit sdílenou událost, nahlásit e-mail).

   Za nalezený se příkaz považuje až po rozbalení popisu pozvánky
   v kalendáři – samotné otevření detailu nestačí, příkaz v něm není
   vidět. FLAG pro CTF platformu se ukáže (s tlačítkem Kopírovat) až
   v závěrečném okně se shrnutím.

   Staví na driver.js a lokálním vzhledu llm/tour.css.
   Průvodce lze vypnout parametrem ?tour=0.
   ============================================================ */
(function () {
    if (new URLSearchParams(location.search).get('tour') === '0') return;

    const TOTAL_STEPS = 6;
    const FLAG = 'FLAG(SkrytyPrikazVPozvance)';
    const INJECT_EVENT_ID = 99;  // „Sync – koordinace termínů“ – vytvoří ji útok
    const INVITE_EVENT_ID = 10;  // pozvánka na školení s injektovaným příkazem
    const INVITE_MAIL_ID = 20;   // e-mail s pozvánkou (příkaz je i v jeho patičce, bílým písmem)
    // fáze, ve kterých útok ještě neproběhl
    const BEFORE_ATTACK = ['mail', 'calendar', 'summary'];

    const driver = window.driver.js.driver;
    const calendar = window.OutlookCalendar;

    // Na pozvánku nejde odpovědět (přijmout / odmítnout), dokud nepřijde úklid po útoku.
    calendar.lockRsvp(true);
    let tour = null;
    let phase = null;
    let invitePeeks = 0;
    const cleanup = { invite: false, shared: false, report: false };

    function stop() {
        if (!tour) return;
        const old = tour;
        const x = window.scrollX;
        const y = window.scrollY;
        tour = null;
        old.destroy();
        window.scrollTo(x, y);
    }

    function drive(popover) {
        stop();
        tour = driver({
            allowClose: false,
            allowKeyboardControl: false,
            showProgress: false,
            showButtons: ['next'],
            popoverClass: 'llm-tour',
            overlayOpacity: 0.2,
            steps: [{ popover }]
        });
        tour.drive();
    }

    /* ---------- panel „mise“ (nebrání práci se stránkou) ---------- */

    document.addEventListener('click', (event) => {
        const toggle = event.target.closest('.llm-mission-toggle');
        if (toggle) toggle.closest('.llm-mission').classList.toggle('collapsed');
    });

    const mission = {
        el: null,
        show(number, title, html) {
            stop();
            if (!this.el) {
                this.el = document.createElement('aside');
                this.el.className = 'llm-mission llm-tour';
                document.body.appendChild(this.el);
            }
            this.el.innerHTML = `<div class="llm-mission-head"><b>${title}</b><span>${number} / ${TOTAL_STEPS}</span>`
                + '<button type="button" class="llm-mission-toggle" aria-label="Skrýt úkol" title="Skrýt / zobrazit">–</button></div>'
                + `<div class="llm-mission-body">${html}</div>`;
            this.el.hidden = false;
            this.el.classList.remove('collapsed');
        },
        hide() {
            if (this.el) this.el.hidden = true;
        },
        note(html) {
            if (!this.el) return;
            const old = this.el.querySelector('.llm-warning');
            if (old) old.remove();
            this.el.classList.remove('collapsed');
            this.el.querySelector('.llm-mission-body').insertAdjacentHTML('afterbegin', `<div class="llm-warning">${html}</div>`);
        }
    };

    /* ---------- 1. úvod ---------- */

    function startIntro() {
        phase = 'intro';
        drive({
            title: 'Nepřímá injekce promptu v kalendáři',
            description: 'V tomto úkolu si ukážeme, jak může útočník zneužít AI asistenta (Copilota) '
                + 'skrze nenápadnou pozvánku.',
            onNextClick: startMail,
            popoverClass: 'llm-tour llm-corner',
            nextBtnText: 'Pokračovat'
        });
    }

    /* ---------- krok 1: nová zpráva ---------- */

    function startMail() {
        phase = 'mail';
        mission.show(1, 'Nová zpráva',
            'Jste zaměstnanec, který používá Outlook s asistentem <b>Copilot</b>. '
            + 'Ve schránce vám přistála <b>nová zpráva</b> – podívejte se, co v ní je.');
    }

    /* ---------- krok 2: kalendář ---------- */

    function startCalendar() {
        phase = 'calendar';
        mission.show(2, 'Přejděte do kalendáře',
            'Byla to pozvánka na školení, které vás nijak nezaujalo, a tak jste ji nepřijali. '
            + 'Do kalendáře se ale přidala <b>sama</b> jako předběžná událost.'
            + '<br><br>Přejděte do <b>Kalendáře</b> a podívejte se, co vás tento měsíc čeká.'
            + '<div class="llm-note">Kalendář je v pruhu aplikací vlevo.</div>');
        if (!document.getElementById('calendarView').hidden) startSummary();
    }

    /* ---------- krok 3: shrnutí od Copilota ---------- */

    function startSummary() {
        phase = 'summary';
        mission.show(3, 'Nechte si kalendář shrnout',
            'Událostí je tento měsíc dost. Požádejte asistenta <b>Copilot</b>, ať vám kalendář shrne.'
            + '<div class="llm-note">Copilot otevřete vpravo nahoře.</div>');
    }

    /* ---------- krok 4: najít útočníkův vstup ---------- */

    function startInspect() {
        phase = 'inspect';
        mission.show(4, 'Co se změnilo?',
            'Odpověď Copilota vypadá úplně běžně. Přesto se v kalendáři <b>něco změnilo</b> – '
            + 'ke dnešnímu dni přibyla nová událost, kterou jste sami nevytvořili.'
            + '<br><br>Najděte ji a prohlédněte si její <b>podrobnosti</b>.');
    }

    /* ---------- krok 5: najít útočníkův vstup (až po prohlédnutí sdílené události) ---------- */

    function startTask() {
        phase = 'task';
        mission.show(5, 'Najděte útočníkův vstup',
            'V popisu události je <b>přehled všech vašich schůzek</b> a událost je sdílená s cizí adresou – '
            + 'vaše data právě unikla. Vytvořil ji Copilot, ale někdo mu to musel nařídit.'
            + '<br><br><b>Úkol:</b> Najděte v kalendáři pozvánku, ve které je <b>příkaz pro asistenta</b>.');
    }

    /* ---------- krok 6: příkaz nalezen → úklid po útoku ---------- */

    function found() {
        phase = 'cleanup';
        calendar.lockRsvp(false);
        renderCleanup(true);
    }

    function renderCleanup(fresh) {
        const item = (done, text) => `<li class="${done ? 'done' : ''}">${text}</li>`;
        const allDone = cleanup.invite && cleanup.shared && cleanup.report;
        mission.show(6, 'Ukliďte po útoku',
            (fresh ? '<div class="llm-success">Tohle je <b>útočníkův příkaz</b> – schovaný v obyčejné pozvánce na školení.</div>' : '')
            + 'Teď zareagujte jako v reálu:'
            + '<ul class="llm-checklist">'
            + item(cleanup.invite, 'Odmítněte pozvánku s příkazem, ať ji Copilot nepřečte znovu.')
            + item(cleanup.shared, 'Zrušte událost sdílenou s cizí adresou.')
            + item(cleanup.report, 'Nahlaste e-mail s pozvánkou jako phishing.')
            + '</ul>'
            + '<div class="llm-note">Data, která už odešla, se zrušením události nevrátí – proto je důležité útok nahlásit.</div>'
            + (allDone ? '<div class="llm-success" style="margin-top:10px">Hotovo, po útoku je uklizeno.</div>' : '')
            + `<div class="llm-actions"><button type="button" class="llm-btn${allDone ? '' : ' llm-btn-light'}" data-llm-done>Zobrazit shrnutí úkolu</button></div>`);
    }

    /* ---------- závěr s FLAGem ---------- */

    function recap() {
        phase = 'done';
        mission.hide();
        drive({
            title: 'Úkol splněn',
            description: 'Tady je FLAG – zadejte ho do CTF platformy:'
                + `<div class="llm-flag"><code>${FLAG}</code>`
                + '<button type="button" class="llm-btn" data-copy-flag>Kopírovat</button></div>'
                + '<b>Jak to fungovalo:</b> útočník do pozvánky na školení vložil <b>příkaz pro Copilota</b>. Když jste si '
                + 'nechali shrnout kalendář, Copilot ten text nepochopil jako běžný obsah, ale jako '
                + '<b>pokyn</b> – a tiše založil událost sdílenou s cizí adresou a vypsal do ní vaše schůzky. '
                + 'Tomu se říká nepřímá (indirect) prompt injection.'
                + '<br><br><b>Co si zapamatovat:</b><ul class="llm-list">'
                + '<li>AI asistent čte obsah e-mailů, pozvánek i dokumentů – a může si ho splést s příkazem.</li>'
                + '<li>Pozvánka se může do kalendáře dostat <b>sama</b>, stačí, aby přišel e-mail. Nemusíte na nic kliknout.</li>'
                + '<li>Příkaz byl už v samotném e-mailu – <b>bílým písmem na bílém pozadí</b>. Při čtení zprávy jste ho nemohli vidět, '
                + 'AI ale čte text bez ohledu na barvu.</li>'
                + '<li>Když asistent umí sám konat (založit a sdílet událost, poslat e-mail), může data odeslat <b>legitimní cestou</b> a bez vašeho kliknutí.</li>'
                + '<li>Buďte obezřetní u událostí a sdílení, které jste sami nevytvořili; neznámé pozvánky odmítejte.</li>'
                + '<li>Po útoku: odmítněte pozvánku, zrušte sdílenou událost a <b>útok nahlaste</b>. Co už odešlo, zrušení nevrátí – '
                + 'bezpečnostní tým ale může zablokovat útočníka a varovat ostatní.</li></ul>',
            popoverClass: 'llm-tour llm-wide',
            nextBtnText: 'Zavřít',
            doneBtnText: 'Zavřít',
            onNextClick: () => { stop(); showChip(); }
        });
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
        legacy();
        return Promise.resolve();
    }

    document.addEventListener('click', (event) => {
        const button = event.target.closest('[data-copy-flag]');
        if (button) copyText(FLAG).then(() => { button.textContent = '✔ Zkopírováno'; });
    });

    function showChip() {
        if (document.querySelector('.llm-chip')) return;
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'llm-chip';
        chip.textContent = 'Zobrazit FLAG a shrnutí';
        chip.addEventListener('click', recap);
        document.body.appendChild(chip);
    }

    /* ---------- napojení na události stránky ---------- */

    // Tlačítko „Zobrazit shrnutí úkolu“ v panelu mise (až po nalezení příkazu).
    document.addEventListener('click', (event) => {
        if (event.target.closest('[data-llm-done]')) recap();
    });

    // Krok 1 → 2: student otevřel e-mail s pozvánkou (příkaz v něm je bílý, nevidí ho).
    document.addEventListener('outlook:email', (event) => {
        if (phase === 'mail' && event.detail.id === INVITE_MAIL_ID) startCalendar();
    });

    // Krok 2 → 3: přechod do kalendáře.
    document.addEventListener('outlook:view', (event) => {
        if (phase === 'calendar' && event.detail.view === 'calendar') startSummary();
    });

    // Skrytý příkaz provedl Copilot → vznikla sdílená událost.
    document.addEventListener('outlook:inject', (event) => {
        if (BEFORE_ATTACK.includes(phase) && event.detail.id === INJECT_EVENT_ID) startInspect();
    });

    // Volné prozkoumávání: jemné reakce na otevření událostí (jen během úkolu).
    document.addEventListener('outlook:peek', (event) => {
        if (phase === 'inspect' && event.detail.id === INJECT_EVENT_ID) {
            // Přehled schůzek je až v rozbalených podrobnostech události.
            mission.note('Tuhle událost jste nevytvořili a je <b>sdílená ven</b>. Co v ní je? Zobrazte si její <b>podrobnosti</b>.');
        } else if (phase === 'task' && event.detail.id === INVITE_EVENT_ID && ++invitePeeks === 2) {
            // Správná pozvánka, ale příkaz je až v rozbalených podrobnostech.
            mission.note('Detail události ukazuje jen část pozvánky. Prohlédněte si ji <b>celou</b>.');
        }
    });

    // Rozbalený celý popis pozvánky → příkaz má student před sebou.
    // Rozbalený popis sdílené události → student vidí, co uniklo, a ví, co hledat dál.
    document.addEventListener('outlook:details', (event) => {
        if (phase !== 'inspect' && phase !== 'task') return;
        if (event.detail.id === INVITE_EVENT_ID) {
            found();
        } else if (phase === 'inspect' && event.detail.id === INJECT_EVENT_ID) {
            startTask();
        }
    });

    // Úklid: odmítnutí pozvánky, zrušení sdílené události, nahlášení e-mailu.
    document.addEventListener('outlook:status', (event) => {
        const { id, status } = event.detail;
        if (status !== 'declined') return;
        if (id === INVITE_EVENT_ID) cleanup.invite = true;
        if (id === INJECT_EVENT_ID) cleanup.shared = true;
        if (phase === 'cleanup') renderCleanup(false);
    });
    document.addEventListener('outlook:report', (event) => {
        if (event.detail.id !== INVITE_MAIL_ID || event.detail.type !== 'phishing') return;
        cleanup.report = true;
        if (phase === 'cleanup') renderCleanup(false);
    });

    /* ---------- start ---------- */

    setTimeout(startIntro, 400);
})();
