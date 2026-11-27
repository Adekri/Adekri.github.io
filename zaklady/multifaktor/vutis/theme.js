/* Světlý / tmavý režim jako v IS VUT (zkrácený přepínač z původní stránky).
   Načítá se v <head>, aby stránka neproblikla ve špatném režimu. */
(function () {
    const stored = () => { try { return localStorage.getItem('theme'); } catch (e) { return null; } };
    const preferred = () => stored() || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');

    function apply(theme) {
        document.documentElement.setAttribute('data-bs-theme', theme);
        const btn = document.getElementById('vut-themeSwitch');
        if (!btn) return;
        btn.classList.toggle('theme-dark', theme === 'dark');
        btn.querySelector('span').className = 'fa-light ' + (theme === 'dark' ? 'fa-sun-bright' : 'fa-moon');
    }

    apply(preferred());

    window.addEventListener('DOMContentLoaded', () => {
        apply(preferred());
        document.getElementById('vut-themeSwitch').addEventListener('click', (e) => {
            const theme = e.currentTarget.classList.contains('theme-dark') ? 'light' : 'dark';
            try { localStorage.setItem('theme', theme); } catch (err) { /* jen se nezapamatuje */ }
            apply(theme);
        });
    });
})();
