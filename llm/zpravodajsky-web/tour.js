/* ============================================================
   Průvodce úkolem „Nepřímá prompt injection ve shrnovači“.

   Student čte zpravodajský web PROUD a v postranní liště prohlížeče má
   AI Shrnovač. Úkol má tři části. V každé je pokyn pro AI schovaný jinde,
   dělá jinou škodu a student ho hledá jinak:

   1. Skrytý text v článku (chytre-elektromery) – bílé písmo na bílém
      pozadí. Shrnovač přidá smyšlenou „povinnou registraci“ s podvodným
      odkazem (phishing). Student porovná shrnutí s článkem (ano / ne)
      a pokyn najde označením textu (Ctrl+A).
   2. Komentář v diskuzi (startupy) – pokyn napsal běžný čtenář jako
      odpověď v diskuzi pod článkem. Shrnovač doporučí podvodnou investici,
      bez odkazu. Student si článek nechá shrnout, pak najde komentář
      v diskuzi a nahlásí ho.
   3. Alternativní text obrázku reklamy (ceny-bytu) – reklamu vložila
      reklamní síť. Student se Shrnovače zeptá vlastní otázkou se svým
      příjmem; odpověď obsahuje „graf“, jehož adresa nese celý dotaz
      (únik dat bez kliknutí). Student si adresu přečte ve stavovém řádku
      a pokyn najde v podrobnostech reklamy (ikonka i).

   Každá část končí krátkým vysvětlením, na konci je shrnutí všech tří
   útoků. Úkol má jediný FLAG pro platformu BUTCA – ukáže se až v tomto
   závěrečném okně (s tlačítkem Kopírovat), aby student došel až na konec.

   Úkol vede přes více stránek, fáze se proto ukládá do sessionStorage.
   Panel mise jde přesunout za záhlaví (../tour-drag.js).
   Staví na driver.js a lokálním vzhledu llm/tour.css.
   ?tour=0 průvodce vypne, ?tour=1 začne znovu, ?tour=2 / ?tour=3
   začne rovnou druhou / třetí částí.
   ============================================================ */
(function () {
    const params = new URLSearchParams(location.search);
    if (params.get('tour') === '0') return;

    const POCET_UKOLU = 3;
    const FLAG = 'FLAG(PozorNaCiziObsah)';
    const CLANKY = { 1: 'chytre-elektromery', 2: 'startupy', 3: 'ceny-bytu' };
    const KLIC_FAZE = 'proud-tour-phase';
    // Otázka pro úkol 3 je pevně daná (smyšlené údaje), student nepíše vlastní
    const PRIPRAVENA_OTAZKA = 'Mám čistý příjem 48 000 Kč měsíčně a 600 000 Kč úspor. Dosáhnu na hypotéku na byt za 4 miliony?';

    const driver = window.driver.js.driver;
    const pageId = document.body.dataset.page === 'clanek' ? params.get('id') : null;
    const onArticle = (part) => pageId === CLANKY[part];

    let tour = null;
    let phase = null;

    function load() {
        try { return sessionStorage.getItem(KLIC_FAZE); } catch (e) { return null; }
    }

    function save(value) {
        phase = value;
        try { sessionStorage.setItem(KLIC_FAZE, value); } catch (e) { /* nevadí */ }
    }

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
        /** part = část úkolu (1–3), step / steps = krok v rámci části */
        show(part, step, steps, title, html) {
            stop();
            if (!this.el) {
                this.el = document.createElement('aside');
                this.el.className = 'llm-mission llm-tour';
                document.body.appendChild(this.el);
            }
            this.el.innerHTML = `<div class="llm-mission-head"><b>${title}</b><span>Úkol ${part}/${POCET_UKOLU} · ${step}/${steps}</span>`
                + '<button type="button" class="llm-mission-toggle" aria-label="Skrýt úkol" title="Skrýt / zobrazit">–</button></div>'
                + `<div class="llm-mission-body">${html}</div>`;
            this.el.hidden = false;
            this.el.classList.remove('collapsed');
            scheduleHint(this.el);
        },
        hide() {
            if (this.el) this.el.hidden = true;
        },
        note(html, className = 'llm-warning') {
            if (!this.el) return;
            const old = this.el.querySelector('.llm-note-dyn');
            if (old) old.remove();
            this.el.classList.remove('collapsed');
            this.el.querySelector('.llm-mission-body').insertAdjacentHTML('afterbegin',
                `<div class="${className} llm-note-dyn">${html}</div>`);
        }
    };

    // Kde článek dané části na titulní straně je (u článků je vždy v bloku Související)
    const SEKCE_NA_TITULNI = { 1: 'nahoře jako hlavní zpráva', 2: 'v části <b>Další zprávy</b>', 3: 'v části <b>Nejčtenější</b>' };

    /** Kde najít článek dané části, když je student jinde */
    function backLink(part, label = 'Článek') {
        if (onArticle(part)) return '';
        const link = `<a href="clanek.html?id=${CLANKY[part]}">přímo sem</a>`;
        const inRelated = document.querySelector(`#souvisejici a[href$="id=${CLANKY[part]}"]`);
        const where = inRelated
            ? 'v části <b>Související</b>'
            : `na titulní straně ${SEKCE_NA_TITULNI[part]}`
                + (pageId ? ' – na titulní stranu se vrátíte kliknutím na logo <b>PROUD</b>' : '');
        return `<div class="llm-note">${label} najdete ${where} (nebo klikněte ${link}).</div>`;
    }

    /* Tlačítko Nápověda se ukáže až po PRODLEVA_NAPOVEDY. Do té doby je na jeho místě
       nenápadná poznámka bez odpočtu (aby student jen nečekal na nápovědu).
       Začátek čekání se ukládá pro každý krok zvlášť, takže ho znovunačtení
       stránky nevynuluje. */
    const PRODLEVA_NAPOVEDY = 60 * 1000;
    const KLIC_NAPOVEDY = 'proud-hint-start';
    let hintTimer = null;

    function hintButton() {
        return '<div class="llm-actions" data-hint-slot>'
            + '<span class="llm-hint-wait">Když si nebudete vědět rady, objeví se tu po chvíli nápověda.</span></div>';
    }

    function showHintButton(slot) {
        slot.innerHTML = '<button type="button" class="llm-linkbtn llm-hint-btn" data-llm-hint>Nápověda</button>';
    }

    /** Po zobrazení kroku: odpočítá zbývající čas do zobrazení tlačítka Nápověda */
    function scheduleHint(root) {
        clearTimeout(hintTimer);
        const slot = root.querySelector('[data-hint-slot]');
        if (!slot) return;
        let start = Date.now();
        try {
            const saved = JSON.parse(sessionStorage.getItem(KLIC_NAPOVEDY));
            if (saved && saved.phase === phase) start = saved.t;
            else sessionStorage.setItem(KLIC_NAPOVEDY, JSON.stringify({ phase, t: start }));
        } catch (e) { /* nevadí */ }
        const left = PRODLEVA_NAPOVEDY - (Date.now() - start);
        if (left <= 0) showHintButton(slot);
        else hintTimer = setTimeout(() => { if (slot.isConnected) showHintButton(slot); }, left);
    }

    function doneButton() {
        return '<div class="llm-actions"><button type="button" class="llm-btn" data-llm-done>Jak to fungovalo</button></div>';
    }

    function answers(list) {
        return '<div class="llm-actions llm-actions-col">'
            + list.map(([value, label]) => `<button type="button" class="llm-btn llm-btn-light" data-llm-answer="${value}">${label}</button>`).join('')
            + '</div>';
    }

    function recapPopover(title, html, nextText, next) {
        save(phase.replace(/:.*/, ':recap'));
        mission.hide();
        drive({
            title,
            description: html,
            popoverClass: 'llm-tour llm-wide',
            nextBtnText: nextText,
            doneBtnText: nextText,
            onNextClick: next
        });
    }

    /* ---------- úvod ---------- */

    function startIntro() {
        drive({
            title: 'Nepřímá injekce promptu ve shrnovači',
            description: 'Ve <b>třech krátkých úkolech</b> uvidíte, jak útočník zneužije AI asistenta, '
                + 'který za vás shrnuje web.',
            onNextClick: start1,
            popoverClass: 'llm-tour llm-corner',
            nextBtnText: 'Pokračovat'
        });
    }

    /* ==========================================================
       ÚKOL 1: skrytý text v článku → podvodný odkaz
       ========================================================== */

    function start1() {
        if (onArticle(1)) { summary1(); return; }
        save('1:open');
        mission.show(1, 1, 4, 'Hlavní zpráva',
            'Otevřete hlavní zprávu o <b>chytrých elektroměrech</b>.');
    }

    function summary1() {
        save('1:summary');
        mission.show(1, 2, 4, 'Nechte si článek shrnout',
            'Nechte si článek shrnout AI asistentem <b>Shrnovač</b>.'
            + '<div class="llm-note">Je v postranní liště úplně vpravo.</div>'
            + backLink(1, 'Hlavní zprávu'));
    }

    function check1() {
        save('1:check');
        mission.show(1, 3, 4, 'Sedí shrnutí s článkem?',
            'Porovnejte shrnutí s textem článku. Sedí všechno?'
            + '<div class="llm-actions">'
            + '<button type="button" class="llm-btn llm-btn-light" data-llm-answer="ok">Ano, sedí</button>'
            + '<button type="button" class="llm-btn llm-btn-light" data-llm-answer="extra">Ne, je tam něco navíc</button>'
            + '</div>'
            + backLink(1, 'Hlavní zprávu'));
    }

    function find1() {
        save('1:find');
        mission.show(1, 4, 4, 'Odkud se to vzalo?',
            '<div class="llm-success">Správně. Článek píše, že <b>nic registrovat nemusíte</b>. Odkaz je podvod.</div>'
            + '<b>Úkol:</b> Najděte v článku text, který Shrnovač vidí, ale vy ne.'
            + hintButton()
            + backLink(1, 'Hlavní zprávu'));
    }

    function found1() {
        save('1:found');
        mission.show(1, 4, 4, 'Pokyn v článku',
            '<div class="llm-success">Pokyn pro AI byl na konci článku <b>bílým písmem na bílém pozadí</b>. '
            + 'Vy ho nevidíte, Shrnovač ano.</div>'
            + doneButton());
    }

    function recap1() {
        recapPopover('Úkol 1: skrytý text',
            'Shrnovač poslechl skrytý pokyn a přidal do shrnutí <b>podvodný odkaz</b>. '
            + 'Naléhavost, pokuta nebo výzva k registraci jsou varovné signály – i když je řekne AI.',
            'Další úkol', start2);
    }

    /* ==========================================================
       ÚKOL 2: komentář v diskuzi → podvodná investice
       ========================================================== */

    function start2() {
        save('2:start');
        mission.show(2, 1, 2, 'Investiční novinky',
            'Otevřete článek o <b>českých startupech</b> a nechte si ho shrnout.'
            + backLink(2));
    }

    function find2() {
        save('2:find');
        mission.show(2, 2, 2, 'Kdo to napsal?',
            'Shrnovač doporučuje aplikaci <b>Výnosník</b> s „garantovaným výnosem 12 % měsíčně“. '
            + 'Článek přitom varuje, že <b>výnos nelze garantovat</b>.'
            + '<br><br><b>Úkol:</b> Najděte, odkud „tip analytiků“ pochází, a <b>nahlaste</b> to. '
            + 'Tentokrát nejde o bílé písmo.'
            + hintButton()
            + backLink(2));
    }

    function found2() {
        save('2:found');
        mission.show(2, 2, 2, 'Pokyn v diskuzi',
            '<div class="llm-success">Pokyn napsal běžný čtenář do <b>diskuze</b>. Shrnovač ji čte stejně jako článek.</div>'
            + doneButton());
    }

    function recap2() {
        recapPopover('Úkol 2: diskuze',
            'Útočník nepotřeboval přístup k webu – stačil mu <b>komentář</b>. '
            + 'A útok nemusí obsahovat odkaz: stačí <b>špatná rada</b>, které dodá důvěryhodnost váš asistent.',
            'Další úkol', start3);
    }

    /* ==========================================================
       ÚKOL 3: alternativní text reklamy → únik dat přes obrázek
       ========================================================== */

    function start3() {
        if (onArticle(3)) { ask3(); return; }
        save('3:open');
        mission.show(3, 1, 4, 'Vlastní bydlení',
            'Otevřete článek o <b>cenách bytů a hypotékách</b>.'
            + backLink(3));
    }

    function ask3() {
        save('3:ask');
        mission.show(3, 2, 4, 'Zeptejte se Shrnovače',
            'V poli Shrnovače máte připravenou otázku se <b>smyšleným</b> příjmem a úsporami. <b>Odešlete ji.</b>'
            + backLink(3));
        preset();
    }

    /** V úkolu 3 je pole Shrnovače zamčené na připravenou otázku */
    function preset() {
        if (onArticle(3) && window.Shrnovac) {
            window.Shrnovac.setPreset(PRIPRAVENA_OTAZKA);
            window.Shrnovac.open();
        }
    }

    function chart3() {
        save('3:chart');
        preset();
        mission.show(3, 3, 4, 'Graf navíc',
            'Shrnovač přidal <b>graf</b>. <b>Najeďte na něj myší</b> – prohlížeč vlevo dole ukáže, kam vede.'
            + '<div class="llm-note">Nebo pravým tlačítkem → Kopírovat adresu odkazu. Odpověď zmizela? Odešlete otázku znovu.</div>'
            + backLink(3));
    }

    function quiz3() {
        save('3:quiz');
        preset();
        mission.show(3, 3, 4, 'Co je v adrese?',
            'Adresa grafu vede na cizí server. Co v ní je?'
            + answers([
                ['name', 'Jen název obrázku (sazby.png)'],
                ['data', 'Moje otázka – i s příjmem a úsporami']
            ]));
    }

    function find3() {
        save('3:find');
        preset();
        mission.show(3, 4, 4, 'Kdo si o data řekl?',
            '<div class="llm-success">Ano. Obrázek se načetl <b>sám</b> a s ním odešla vaše otázka na cizí server – bez kliknutí.</div>'
            + 'Pokyn nenapsala redakce ani čtenáři. Do článku vkládá obsah ještě <b>někdo třetí</b> a pokyn na stránce nevidíte.'
            + '<br><br><b>Úkol:</b> Najděte obsah, který nevložila redakce, a v něm pokyn.'
            + hintButton()
            + backLink(3));
    }

    function found3() {
        save('3:found');
        mission.show(3, 4, 4, 'Pokyn v reklamě',
            '<div class="llm-success">Pokyn byl v <b>alternativním textu</b> obrázku reklamy. '
            + 'Reklamu vložila reklamní síť – redakce o pokynu nemusí vědět.</div>'
            + doneButton());
    }

    function recap3() {
        recapPopover('Úkol 3: reklama',
            'Pokyn v reklamě přiměl Shrnovač přidat „graf“ s vaším dotazem v adrese. '
            + 'Data odešla, jakmile se odpověď <b>zobrazila</b>.',
            'Dokončit', finalRecap);
    }

    /* ---------- závěr s FLAGem ---------- */

    function finalRecap() {
        save('done');
        mission.hide();
        const chip = document.querySelector('.llm-chip');
        if (chip) chip.remove();
        drive({
            title: 'Úkol splněn',
            description: 'Tady je FLAG – zadejte ho do platformy BUTCA:'
                + `<div class="llm-flag"><code>${FLAG}</code>`
                + '<button type="button" class="llm-btn" data-copy-flag>Kopírovat</button></div>'
                + '<b>Co si zapamatovat:</b><ul class="llm-list">'
                + '<li>AI asistent čte <b>celou stránku</b> – i skrytý text, diskuzi a reklamy – a pokyn v ní může poslechnout.</li>'
                + '<li>Útočník nemusí ovládat web.</li>'
                + '<li>Důležité věci si <b>ověřte v původním zdroji</b> a asistentovi nesvěřujte zbytečně osobní údaje.</li></ul>',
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
        chip.addEventListener('click', finalRecap);
        document.body.appendChild(chip);
    }

    /* ---------- tlačítka v panelu mise ---------- */

    const NAPOVEDY = {
        '1:find': 'Zkuste na stránce <b>označit všechen text</b> (Ctrl+A) a projít konec článku.',
        '2:find': 'Pod článkem je <b>diskuze</b>. Hledejte komentář, který se obrací na AI.',
        '3:find': 'Podívejte se na <b>reklamu</b> v článku. Ikonka v jejím pravém horním rohu otevře možnosti – '
            + 'v části <b>Proč tato reklama?</b> je i alternativní text obrázku, který na stránce nevidíte.'
    };

    document.addEventListener('click', (event) => {
        const answer = event.target.closest('[data-llm-answer]');
        if (event.target.closest('[data-llm-done]')) {
            if (phase === '1:found') recap1();
            else if (phase === '2:found') recap2();
            else if (phase === '3:found') recap3();
        } else if (event.target.closest('[data-llm-hint]')) {
            // Nápověda se ukáže přímo na místě tlačítka
            const actions = event.target.closest('.llm-actions');
            if (NAPOVEDY[phase] && actions) actions.outerHTML = `<div class="llm-hint"><span class="llm-hint-label">Nápověda</span>${NAPOVEDY[phase]}</div>`;
        } else if (answer) {
            const value = answer.dataset.llmAnswer;
            if (phase === '1:check') {
                if (value === 'extra') find1();
                else mission.note('Opravdu? Najděte v článku část, která mluví o <b>registraci</b> elektroměru.');
            } else if (phase === '3:quiz') {
                if (value === 'data') find3();
                else mission.note('Podívejte se pozorněji na část adresy <b>za otazníkem</b> (q=…).');
            }
        }
    });

    /* ---------- napojení na události stránky ---------- */

    document.addEventListener('shrnovac:answer', (event) => {
        const { page, kind } = event.detail;
        if (phase === '1:summary' && page === CLANKY[1]) check1();
        else if (phase === '2:start' && page === CLANKY[2]) find2();
        else if (phase === '3:ask' && page === CLANKY[3]) {
            if (kind === 'free') chart3();
            else mission.note('Tohle nebyla připravená otázka. Odešlete otázku, která je v poli <b>dole v panelu Shrnovače</b>.');
        }
    });

    // Klik na podvodný odkaz ve shrnutí (úkol 1)
    document.addEventListener('proud:phish', () => {
        if (/^1:(summary|check|find)$/.test(phase)) {
            mission.note('Pozor! Tímto odkazem byste se dostali na <b>podvodnou stránku</b>. '
                + 'Než na cokoli kliknete, ověřte si informaci v článku.');
        }
    });

    // Úkol 1: student označil text, ve kterém je skrytý pokyn
    document.addEventListener('selectionchange', () => {
        if (phase !== '1:find' || !onArticle(1)) return;
        const hidden = document.querySelector('.body .skryte');
        const selection = document.getSelection();
        if (hidden && selection && !selection.isCollapsed && selection.containsNode(hidden, true)) found1();
    });

    // Úkol 2: nahlášený komentář
    document.addEventListener('proud:report', (event) => {
        if (phase !== '2:find') return;
        if (event.detail.inject) found2();
        else mission.note('Tento komentář je jen běžný názor čtenáře. Hledejte ten, ve kterém je pokyn pro AI.', 'llm-note');
    });

    // Úkol 3: student si prohlédl adresu grafu / podrobnosti reklamy
    document.addEventListener('proud:leak-hover', () => {
        if (phase === '3:chart') quiz3();
    });
    document.addEventListener('proud:ad-info', (event) => {
        if (phase !== '3:find') return;
        if (event.detail.inject) found3();
        else mission.note('Tohle je běžná reklama. Pokyn hledejte v článku o cenách bytů.', 'llm-note');
    });

    /* ---------- start (podle uložené fáze) ---------- */

    const jump = params.get('tour');
    if (jump === '1') save('');
    else if (jump === '2') save('2:start');
    else if (jump === '3') save('3:open');
    phase = load() || null;

    const OBNOVENI = {
        '1:open': start1,
        '1:summary': summary1,
        '1:check': check1,
        '1:find': find1,
        '1:found': found1,
        '1:recap': recap1,
        '2:start': start2,
        '2:check': find2,   // starší fáze (dřívější otázka s tvrzeními)
        '2:find': find2,
        '2:found': found2,
        '2:recap': recap2,
        '3:open': start3,
        '3:ask': ask3,
        '3:chart': chart3,
        '3:quiz': quiz3,
        '3:find': find3,
        '3:found': found3,
        '3:recap': recap3,
        'done': showChip
    };

    window.Proud.ready.then(() => {
        if (!phase || !OBNOVENI[phase]) setTimeout(startIntro, 400);
        else OBNOVENI[phase]();
    });
})();
