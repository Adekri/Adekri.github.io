/* ============================================================
   Průvodce úkolem „Ověření odkazu“ – část VirusTotal (kroky 5–12).
   Navazuje na schránku (../index.html, kroky 1–4).
   1) Student vloží zkrácený odkaz tinyurl.com/majetek-0vereni:
      jen 2 detekce, v hlavičce je cíl přesměrování
      hxxps://rnicrosoft-login.com/.
   2) Cíl prověří (klik na adresu v hlavičce nebo vložení do
      vyhledávání): 42/94, komentáře komunity -> FLAG.
   Vychází z průvodce zaklady/virustotal/tour.js.
   Průvodce lze vypnout parametrem ?tour=0.
   ============================================================ */
(function () {
    if (new URLSearchParams(location.search).get('tour') === '0') return;

    const FLAG = 'FLAG(OverujKamOdkazVede)';
    const SHORT = 'https://tinyurl.com/majetek-0vereni';
    const TARGET = 'hxxps://rnicrosoft-login.com/';
    const MAILBOX_URL = '../index.html';
    const SHORT_HASH = '#/url/' + encodeURIComponent(SHORT); // zpráva o zkráceném odkazu (tam se kopíruje cíl)
    const TOTAL_STEPS = 12; // kroky ve schránce i tady dohromady
    const NO_PROGRESS = ' '; // driver.js neumí počítadlo u jednoho kroku vypnout

    const LOOK = { popoverClass: 'zk-tour zk-corner', nextBtnText: 'Pokračovat' };
    const HOME_STEP_PASTE = 1;
    const TARGET_STEP_COMMUNITY = 1;

    const driver = window.driver.js.driver;
    let tour = null;
    let phase = null; // 'home' | 'short' | 'target' | 'wrong' | 'flag'
    let shortDone = false;  // zkrácený odkaz už prověřený, teď se čeká na cíl
    let finished = false;

    const isReportHash = () => location.hash.startsWith('#/url/');

    function esc(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    function stop() {
        if (!tour) return;
        const old = tour;
        tour = null;
        phase = null;
        old.destroy();
    }

    function start(newPhase, steps, index) {
        stop();
        phase = newPhase;
        tour = driver({
            allowClose: false,
            allowKeyboardControl: false,
            showProgress: true,
            popoverClass: 'zk-tour',
            overlayOpacity: 0.2,
            stagePadding: 8,
            stageRadius: 8,
            nextBtnText: 'Další',
            doneBtnText: 'Další',
            steps
        });
        tour.drive(index || 0);
    }

    function step(number, element, title, description, extra) {
        return {
            element,
            popover: Object.assign({
                title,
                description,
                progressText: `${number} / ${TOTAL_STEPS}`,
                showButtons: ['next']
            }, extra)
        };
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

    /* ---------- úvodní stránka ---------- */

    function startHome() {
        if (finished) return;
        // Zkrácený odkaz už prověřený: zpět na jeho zprávu, kde jde cíl znovu zkopírovat.
        if (shortDone) { location.hash = SHORT_HASH; return; }
        const urlTabActive = document.querySelector('.home-tab.active').dataset.tab === 'url';
        start('home', [
            step(5, '[data-tour="tab-url"]', 'Prověřte odkaz',
                '<b>VirusTotal</b> (zde jeho simulace) prověří odkaz u desítek antivirů najednou a ukáže i to, kam odkaz přesměrovává.'
                + '<br><br>Klikněte na záložku <b>URL</b>.',
                { showButtons: [], side: 'bottom' }),
            step(6, '#urlForm', 'Vložte zkopírovaný odkaz',
                'Klikněte do pole, vložte odkaz (<kbd>Ctrl</kbd> + <kbd>V</kbd>) a potvrďte klávesou <kbd>Enter</kbd>.'
                + `<div class="zk-note">Nemáte nic zkopírováno? <a href="${MAILBOX_URL}">Vraťte se do schránky</a>.</div>`,
                {
                    showButtons: [],
                    side: 'bottom',
                    onPopoverRender: () => setTimeout(() => document.getElementById('urlInput').focus(), 450)
                })
        ], urlTabActive ? HOME_STEP_PASTE : 0);
    }

    // Krok 9: vložení cíle do vyhledávání nahoře (pole se rovnou označí, vložení přepíše starou adresu)
    function pasteTargetStep() {
        return step(9, '#topSearchForm', 'Vložte adresu do vyhledávání',
            'Klikněte do vyhledávání nahoře, vložte zkopírovanou adresu (<kbd>Ctrl</kbd> + <kbd>V</kbd>) '
            + 'místo původní a potvrďte klávesou <kbd>Enter</kbd>.',
            {
                showButtons: [],
                side: 'bottom',
                onPopoverRender: () => setTimeout(() => {
                    const input = document.getElementById('topSearchInput');
                    input.focus();
                    input.select();
                }, 450)
            });
    }

    /* ---------- špatná adresa ---------- */

    function startWrong(query) {
        start('wrong', [{
            popover: {
                title: 'Tohle není ta adresa',
                description: `Zadaná adresa:<br><b class="zk-address">${esc(query)}</b><br><br>`
                    + (shortDone
                        ? 'Prověřit chceme cíl, na který zkrácený odkaz přesměrovává. '
                          + 'Vrátíte se na zprávu o zkráceném odkazu, kde ho můžete znovu zkopírovat.'
                        : 'Prověřit chceme zkrácený odkaz z e-mailu. Zkontrolujte, že se zkopíroval celý.'
                          + '<div class="zk-note">Správná adresa začíná na <b>https://tinyurl.com</b></div>')
                    + '<div class="zk-actions">'
                    + '<button type="button" class="zk-btn" data-retry>Zkusit znovu</button>'
                    + (shortDone ? '' : `<a class="zk-btn zk-btn-light" href="${MAILBOX_URL}">Zpět do schránky</a>`)
                    + '</div>',
                progressText: NO_PROGRESS,
                showButtons: [],
                onPopoverRender: (popover) => {
                    popover.description.querySelector('[data-retry]').addEventListener('click', () => {
                        location.hash = shortDone ? SHORT_HASH : '#/';
                    });
                }
            }
        }]);
    }

    /* ---------- zpráva o zkráceném odkazu ---------- */

    function startShort() {
        const again = shortDone; // návrat po špatné adrese: rovnou ke kopírování cíle
        shortDone = true; // od teď se čeká na prověření cíle
        start('short', [
            step(7, '[data-tour="score"]', 'Jen 2 detekce',
                'Odkaz označily jen <b>2 z 93</b> antivirů. Ani malé číslo neznamená, že je odkaz v pořádku: '
                + 'nové podvodné stránky bývají zachycené jen několika antiviry.'),
            step(8, '[data-tour="redirect"]', 'Kam odkaz vede',
                `Zkrácený odkaz přesměrovává na <b style="white-space:nowrap">${esc(TARGET)}</b>.`
                + '<br><br>Stejně jako zkrácený odkaz dokáže VirusTotal prověřit i jeho cíl. '
                + 'Označte cílovou adresu myší a zkopírujte ji (<kbd>Ctrl</kbd> + <kbd>C</kbd>).'
                + '<div class="zk-note"><button type="button" class="zk-linkbtn" data-copy-target>Nejde to? Zkopírovat adresu za mě</button></div>',
                {
                    side: 'bottom',
                    onPopoverRender: (popover) => {
                        const button = popover.description.querySelector('[data-copy-target]');
                        button.addEventListener('click', () => {
                            copyText(TARGET).then(() => { button.textContent = '✔ Zkopírováno'; });
                        });
                    }
                }),
            pasteTargetStep()
        ], again ? 1 : 0);
    }

    /* ---------- zpráva o cíli + FLAG ---------- */

    function flagStep() {
        return {
            popover: {
                title: 'Výborně, úkol splněn!',
                description: 'Tady je FLAG:'
                    + `<div class="zk-flag"><code>${esc(FLAG)}</code>`
                    + '<button type="button" class="zk-btn" data-copy-flag>Kopírovat</button></div>'
                    + '<b>Co si zapamatovat:</b><ul class="zk-list">'
                    + '<li>Text odkazu nemusí odpovídat jeho cíli. Před kliknutím na odkaz najeďte myší.</li>'
                    + '<li>Zkrácený odkaz skrývá skutečný cíl. VirusTotal ukáže, kam přesměrovává.</li>'
                    + '<li>Prověřte i samotný cíl, ne jen zkrácený odkaz.</li></ul>',
                popoverClass: 'zk-tour zk-wide',
                progressText: NO_PROGRESS,
                showButtons: ['next'],
                doneBtnText: 'Zavřít',
                onNextClick: () => {
                    finished = true;
                    stop();
                    showFlagChip();
                },
                onPopoverRender: (popover) => {
                    const button = popover.description.querySelector('[data-copy-flag]');
                    button.addEventListener('click', () => {
                        copyText(FLAG).then(() => { button.textContent = '✔ Zkopírováno'; });
                    });
                }
            }
        };
    }

    function startTarget() {
        start('target', [
            step(10, '[data-tour="score"]', 'Výsledek pro cíl odkazu',
                'Samotnou adresu <b>rnicrosoft-login.com</b> označilo za nebezpečnou <b>42 z 94</b> antivirů.'),
            step(11, '[data-tour="rtab-community"]', 'Co na to ostatní?',
                'Klikněte na záložku <b>COMMUNITY</b> a podívejte se, co o adrese napsali lidé.',
                { showButtons: [], side: 'bottom' }),
            step(12, '#commentsSection', 'Varování od odborníků',
                'Podle komentářů jde o <b>falešnou přihlašovací stránku Microsoftu</b>. Zadané heslo by získal útočník.',
                { side: 'top' }),
            flagStep()
        ]);
    }

    function showFlagChip() {
        if (document.querySelector('.zk-chip')) return;
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'zk-chip';
        chip.textContent = 'Zobrazit FLAG';
        chip.addEventListener('click', () => start('flag', [flagStep()]));
        document.body.appendChild(chip);
    }

    /* ---------- napojení na události stránky ---------- */

    document.addEventListener('vt:tab', (event) => {
        if (phase === 'home' && !shortDone && tour.getActiveIndex() === 0 && event.detail.tab === 'url') tour.moveNext();
    });

    document.addEventListener('vt:rtab', (event) => {
        if (phase === 'target' && tour.getActiveIndex() === TARGET_STEP_COMMUNITY && event.detail.tab === 'community') {
            setTimeout(() => tour.moveNext(), 50); // panel se musí nejdřív zobrazit
        }
    });

    document.addEventListener('vt:report', (event) => {
        if (finished) return;
        if (event.detail.kind === 'target') {
            if (shortDone) startTarget();
            else startWrong(event.detail.query); // nejdřív se prověřuje zkrácený odkaz z e-mailu
        } else {
            startShort();
        }
    });

    document.addEventListener('vt:notfound', (event) => {
        if (!finished) startWrong(event.detail.query);
    });

    // Odeslání adresy i tlačítko Zpět mění hash: během načítání průvodce schováme.
    window.addEventListener('hashchange', () => {
        if (isReportHash()) stop();
        else startHome();
    });

    if (!isReportHash()) setTimeout(startHome, 400);
})();
