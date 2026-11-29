/* ============================================================
   Přesouvání panelu „mise“ (.llm-mission) z llm/tour.css.

   Panel jde chytit za záhlaví a přetáhnout kamkoli do okna, aby
   nezakrýval stránku. Nikdy nevyjede z okna (ani po změně velikosti)
   a pozice se pamatuje v rámci relace pro celou úlohu (složku), takže
   panel zůstane na svém místě i po přechodu na jinou stránku úlohy.
   Na úzkém displeji (≤ 600 px) je panel přes celou šířku, proto se
   tam posouvá jen nahoru a dolů.

   Stačí vložit <script src="../tour-drag.js"></script> – skript sám
   najde každý panel mise, který tour.js vytvoří.
   ============================================================ */
(function () {
    const KLIC_POZICE = 'llm-tour-position:' + location.pathname.replace(/[^/]*$/, '');
    const narrow = window.matchMedia('(max-width: 600px)');

    /** Umístí panel na pozici (left/top v px) tak, aby celý zůstal v okně */
    function place(el, left, top) {
        const maxTop = Math.max(0, window.innerHeight - el.offsetHeight);
        el.style.top = Math.min(Math.max(0, top), maxTop) + 'px';
        el.style.bottom = 'auto';
        if (narrow.matches) {
            el.style.left = '';
            el.style.right = '';
            return;
        }
        const maxLeft = Math.max(0, window.innerWidth - el.offsetWidth);
        el.style.left = Math.min(Math.max(0, left), maxLeft) + 'px';
        el.style.right = 'auto';
    }

    function save(el) {
        try {
            sessionStorage.setItem(KLIC_POZICE, JSON.stringify({
                left: parseFloat(el.style.left) || 0, top: parseFloat(el.style.top)
            }));
        } catch (e) { /* nevadí */ }
    }

    function makeDraggable(el) {
        if (el.dataset.draggable) return;
        el.dataset.draggable = '1';
        let start = null;

        // Uložená pozice z předchozí stránky (výšku panelu dorovná ResizeObserver níže)
        try {
            const saved = JSON.parse(sessionStorage.getItem(KLIC_POZICE));
            if (saved) place(el, saved.left, saved.top);
        } catch (e) { /* nevadí */ }

        el.addEventListener('pointerdown', (event) => {
            if (!event.target.closest('.llm-mission-head') || event.target.closest('button, a')) return;
            const rect = el.getBoundingClientRect();
            start = { x: event.clientX - rect.left, y: event.clientY - rect.top };
            el.setPointerCapture(event.pointerId);
            el.classList.add('dragging');
            event.preventDefault();   // táhnutí neoznačuje text na stránce
        });

        el.addEventListener('pointermove', (event) => {
            if (start) place(el, event.clientX - start.x, event.clientY - start.y);
        });

        const end = () => {
            if (!start) return;
            start = null;
            el.classList.remove('dragging');
            save(el);
        };
        el.addEventListener('pointerup', end);
        el.addEventListener('pointercancel', end);

        // Po změně velikosti okna (nebo obsahu panelu) nesmí panel vyjet ven
        const keepInside = () => {
            if (el.style.top) place(el, parseFloat(el.style.left) || 0, parseFloat(el.style.top));
        };
        window.addEventListener('resize', keepInside);
        narrow.addEventListener('change', keepInside);
        new ResizeObserver(keepInside).observe(el);
    }

    function scan(root) {
        if (root.nodeType !== 1) return;
        if (root.matches('.llm-mission')) makeDraggable(root);
        root.querySelectorAll('.llm-mission').forEach(makeDraggable);
    }

    function init() {
        scan(document.body);
        new MutationObserver((records) => {
            records.forEach((record) => record.addedNodes.forEach(scan));
        }).observe(document.body, { childList: true });
    }

    if (document.body) init();
    else document.addEventListener('DOMContentLoaded', init);
})();
