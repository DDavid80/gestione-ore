// Suono di benvenuto: quando si entra nella dashboard suona un "cha-ching"
// di monete (sintetizzato con WebAudio, nessun file audio esterno).
// I browser bloccano l'audio prima di un gesto dell'utente: il suono viene
// provato all'apertura e, se bloccato, suona al primo tocco/clic/tasto.
(() => {
  const PREF_KEY = 'gestione_ore_welcome_sound_v1';
  const isEnabled = () => {
    try { return localStorage.getItem(PREF_KEY) !== '0'; } catch (e) { return true; }
  };
  const setEnabled = on => {
    try { localStorage.setItem(PREF_KEY, on ? '1' : '0'); } catch (e) {}
  };

  const style = document.createElement('style');
  style.id = 'welcome-sound-style';
  style.textContent = `
    #welcomeSoundToggle{display:inline-flex;align-items:center;gap:8px;padding:9px 13px;border-radius:999px;cursor:pointer;border:1px solid rgba(255,255,255,.25);background:rgba(4,10,18,.88);color:#e8f6ff;font:800 11px/1 system-ui;letter-spacing:.08em;text-transform:uppercase;backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);transition:.2s ease;user-select:none;box-shadow:0 8px 28px rgba(0,0,0,.35);}
    #welcomeSoundToggle:hover{transform:translateY(-1px);border-color:rgba(255,200,87,.6)}
    #welcomeSoundToggle .dot{width:9px;height:9px;border-radius:50%;background:#64748b;transition:.25s}
    #welcomeSoundToggle.on .dot{background:#ffc857;box-shadow:0 0 16px #ffc857}
    #welcomeSoundToggle.on{border-color:rgba(255,200,87,.55);color:#fff7e0}
    #welcomeSoundToggle.floating{position:fixed;top:64px;right:16px;z-index:70}
    @media(max-width:760px){#welcomeSoundToggle.floating{top:max(56px,env(safe-area-inset-top));right:12px}}
  `;
  document.head.appendChild(style);

  let ctx = null;
  let played = false;
  let gestureArmed = false;

  function ensureCtx() {
    if (!ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
      } catch (e) { return null; }
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  // Una moneta: oscillatore metallico con decadimento rapido.
  function coin(c, when, freq, dur, vol) {
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, when);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.94, when + dur);
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(vol, when + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    osc.connect(gain).connect(c.destination);
    osc.start(when);
    osc.stop(when + dur + 0.05);
  }

  // "Ding" da registratore di cassa: due note sovrapposte, coda lunga.
  function chime(c, when, freqs, dur, vol) {
    freqs.forEach(f => {
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = 'sine';
      osc.frequency.value = f;
      gain.gain.setValueAtTime(0.0001, when);
      gain.gain.exponentialRampToValueAtTime(vol, when + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, when + dur);
      osc.connect(gain).connect(c.destination);
      osc.start(when);
      osc.stop(when + dur + 0.05);
    });
  }

  function scheduleSound(c) {
    const t = c.currentTime + 0.02;
    // Tre monete in arpeggio, poi il "cha-ching" del registratore.
    coin(c, t, 1568, 0.22, 0.20);
    coin(c, t + 0.09, 2093, 0.22, 0.20);
    coin(c, t + 0.18, 2637, 0.30, 0.22);
    chime(c, t + 0.30, [1318, 1976], 0.65, 0.16);
    chime(c, t + 0.48, [988, 1480], 0.55, 0.10);
  }

  function playNow() {
    const c = ensureCtx();
    if (!c || c.state !== 'running') return false;
    scheduleSound(c);
    return true;
  }

  function armGesture() {
    if (gestureArmed) return;
    gestureArmed = true;
    const onGesture = () => {
      gestureArmed = false;
      ['pointerdown', 'keydown', 'touchstart'].forEach(ev =>
        document.removeEventListener(ev, onGesture));
      tryPlay();
    };
    ['pointerdown', 'keydown', 'touchstart'].forEach(ev =>
      document.addEventListener(ev, onGesture, { once: true, passive: true }));
  }

  function tryPlay() {
    if (played || !isEnabled()) return;
    if (document.hidden) {
      document.addEventListener('visibilitychange', function vis() {
        if (!document.hidden) { document.removeEventListener('visibilitychange', vis); tryPlay(); }
      });
      return;
    }
    const c = ensureCtx();
    if (!c) return;
    if (c.state === 'running') { played = true; scheduleSound(c); }
    else if (c.state === 'suspended') {
      c.resume().then(() => {
        if (c.state === 'running' && !played) { played = true; scheduleSound(c); }
        else armGesture();
      }).catch(armGesture);
    } else armGesture();
  }

  function ensureToggle() {
    if (document.getElementById('welcomeSoundToggle')) return;
    const btn = document.createElement('button');
    btn.id = 'welcomeSoundToggle';
    btn.type = 'button';
    btn.innerHTML = '<span class="dot"></span><span class="lbl">Suono</span>';
    btn.title = 'Attiva/disattiva il suono di benvenuto';
    const apply = () => {
      const on = isEnabled();
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      btn.querySelector('.lbl').textContent = on ? 'Suono ON' : 'Suono OFF';
    };
    btn.addEventListener('click', e => {
      e.stopPropagation();
      const next = !isEnabled();
      setEnabled(next);
      apply();
      if (next) playNow(); // anteprima: il clic è un gesto, l'audio parte subito
    });
    const tools = document.querySelector('#coverScreen .cover-tools');
    if (tools) tools.appendChild(btn);
    else if (document.querySelector('#coverScreen .cover-toprow')) {
      document.querySelector('#coverScreen .cover-toprow').appendChild(btn);
    } else {
      btn.classList.add('floating');
      (document.getElementById('coverScreen') || document.body).appendChild(btn);
    }
    apply();
  }

  // La cover viene assemblata dal loader: riprova finché non c'è (max ~5 s).
  let tries = 0;
  const boot = () => {
    if (document.getElementById('coverScreen')) {
      ensureToggle();
      setTimeout(tryPlay, 350);
    } else if (tries++ < 40) setTimeout(boot, 125);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
  if (typeof showCover === 'function') {
    const _s = showCover;
    showCover = function () { const r = _s.apply(this, arguments); ensureToggle(); return r; };
  }
})();
