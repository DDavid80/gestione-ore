/* Mese in pop-up, solo con lo stile grafico iOS.
 *
 * Idea: quando lo stile selezionato e iOS, cliccare la testata di un mese
 * non deve piu aprire la scheda in pagina (che allunga la dashboard in
 * modo infinito), ma aprire un pop-up separato con dentro lo stesso
 * corpo del mese, pronto per lavorarci.
 *
 * Non si toccano i dati ne la logica esistente: il corpo del mese
 * (mbody-N, con grafico, tabella dei giorni, totali e "Chiudi mese")
 * viene spostato dentro un <dialog> e, alla chiusura, rimesso al suo
 * posto nella scheda, richiuso. Gli onchange inline continuano a
 * funzionare perche il nodo e lo stesso, solo spostato.
 * Quando un aggiornamento ricrea le righe (renderMonths), il corpo
 * nuovo viene riagganciato al pop-up se era aperto.
 */
(() => {
  'use strict';

  var MONTH_NAMES = ['GENNAIO', 'FEBBRAIO', 'MARZO', 'APRILE', 'MAGGIO', 'GIUGNO', 'LUGLIO', 'AGOSTO', 'SETTEMBRE', 'OTTOBRE', 'NOVEMBRE', 'DICEMBRE'];

  var dialog = null;
  var dialogBody = null;
  var dialogTitle = null;
  var dialogSub = null;
  var currentMonth = null; // indice 0-11 del mese aperto nel pop-up, o null
  var homeCard = null;     // .month-card da cui proviene il corpo aperto

  function isIOS() {
    try {
      if (document.documentElement.dataset.graphicStyle === 'ios') return true;
      return window.localStorage.getItem('strao_graphic_style_v1') === 'ios';
    } catch (e) {
      return document.documentElement.dataset.graphicStyle === 'ios';
    }
  }

  function monthBody(mIdx) {
    return document.getElementById('mbody-' + mIdx);
  }

  function monthTitle(mIdx) {
    try {
      var year = (typeof currentYear !== 'undefined' && currentYear) ? currentYear : new Date().getFullYear();
      return MONTH_NAMES[mIdx] + ' ' + year;
    } catch (e) {
      return MONTH_NAMES[mIdx];
    }
  }

  function monthSub(mIdx) {
    var sub = document.getElementById('msub-' + mIdx);
    return sub ? sub.textContent.replace(/\s+/g, ' ').trim() : '';
  }

  function updateHeader(mIdx) {
    if (dialogTitle) dialogTitle.textContent = monthTitle(mIdx);
    if (dialogSub) dialogSub.textContent = monthSub(mIdx);
  }

  function ensureDialog() {
    if (dialog) return dialog;
    dialog = document.createElement('dialog');
    dialog.className = 'ios-month-dialog';
    dialog.setAttribute('aria-label', 'Mese selezionato');
    dialog.innerHTML =
      '<div class="ios-month-dialog-head">' +
        '<div class="ios-month-dialog-titles">' +
          '<span class="ios-month-dialog-kicker">Mese</span>' +
          '<h2 class="ios-month-dialog-title"></h2>' +
          '<p class="ios-month-dialog-sub"></p>' +
        '</div>' +
        '<button type="button" class="ios-month-dialog-x" aria-label="Chiudi">\u2715</button>' +
      '</div>' +
      '<div class="ios-month-dialog-body"></div>' +
      '<div class="ios-month-dialog-foot">' +
        '<button type="button" class="ios-month-dialog-done">Fatto</button>' +
      '</div>';
    dialogBody = dialog.querySelector('.ios-month-dialog-body');
    dialogTitle = dialog.querySelector('.ios-month-dialog-title');
    dialogSub = dialog.querySelector('.ios-month-dialog-sub');
    dialog.querySelector('.ios-month-dialog-x').addEventListener('click', function () { dialog.close(); });
    dialog.querySelector('.ios-month-dialog-done').addEventListener('click', function () { dialog.close(); });
    // Clic sullo sfondo (backdrop) chiude.
    dialog.addEventListener('click', function (ev) { if (ev.target === dialog) dialog.close(); });
    // Esc / chiusura: rimetti il corpo del mese al suo posto, richiuso.
    dialog.addEventListener('close', restoreMonthBody);
    document.body.appendChild(dialog);
    return dialog;
  }

  function restoreMonthBody() {
    if (currentMonth === null) return;
    var body = monthBody(currentMonth);
    var mIdx = currentMonth;
    currentMonth = null;
    var card = homeCard;
    homeCard = null;
    if (!body) return;
    body.classList.remove('open');
    if (card && card.isConnected) {
      // La scheda originale e ancora in pagina: il corpo torna dopo la testata.
      card.appendChild(body);
    } else {
      // La griglia dei mesi e stata ricreata nel frattempo (es. cambio
      // stile): in pagina c'e gia un corpo nuovo per questo mese, quello
      // vecchio nel pop-up va solo scartato.
      if (body.parentNode) body.parentNode.removeChild(body);
    }
    // Aggiorna la testata della scheda in pagina, se presente.
    try { if (typeof renderMonthTotal === 'function') renderMonthTotal(mIdx); } catch (e) {}
  }

  function renderChartSoon(mIdx) {
    setTimeout(function () {
      try { if (typeof renderMonthChart === 'function') renderMonthChart(mIdx); } catch (e) {}
    }, 30);
  }

  function openMonthPopup(mIdx) {
    mIdx = Number(mIdx);
    if (isNaN(mIdx) || mIdx < 0 || mIdx > 11) return false;
    if (!isIOS()) return false;
    var body = monthBody(mIdx);
    if (!body) return false;
    var card = body.closest ? body.closest('.month-card') : null;
    if (!card) return false;
    try {
      ensureDialog();
      if (dialog.open && currentMonth === mIdx) return true;
      // Se era aperto un altro mese, chiudilo prima (ripristina quel corpo).
      if (dialog.open) dialog.close();
      currentMonth = mIdx;
      homeCard = card;
      updateHeader(mIdx);
      dialogBody.appendChild(body);
      body.classList.add('open');
      dialog.showModal();
    } catch (e) {
      // Se il pop-up non si puo aprire, rimetti tutto com'era e lascia
      // che chi chiama torni al comportamento normale in pagina.
      try { restoreMonthBody(); } catch (e2) {}
      return false;
    }
    renderChartSoon(mIdx);
    return true;
  }

  function closeMonthPopup() {
    if (dialog && dialog.open) dialog.close();
  }

  // 1) La testata del mese: in iOS apre il pop-up invece di espandere in pagina.
  function installToggleMonth() {
    if (typeof window.toggleMonth !== 'function' || window.toggleMonth.__iosPopup) return;
    var orig = window.toggleMonth;
    var wrapped = function (mIdx) {
      if (isIOS() && openMonthPopup(mIdx)) return;
      return orig.apply(this, arguments);
    };
    wrapped.__iosPopup = true;
    window.toggleMonth = wrapped;
  }

  // 2) Quando la dashboard ricrea i mesi (es. dopo aver cambiato una data,
  // aggiunto una riga, chiuso il mese), riaggancia il corpo nuovo al pop-up.
  function installRenderMonths() {
    if (typeof window.renderMonths !== 'function' || window.renderMonths.__iosPopup) return;
    var orig = window.renderMonths;
    var wrapped = function () {
      var wasOpen = currentMonth;
      var result = orig.apply(this, arguments);
      if (wasOpen !== null && isIOS() && dialog && dialog.open) {
        var fresh = monthBody(wasOpen);
        if (fresh) {
          // La scheda nuova va presa PRIMA di spostare il corpo nel
          // dialog: dopo lo spostamento non ha piu un .month-card sopra.
          var newCard = fresh.closest ? fresh.closest('.month-card') : null;
          updateHeader(wasOpen);
          dialogBody.appendChild(fresh);
          fresh.classList.add('open');
          currentMonth = wasOpen;
          homeCard = newCard;
          renderChartSoon(wasOpen);
        } else {
          currentMonth = null;
          homeCard = null;
        }
      }
      return result;
    };
    wrapped.__iosPopup = true;
    window.renderMonths = wrapped;
  }

  // 3) Cambio stile: uscendo da iOS il pop-up si chiude; entrando in iOS
  // nessun mese resta aperto in pagina.
  function installSetGraphicStyle() {
    if (typeof window.setGraphicStyle !== 'function' || window.setGraphicStyle.__iosPopup) return;
    var orig = window.setGraphicStyle;
    var wrapped = function (style) {
      var result = orig.apply(this, arguments);
      if (style !== 'ios') {
        closeMonthPopup();
      } else {
        document.querySelectorAll('#monthsGrid .month-body.open').forEach(function (b) { b.classList.remove('open'); });
      }
      return result;
    };
    wrapped.__iosPopup = true;
    window.setGraphicStyle = wrapped;
  }

  // 4) Anche "Apri il registro giornaliero" dell'agenda, in iOS, apre il pop-up.
  function installAgendaOpeners() {
    if (typeof window.openAgendaMonth === 'function' && !window.openAgendaMonth.__iosPopup) {
      var origMonth = window.openAgendaMonth;
      var wrappedMonth = function () {
        if (isIOS() && typeof agendaMonthIndex === 'function' && openMonthPopup(agendaMonthIndex())) return;
        return origMonth.apply(this, arguments);
      };
      wrappedMonth.__iosPopup = true;
      window.openAgendaMonth = wrappedMonth;
    }
    if (typeof window.openAgendaDay === 'function' && !window.openAgendaDay.__iosPopup) {
      var origDay = window.openAgendaDay;
      var wrappedDay = function (mIdx, eIdx) {
        if (isIOS() && openMonthPopup(mIdx)) {
          setTimeout(function () {
            var row = document.getElementById('dayrow-' + mIdx + '-' + eIdx);
            if (row) {
              row.scrollIntoView({ behavior: 'smooth', block: 'center' });
              var input = row.querySelector('td:nth-child(3) input');
              if (input) input.focus({ preventScroll: true });
            }
          }, 80);
          return;
        }
        return origDay.apply(this, arguments);
      };
      wrappedDay.__iosPopup = true;
      window.openAgendaDay = wrappedDay;
    }
  }

  function boot() {
    installToggleMonth();
    installRenderMonths();
    installSetGraphicStyle();
    installAgendaOpeners();
    // Se la pagina si ricarica con iOS gia selezionato, nessun mese aperto in pagina.
    if (isIOS()) {
      document.querySelectorAll('#monthsGrid .month-body.open').forEach(function (b) { b.classList.remove('open'); });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
  // Le funzioni della dashboard (toggleMonth ecc.) sono definite negli
  // script caricati con la dashboard: riprova l'installazione dopo un
  // attimo, nel caso questo file sia arrivato prima di loro.
  setTimeout(boot, 500);
})();
