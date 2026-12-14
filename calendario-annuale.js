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
          '<button type="button" data-cal="download">Scarica PDF</button>' +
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
    var printButton = overlay.querySelector('[data-cal="print"]');
    if (desktopEdge()) {
      printButton.textContent = 'Apri PDF per stampare';
      printButton.title = 'Nella nuova scheda usa la stampante o Ctrl+P. Se la scheda è bloccata, il PDF viene scaricato.';
    }
    printButton.addEventListener('click', printSheet);
    overlay.querySelector('[data-cal="download"]').addEventListener('click', function () {
      calAnnDownloadPdf(state, { MONTHS: MONTHS, MONTH_COLORS: MONTH_COLORS,
        WEEKDAYS: WEEKDAYS, WD_SHORT: WD_SHORT, MON_SHORT: MON_SHORT,
        italianHolidays: italianHolidays, easterSunday: easterSunday,
        isoWeek: isoWeek, isLeap: isLeap });
    });
    overlay.querySelector('[data-cal="close"]').addEventListener('click', close);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && overlay.classList.contains('open')) close();
    });
    render();
  }

  function desktopEdge() {
    return /(?:Edg|Edge)\//.test(navigator.userAgent) ||
      (navigator.userAgentData?.brands || []).some(function (b) { return b.brand === 'Microsoft Edge'; });
  }

  function printSheet() {
    var isIOS = /iP(hone|ad|od)/.test(navigator.userAgent) ||
      (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform || ''));
    if (!isIOS && !desktopEdge()) { window.print(); return; }
    var helpers = { MONTHS: MONTHS, MONTH_COLORS: MONTH_COLORS,
      WEEKDAYS: WEEKDAYS, WD_SHORT: WD_SHORT, MON_SHORT: MON_SHORT,
      italianHolidays: italianHolidays, easterSunday: easterSunday,
      isoWeek: isoWeek, isLeap: isLeap };
    if (isIOS) { calAnnDownloadPdf(state, helpers, true); return; }

    // Edge: stampa dal lettore PDF senza mandare in stampa la dashboard.
    var pdf = calAnnPdfBlob(state, helpers);
    var url = URL.createObjectURL(pdf);
    var preview;
    try {
      preview = window.open('about:blank', '_blank');
      if (preview) {
        preview.opener = null;
        preview.location.replace(url);
        setTimeout(function () { URL.revokeObjectURL(url); }, 300000);
        return;
      }
    } catch (err) { if (preview) preview.close(); }
    URL.revokeObjectURL(url);
    saveCalendarPdf(pdf, state);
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

/* Generatore PDF A4 del calendario annuale, senza librerie:
   disegna il foglio in vettoriale (testo e rettangoli) e restituisce un Blob. */
function calAnnPdfBlob(state, helpers) {
  var year = state.year, portrait = state.orientation === 'portrait';
  var W = portrait ? 595.28 : 841.89, H = portrait ? 841.89 : 595.28;
  var M = 22.68; /* margine 8mm */
  var CW = W - 2 * M;
  var MONTHS = helpers.MONTHS, COLORS = helpers.MONTH_COLORS,
      WEEKDAYS = helpers.WEEKDAYS, WD = helpers.WD_SHORT, MON = helpers.MON_SHORT;
  var holidaysRaw = state.holidays ? helpers.italianHolidays(year) : {};
  var holidays = {};
  if (holidaysRaw instanceof Map) holidaysRaw.forEach(function (v, k) { holidays[k] = v; });
  else holidays = holidaysRaw;
  var leap = helpers.isLeap(year);

  function rgb(hex) {
    var n = parseInt(hex.slice(1), 16);
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }
  function tintRgb(hex, keep) {
    var c = rgb(hex);
    return c.map(function (v) { return 1 - (1 - v) * keep; });
  }
  var INK = rgb('#1a2332'), MUTED = rgb('#5b6b82'), GRID = rgb('#b9c4d0'),
      SATBG = rgb('#e3eef9'), SATTX = rgb('#2471a3'),
      SUNBG = rgb('#fdecea'), SUNTX = rgb('#c0392b'),
      HOLBG = rgb('#c0392b'), PATBG = rgb('#e67e22'),
      DAYTX = rgb('#111c2b'), WKTX = [0.60, 0.65, 0.73], WHITE = [1, 1, 1];

  var ops = [];
  function num(v) { return Math.round(v * 100) / 100; }
  function fill(c) { ops.push(num(c[0]) + ' ' + num(c[1]) + ' ' + num(c[2]) + ' rg'); }
  function stroke(c) { ops.push(num(c[0]) + ' ' + num(c[1]) + ' ' + num(c[2]) + ' RG'); }
  function rect(x, yTop, w, h, c) { /* yTop dall'alto */
    fill(c);
    ops.push(num(x) + ' ' + num(H - yTop - h) + ' ' + num(w) + ' ' + num(h) + ' re f');
  }
  function line(x1, yTop, x2, c, wdt) {
    stroke(c); ops.push(num(wdt || 1) + ' w');
    ops.push(num(x1) + ' ' + num(H - yTop) + ' m ' + num(x2) + ' ' + num(H - yTop) + ' l S');
  }
  function esc(s) {
    return String(s).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)')
      .replace(/•/g, '\x95').replace(/–/g, '\x96').replace(/—/g, '\x97');
  }
  function textW(s, size, bold) {
    var w = 0;
    for (var i = 0; i < s.length; i++) {
      var ch = s[i];
      if (ch === ' ') w += 0.278;
      else if ('iljtf.,:;\'|'.indexOf(ch) >= 0) w += 0.30;
      else if ('mwMW'.indexOf(ch) >= 0) w += 0.86;
      else if (ch >= 'A' && ch <= 'Z') w += 0.68;
      else if (ch >= '0' && ch <= '9') w += 0.556;
      else w += 0.52;
    }
    return w * size * (bold ? 1.04 : 1);
  }
  function text(s, x, yTop, size, bold, c, align) {
    if (align === 'center') x -= textW(s, size, bold) / 2;
    else if (align === 'right') x -= textW(s, size, bold);
    fill(c);
    ops.push('BT /' + (bold ? 'F2' : 'F1') + ' ' + num(size) + ' Tf ' +
             num(x) + ' ' + num(H - yTop - size * 0.82) + ' Td (' + esc(s) + ') Tj ET');
  }

  /* sfondo */
  rect(0, 0, W, H, WHITE);

  /* intestazione */
  var y = M;
  var titleSize = portrait ? 23 : 25;
  text('CALENDARIO ' + year, M, y, titleSize, true, INK);
  text('ITALIA  \x95  ANNO ' + (leap ? 'BISESTILE (366 GIORNI)' : 'NON BISESTILE (365 GIORNI)'),
       M, y + titleSize + 4, 9, false, MUTED);
  var legend = [['Sabato', SATBG, SATTX], ['Domenica', SUNBG, SUNTX]];
  if (state.holidays) legend.push(['Festivo Nazionale', HOLBG, HOLBG]);
  if (state.patron) legend.push(['Patrono di Genova', PATBG, PATBG]);
  var lx = M + CW;
  for (var li = legend.length - 1; li >= 0; li--) {
    var label = legend[li][0], lw = textW(label, 9, false);
    lx -= lw;
    text(label, lx, y + titleSize - 2, 9, false, INK);
    lx -= 13;
    rect(lx, y + titleSize - 1, 9, 9, legend[li][1]);
    stroke(legend[li][2]); ops.push('0.7 w');
    ops.push(num(lx) + ' ' + num(H - (y + titleSize - 1) - 9) + ' 9 9 re S');
    lx -= 14;
  }
  y += titleSize + 22;
  line(M, y, M + CW, INK, 1.6);
  y += 10;

  /* area mesi */
  var cols = portrait ? 3 : 4, rows = portrait ? 4 : 3;
  var footH = 18, holH = portrait ? 118 : 92;
  var gridH = H - M - footH - holH - y;
  var gapX = CW * 0.012, gapY = gridH * 0.022;
  var boxW = (CW - gapX * (cols - 1)) / cols;
  var boxH = (gridH - gapY * (rows - 1)) / rows;
  var daySize = portrait ? 10.5 : 10;
  var headH = portrait ? 17 : 16, wdH = 13;

  for (var m = 0; m < 12; m++) {
    var cx = M + (m % cols) * (boxW + gapX);
    var cy = y + Math.floor(m / cols) * (boxH + gapY);
    var color = COLORS[m];
    /* riquadro */
    stroke(GRID); ops.push('0.8 w');
    ops.push(num(cx) + ' ' + num(H - cy - boxH) + ' ' + num(boxW) + ' ' + num(boxH) + ' re S');
    rect(cx, cy, boxW, headH, rgb(color));
    text(MONTHS[m], cx + 6, cy + 2.5, portrait ? 11 : 10.5, true, WHITE);
    var tableY = cy + headH, tableH = boxH - headH;
    var wkW = state.weeks ? boxW * 0.11 : 0;
    var cellW = (boxW - wkW) / 7, rowH = tableH / 7;
    /* colonne sabato/domenica a tutta altezza */
    rect(cx + wkW + 5 * cellW, tableY, cellW, tableH, SATBG);
    rect(cx + wkW + 6 * cellW, tableY, cellW, tableH, SUNBG);
    /* banda giorni settimana */
    rect(cx, tableY, wkW + 5 * cellW, wdH, tintRgb(color, 0.14));
    if (state.weeks) text('s', cx + wkW / 2, tableY + 2, 8, true, WKTX, 'center');
    for (var d = 0; d < 7; d++) {
      var dc = d === 5 ? SATTX : d === 6 ? SUNTX : MUTED;
      text(WEEKDAYS[d], cx + wkW + d * cellW + cellW / 2, tableY + 2, 8.5, true, dc, 'center');
    }
    var startOffset = (new Date(year, m, 1).getDay() + 6) % 7;
    var daysInMonth = new Date(year, m + 1, 0).getDate();
    var day = 1;
    for (var week = 0; week < 6; week++) {
      var ry = tableY + wdH + week * ((tableH - wdH) / 6);
      var rh = (tableH - wdH) / 6;
      if (state.weeks && day <= daysInMonth) {
        var monday = new Date(year, m, 1 - startOffset + week * 7);
        text(String(helpers.isoWeek(monday)), cx + wkW / 2, ry + rh / 2 - 4, 7.5, false, WKTX, 'center');
      }
      for (var dow = 0; dow < 7; dow++) {
        if ((week === 0 && dow < startOffset) || day > daysInMonth) continue;
        var key = (m + 1) + '-' + day;
        var cellX = cx + wkW + dow * cellW;
        var tx = cellX + cellW / 2, ty = ry + rh / 2 - daySize / 2;
        if (holidays[key]) {
          rect(cellX, ry, cellW, rh, HOLBG);
          text(String(day), tx, ty, daySize, true, WHITE, 'center');
        } else if (state.patron && key === '6-24') {
          rect(cellX, ry, cellW, rh, PATBG);
          text(String(day), tx, ty, daySize, true, WHITE, 'center');
        } else if (dow === 5) {
          text(String(day), tx, ty, daySize, true, SATTX, 'center');
        } else if (dow === 6) {
          text(String(day), tx, ty, daySize, true, SUNTX, 'center');
        } else {
          text(String(day), tx, ty, daySize, true, DAYTX, 'center');
        }
        day++;
      }
    }
  }

  /* elenco festività */
  var entries = [];
  if (state.holidays) {
    var easter = helpers.easterSunday(year);
    var eKey = (easter.getMonth() + 1) + '-' + easter.getDate();
    var eMonday = new Date(easter); eMonday.setDate(easter.getDate() + 1);
    var mKey = (eMonday.getMonth() + 1) + '-' + eMonday.getDate();
    Object.keys(holidays).forEach(function (key) {
      if (key === mKey) return;
      var parts = key.split('-').map(Number), mm = parts[0], dd = parts[1];
      var wd = WD[(new Date(year, mm - 1, dd).getDay() + 6) % 7];
      if (key === eKey) {
        var wdM = WD[(eMonday.getDay() + 6) % 7];
        entries.push({ sort: mm * 100 + dd, pat: false,
          label: wd + ' ' + dd + ' / ' + wdM + ' ' + eMonday.getDate() + ' ' + MON[mm - 1],
          name: "Pasqua e Lunedì dell'Angelo" });
      } else {
        entries.push({ sort: mm * 100 + dd, pat: false,
          label: wd + ' ' + dd + ' ' + MON[mm - 1], name: holidays[key] });
      }
    });
  }
  if (state.patron) {
    var pWd = WD[(new Date(year, 5, 24).getDay() + 6) % 7];
    entries.push({ sort: 624, pat: true, label: pWd + ' 24 Giu',
                   name: 'S. Giovanni Battista (Genova)' });
  }
  entries.sort(function (a, b) { return a.sort - b.sort; });

  var hy = H - M - footH - holH + 8;
  if (entries.length) {
    text('FESTIVITÀ NAZIONALI PREVISTE IN ITALIA \x96 ' + year, M, hy, 10.5, true, INK);
    var nCols = portrait ? 3 : 4;
    var perCol = Math.ceil(entries.length / nCols);
    var colW = CW / nCols;
    entries.forEach(function (e, i) {
      var ex = M + Math.floor(i / perCol) * colW;
      var ey = hy + 16 + (i % perCol) * 13.5;
      var label = e.label;
      var eSize = 9;
      var totalW = textW(label, 9, true) + textW(' \x96 ' + e.name, 9, false);
      if (totalW > colW - 8) eSize = 9 * (colW - 8) / totalW;
      text(label, ex, ey, eSize, true, e.pat ? PATBG : SUNTX);
      text(' \x96 ' + e.name, ex + textW(label, eSize, true), ey, eSize, false, INK);
    });
  }

  /* piè di foglio */
  var fy = H - M - 12;
  text('Calendario Annuale ' + year + ' \x95 Settimane Lun\x96Dom', M, fy, 8, false, MUTED);
  text('Created by Del Cielo D.', M + CW / 2, fy, 8, false, MUTED, 'center');
  text('Pagina 1 di 1', M + CW, fy, 8, false, MUTED, 'right');

  /* assemblaggio PDF */
  var content = ops.join('\n');
  var objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + num(W) + ' ' + num(H) + '] ' +
      '/Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
    '<< /Length ' + content.length + ' >>\nstream\n' + content + '\nendstream'
  ];
  var pdf = '%PDF-1.4\n';
  var offsets = [];
  objects.forEach(function (obj, i) {
    offsets.push(pdf.length);
    pdf += (i + 1) + ' 0 obj\n' + obj + '\nendobj\n';
  });
  var xrefPos = pdf.length;
  pdf += 'xref\n0 ' + (objects.length + 1) + '\n0000000000 65535 f \n';
  offsets.forEach(function (off) {
    pdf += ('0000000000' + off).slice(-10) + ' 00000 n \n';
  });
  pdf += 'trailer\n<< /Size ' + (objects.length + 1) + ' /Root 1 0 R >>\n' +
         'startxref\n' + xrefPos + '\n%%EOF';
  var bytes = new Uint8Array(pdf.length);
  for (var i = 0; i < pdf.length; i++) bytes[i] = pdf.charCodeAt(i) & 0xff;
  return new Blob([bytes], { type: 'application/pdf' });
}

function calendarFileName(state) {
  return 'Calendario-' + state.year + (state.orientation === 'portrait' ? '-verticale' : '-orizzontale') + '.pdf';
}

function calAnnDownloadPdf(state, helpers, shareForPrint) {
  var blob = calAnnPdfBlob(state, helpers);
  var name = calendarFileName(state);
  if (shareForPrint && navigator.share && navigator.canShare) {
  var file = null;
  try { file = new File([blob], name, { type: 'application/pdf' }); } catch (e) {}
  if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
    navigator.share({ files: [file], title: 'Calendario ' + state.year }).catch(function () {});
    return;
  }
  }
  saveCalendarPdf(blob, state);
}

function saveCalendarPdf(blob, state) {
  var name = calendarFileName(state);
  var url = URL.createObjectURL(blob);
  var a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
}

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
