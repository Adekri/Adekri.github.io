/**
 * Outlook Clone – seznam zpráv a podokno pro čtení
 *
 * Načte emails.json → vykreslí seznam zpráv → po kliknutí zobrazí zprávu.
 * Uživatel může zprávu nahlásit jako spam / phishing (tři tečky → Nahlásit).
 */

(function () {
    'use strict';

    const $ = (id) => document.getElementById(id);

    const BARVY_AVATARU = [
        'cranberry', 'red', 'peach', 'marigold', 'brass', 'teal', 'steel',
        'blue', 'grape', 'lilac', 'pink', 'beige', 'anchor',
    ];

    const DNY_ZKR = ['Ne', 'Po', 'Út', 'St', 'Čt', 'Pá', 'So'];


    /** Id právě otevřené zprávy (null = žádná) */
    let selectedEmailId = null;

    /** emailId → objekt zprávy */
    const emailMap = {};

    /** emailId → id skupiny ("tento-tyden", …) */
    const emailGroupMap = {};

    /** emailId → 'spam' | 'phishing' (jak zprávu označil uživatel) */
    const userFlags = {};

    /* ================================================================
       Pomocné funkce
       ================================================================ */

    function pad2(n) {
        return n < 10 ? '0' + n : '' + n;
    }

    /** "Po 02.03.2026 9:23" */
    function formatDateFull(d) {
        return DNY_ZKR[d.getDay()] + ' '
            + pad2(d.getDate()) + '.' + pad2(d.getMonth() + 1) + '.' + d.getFullYear()
            + ' ' + d.getHours() + ':' + pad2(d.getMinutes());
    }

    /** Krátké datum v seznamu: "Po 9:23" pro tento týden, jinak "Čt 26.02" */
    function formatDateShort(email) {
        const d = new Date(email.date);
        if (emailGroupMap[email.id] === 'tento-tyden') {
            return DNY_ZKR[d.getDay()] + ' ' + d.getHours() + ':' + pad2(d.getMinutes());
        }
        return DNY_ZKR[d.getDay()] + ' ' + pad2(d.getDate()) + '.' + pad2(d.getMonth() + 1);
    }

    /** Text bez HTML značek (náhled zprávy v seznamu) */
    function htmlToText(html) {
        const tmp = document.createElement('div');
        tmp.innerHTML = html;
        return tmp.textContent.replace(/\s+/g, ' ').trim();
    }

    function escapeHtml(str) {
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
    }

    function avatarColor(name) {
        return BARVY_AVATARU.includes(name) ? name : 'blue';
    }

    /* ================================================================
       Seznam zpráv
       ================================================================ */

    function renderEmailItem(email) {
        const shortDate = formatDateShort(email);
        const preview = htmlToText(email.bodyHtml);
        const label = `${email.sender.name} ${email.subject} ${shortDate} ${preview}`;

        return `
            <div id="email-${email.id}" class="message-item${email.isRead ? '' : ' unread'}"
                data-email-id="${email.id}" role="option" aria-selected="false" tabindex="-1"
                aria-label="${escapeHtml(label)}">
                <span class="avatar ${avatarColor(email.sender.avatarColor)}" role="img"
                    aria-label="${escapeHtml(email.sender.name)}">${escapeHtml(email.sender.initials)}</span>
                <div class="message-item-text">
                    <div class="sender"><span title="${escapeHtml(email.sender.email)}">${escapeHtml(email.sender.name)}</span></div>
                    <div>
                        <span class="subject">${escapeHtml(email.subject)}</span>
                        <span class="date" title="${escapeHtml(formatDateFull(new Date(email.date)))}">${escapeHtml(shortDate)}</span>
                    </div>
                    <div><span class="preview">${escapeHtml(preview)}</span></div>
                </div>
            </div>`;
    }

    function renderGroup(group) {
        return `
            <div class="message-group" data-group="${escapeHtml(group.id)}">
                <div class="message-group-header" role="button">
                    <i class="icon icon-16 icon-chevron-down" aria-hidden="true"></i>
                    <span class="title">${escapeHtml(group.label)}</span>
                    <button type="button" class="more-btn" tabindex="-1" aria-label="Další možnosti">
                        <i class="icon icon-20 icon-more" aria-hidden="true"></i>
                    </button>
                </div>
                ${group.emails.map(renderEmailItem).join('')}
            </div>`;
    }

    /** Skryje záhlaví skupin, ve kterých už není žádná viditelná zpráva */
    function hideEmptyGroups() {
        document.querySelectorAll('.message-group').forEach((group) => {
            const hasVisible = [...group.querySelectorAll('.message-item')].some((item) => !item.hidden);
            group.querySelector('.message-group-header').hidden = !hasVisible;
        });
    }

    /** Počet nepřečtených zpráv u obou složek "Doručená pošta" */
    function updateUnreadBadges() {
        const unread = Object.values(emailMap).filter((email) => !email.isRead).length;

        document.querySelectorAll('.folder[title="Doručená pošta"]').forEach((folder) => {
            const existing = folder.querySelector('.unread-badge');
            if (existing) existing.remove();

            if (unread > 0) {
                const badge = document.createElement('span');
                badge.className = 'unread-badge';
                badge.textContent = unread;
                folder.appendChild(badge);
            }
        });
    }

    function markAsRead(emailId) {
        const email = emailMap[emailId];
        if (!email || email.isRead) return;

        email.isRead = true;
        $('email-' + emailId).classList.remove('unread');
        updateUnreadBadges();
    }

    function selectEmail(emailId) {
        if (emailId === selectedEmailId) {
            // Zpráva už je otevřená – průvodce se to přesto dozví
            document.dispatchEvent(new CustomEvent('outlook:email', { detail: { id: emailId } }));
            return;
        }

        const prev = selectedEmailId !== null ? $('email-' + selectedEmailId) : null;
        if (prev) {
            prev.classList.remove('selected');
            prev.setAttribute('aria-selected', 'false');
            prev.tabIndex = -1;
        }

        selectedEmailId = emailId;
        const next = $('email-' + emailId);
        next.classList.add('selected');
        next.setAttribute('aria-selected', 'true');
        next.tabIndex = 0;

        markAsRead(emailId);
        showEmail(emailMap[emailId]);

        // Signál pro průvodce (tour.js) – student otevřel zprávu
        document.dispatchEvent(new CustomEvent('outlook:email', { detail: { id: emailId } }));
    }

    /* ================================================================
       Podokno pro čtení
       ================================================================ */

    function showEmail(email) {
        $('readingPaneEmpty').hidden = true;
        $('readingPaneContent').hidden = false;

        $('messageSubject').textContent = email.subject;

        const avatar = $('senderAvatar');
        avatar.className = 'avatar large ' + avatarColor(email.sender.avatarColor);
        avatar.textContent = email.sender.initials;
        avatar.setAttribute('aria-label', email.sender.name);

        $('senderName').textContent = email.sender.name;
        $('senderEmail').textContent = email.sender.email ? '<' + email.sender.email + '>' : '';

        renderRecipients(email.recipients);

        $('messageDate').textContent = formatDateFull(new Date(email.date));
        $('messageBody').innerHTML = email.bodyHtml;
        renderMeeting(email);
    }

    /* ================================================================
       Pozvánka na schůzku ("meeting": id události v calendar.json)
       Nad zprávou karta jako v Outlooku: čas, Přijmout / Odmítnout,
       náhled dne, místo, organizátor; ve zprávě informační pruhy.
       ================================================================ */

    const VYSKA_HODINY_PX = 48;

    function minutes(hhmm) {
        const [h, m] = hhmm.split(':').map(Number);
        return h * 60 + m;
    }

    function renderMeeting(email) {
        const card = $('meetingCard');
        const bars = $('meetingBars');
        const cal = window.OutlookCalendar;
        const event = email.meeting && cal ? cal.getEvent(email.meeting) : null;
        card.hidden = bars.hidden = !event;
        if (!event) return;

        const d = event.day;
        const date = DNY_ZKR[d.getDay()] + ' ' + pad2(d.getDate()) + '.' + pad2(d.getMonth() + 1) + '.' + d.getFullYear();
        const when = event.allDay ? date + ' (celý den)' : `${date} ${event.start} – ${event.end}`;
        const organizer = escapeHtml(event.organizer.name || '');
        const location = escapeHtml(event.location || '');
        const response = { accepted: 'Přijali jste', declined: 'Odmítli jste' }[event.status];
        const locked = cal.isRsvpLocked();

        // Náhled dne: hodina před začátkem až tři hodiny po ní
        const firstHour = event.allDay ? 8 : Math.floor(minutes(event.start) / 60);
        const hours = [0, 1, 2, 3].map((i) => firstHour + i);
        const top = event.allDay ? 0 : (minutes(event.start) - firstHour * 60) / 60 * VYSKA_HODINY_PX;
        const height = event.allDay ? VYSKA_HODINY_PX : (minutes(event.end) - minutes(event.start)) / 60 * VYSKA_HODINY_PX;

        card.innerHTML = `
            <div class="meeting-row meeting-when">
                <svg class="meeting-icon"><use href="#i-clock" /></svg>
                <span class="meeting-time">${when}</span>
                <div class="meeting-buttons">
                    <!-- Přijetí je v simulaci vypnuté (pozvánku student nepřijal, viz tour.js) -->
                    <button type="button" class="meeting-btn accept" title="Přijmout" aria-label="Přijmout" disabled><svg><use href="#i-check" /></svg></button>
                    <button type="button" class="meeting-btn decline${event.status === 'declined' ? ' active' : ''}" data-rsvp="declined" title="Odmítnout" aria-label="Odmítnout"${locked ? ' disabled' : ''}><svg><use href="#i-dismiss" /></svg></button>
                    <button type="button" class="meeting-btn" data-meeting-open title="Zobrazit v kalendáři" aria-label="Zobrazit v kalendáři"><svg><use href="#i-calendar-view" /></svg></button>
                    <button type="button" class="meeting-btn" title="Další možnosti" aria-label="Další možnosti"><svg><use href="#i-more" /></svg></button>
                </div>
            </div>
            <div class="meeting-day">
                ${hours.map((h, i) => `<div class="meeting-hour" style="top:${i * VYSKA_HODINY_PX}px"><span>${h}</span></div>`).join('')}
                <div class="meeting-event ${event.status}" style="top:${top + 1}px;height:${height - 2}px">
                    <b>${escapeHtml(event.title)}</b>
                    <span>${location}</span>
                    <span>${organizer}</span>
                </div>
            </div>
            ${location ? `<div class="meeting-row"><svg class="meeting-icon"><use href="#i-location" /></svg><span>${location}</span></div>` : ''}
            <div class="meeting-row">
                <svg class="meeting-icon"><use href="#i-people" /></svg>
                <span><span class="meeting-muted">Zve vás</span> ${organizer}
                    ${response ? `<span class="meeting-muted">· ${response}</span>` : '<span class="meeting-link">Neodpověděli: 1</span>'}</span>
            </div>
            <div class="meeting-row">
                <svg class="meeting-icon"><use href="#i-globe" /></svg>
                <button type="button" class="meeting-chat"><svg><use href="#i-chat" /></svg>Chat</button>
            </div>`;

        bars.innerHTML = `
            <div class="meeting-bar"><svg><use href="#i-info" /></svg>Tuto pozvánku nemůžete přeposlat. Na tuto schůzku může zvát ostatní jenom organizátor schůzky.</div>
            <div class="meeting-bar"><svg><use href="#i-calendar-line" /></svg>${organizer} odeslal(a) žádost o schůzku</div>`;

        card.onclick = (e) => {
            const rsvp = e.target.closest('[data-rsvp]');
            if (rsvp) {
                cal.setStatus(event.id, rsvp.dataset.rsvp);
                renderMeeting(email);
            } else if (e.target.closest('[data-meeting-open]')) {
                history.replaceState(null, '', '#kalendar');
                showView('calendar');
                cal.openEvent(event.id);
            }
        };
    }

    function hideEmail() {
        $('readingPaneEmpty').hidden = false;
        $('readingPaneContent').hidden = true;
    }

    /** Řádek "Komu:" – první příjemce + odkaz "+N další", který seznam rozbalí */
    function renderRecipients(recipients) {
        const list = (recipients || '').split(';').map((s) => s.trim()).filter(Boolean);
        const content = $('recipientsList');

        $('recipients').hidden = list.length === 0;

        if (list.length <= 1) {
            content.innerHTML = list.length ? `<span class="name">${escapeHtml(list[0])}</span>` : '';
            return;
        }

        content.innerHTML = `<span class="name">${escapeHtml(list[0])};</span>`
            + `<span class="more-link" role="button" tabindex="0">&nbsp;&nbsp;+${list.length - 1} další</span>`;

        content.querySelector('.more-link').addEventListener('click', () => {
            content.innerHTML = `<span class="name">${escapeHtml(list[0])};</span>`
                + list.slice(1).map((name, i) => {
                    const sep = i < list.length - 2 ? ';' : '';
                    return `<div class="name extra">${escapeHtml(name)}${sep}</div>`;
                }).join('');
        });
    }

    /* ================================================================
       Nabídka tří teček a podnabídka "Nahlásit"
       ================================================================ */

    function closeMenus() {
        $('moreActionsMenu').classList.remove('open');
        $('reportSubmenu').classList.remove('open');
    }

    function setupMoreActionsMenu() {
        const btn = $('moreActionsBtn');
        const menu = $('moreActionsMenu');
        const reportItem = $('reportMenuItem');
        const submenu = $('reportSubmenu');
        let submenuTimer = null;

        btn.addEventListener('click', (e) => {
            e.stopPropagation();

            if (menu.classList.contains('open')) {
                closeMenus();
                return;
            }
            if (!selectedEmailId) return;

            // Nabídka zarovnaná pravým okrajem k tlačítku
            const rect = btn.getBoundingClientRect();
            menu.style.top = (rect.bottom + 2) + 'px';
            menu.style.right = (window.innerWidth - rect.right) + 'px';
            menu.style.maxHeight = (window.innerHeight - rect.bottom - 10) + 'px';
            menu.classList.add('open');
        });

        // Podnabídka se otevírá vlevo od položky "Nahlásit"
        reportItem.addEventListener('mouseenter', () => {
            clearTimeout(submenuTimer);
            const menuRect = menu.getBoundingClientRect();
            const itemRect = reportItem.getBoundingClientRect();
            submenu.style.top = (itemRect.top - 4) + 'px';
            submenu.style.right = (window.innerWidth - menuRect.left + 2) + 'px';
            submenu.classList.add('open');
        });
        reportItem.addEventListener('mouseleave', () => {
            submenuTimer = setTimeout(() => submenu.classList.remove('open'), 200);
        });
        submenu.addEventListener('mouseenter', () => clearTimeout(submenuTimer));
        submenu.addEventListener('mouseleave', () => submenu.classList.remove('open'));

        $('reportSpamBtn').addEventListener('click', (e) => {
            e.stopPropagation();
            closeMenus();
            $('reportSpamModal').classList.add('open');
        });
        $('reportPhishingBtn').addEventListener('click', (e) => {
            e.stopPropagation();
            closeMenus();
            $('reportPhishingModal').classList.add('open');
        });

        // Klik mimo nabídku ji zavře, klik uvnitř ne
        document.addEventListener('click', closeMenus);
        menu.addEventListener('click', (e) => e.stopPropagation());
        submenu.addEventListener('click', (e) => e.stopPropagation());
    }

    /* ================================================================
       Nahlášení spamu / phishingu
       ================================================================ */

    /** Označí otevřenou zprávu, skryje ji ze seznamu a vyprázdní podokno pro čtení */
    function flagSelectedEmail(type) {
        if (!selectedEmailId) return;

        userFlags[selectedEmailId] = type;
        $('email-' + selectedEmailId).hidden = true;
        hideEmail();
        hideEmptyGroups();
        // Signál pro průvodce (tour.js) – zpráva nahlášena jako spam / phishing
        document.dispatchEvent(new CustomEvent('outlook:report', { detail: { id: selectedEmailId, type } }));
        selectedEmailId = null;
    }

    function setupReportModals() {
        [['spam', 'reportSpamModal', 'confirmSpamBtn', 'cancelSpamBtn'],
         ['phishing', 'reportPhishingModal', 'confirmPhishingBtn', 'cancelPhishingBtn']]
            .forEach(([type, modalId, confirmId, cancelId]) => {
                const modal = $(modalId);
                $(confirmId).addEventListener('click', () => {
                    flagSelectedEmail(type);
                    modal.classList.remove('open');
                });
                $(cancelId).addEventListener('click', () => modal.classList.remove('open'));
            });
    }

    /* ================================================================
       Přepínání Pošta / Kalendář (levý panel aplikací, odkaz #kalendar)
       ================================================================ */

    function showView(view) {
        $('mailView').hidden = view !== 'mail';
        $('calendarView').hidden = view !== 'calendar';
        document.querySelectorAll('.app-rail li[data-view]')
            .forEach((li) => li.classList.toggle('active', li.dataset.view === view));
        closeMenus();
        // Signál pro průvodce (tour.js) – přepnutí Pošta / Kalendář
        document.dispatchEvent(new CustomEvent('outlook:view', { detail: { view } }));
    }

    function setupViewSwitching() {
        const railItems = document.querySelectorAll('.app-rail li[data-view]');

        railItems.forEach((li) => {
            li.querySelector('a').addEventListener('click', (e) => {
                e.preventDefault();
                const view = li.dataset.view;
                history.replaceState(null, '', view === 'calendar' ? '#kalendar' : location.pathname + location.search);
                showView(view);
            });
        });

        window.addEventListener('hashchange', () => showView(location.hash === '#kalendar' ? 'calendar' : 'mail'));
        showView(location.hash === '#kalendar' ? 'calendar' : 'mail');
    }

    /* ================================================================
       Start
       ================================================================ */

    async function init() {
        setupViewSwitching();

        try {
            const resp = await fetch('emails.json');
            if (!resp.ok) throw new Error('Nepodařilo se načíst emails.json: ' + resp.status);
            const data = await resp.json();

            data.groups.forEach((group) => {
                group.emails.forEach((email) => {
                    emailMap[email.id] = email;
                    emailGroupMap[email.id] = group.id;
                });
            });

            const list = $('messageList');
            list.innerHTML = data.groups.map(renderGroup).join('');
            list.addEventListener('click', (e) => {
                const item = e.target.closest('.message-item');
                if (item) selectEmail(Number(item.dataset.emailId));
            });

            updateUnreadBadges();
            setupMoreActionsMenu();
            setupReportModals();
        } catch (err) {
            console.error('Outlook clone – chyba při inicializaci:', err);
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
