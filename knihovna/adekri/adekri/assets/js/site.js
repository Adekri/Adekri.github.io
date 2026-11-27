/* =========================================================
   Adekri – společné skripty
   1) „Jsem ___“ s točícími se písmeny
   2) Záložky (Ke stažení / Instalace)
   ========================================================= */

/* ---------- 1) Výherní automat ----------
   Použití v HTML:
   <span class="jsem-word" data-words="snílek, pisatel, kreativec"></span>
*/
(function () {
  const el = document.querySelector('[data-words]');
  if (!el) return;

  const words = el.dataset.words.split(',').map(w => w.trim()).filter(Boolean);
  const ALPHABET = 'aábcčdďeéěfghiíjklmnňoópqrřsštťuúůvxyýzž';
  const WORD_EVERY = 3600; // ms mezi slovy
  const FIRST_STOP = 550;  // ms, kdy se zastaví první písmeno
  const STOP_STEP = 150;   // ms mezi zastavením dalších písmen
  const FRAME = 50;        // ms mezi změnou znaku

  let index = 0;

  function show(word) {
    el.setAttribute('aria-label', word);
    el.innerHTML = '';
    const chars = [...word].map(ch => {
      const slot = document.createElement('span');
      slot.className = 'slot';
      slot.setAttribute('aria-hidden', 'true');
      const size = document.createElement('span');
      size.className = 'slot-size';
      size.textContent = ch;
      const visible = document.createElement('span');
      visible.className = 'slot-ch rolling';
      slot.append(size, visible);
      el.append(slot);
      return { ch, visible };
    });

    const start = performance.now();
    const timer = setInterval(() => {
      const elapsed = performance.now() - start;
      let allDone = true;
      chars.forEach((c, k) => {
        const stop = FIRST_STOP + k * STOP_STEP;
        if (elapsed < stop) {
          allDone = false;
          c.visible.textContent = ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
        } else if (c.visible.classList.contains('rolling')) {
          c.visible.textContent = c.ch;
          c.visible.className = 'slot-ch landed';
        }
      });
      if (allDone) clearInterval(timer);
    }, FRAME);
  }

  show(words[0]);
  setInterval(() => {
    index = (index + 1) % words.length;
    show(words[index]);
  }, WORD_EVERY);
})();

/* ---------- 2) Záložky ----------
   <div data-tabs>
     <div role="tablist">
       <button role="tab" aria-controls="panel-a" aria-selected="true">A</button>
       <button role="tab" aria-controls="panel-b" aria-selected="false">B</button>
     </div>
     <div id="panel-a" role="tabpanel">…</div>
     <div id="panel-b" role="tabpanel" hidden>…</div>
   </div>
*/
document.querySelectorAll('[data-tabs]').forEach(group => {
  const tabs = [...group.querySelectorAll('[role="tab"]')];
  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      tabs.forEach(t => {
        const on = t === tab;
        t.setAttribute('aria-selected', String(on));
        document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
      });
    });
  });
});
