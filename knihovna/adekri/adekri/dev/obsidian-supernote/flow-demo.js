/* =========================================================
   <flow-demo> – prezentační komponenta projektu
   Obsidian → Supernote.

   Kroky se píšou přímo do HTML jako <li>:
   <flow-demo>
     <li data-where="Mobil" data-title="Najdu článek">Popis kroku…</li>
     …
   </flow-demo>

   Komponenta má vlastní styly (Shadow DOM), takže ji jde
   přenést i jinam bez rozbití vzhledu webu.
   ========================================================= */

class FlowDemo extends HTMLElement {
  connectedCallback() {
    if (this.shadowRoot) return;
    this.steps = [...this.querySelectorAll('li')].map((li, i) => ({
      n: String(i + 1).padStart(2, '0'),
      where: li.dataset.where || '',
      title: li.dataset.title || '',
      text: li.innerHTML.trim(),
      media: li.dataset.media || ''
    }));
    this.current = 0;
    this.attachShadow({ mode: 'open' });
    this.render();
  }

  select(i) {
    this.current = i;
    this.render();
    this.shadowRoot.querySelectorAll('button')[i].focus();
  }

  render() {
    const s = this.steps[this.current];
    this.shadowRoot.innerHTML = `
      <style>
        :host { display: block; font-family: var(--sans, system-ui, sans-serif); color: var(--ink, #1f1b16); }
        .steps { display: flex; flex-wrap: wrap; gap: 12px; margin-bottom: 32px; }
        button {
          all: unset; box-sizing: border-box; cursor: pointer; flex: 1 1 180px; min-height: 44px; padding: 20px;
          background: var(--paper, #fcfbf8); border: 1px solid var(--rule, #cfc6b6);
          display: flex; flex-direction: column; gap: 6px;
          transition: background 160ms ease-out, border-color 160ms ease-out, transform 160ms ease-out;
        }
        button:hover { border-color: var(--ink, #1f1b16); }
        button:focus-visible { outline: 2px solid var(--blue, #26408b); outline-offset: 3px; }
        button[aria-pressed="true"] { background: var(--ink, #1f1b16); color: var(--paper, #fcfbf8); transform: translateY(-3px); }
        .n { font: italic 400 30px/30px var(--serif-display, Georgia, serif); color: var(--blue, #26408b); }
        button[aria-pressed="true"] .n { color: var(--marker, #f1d75c); }
        .t { font: 500 16px/22px var(--sans, sans-serif); }
        .w { font: 400 13px/18px var(--sans, sans-serif); color: var(--faint, #6a6257); }
        button[aria-pressed="true"] .w { color: #d9d2c5; }
        .detail { display: flex; flex-wrap: wrap; gap: 32px; }
        .detail > * { flex: 1 1 340px; }
        .copy { display: flex; flex-direction: column; gap: 12px; }
        .label { font: 500 11px/16px var(--sans, sans-serif); letter-spacing: .14em; text-transform: uppercase; color: var(--faint, #6a6257); }
        .title { margin: 0; font: 400 26px/34px var(--serif-display, Georgia, serif); }
        .text { margin: 0; font: 400 16px/27px var(--serif-text, Georgia, serif); color: #4a443b; }
        .media {
          min-height: 220px; background: var(--sunken, #e9e4da);
          display: flex; align-items: center; justify-content: center;
          font: 500 11px/16px var(--sans, sans-serif); letter-spacing: .14em; color: var(--muted, #574f44);
        }
        .media img, .media video { width: 100%; height: 100%; object-fit: cover; }
        @media (prefers-reduced-motion: reduce) { * { transition: none !important; } }
      </style>
      <div class="steps" role="group" aria-label="Kroky">
        ${this.steps.map((st, i) => `
          <button type="button" aria-pressed="${i === this.current}" data-i="${i}">
            <span class="n">${st.n}</span>
            <span class="t">${st.title}</span>
            <span class="w">${st.where}</span>
          </button>`).join('')}
      </div>
      <div class="detail" aria-live="polite">
        <div class="copy">
          <span class="label">Krok ${s.n} · ${s.where}</span>
          <p class="title">${s.title}</p>
          <p class="text">${s.text}</p>
        </div>
        <div class="media">${s.media
          ? (s.media.endsWith('.mp4') ? `<video src="${s.media}" autoplay muted loop playsinline></video>` : `<img src="${s.media}" alt="">`)
          : 'SNÍMEK NEBO VIDEO'}</div>
      </div>`;
    this.shadowRoot.querySelectorAll('button').forEach(b =>
      b.addEventListener('click', () => this.select(Number(b.dataset.i))));
  }
}

customElements.define('flow-demo', FlowDemo);
