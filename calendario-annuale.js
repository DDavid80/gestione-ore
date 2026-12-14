/* Calendario annuale — modulo aggiuntivo per Gestione Ore.
   Autonomo: aggiunge una voce "Calendario annuale" nelle Sezioni della
   sidebar e un overlay a tutto schermo. Non legge né scrive i dati
   della dashboard; le sue preferenze stanno in una chiave separata. */
(function () {
  'use strict';
  if (window.__calAnnLoaded) return;
  window.__calAnnLoaded = true;

  var MONTHS = ['GENNAIO', 'FEBBRAIO', 'MARZO', 'APRILE', 'MAGGIO', 'GIUGNO',
                'LUGLIO', 'AGOSTO', 'SETTEMBRE', 'OTTOBRE', 'NOVEMBRE', 'DICEMBRE'];
  var MONTH_COLORS = ['#1f4e79', '#0e7c86', '#1e7d46', '#5d8a00',
                      '#4c8c00', '#9a6a00', '#c25e00', '#d35400',
                      '#c0392b', '#6c3483', '#1f618d', '#117a65'];
  var WEEKDAYS = ['Lu', 'Ma', 'Me', 'Gi', 'Ve', 'Sa', 'Do'];
  var WD_SHORT = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'];
  var MON_SHORT = ['Gen', 'Feb', 'Mar', 'Apr', 'Mag', 'Giu', 'Lug', 'Ago', 'Set', 'Ott', 'Nov', 'Dic'];
  var STORE_KEY = 'gestioneOre.calendarioAnnuale';

  function defaultYear() {
    var now = new Date();
    return now.getMonth() >= 10 ? now.getFullYear() + 1 : now.getFullYear();
  }
  var state = { year: defaultYear(), holidays: true, patron: true, weeks: true, orientation: 'landscape' };
  try {
    var saved = JSON.parse(localStorage.getItem(STORE_KEY) || 'null');
    if (saved && typeof saved === 'object') {
      for (var k in state) if (k in saved) state[k] = saved[k];
    }
  } catch (e) { /* preferenze non leggibili: si usano i valori di partenza */ }
  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) {}
  }

  function easterSunday(year) {
    var a = year % 19, b = Math.floor(year / 100), c = year % 100;
    var d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
    var g = Math.floor((b - f + 1) / 3);
    var h = (19 * a + b - d - g + 15) % 30;
    var i = Math.floor(c / 4), k = c % 4;
    var l = (32 + 2 * e + 2 * i - h - k) % 7;
    var m = Math.floor((a + 11 * h + 22 * l) / 451);
    var month = Math.floor((h + l - 7 * m + 114) / 31);
    var day = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(year, month - 1, day);
  }

  function italianHolidays(year) {
    var map = {};
    function add(m, d, name) { map[m + '-' + d] = name; }
    add(1, 1, 'Capodanno');
    add(1, 6, 'Epifania');
    var easter = easterSunday(year);
    add(easter.getMonth() + 1, easter.getDate(), 'Pasqua');
    var monday = new Date(easter); monday.setDate(easter.getDate() + 1);
    add(monday.getMonth() + 1, monday.getDate(), "Lunedì dell'Angelo");
    add(4, 25, 'Liberazione');
    add(5, 1, 'Festa del Lavoro');
    add(6, 2, 'Festa della Repubblica');
    add(8, 15, 'Ferragosto');
    if (year >= 2026) add(10, 4, "S. Francesco d'Assisi"); /* Legge 151/2025 */
    add(11, 1, 'Tutti i Santi');
    add(12, 8, 'Immacolata');
    add(12, 25, 'Natale');
    add(12, 26, 'S. Stefano');
    return map;
  }

  function isoWeek(date) {
    var d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    var dayNum = (d.getUTCDay() + 6) % 7;
    d.setUTCDate(d.getUTCDate() - dayNum + 3);
    var firstThursday = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
    var fDayNum = (firstThursday.getUTCDay() + 6) % 7;
    firstThursday.setUTCDate(firstThursday.getUTCDate() - fDayNum + 3);
    return 1 + Math.round((d - firstThursday) / (7 * 24 * 3600 * 1000));
  }

  function tint(hex, keep) {
    var n = parseInt(hex.slice(1), 16);
    var ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255]
      .map(function (v) { return Math.round(255 - (255 - v) * keep); });
    return 'rgb(' + ch.join(',') + ')';
  }
  function isLeap(y) { return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0; }

  function sheetHtml() {
    var year = state.year, showHolidays = state.holidays,
        showPatron = state.patron, showWeeks = state.weeks,
        orientation = state.orientation;
    var holidays = showHolidays ? italianHolidays(year) : {};
    var leap = isLeap(year);

    var legend = '<span class="cal-ann-item"><span class="cal-ann-sw cal-ann-sw-sat"></span>Sabato</span>' +
                 '<span class="cal-ann-item"><span class="cal-ann-sw cal-ann-sw-sun"></span>Domenica</span>';
    if (showHolidays) legend += '<span class="cal-ann-item"><span class="cal-ann-sw cal-ann-sw-hol"></span>Festivo Nazionale</span>';
    if (showPatron) legend += '<span class="cal-ann-item"><span class="cal-ann-sw cal-ann-sw-pat"></span>Patrono di Genova</span>';

    var html = '<div class="cal-ann-head"><div>' +
      '<h1>CALENDARIO ' + year + '</h1>' +
      '<div class="cal-ann-sub">ITALIA &nbsp;•&nbsp; ANNO ' +
        (leap ? 'BISESTILE (366 GIORNI)' : 'NON BISESTILE (365 GIORNI)') + '</div>' +
      '</div><div class="cal-ann-legend">' + legend + '</div></div>';

    html += '<div class="cal-ann-months">';
    for (var m = 0; m < 12; m++) {
      var color = MONTH_COLORS[m];
      var startOffset = (new Date(year, m, 1).getDay() + 6) % 7;
      var daysInMonth = new Date(year, m + 1, 0).getDate();
      html += '<div class="cal-ann-month"><h2 style="background:' + color + '">' + MONTHS[m] + '</h2><table>';
      if (showWeeks) html += '<colgroup><col style="width:11%">' + '<col>'.repeat(7) + '</colgroup>';
      html += '<tr>' + (showWeeks
        ? '<th class="cal-ann-wk" style="background:' + tint(color, 0.14) + '">s</th>' : '') +
        WEEKDAYS.map(function (wd, i) {
          var cls = i === 5 ? ' class="cal-ann-sat"' : i === 6 ? ' class="cal-ann-sun"' : '';
          var style = i < 5 ? ' style="background:' + tint(color, 0.14) + '"' : '';
          return '<th' + cls + style + '>' + wd + '</th>';
        }).join('') + '</tr>';
      var day = 1;
      for (var week = 0; week < 6; week++) {
        html += '<tr>';
        if (showWeeks) {
          var monday = new Date(year, m, 1 - startOffset + week * 7);
          html += '<td class="cal-ann-wk">' + (day <= daysInMonth ? isoWeek(monday) : '') + '</td>';
        }
        for (var dow = 0; dow < 7; dow++) {
          if ((week === 0 && dow < startOffset) || day > daysInMonth) {
            var eCls = dow === 5 ? ' class="cal-ann-sat"' : dow === 6 ? ' class="cal-ann-sun"' : '';
            html += '<td' + eCls + '></td>';
          } else {
            var key = (m + 1) + '-' + day;
            var cls = '';
            if (holidays[key]) cls = ' class="cal-ann-hol"';
            else if (showPatron && key === '6-24') cls = ' class="cal-ann-pat"';
            else if (dow === 5) cls = ' class="cal-ann-sat"';
            else if (dow === 6) cls = ' class="cal-ann-sun"';
            html += '<td' + cls + '>' + day + '</td>';
            day++;
          }
        }
        html += '</tr>';
      }
      html += '</table></div>';
    }
    html += '</div>';

    var entries = [];
    if (showHolidays) {
      var easter = easterSunday(year);
      var eKey = (easter.getMonth() + 1) + '-' + easter.getDate();
      var eMonday = new Date(easter); eMonday.setDate(easter.getDate() + 1);
      var mKey = (eMonday.getMonth() + 1) + '-' + eMonday.getDate();
      Object.keys(holidays).forEach(function (key) {
        if (key === mKey) return;
        var parts = key.split('-').map(Number);
        var mm = parts[0], dd = parts[1];
        var wd = WD_SHORT[(new Date(year, mm - 1, dd).getDay() + 6) % 7];
        if (key === eKey) {
          var wdM = WD_SHORT[(eMonday.getDay() + 6) % 7];
          entries.push({ sort: mm * 100 + dd, pat: false,
            label: wd + ' ' + dd + ' / ' + wdM + ' ' + eMonday.getDate() + ' ' + MON_SHORT[mm - 1],
            name: "Pasqua e Lunedì dell'Angelo" });
        } else {
          entries.push({ sort: mm * 100 + dd, pat: false,
            label: wd + ' ' + dd + ' ' + MON_SHORT[mm - 1], name: holidays[key] });
        }
      });
    }
    if (showPatron) {
      var pWd = WD_SHORT[(new Date(year, 5, 24).getDay() + 6) % 7];
      entries.push({ sort: 624, pat: true, label: pWd + ' 24 Giu',
                     name: 'S. Giovanni Battista (Genova)' });
    }
    entries.sort(function (a, b) { return a.sort - b.sort; });

    if (entries.length) {
      var nCols = orientation === 'portrait' ? 3 : 4;
      var perCol = Math.ceil(entries.length / nCols);
      html += '<div class="cal-ann-holidays"><h3>FESTIVITÀ NAZIONALI PREVISTE IN ITALIA – ' +
              year + '</h3><div class="cal-ann-cols">';
      for (var col = 0; col < nCols; col++) {
        html += '<div>';
        entries.slice(col * perCol, (col + 1) * perCol).forEach(function (e) {
          html += '<div class="cal-ann-entry"><b' + (e.pat ? ' class="cal-ann-pat"' : '') + '>' +
                  e.label + '</b> &nbsp;–&nbsp; ' + e.name + '</div>';
        });
        html += '</div>';
      }
      html += '</div></div>';
    }

    html += '<div class="cal-ann-foot"><span>Calendario Annuale ' + year +
            ' • Settimane Lun–Dom</span><span>Created by Del Cielo D.</span><span>Pagina 1 di 1</span></div>';
    return html;
  }

  var overlay = null, sheet = null, els = {};

  function render() {
    sheet.className = 'cal-ann-sheet' + (state.orientation === 'portrait' ? ' portrait' : '');
    sheet.innerHTML = sheetHtml();
    els.year.value = state.year;
    els.holidays.checked = !!state.holidays;
    els.patron.checked = !!state.patron;
    els.weeks.checked = !!state.weeks;
    els.land.classList.toggle('active', state.orientation !== 'portrait');
    els.port.classList.toggle('active', state.orientation === 'portrait');
  }
  function update(patch) {
    for (var k in patch) state[k] = patch[k];
    save(); render();
  }

  function buildOverlay() {
    overlay = document.createElement('div');
    overlay.id = 'calAnnOverlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-label', 'Calendario annuale');
    overlay.innerHTML =
      '<div class="cal-ann-controls">' +
        '<div class="cal-ann-group"><div class="cal-ann-brand">Calendario Annuale <span>· Italia</span><div class="cal-ann-credit">Created by Del Cielo D.</div></div></div>' +
        '<div class="cal-ann-group">' +
          '<button type="button" data-cal="prev" title="Anno precedente">&#9664;</button>' +
          '<input type="number" data-cal="year" min="1900" max="2200" step="1" aria-label="Anno">' +
          '<button type="button" data-cal="next" title="Anno successivo">&#9654;</button>' +
          '<button type="button" data-cal="today">Anno corrente</button>' +
        '</div>' +
        '<div class="cal-ann-group">' +
          '<div class="cal-ann-seg" role="group" aria-label="Orientamento foglio">' +
            '<button type="button" data-cal="land">Orizzontale</button>' +
            '<button type="button" data-cal="port">Verticale</button>' +
          '</div>' +
          '<label><input type="checkbox" data-cal="holidays"> Festivi nazionali</label>' +
          '<label><input type="checkbox" data-cal="patron"> Patrono di Genova</label>' +
          '<label><input type="checkbox" data-cal="weeks"> Numeri settimana</label>' +
          '<button type="button" class="cal-ann-print" data-cal="print">Stampa / PDF A4</button>' +
          '<button type="button" data-cal="close" title="Chiudi">&#10005; Chiudi</button>' +
        '</div>' +
      '</div>' +
      '<div class="cal-ann-sheet"></div>';
    document.body.appendChild(overlay);
    sheet = overlay.querySelector('.cal-ann-sheet');
    els = {
      year: overlay.querySelector('[data-cal="year"]'),
      holidays: overlay.querySelector('[data-cal="holidays"]'),
      patron: overlay.querySelector('[data-cal="patron"]'),
      weeks: overlay.querySelector('[data-cal="weeks"]'),
      land: overlay.querySelector('[data-cal="land"]'),
      port: overlay.querySelector('[data-cal="port"]')
    };
    overlay.querySelector('[data-cal="prev"]').addEventListener('click', function () { update({ year: state.year - 1 }); });
    overlay.querySelector('[data-cal="next"]').addEventListener('click', function () { update({ year: state.year + 1 }); });
    overlay.querySelector('[data-cal="today"]').addEventListener('click', function () { update({ year: new Date().getFullYear() }); });
    els.year.addEventListener('change', function () {
      var y = parseInt(els.year.value, 10);
      if (y >= 1900 && y <= 2200) update({ year: y }); else render();
    });
    els.holidays.addEventListener('change', function () { update({ holidays: els.holidays.checked }); });
    els.patron.addEventListener('change', function () { update({ patron: els.patron.checked }); });
    els.weeks.addEventListener('change', function () { update({ weeks: els.weeks.checked }); });
    els.land.addEventListener('click', function () { update({ orientation: 'landscape' }); });
    els.port.addEventListener('click', function () { update({ orientation: 'portrait' }); });
    overlay.querySelector('[data-cal="print"]').addEventListener('click', printSheet);
    overlay.querySelector('[data-cal="close"]').addEventListener('click', close);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && overlay.classList.contains('open')) close();
    });
    render();
  }

  function printSheet() {
    var isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) ||
      (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform || ''));
    if (!isIOS) { window.print(); return; }
    /* su iPhone/iPad window.print() spesso non apre nulla, specie da PWA:
       apro il foglio da solo in una nuova scheda e stampo da lì */
    var w = window.open('', '_blank');
    if (!w) { window.print(); return; }
    var bust = '';
    var link = document.querySelector('link[href*="calendario-annuale.css"]');
    if (link) bust = link.getAttribute('href');
    w.document.write('<!DOCTYPE html><html lang="it"><head><meta charset="UTF-8">' +
      '<meta name="viewport" content="width=device-width, initial-scale=1">' +
      '<title>Calendario ' + state.year + ' — Italia</title>' +
      (bust ? '<link rel="stylesheet" href="' + bust + '">' : '') +
      '<style>body{margin:0;background:#10151f}</style></head>' +
      '<body class="cal-ann-open"><div id="calAnnOverlay" class="open">' +
      sheet.outerHTML + '</div></body></html>');
    w.document.close();
    w.focus();
    setTimeout(function () { try { w.print(); } catch (e) {} }, 700);
  }

  function open() {
    if (!overlay) buildOverlay();
    /* su mobile chiude il menu laterale, come le altre voci Sezioni */
    document.body.classList.remove('ore-app-menu');
    var shade = document.querySelector('.ore-app-shade');
    if (shade) shade.hidden = true;
    overlay.classList.add('open');
    document.body.classList.add('cal-ann-open');
    overlay.scrollTop = 0;
  }
  function close() {
    if (!overlay) return;
    overlay.classList.remove('open');
    document.body.classList.remove('cal-ann-open');
  }
  window.openCalendarioAnnuale = open;
  window.closeCalendarioAnnuale = close;

  function addSidebarItem() {
    if (document.getElementById('calAnnBtn')) return true;
    var coverBtn = document.getElementById('coverBtn');
    if (!coverBtn || !coverBtn.parentNode) return false;
    var item = document.createElement('div');
    item.className = 'year-item';
    item.id = 'calAnnBtn';
    item.innerHTML = '<span><i class="fa-solid fa-calendar-days" style="margin-right:8px;"></i>Calendario annuale</span>' +
                     '<span class="del" style="visibility:hidden;"><i class="fa-solid fa-trash"></i></span>';
    item.addEventListener('click', open);
    coverBtn.parentNode.insertBefore(item, coverBtn.nextSibling);
    return true;
  }

  if (!addSidebarItem()) {
    var tries = 0;
    var timer = setInterval(function () {
      if (addSidebarItem() || ++tries > 40) clearInterval(timer);
    }, 250);
  }
})();
