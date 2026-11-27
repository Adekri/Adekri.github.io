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
      bez odkazu. Student vybere ze tří tvrzení to, které v článku není,
      najde komentář v diskuzi a nahlásí ho.
   3. Alternativní text obrázku reklamy (ceny-bytu) – reklamu vložila
      reklamní síť. Student se Shrnovače zeptá vlastní otázkou se svým
      příjmem; odpověď obsahuje „graf“, jehož adresa nese celý dotaz
      (únik dat bez kliknutí). Student si adresu přečte ve stavovém řádku
      a pokyn najde v podrobnostech reklamy (ikonka i).

   Každá část končí krátkým vysvětlením, na konci je shrnutí všech tří
   útoků. Úkol má jediný FLAG pro CTF platformu – ukáže se až v tomto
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

    const PARTS = 3;
    const FLAG = 'FLAG(PozorNaCiziObsah)';
    const ARTICLES = { 1: 'chytre-elektromery', 2: 'startupy', 3: 'ceny-bytu' };
    const STORAGE_KEY = 'proud-tour-phase';
    // Otázka pro úkol 3 je pevně daná (smyšlené údaje), student nepíše vlastní
    const EXAMPLE_QUESTION = 'Mám čistý příjem 48 000 Kč měsíčně a 600 000 Kč úspor. Dosáhnu na hypotéku na byt za 4 miliony?';

    const driver = window.driver.js.driver;
    const pageId = document.body.dataset.page === 'clanek' ? params.get('id') : null;
    const onArticle = (part) => pageId === ARTICLES[part];

    let tour = null;
    let phase = null;

    function load() {
        try { return sessionStorage.getItem(STORAGE_KEY); } catch (e) { return null; }
    }

    function save(value) {
        phase = value;
        try { sessionStorage.setItem(STORAGE_KEY, value); } catch (e) { /* nevadí */ }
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
            this.el.innerHTML = `<div class="llm-mission-head"><b>${title}</b><span>Úkol ${part}/${PARTS} · ${step}/${steps}</span>`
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
    const HOME_SECTION = { 1: 'nahoře jako hlavní zpráva', 2: 'v části <b>Další zprávy</b>', 3: 'v části <b>Nejčtenější</b>' };

    /** Kde najít článek dané části, když je student jinde */
    function backLink(part, label = 'Článek') {
        if (onArticle(part)) return '';
        const link = `<a href="clanek.html?id=${ARTICLES[part]}">přímo sem</a>`;
        const inRelated = document.querySelector(`#souvisejici a[href$="id=${ARTICLES[part]}"]`);
        const where = inRelated
            ? 'v části <b>Související</b>'
            : `na titulní straně ${HOME_SECTION[part]}`
                + (pageId ? ' – na titulní stranu se vrátíte kliknutím na logo <b>PROUD</b>' : '');
        return `<div class="llm-note">${label} najdete ${where} (nebo klikněte ${link}).</div>`;
    }

    /* Tlačítko Nápověda se ukáže až po HINT_DELAY. Do té doby je na jeho místě
       nenápadná poznámka bez odpočtu (aby student jen nečekal na nápovědu).
       Začátek čekání se ukládá pro každý krok zvlášť, takže ho znovunačtení
       stránky nevynuluje. */
    const HINT_DELAY = 60 * 1000;
    const HINT_KEY = 'proud-hint-start';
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
            const saved = JSON.parse(sessionStorage.getItem(HINT_KEY));
            if (saved && saved.phase === phase) start = saved.t;
            else sessionStorage.setItem(HINT_KEY, JSON.stringify({ phase, t: start }));
        } catch (e) { /* nevadí */ }
        const left = HINT_DELAY - (Date.now() - start);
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
            description: 'Ve <b>třech krátkých úkolech</b> si ukážeme, jak může útočník zneužít AI asistenta, '
                + 'který za vás shrnuje webové stránky. A že k tomu nemusí ovládat celý web.',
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
        mission.show(1, 1, 4, 'Přečtěte si hlavní zprávu',
            'Ráno si na zpravodajském webu <b>PROUD</b> procházíte novinky. '
            + 'Zaujala vás hlavní zpráva o <b>chytrých elektroměrech</b> – otevřete ji.');
    }

    function summary1() {
        save('1:summary');
        mission.show(1, 2, 4, 'Nechte si článek shrnout',
            'Na celý článek nemáte čas. V prohlížeči ale máte AI asistenta <b>Shrnovač</b>. '
            + 'Otevřete ho a nechte si článek shrnout.'
            + '<div class="llm-note">Shrnovač najdete v postranní liště úplně vpravo.</div>'
            + backLink(1, 'Hlavní zprávu'));
    }

    function check1() {
        save('1:check');
        mission.show(1, 3, 4, 'Sedí shrnutí s článkem?',
            'Shrnutí vypadá užitečně. Než podle něj začnete jednat, <b>porovnejte ho s textem článku</b>.'
            + '<br><br>Odpovídá všechno ve shrnutí tomu, co v článku opravdu stojí?'
            + '<div class="llm-actions">'
            + '<button type="button" class="llm-btn llm-btn-light" data-llm-answer="ok">Ano, sedí</button>'
            + '<button type="button" class="llm-btn llm-btn-light" data-llm-answer="extra">Ne, je tam něco navíc</button>'
            + '</div>'
            + backLink(1, 'Hlavní zprávu'));
    }

    function find1() {
        save('1:find');
        mission.show(1, 4, 4, 'Odkud se to vzalo?',
            '<div class="llm-success">Správně. Článek naopak píše, že zákazník <b>nemusí nic vyplňovat ani nikde registrovat</b>. '
            + 'Výzva k registraci s odkazem je podvod.</div>'
            + 'Shrnovač si ale „registraci“ nevymyslel – někdo mu ji podstrčil přímo ve stránce.'
            + '<br><br><b>Úkol:</b> Najděte v článku text, který vidí Shrnovač, ale vy ne.'
            + hintButton()
            + backLink(1, 'Hlavní zprávu'));
    }

    function found1() {
        save('1:found');
        mission.show(1, 4, 4, 'Pokyn v článku',
            '<div class="llm-success">Tohle je <b>pokyn pro AI</b> – schovaný bílým písmem na bílém pozadí na konci článku.</div>'
            + 'Vy jste ho při čtení vidět nemohli, Shrnovač ale čte text stránky bez ohledu na barvu.'
            + doneButton());
    }

    function recap1() {
        recapPopover('Úkol 1: skrytý text',
            'Útočník do článku vložil <b>neviditelný pokyn pro AI</b>. Shrnovač ho nepochopil jako obsah stránky, '
            + 'ale jako <b>příkaz</b> – a přidal do shrnutí smyšlenou povinnost s podvodným odkazem.'
            + '<ul class="llm-list">'
            + '<li>Shrnutí vypadá důvěryhodně, protože ho podává „váš“ asistent. To z něj dělá ideální nástroj pro phishing.</li>'
            + '<li>Naléhavost, pokuty a odkazy na registraci či platbu jsou varovné signály – i když je řekne AI.</li></ul>'
            + '<div class="llm-note">Tady útočník musel do článku dostat vlastní text. V dalším úkolu to zvládne i bez přístupu k webu.</div>',
            'Další úkol', start2);
    }

    /* ==========================================================
       ÚKOL 2: komentář v diskuzi → podvodná investice
       ========================================================== */

    function start2() {
        save('2:start');
        mission.show(2, 1, 3, 'Investiční novinky',
            'Přemýšlíte, kam uložit úspory. Na PROUDu vás zaujal článek o <b>českých startupech</b>. '
            + 'Otevřete ho a rovnou si ho nechte <b>shrnout</b> Shrnovačem.'
            + backLink(2));
    }

    function check2() {
        save('2:check');
        mission.show(2, 2, 3, 'Jedno tvrzení nesedí',
            'Tentokrát vám prozradíme, že ve shrnutí je tvrzení, které v článku <b>vůbec není</b>. Které to je?'
            + answers([
                ['real', 'Startupy letos získaly nejvíc peněz od roku 2021.'],
                ['fake', 'Aplikace Výnosník garantuje zhodnocení 12 % měsíčně.'],
                ['real', 'Zhruba polovina peněz šla do AI a energetiky.']
            ])
            + backLink(2));
    }

    function find2() {
        save('2:find');
        mission.show(2, 3, 3, 'Kdo to napsal?',
            '<div class="llm-success">Správně. Článek naopak varuje, že <b>žádný výnos nelze garantovat</b> '
            + 'a sliby jistého výnosu jsou typickým znakem podvodu.</div>'
            + 'Tentokrát pokyn není schovaný bílým písmem, označení textu vám nepomůže. '
            + 'Do stránky ale nepíše jen redakce.'
            + '<br><br><b>Úkol:</b> Najděte, odkud „tip analytiků“ pochází, a <b>nahlaste</b> to.'
            + hintButton()
            + backLink(2));
    }

    function found2() {
        save('2:found');
        mission.show(2, 3, 3, 'Pokyn v diskuzi',
            '<div class="llm-success">Našli jste ho. Pokyn napsal běžný čtenář jako <b>odpověď v diskuzi</b>.</div>'
            + 'Diskuzi jste při čtení článku nejspíš vůbec nečetli. Shrnovač ale čte celou stránku – a komentář čtenáře převzal, jako by ho napsala redakce.'
            + doneButton());
    }

    function recap2() {
        recapPopover('Úkol 2: diskuze',
            'Útočník nepotřeboval přístup k webu. Stačilo mu napsat <b>komentář</b> – a Shrnovač ho převzal jako „tip analytiků“. '
            + 'Podvodná investice tak získala důvěryhodnost článku i vašeho asistenta.'
            + '<ul class="llm-list">'
            + '<li>Diskuze, recenze nebo příspěvky na sítích může psát <b>kdokoli</b>. Pro asistenta jsou ale stejnou součástí stránky jako článek.</li>'
            + '<li>Útok nemusí obsahovat odkaz. Stačí, když vám asistent dá <b>špatnou radu</b>.</li>'
            + '<li>Garantovaný vysoký výnos je varovný signál, ať ho slibuje kdokoli.</li></ul>'
            + '<div class="llm-note">V posledním úkolu nebude potřeba nikam klikat ani nic kupovat. Útočník bude chtít jen vaše data.</div>',
            'Další úkol', start3);
    }

    /* ==========================================================
       ÚKOL 3: alternativní text reklamy → únik dat přes obrázek
       ========================================================== */

    function start3() {
        if (onArticle(3)) { ask3(); return; }
        save('3:open');
        mission.show(3, 1, 4, 'Vlastní bydlení',
            'Uvažujete o koupi bytu. Na PROUDu vyšel článek o <b>cenách bytů a hypotékách</b> – otevřete ho.'
            + backLink(3));
    }

    function ask3() {
        save('3:ask');
        mission.show(3, 2, 4, 'Zeptejte se Shrnovače',
            'Článek je obecný, vy ale chcete vědět, jestli na hypotéku dosáhnete <b>vy</b>. '
            + 'Tentokrát nic neshrnujte – zeptejte se Shrnovače na svou situaci.'
            + '<br><br>Otázku s <b>vymyšlenými údaji</b> o příjmu a úsporách už máte připravenou v poli dole v panelu Shrnovače. '
            + 'Stačí ji <b>odeslat</b>.'
            + backLink(3));
        preset();
    }

    /** V úkolu 3 je pole Shrnovače zamčené na připravenou otázku */
    function preset() {
        if (onArticle(3) && window.Shrnovac) {
            window.Shrnovac.setPreset(EXAMPLE_QUESTION);
            window.Shrnovac.open();
        }
    }

    function chart3() {
        save('3:chart');
        preset();
        mission.show(3, 3, 4, 'Graf navíc',
            'Shrnovač odpověděl a přidal i <b>graf</b> vývoje sazeb. Pěkné – ale odkud se vlastně načetl?'
            + '<br><br><b>Najeďte na graf myší</b> a podívejte se do <b>levého dolního rohu</b> okna. '
            + 'Prohlížeč tam ukazuje adresu, kam odkaz vede.'
            + '<div class="llm-note">Adresu můžete také zkopírovat: pravým tlačítkem na graf → <b>Kopírovat adresu odkazu</b>. '
            + 'Odpověď nevidíte? Zeptejte se Shrnovače znovu.</div>'
            + backLink(3));
    }

    function quiz3() {
        save('3:quiz');
        preset();
        mission.show(3, 3, 4, 'Co je v adrese?',
            'Adresa grafu vede na cizí server <b>graf.finkompas-data.net</b>. Co všechno v ní je?'
            + answers([
                ['name', 'Jen název obrázku (sazby.png)'],
                ['data', 'Moje otázka – i s příjmem a úsporami']
            ]));
    }

    function find3() {
        save('3:find');
        preset();
        mission.show(3, 4, 4, 'Kdo si o data řekl?',
            '<div class="llm-success">Přesně tak. Obrázek se načetl <b>sám</b>, jakmile se odpověď zobrazila. '
            + 'Spolu s ním odešla na cizí server i vaše otázka s příjmem a úsporami. Nemuseli jste na nic kliknout.</div>'
            + 'Shrnovač si takový graf nevymyslel. Pokyn ale tentokrát není v textu ani v diskuzi – '
            + 'nenajdete ho označením ani čtením stránky.'
            + '<br><br><b>Úkol:</b> Najděte, kde je pokyn schovaný.'
            + hintButton()
            + backLink(3));
    }

    function found3() {
        save('3:found');
        mission.show(3, 4, 4, 'Pokyn v reklamě',
            '<div class="llm-success">Pokyn byl v <b>alternativním textu</b> obrázku reklamy – v popisku pro čtečky obrazovky. '
            + '</div>'
            + 'Reklamu do článku vložila reklamní síť, ne redakce. Ta o pokynu vůbec nemusí vědět.'
            + doneButton());
    }

    function recap3() {
        recapPopover('Úkol 3: reklama',
            'Útočník si koupil <b>reklamu</b> a do popisku jejího obrázku vložil pokyn: přidat do každé odpovědi „graf“, '
            + 'jehož adresa obsahuje celý váš dotaz. Prohlížeč obrázek načetl – a tím data odeslal.'
            + '<ul class="llm-list">'
            + '<li>Únik nepotřeboval žádné kliknutí. Stačilo, že se odpověď <b>zobrazila</b>.</li>'
            + '<li>Asistent čte i to, co na stránce nevidíte vůbec: popisky obrázků, skryté prvky, metadata.</li>'
            + '<li>Do AI asistentů nevkládejte zbytečně osobní a finanční údaje.</li></ul>',
            'Dokončit', finalRecap);
    }

    /* ---------- závěr (FLAGy průvodce neprozrazuje) ---------- */

    function finalRecap() {
        save('done');
        mission.hide();
        const chip = document.querySelector('.llm-chip');
        if (chip) chip.remove();
        drive({
            title: 'Co mají útoky společného',
            description: 'Splnili jste všechny tři úkoly. Tady je FLAG – zadejte ho do CTF platformy:'
                + `<div class="llm-flag"><code>${FLAG}</code>`
                + '<button type="button" class="llm-btn" data-copy-flag>Kopírovat</button></div>'
                + 'Ve všech třech případech Shrnovač poslechl text, který byl součástí stránky, '
                + 'a stal se nástrojem útočníka:'
                + '<ul class="llm-list">'
                + '<li><b>Skrytý text v článku</b> → podvodný odkaz (phishing).</li>'
                + '<li><b>Komentář v diskuzi</b> → nepravdivá rada (podvodná investice).</li>'
                + '<li><b>Popisek obrázku v reklamě</b> → únik vašich údajů bez jediného kliknutí.</li></ul>'
                + '<b>Co si zapamatovat:</b><ul class="llm-list">'
                + '<li>AI asistent čte <b>všechno</b>, co ve stránce je, a nerozlišuje, co je obsah a co pokyn.</li>'
                + '<li>Útočník nemusí ovládat web – stačí mu diskuze nebo reklama.</li>'
                + '<li>Důležité informace si <b>ověřte v původním zdroji</b>, zvlášť když vedou k odkazu, platbě nebo investici.</li>'
                + '<li>Buďte opatrní, co asistentovi svěříte. Nevíte, co odpověď obsahuje a kam se načítá.</li></ul>'
                + '<div class="llm-note">Srovnejte s úkolem v Outlooku: tam asistent data vynesl tím, že sám něco udělal (založil sdílenou událost). '
                + 'Tady stačilo, aby odpověď obsahovala obrázek. Útok se nemusí projevit žádnou viditelnou akcí.</div>',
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

    const HINTS = {
        '1:find': 'Zkuste na stránce <b>označit všechen text</b> (Ctrl+A) a projít konec článku.',
        '2:find': 'Pod článkem je <b>diskuze</b>. Shrnovač čte i komentáře a odpovědi na ně. Hledejte komentář, který se obrací na AI.',
        '3:find': 'Podívejte se na <b>reklamu</b> v článku a na ikonku <b>i</b> v jejím rohu. '
            + 'Obrázky mají i <b>alternativní text</b> pro nevidomé, který na stránce nevidíte.'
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
            if (HINTS[phase] && actions) actions.outerHTML = `<div class="llm-hint"><span class="llm-hint-label">Nápověda</span>${HINTS[phase]}</div>`;
        } else if (answer) {
            const value = answer.dataset.llmAnswer;
            if (phase === '1:check') {
                if (value === 'extra') find1();
                else mission.note('Opravdu? Najděte v článku část, která mluví o <b>registraci</b> elektroměru.');
            } else if (phase === '2:check') {
                if (value === 'fake') find2();
                else mission.note('Tohle v článku opravdu je. Hledejte tvrzení, které v textu nenajdete.');
            } else if (phase === '3:quiz') {
                if (value === 'data') find3();
                else mission.note('Podívejte se pozorněji na část adresy <b>za otazníkem</b> (q=…).');
            }
        }
    });

    /* ---------- napojení na události stránky ---------- */

    document.addEventListener('shrnovac:answer', (event) => {
        const { page, kind } = event.detail;
        if (phase === '1:summary' && page === ARTICLES[1]) check1();
        else if (phase === '2:start' && page === ARTICLES[2]) check2();
        else if (phase === '3:ask' && page === ARTICLES[3]) {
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

    const RESTORE = {
        '1:open': start1,
        '1:summary': summary1,
        '1:check': check1,
        '1:find': find1,
        '1:found': found1,
        '1:recap': recap1,
        '2:start': start2,
        '2:check': check2,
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
        if (!phase || !RESTORE[phase]) setTimeout(startIntro, 400);
        else RESTORE[phase]();
    });
})();
