/* Mese in pop-up, in tutti gli stili grafici (Base, iOS, Pro, Aurora, Chiarezza).
 *
 * Idea: cliccare la testata di un mese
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
    if (!sub) return '';
    // Mantieni le colorazioni della testata del mese in pagina: msub
    // contiene gia gli span colorati (giorni lavorati, ferie, ore, Rep.,
    // Recup., euro). Con textContent si perdevano tutti e il sottotitolo
    // del pop-up diventava tutto grigio.
    return sub.innerHTML || sub.textContent;
  }

  function updateHeader(mIdx) {
    if (dialogTitle) dialogTitle.textContent = monthTitle(mIdx);
    if (dialogSub) dialogSub.innerHTML = monthSub(mIdx);
  }

  function ensureDialog() {
    if (dialog) return dialog;
    dialog = document.createElement('dialog');
    dialog.className = 'month-dialog';
    dialog.setAttribute('aria-label', 'Mese selezionato');
    dialog.innerHTML =
      '<div class="month-dialog-head">' +
        '<div class="month-dialog-titles">' +
          '<span class="month-dialog-kicker">Mese</span>' +
          '<h2 class="month-dialog-title"></h2>' +
          '<p class="month-dialog-sub"></p>' +
        '</div>' +
        '<button type="button" class="month-dialog-x" aria-label="Chiudi">\u2715</button>' +
      '</div>' +
      '<div class="month-dialog-body"></div>' +
      '<div class="month-dialog-foot">' +
        '<button type="button" class="month-dialog-done">Fatto</button>' +
      '</div>';
    dialogBody = dialog.querySelector('.month-dialog-body');
    dialogTitle = dialog.querySelector('.month-dialog-title');
    dialogSub = dialog.querySelector('.month-dialog-sub');
    installLiveFieldEvents();
    dialog.querySelector('.month-dialog-x').addEventListener('click', function () { dialog.close(); });
    dialog.querySelector('.month-dialog-done').addEventListener('click', function () { dialog.close(); });
    // Clic sullo sfondo (backdrop) chiude.
    dialog.addEventListener('click', function (ev) { if (ev.target === dialog) dialog.close(); });
    // Esc / chiusura: rimetti il corpo del mese al suo posto, richiuso.
    dialog.addEventListener('close', restoreMonthBody);
    document.body.appendChild(dialog);
    return dialog;
  }

  function mountRegister(body, previous) {
    var grid = body.querySelector('.register-scroll');
    if (!grid) return;
    var end = document.createElement('div');
    end.className = 'register-end';
    while (grid.nextSibling) end.appendChild(grid.nextSibling);
    grid.appendChild(end);
    grid.scrollTop = previous ? previous.scrollTop : 0;
    grid.scrollLeft = previous ? previous.scrollLeft : 0;
  }

  function restoreMonthBody() {
    if (currentMonth === null) return;
    var body = monthBody(currentMonth);
    var mIdx = currentMonth;
    currentMonth = null;
    var card = homeCard;
    homeCard = null;
    if (!body) return;
    var end = body.querySelector('.register-end');
    if (end) {
      while (end.firstChild) body.appendChild(end.firstChild);
      end.remove();
    }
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
      mountRegister(body);
      // Ogni mese si apre dall'inizio: senza questo, lo scorrimento
      // verticale (e orizzontale) del mese precedente restava e il
      // mese nuovo si apriva gia a meta tabella.
      dialogBody.scrollTop = 0;
      dialogBody.scrollLeft = 0;
    } catch (e) {
      // Se il pop-up non si puo aprire, rimetti tutto com'era e lascia
      // che chi chiama torni al comportamento normale in pagina.
      try { restoreMonthBody(); } catch (e2) {}
      return false;
    }
    renderChartSoon(mIdx);
    return true;
  }

  // 1) La testata del mese: apre il pop-up invece di espandere in pagina.
  function installToggleMonth() {
    if (typeof window.toggleMonth !== 'function' || window.toggleMonth.__monthPopup) return;
    var orig = window.toggleMonth;
    var wrapped = function (mIdx) {
      if (openMonthPopup(mIdx)) return;
      return orig.apply(this, arguments);
    };
    wrapped.__monthPopup = true;
    window.toggleMonth = wrapped;
  }

  // 2) Quando la dashboard ricrea i mesi (es. dopo aver cambiato una data,
  // aggiunto una riga, chiuso il mese), riaggancia il corpo nuovo al pop-up.
  function installRenderMonths() {
    if (typeof window.renderMonths !== 'function' || window.renderMonths.__monthPopup) return;
    var orig = window.renderMonths;
    var wrapped = function () {
      var wasOpen = currentMonth;
      var result = orig.apply(this, arguments);
      if (wasOpen !== null && dialog && dialog.open) {
        var fresh = monthBody(wasOpen);
        if (fresh) {
          // La scheda nuova va presa PRIMA di spostare il corpo nel
          // dialog: dopo lo spostamento non ha piu un .month-card sopra.
          var newCard = fresh.closest ? fresh.closest('.month-card') : null;
          updateHeader(wasOpen);
          var oldGrid = dialogBody.querySelector('.register-scroll');
          var pos = oldGrid && { scrollTop: oldGrid.scrollTop, scrollLeft: oldGrid.scrollLeft };
          dialogBody.replaceChildren(fresh);
          fresh.classList.add('open');
          mountRegister(fresh, pos);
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
    wrapped.__monthPopup = true;
    window.renderMonths = wrapped;
  }

  // Aggiorna subito il riepilogo nella testata del dialog, non solo
  // quando il mese viene chiuso. Nessun re-render dei campi/focus.
  function installLiveHeader(){
    if(typeof window.renderMonthTotal!=='function'||window.renderMonthTotal.__monthPopupLive)return;
    var orig=window.renderMonthTotal;
    var wrapped=function(mIdx){
      var result=orig.apply(this,arguments);
      if(currentMonth!==null && Number(mIdx)===currentMonth && dialog && dialog.open){
        updateHeader(currentMonth);
      }
      return result;
    };
    wrapped.__monthPopupLive=true;
    window.renderMonthTotal=wrapped;
  }

  // I controlli usano onchange: al termine dell'evento, dopo che i
  // calcoli esistenti sono stati salvati, riallinea il titolo live.
  // Evita di toccare il DOM della tabella, per non perdere focus o scroll.
  function installLiveFieldEvents(){
    if(!dialogBody || dialogBody.__monthPopupLiveEvents)return;
    dialogBody.__monthPopupLiveEvents=true;
    function laterUpdate(){
      if(currentMonth===null || !dialog || !dialog.open)return;
      requestAnimationFrame(function(){
        if(currentMonth!==null && dialog.open)updateHeader(currentMonth);
      });
    }
    dialogBody.addEventListener('change',laterUpdate);
    dialogBody.addEventListener('input',function(ev){
      if(ev.target && ev.target.matches('input[type="number"],input[type="time"]')){
        // Anteprima numerica solo se la dashboard ha gia applicato il valore.
        // Il riepilogo ufficiale e' aggiornato dal relativo onchange.
        laterUpdate();
      }
    });
  }

  // 3) "Apri il registro giornaliero" NON deve piu aprire il mese in
  // pagina: la versione originale faceva body.classList.add('open') e
  // scorreva alla tabella dentro il corpo, cosi dicembre arrivava gia
  // aperto come tendina e solo cliccandoci sopra si apriva il pop-up:
  // doppio comportamento, sembrava finto. Ora imposta solo il filtro
  // del mese, chiude tutti i corpi in pagina e scorre alla scheda del
  // mese, che resta chiusa finche non la si clicca (e allora si apre
  // il pop-up). Stesso discorso per il click su un giorno del calendario
  // dell'agenda: apre il pop-up del mese e porta il fuoco su quel giorno,
  // invece di espandere la tendina in pagina.
  function installOpenAgendaMonth() {
    if (typeof window.openAgendaMonth !== 'function' || window.openAgendaMonth.__monthPopup) return;
    var orig = window.openAgendaMonth;
    var wrapped = function () {
      try {
        var mIdx = 0;
        try { mIdx = agendaMonthIndex(); } catch (e) {}
        var sel = document.getElementById('monthFilter');
        if (sel) sel.value = String(mIdx);
        try { setMonthFilter(String(mIdx)); } catch (e) {}
        // Nessun mese deve arrivare gia aperto come tendina.
        try {
          var openBodies = document.querySelectorAll('.month-body.open');
          for (var i = 0; i < openBodies.length; i++) openBodies[i].classList.remove('open');
        } catch (e) {}
        var body = monthBody(mIdx);
        var card = (body && body.closest) ? body.closest('.month-card') : null;
        var target = card || document.getElementById('monthsGrid');
        if (target && target.scrollIntoView) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } catch (e) {
        return orig.apply(this, arguments);
      }
    };
    wrapped.__monthPopup = true;
    window.openAgendaMonth = wrapped;
  }

  function installOpenAgendaDay() {
    if (typeof window.openAgendaDay !== 'function' || window.openAgendaDay.__monthPopup) return;
    var orig = window.openAgendaDay;
    var wrapped = function (mIdx, eIdx) {
      var sel = document.getElementById('monthFilter');
      if (sel) sel.value = String(mIdx);
      try { setMonthFilter(String(mIdx)); } catch (e) {}
      if (openMonthPopup(mIdx)) {
        setTimeout(function () {
          var row = document.getElementById('dayrow-' + mIdx + '-' + eIdx);
          if (row) {
            if (row.scrollIntoView) row.scrollIntoView({ behavior: 'smooth', block: 'center' });
            var input = row.querySelector ? row.querySelector('td:nth-child(3) input') : null;
            if (input && input.focus) input.focus({ preventScroll: true });
          }
        }, 80);
        return;
      }
      return orig.apply(this, arguments);
    };
    wrapped.__monthPopup = true;
    window.openAgendaDay = wrapped;
  }

  function boot() {
    installToggleMonth();
    installRenderMonths();
    installLiveHeader();
    installLiveFieldEvents();
    installOpenAgendaMonth();
    installOpenAgendaDay();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
  // Le funzioni della dashboard (toggleMonth, openAgendaMonth ecc.)
  // sono definite negli script caricati con la dashboard: riprova
  // l'installazione finche tutte e quattro non sono agganciate (al
  // massimo 5 secondi). Un solo tentativo non basta: se openAgendaMonth
  // non e ancora definita quando questo file parte, il tasto "Apri il
  // registro giornaliero" resterebbe quello originale e aprirebbe la
  // tendina in pagina.
  var bootAttempts = 0;
  function scheduleBoot() {
    boot();
    bootAttempts++;
    var need =
      (typeof window.toggleMonth !== 'function' || !window.toggleMonth.__monthPopup) ||
      (typeof window.renderMonths !== 'function' || !window.renderMonths.__monthPopup) ||
      (typeof window.openAgendaMonth !== 'function' || !window.openAgendaMonth.__monthPopup) ||
      (typeof window.openAgendaDay !== 'function' || !window.openAgendaDay.__monthPopup);
    if (need && bootAttempts < 10) setTimeout(scheduleBoot, 500);
  }
  setTimeout(scheduleBoot, 500);
})();
