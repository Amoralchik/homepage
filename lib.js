'use strict';

/* Pure helpers with no DOM and no network: unit / currency / time-zone
   conversion and the iCalendar (ICS) reader. app.js uses them as HomeLib;
   `node --test` runs tests/lib.test.js against the same file. */

const HomeLib = (() => {

  /* ---------- time zones ---------- */

  const fmtCache = new Map();
  function zoneFmt(tz) {
    if (!fmtCache.has(tz)) {
      fmtCache.set(tz, new Intl.DateTimeFormat('en-US', {
        timeZone: tz || undefined, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric',
        hour: 'numeric', minute: 'numeric', second: 'numeric',
      }));
    }
    return fmtCache.get(tz);
  }

  // the wall clock in a zone ('' = this computer's) at an instant
  function wallParts(ms, tz) {
    const p = {};
    for (const x of zoneFmt(tz || '').formatToParts(ms)) p[x.type] = +x.value;
    return { y: p.year, mo: p.month, d: p.day, h: p.hour % 24, mi: p.minute, s: p.second };
  }

  const asUtc = w => Date.UTC(w.y, w.mo - 1, w.d, w.h || 0, w.mi || 0, w.s || 0);

  // the instant at which a zone's wall clock shows the given time
  function wallToUtc(w, tz) {
    const want = asUtc(w);
    const offset = ms => asUtc(wallParts(ms, tz)) - Math.floor(ms / 1000) * 1000;
    const before = offset(want - 864e5);
    const first = want - before;
    if (offset(first) === before) return first;
    const second = want - offset(first);
    // a time skipped by a DST jump has no exact match: move past the gap
    return asUtc(wallParts(second, tz)) === want ? second : first;
  }

  // abbreviations stand for the place, so "est" follows New York into summer time
  const ZONE_ALIASES = {
    utc: 'UTC', gmt: 'UTC', z: 'UTC',
    est: 'America/New_York', edt: 'America/New_York', et: 'America/New_York', nyc: 'America/New_York', boston: 'America/New_York', miami: 'America/New_York', washington: 'America/New_York',
    cst: 'America/Chicago', cdt: 'America/Chicago', ct: 'America/Chicago', dallas: 'America/Chicago', houston: 'America/Chicago', austin: 'America/Chicago',
    mst: 'America/Denver', mdt: 'America/Denver', mt: 'America/Denver',
    pst: 'America/Los_Angeles', pdt: 'America/Los_Angeles', pt: 'America/Los_Angeles', la: 'America/Los_Angeles', 'san francisco': 'America/Los_Angeles', sf: 'America/Los_Angeles', seattle: 'America/Los_Angeles', california: 'America/Los_Angeles',
    cet: 'Europe/Brussels', cest: 'Europe/Brussels', wet: 'Europe/Lisbon', bst: 'Europe/London', uk: 'Europe/London', england: 'Europe/London',
    eet: 'Europe/Helsinki', eest: 'Europe/Helsinki', msk: 'Europe/Moscow',
    ist: 'Asia/Kolkata', india: 'Asia/Kolkata', delhi: 'Asia/Kolkata', mumbai: 'Asia/Kolkata', bangalore: 'Asia/Kolkata',
    jst: 'Asia/Tokyo', japan: 'Asia/Tokyo', kst: 'Asia/Seoul', korea: 'Asia/Seoul', beijing: 'Asia/Shanghai', china: 'Asia/Shanghai',
    kyiv: 'Europe/Kyiv', kiev: 'Europe/Kyiv', ukraine: 'Europe/Kyiv',
    // browsers may only list these under an older spelling
    kolkata: 'Asia/Kolkata', kathmandu: 'Asia/Kathmandu', yangon: 'Asia/Yangon', 'ho chi minh': 'Asia/Ho_Chi_Minh', 'ho chi minh city': 'Asia/Ho_Chi_Minh', saigon: 'Asia/Ho_Chi_Minh', belgium: 'Europe/Brussels', antwerp: 'Europe/Brussels', ghent: 'Europe/Brussels',
    netherlands: 'Europe/Amsterdam', germany: 'Europe/Berlin', munich: 'Europe/Berlin', france: 'Europe/Paris', spain: 'Europe/Madrid', barcelona: 'Europe/Madrid', italy: 'Europe/Rome', milan: 'Europe/Rome', poland: 'Europe/Warsaw', geneva: 'Europe/Zurich',
    aest: 'Australia/Sydney', aedt: 'Australia/Sydney', 'abu dhabi': 'Asia/Dubai',
  };
  let zoneIndex = null;
  // an IANA name, a city, a country from the list above or an abbreviation
  function findZone(text) {
    const k = String(text).trim().toLowerCase().replace(/_/g, ' ').replace(/\s+/g, ' ');
    if (!k) return null;
    if (ZONE_ALIASES[k]) return ZONE_ALIASES[k];
    if (!zoneIndex) {
      zoneIndex = new Map();
      let all = [];
      try { all = Intl.supportedValuesOf('timeZone'); } catch (e) { }
      for (const z of all) {
        const low = z.toLowerCase().replace(/_/g, ' ');
        zoneIndex.set(low, z);
        const city = low.split('/').pop();
        if (!zoneIndex.has(city)) zoneIndex.set(city, z);
      }
    }
    if (zoneIndex.has(k)) return zoneIndex.get(k);
    if (k.includes('/')) { try { return new Intl.DateTimeFormat('en', { timeZone: String(text).trim() }).resolvedOptions().timeZone; } catch (e) { } }
    return null;
  }

  const cityOf = tz => tz.split('/').pop().replace(/_/g, ' ');
  // whole calendar days between two wall clocks
  const dayDiff = (a, b) => Math.round((Date.UTC(a.y, a.mo - 1, a.d) - Date.UTC(b.y, b.mo - 1, b.d)) / 864e5);

  // "3pm est in cet" · "15:00 in tokyo" (from here) · "time in tokyo"
  function convertTime(q, { now = Date.now(), h12 = false } = {}) {
    const text = q.trim().replace(/\s+/g, ' ');
    const show = w => {
      const mm = String(w.mi).padStart(2, '0');
      return h12 ? `${w.h % 12 || 12}:${mm} ${w.h < 12 ? 'AM' : 'PM'}` : `${String(w.h).padStart(2, '0')}:${mm}`;
    };
    const dayTag = n => (n ? ` (${n > 0 ? '+' : '−'}${Math.abs(n)} day)` : '');
    let m = /^(?:(?:what(?:'s| is)? (?:the )?)?time(?: is it)?|now) in (.+?)\??$/i.exec(text);
    if (m) {
      const tz = findZone(m[1]);
      if (!tz) return null;
      const w = wallParts(now, tz);
      return { expr: `Time in ${cityOf(tz)}`, value: show(w) + dayTag(dayDiff(w, wallParts(now, ''))) };
    }
    m = /^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?(?:\s+(.+?))?\s+(?:in|to)\s+(.+)$/i.exec(text);
    if (!m || (!m[2] && !m[3])) return null; // "3 in 5" isn't a time
    let h = +m[1];
    const mi = +(m[2] || 0), ap = (m[3] || '').toLowerCase();
    if (mi > 59 || (ap ? h < 1 || h > 12 : h > 23)) return null;
    if (ap) h = (h % 12) + (ap === 'pm' ? 12 : 0);
    const from = m[4] ? findZone(m[4]) : '';
    const to = findZone(m[5]);
    if (from === null || !to) return null;
    const src = { ...wallParts(now, from), h, mi, s: 0 };
    const dst = wallParts(wallToUtc(src, from), to);
    return { expr: `${show(src)}${from ? ' ' + cityOf(from) : ''} in ${cityOf(to)}`, value: show(dst) + dayTag(dayDiff(dst, src)) };
  }

  /* ---------- units ---------- */

  // [dimension, factor to the base unit, symbol, ...names]
  const UNIT_ROWS = [
    ['length', 1, 'm', 'metre', 'meter', 'metres', 'meters'], ['length', 1000, 'km', 'kilometre', 'kilometer', 'kilometres', 'kilometers', 'kms'],
    ['length', 0.01, 'cm', 'centimetre', 'centimeter', 'centimetres', 'centimeters'], ['length', 0.001, 'mm', 'millimetre', 'millimeter', 'millimetres', 'millimeters'],
    ['length', 1609.344, 'mi', 'mile', 'miles'], ['length', 0.9144, 'yd', 'yard', 'yards'], ['length', 0.3048, 'ft', 'foot', 'feet', "'"],
    ['length', 0.0254, 'in', 'inch', 'inches', '"'], ['length', 1852, 'nmi', 'nautical mile', 'nautical miles'],
    ['mass', 1, 'g', 'gram', 'grams', 'gr'], ['mass', 1000, 'kg', 'kilo', 'kilos', 'kilogram', 'kilograms', 'kgs'], ['mass', 0.001, 'mg', 'milligram', 'milligrams'],
    ['mass', 1e6, 't', 'tonne', 'tonnes', 'ton', 'tons'], ['mass', 453.59237, 'lb', 'lbs', 'pound', 'pounds'], ['mass', 28.349523125, 'oz', 'ounce', 'ounces'], ['mass', 6350.29318, 'st', 'stone', 'stones'],
    ['volume', 1, 'l', 'litre', 'liter', 'litres', 'liters'], ['volume', 0.001, 'ml', 'millilitre', 'milliliter', 'millilitres', 'milliliters'], ['volume', 0.01, 'cl', 'centilitre', 'centiliter'], ['volume', 0.1, 'dl', 'decilitre', 'deciliter'],
    ['volume', 1000, 'm³', 'm3', 'cubic metre', 'cubic meter', 'cubic metres', 'cubic meters'], ['volume', 3.785411784, 'gal', 'gallon', 'gallons'], ['volume', 0.946352946, 'qt', 'quart', 'quarts'], ['volume', 0.473176473, 'pt', 'pint', 'pints'],
    ['volume', 0.2365882365, 'cup', 'cups'], ['volume', 0.0295735295625, 'fl oz', 'floz', 'fluid ounce', 'fluid ounces'], ['volume', 0.01478676478125, 'tbsp', 'tablespoon', 'tablespoons'], ['volume', 0.00492892159375, 'tsp', 'teaspoon', 'teaspoons'],
    ['area', 1, 'm²', 'm2', 'sqm', 'square metre', 'square meter', 'square metres', 'square meters'], ['area', 1e6, 'km²', 'km2', 'square kilometre', 'square kilometer', 'square kilometres', 'square kilometers'], ['area', 0.09290304, 'ft²', 'ft2', 'sqft', 'sq ft', 'square foot', 'square feet'],
    ['area', 1e4, 'ha', 'hectare', 'hectares'], ['area', 4046.8564224, 'acre', 'acres'], ['area', 2589988.110336, 'mi²', 'mi2', 'square mile', 'square miles'],
    ['speed', 1, 'm/s', 'mps'], ['speed', 1 / 3.6, 'km/h', 'kmh', 'kph'], ['speed', 0.44704, 'mph', 'mi/h'], ['speed', 1852 / 3600, 'kn', 'knot', 'knots', 'kt'],
    ['time', 1, 's', 'sec', 'secs', 'second', 'seconds'], ['time', 0.001, 'ms', 'millisecond', 'milliseconds'], ['time', 60, 'min', 'mins', 'minute', 'minutes'], ['time', 3600, 'h', 'hr', 'hrs', 'hour', 'hours'],
    ['time', 86400, 'days', 'd', 'day'], ['time', 604800, 'weeks', 'week', 'wk'], ['time', 31557600 / 12, 'months', 'month'], ['time', 31557600, 'years', 'year', 'yr', 'yrs'],
    ['data', 1, 'B', 'byte', 'bytes'], ['data', 1 / 8, 'bit', 'bits'], ['data', 1e3, 'kB', 'kilobyte', 'kilobytes'], ['data', 1e6, 'MB', 'megabyte', 'megabytes'], ['data', 1e9, 'GB', 'gigabyte', 'gigabytes'], ['data', 1e12, 'TB', 'terabyte', 'terabytes'],
    ['data', 1024, 'KiB'], ['data', 1048576, 'MiB'], ['data', 1073741824, 'GiB'], ['data', 1099511627776, 'TiB'],
    ['energy', 1, 'J', 'joule', 'joules'], ['energy', 1000, 'kJ', 'kilojoule', 'kilojoules'], ['energy', 4184, 'kcal', 'cal', 'calorie', 'calories'], ['energy', 3.6e6, 'kWh'],
    ['power', 1, 'W', 'watt', 'watts'], ['power', 1000, 'kW', 'kilowatt', 'kilowatts'], ['power', 745.69987158227, 'hp', 'horsepower'],
    ['pressure', 1, 'Pa', 'pascal'], ['pressure', 100, 'hPa', 'mbar'], ['pressure', 1e5, 'bar'], ['pressure', 6894.757293168, 'psi'], ['pressure', 101325, 'atm'],
    ['temp', 1, '°C', 'c', 'celsius', 'degc'], ['temp', 1, '°F', 'f', 'fahrenheit', 'degf'], ['temp', 1, 'K', 'kelvin'],
  ];
  const UNITS = new Map();
  for (const [dim, factor, sym, ...names] of UNIT_ROWS) {
    for (const n of [sym, ...names]) UNITS.set(n.toLowerCase(), { dim, factor, sym });
  }
  const toC = { '°C': v => v, '°F': v => (v - 32) * 5 / 9, K: v => v - 273.15 };
  const fromC = { '°C': v => v, '°F': v => v * 9 / 5 + 32, K: v => v + 273.15 };

  const CURRENCY_WORDS = {
    '$': 'USD', dollar: 'USD', dollars: 'USD', '€': 'EUR', euro: 'EUR', euros: 'EUR', '£': 'GBP', pound: 'GBP', pounds: 'GBP', quid: 'GBP',
    '¥': 'JPY', yen: 'JPY', franc: 'CHF', francs: 'CHF', rupee: 'INR', rupees: 'INR', '₹': 'INR', '₴': 'UAH', hryvnia: 'UAH', 'zł': 'PLN', zloty: 'PLN', '₩': 'KRW', '₺': 'TRY', yuan: 'CNY',
  };
  const currencyCode = u => CURRENCY_WORDS[u.toLowerCase()] || (/^[a-z]{3}$/i.test(u) ? u.toUpperCase() : null);

  // "1,000" is a thousand, "1,5" one and a half, "1.234,5" European
  function parseNum(raw) {
    let s = raw.replace(/[\s_]/g, '');
    if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, '');
    else if (/^-?\d{1,3}(\.\d{3})+,\d+$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
    else if (/^-?\d+,\d+$/.test(s)) s = s.replace(',', '.');
    return /^-?(\d+\.?\d*|\.\d+)$/.test(s) ? parseFloat(s) : NaN;
  }

  // up to 6 significant digits, but never rounding away whole numbers
  function tidy(v) {
    if (v === 0) return '0';
    const a = Math.abs(v);
    if (a >= 1e15 || a < 1e-6) return v.toExponential(4).replace(/\.?0+e/, 'e');
    const digits = Math.min(12, Math.max(0, 5 - Math.floor(Math.log10(a))));
    const out = v.toFixed(digits);
    return out.includes('.') ? out.replace(/\.?0+$/, '') : out;
  }

  // Splits "<amount> <unit> in|to|as <unit>". Returns { n, from, to } or null.
  function parseConversion(q) {
    const text = q.trim().replace(/=\s*\??$/, '').trim().replace(/\s+/g, ' ');
    if (text.length > 60) return null;
    let m = /^([$€£¥₹₴₩₺])\s?(-?[\d.,_]+) (?:in|to|as|into) (.+)$/i.exec(text);
    if (m) m = [m[0], m[2], m[1], m[3]];
    else m = /^(-?[\d.,_]+)\s?(\D.*?) (?:in|to|as|into) (.+)$/i.exec(text);
    if (!m) return null;
    const n = parseNum(m[1]);
    return isFinite(n) ? { n, from: m[2].trim(), to: m[3].trim() } : null;
  }

  function convertUnits(q) {
    const c = parseConversion(q);
    if (!c) return null;
    const a = UNITS.get(c.from.toLowerCase()), b = UNITS.get(c.to.toLowerCase());
    if (!a || !b || a.dim !== b.dim) return null;
    const v = a.dim === 'temp' ? fromC[b.sym](toC[a.sym](c.n)) : c.n * a.factor / b.factor;
    return { expr: `${tidy(c.n)} ${a.sym}`, value: `${tidy(v)} ${b.sym}` };
  }

  // Only says which currencies are meant; null when it's not a currency query.
  function currencyQuery(q) {
    const c = parseConversion(q);
    if (!c) return null;
    const from = currencyCode(c.from), to = currencyCode(c.to);
    return from && to && from !== to ? { n: c.n, from, to } : null;
  }
  // rates: { USD: 1.07, … } per one unit of a common base that is listed as 1
  function convertCurrency(c, rates) {
    if (!c || !rates[c.from] || !rates[c.to]) return null;
    const v = c.n / rates[c.from] * rates[c.to];
    const money = x => (Math.abs(x) < 0.1 && x !== 0 ? tidy(x) : x.toFixed(2));
    return { expr: `${money(c.n)} ${c.from}`, value: `${money(v)} ${c.to}` };
  }

  /* ---------- iCalendar ---------- */

  // Outlook names zones its own way
  const WINDOWS_ZONES = {
    'W. Europe Standard Time': 'Europe/Berlin', 'Romance Standard Time': 'Europe/Paris', 'Central Europe Standard Time': 'Europe/Budapest', 'Central European Standard Time': 'Europe/Warsaw',
    'GMT Standard Time': 'Europe/London', 'Greenwich Standard Time': 'Atlantic/Reykjavik', 'E. Europe Standard Time': 'Europe/Chisinau', 'FLE Standard Time': 'Europe/Kiev', 'GTB Standard Time': 'Europe/Bucharest', 'Russian Standard Time': 'Europe/Moscow', 'Turkey Standard Time': 'Europe/Istanbul',
    'Eastern Standard Time': 'America/New_York', 'Central Standard Time': 'America/Chicago', 'Mountain Standard Time': 'America/Denver', 'US Mountain Standard Time': 'America/Phoenix', 'Pacific Standard Time': 'America/Los_Angeles', 'Alaskan Standard Time': 'America/Anchorage', 'Hawaiian Standard Time': 'Pacific/Honolulu', 'Atlantic Standard Time': 'America/Halifax', 'E. South America Standard Time': 'America/Sao_Paulo',
    'India Standard Time': 'Asia/Kolkata', 'China Standard Time': 'Asia/Shanghai', 'Singapore Standard Time': 'Asia/Singapore', 'Tokyo Standard Time': 'Asia/Tokyo', 'Korea Standard Time': 'Asia/Seoul', 'Arabian Standard Time': 'Asia/Dubai', 'Israel Standard Time': 'Asia/Jerusalem', 'South Africa Standard Time': 'Africa/Johannesburg',
    'AUS Eastern Standard Time': 'Australia/Sydney', 'New Zealand Standard Time': 'Pacific/Auckland', UTC: 'UTC',
  };
  const icsZone = id => {
    if (!id) return '';
    const name = id.replace(/^"|"$/g, '');
    return WINDOWS_ZONES[name] || findZone(name) || ''; // unknown: treat as local time
  };

  const unescapeText = s => s.replace(/\\([nN,;\\])/g, (_, c) => (c === 'n' || c === 'N' ? ' ' : c)).trim();

  // "20261224" / "20261224T090000" / "...Z" → { w: wall clock, tz, day: all-day }
  function icsDate(value, params) {
    const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/.exec(value.trim());
    if (!m) return null;
    const day = m[4] === undefined;
    const w = { y: +m[1], mo: +m[2], d: +m[3], h: +(m[4] || 0), mi: +(m[5] || 0), s: +(m[6] || 0) };
    return { w, day, tz: day ? '' : m[7] ? 'UTC' : icsZone(params.TZID) };
  }
  const icsMs = t => wallToUtc(t.w, t.tz);

  function icsDuration(v) {
    const m = /^([+-])?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(v.trim());
    if (!m) return 0;
    const ms = ((+(m[2] || 0) * 7 + +(m[3] || 0)) * 86400 + +(m[4] || 0) * 3600 + +(m[5] || 0) * 60 + +(m[6] || 0)) * 1000;
    return m[1] === '-' ? 0 : ms;
  }

  function parseIcs(text) {
    if (!/BEGIN:VCALENDAR/i.test(text)) throw new Error('not a calendar');
    const events = [];
    let ev = null, nested = 0;
    for (const line of text.replace(/\r?\n[ \t]/g, '').split(/\r?\n/)) {
      const m = /^([A-Za-z0-9-]+)((?:;[^=;:]+=(?:"[^"]*"|[^;:]*))*):(.*)$/.exec(line);
      if (!m) continue;
      const name = m[1].toUpperCase(), value = m[3];
      if (name === 'BEGIN') {
        if (value.toUpperCase() === 'VEVENT') { ev = { ex: [] }; nested = 0; } else if (ev) nested++;
        continue;
      }
      if (name === 'END') {
        if (value.toUpperCase() === 'VEVENT') { if (ev && ev.start) events.push(ev); ev = null; } else if (ev) nested--;
        continue;
      }
      if (!ev || nested) continue; // alarms inside an event have fields of their own
      const params = {};
      for (const p of m[2].match(/;[^=;:]+=(?:"[^"]*"|[^;:]*)/g) || []) {
        const i = p.indexOf('=');
        params[p.slice(1, i).toUpperCase()] = p.slice(i + 1);
      }
      if (name === 'SUMMARY') ev.title = unescapeText(value);
      else if (name === 'LOCATION') ev.place = unescapeText(value);
      else if (name === 'UID') ev.uid = value;
      else if (name === 'STATUS') ev.cancelled = value.toUpperCase() === 'CANCELLED';
      else if (name === 'DTSTART') ev.start = icsDate(value, params);
      else if (name === 'DTEND') ev.end = icsDate(value, params);
      else if (name === 'DURATION') ev.dur = icsDuration(value);
      else if (name === 'RECURRENCE-ID') ev.recId = icsDate(value, params);
      else if (name === 'EXDATE') ev.ex.push(...value.split(',').map(v => icsDate(v, params)).filter(Boolean));
      else if (name === 'RRULE') ev.rule = Object.fromEntries(value.split(';').map(p => p.split('=')).filter(p => p.length === 2).map(([k, v]) => [k.toUpperCase(), v.toUpperCase()]));
    }
    return events;
  }

  const DOW = { SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 };
  const DAY = 864e5;

  // Day numbers (UTC midnights) a rule lands on, in order, from the start day.
  // Wall-clock days only; times and zones are applied by the caller.
  function* ruleDays(rule, startDay) {
    const every = Math.max(1, parseInt(rule.INTERVAL, 10) || 1);
    const nums = k => (rule[k] ? rule[k].split(',').map(Number).filter(n => n) : null);
    const byDay = rule.BYDAY ? rule.BYDAY.split(',').map(x => /^([+-]?\d+)?(SU|MO|TU|WE|TH|FR|SA)$/.exec(x)).filter(Boolean).map(m => ({ n: +(m[1] || 0), d: DOW[m[2]] })) : null;
    const byMonth = nums('BYMONTH'), byMonthDay = nums('BYMONTHDAY'), setPos = nums('BYSETPOS');
    const s = new Date(startDay);
    const Y = s.getUTCFullYear(), M = s.getUTCMonth(), D = s.getUTCDate();
    const okMonth = t => !byMonth || byMonth.includes(new Date(t).getUTCMonth() + 1);

    // matching days within one month
    const inMonth = (y, mo) => {
      const len = new Date(Date.UTC(y, mo + 1, 0)).getUTCDate();
      const at = d => Date.UTC(y, mo, d);
      let days = [];
      if (byMonthDay) {
        days = byMonthDay.map(n => (n > 0 ? n : len + 1 + n)).filter(d => d >= 1 && d <= len);
        if (byDay) days = days.filter(d => byDay.some(b => b.d === new Date(at(d)).getUTCDay()));
      } else if (byDay) {
        for (const b of byDay) {
          const all = [];
          for (let d = 1; d <= len; d++) if (new Date(at(d)).getUTCDay() === b.d) all.push(d);
          if (!b.n) days.push(...all);
          else { const hit = b.n > 0 ? all[b.n - 1] : all[all.length + b.n]; if (hit) days.push(hit); }
        }
      } else if (D <= len) days = [D];
      days = [...new Set(days)].sort((a, b) => a - b);
      if (setPos) days = setPos.map(p => (p > 0 ? days[p - 1] : days[days.length + p])).filter(Boolean).sort((a, b) => a - b);
      return days.map(at);
    };

    for (let i = 0; i < 20000; i++) {
      let days;
      if (rule.FREQ === 'DAILY') {
        const t = startDay + i * every * DAY;
        days = okMonth(t) && (!byDay || byDay.some(b => b.d === new Date(t).getUTCDay())) ? [t] : [];
      } else if (rule.FREQ === 'WEEKLY') {
        const wkst = DOW[rule.WKST] ?? 1;
        const week = startDay - ((s.getUTCDay() - wkst + 7) % 7) * DAY + i * every * 7 * DAY;
        days = (byDay ? byDay.map(b => b.d) : [s.getUTCDay()]).map(d => week + ((d - wkst + 7) % 7) * DAY).sort((a, b) => a - b).filter(okMonth);
      } else if (rule.FREQ === 'MONTHLY') {
        const mo = M + i * every;
        const t = Date.UTC(Y, mo, 1);
        days = okMonth(t) ? inMonth(new Date(t).getUTCFullYear(), new Date(t).getUTCMonth()) : [];
      } else if (rule.FREQ === 'YEARLY') {
        days = (byMonth || [M + 1]).slice().sort((a, b) => a - b).flatMap(mo => inMonth(Y + i * every, mo - 1));
      } else return;
      for (const t of days) if (t >= startDay) yield t;
    }
  }

  // Everything happening between two instants, soonest first:
  // [{ title, place, start, end, allDay }] with start / end in ms
  function expandEvents(events, from, to) {
    const out = [];
    const idOf = t => (t.day ? asUtc(t.w) + 'd' : String(icsMs(t)));
    // single occurrences that were moved or edited replace the one from the rule
    const moved = new Map();
    for (const e of events) {
      if (!e.recId || !e.uid) continue;
      if (!moved.has(e.uid)) moved.set(e.uid, new Set());
      moved.get(e.uid).add(idOf(e.recId));
    }
    for (const e of events) {
      const t0 = e.start;
      const day0 = Date.UTC(t0.w.y, t0.w.mo - 1, t0.w.d);
      // all-day lengths are counted in calendar days, so DST can't shift them
      const spanDays = t0.day ? Math.max(1, e.end ? Math.round((asUtc(e.end.w) - day0) / DAY) : Math.round((e.dur || DAY) / DAY)) : 0;
      const length = t0.day ? spanDays * DAY : Math.max(0, e.end ? icsMs(e.end) - icsMs(t0) : e.dur || 0);
      const push = dayMs => {
        const d = new Date(dayMs);
        const at = { ...t0, w: { ...t0.w, y: d.getUTCFullYear(), mo: d.getUTCMonth() + 1, d: d.getUTCDate() } };
        const start = icsMs(at);
        let end = start + length;
        if (t0.day) {
          const x = new Date(dayMs + spanDays * DAY);
          end = wallToUtc({ y: x.getUTCFullYear(), mo: x.getUTCMonth() + 1, d: x.getUTCDate() }, '');
        }
        if (start >= to || (end <= from && !(start === end && start >= from))) return;
        if (!e.recId) {
          const id = idOf(at);
          if (e.ex.some(x => idOf(x) === id || (x.day && asUtc(x.w) === dayMs)) || (e.uid && moved.get(e.uid)?.has(id))) return;
        }
        if (!e.cancelled) out.push({ title: e.title || 'Busy', place: e.place || '', start, end, allDay: t0.day });
      };
      if (!e.rule || e.recId) { push(day0); continue; }
      const count = parseInt(e.rule.COUNT, 10) || Infinity;
      const untilT = e.rule.UNTIL ? icsDate(e.rule.UNTIL, {}) : null;
      const until = !untilT ? Infinity : untilT.day ? asUtc(untilT.w) + DAY - 1 : null;
      let n = 0, any = false;
      for (const dayMs of ruleDays(e.rule, day0)) {
        any = true;
        if (++n > count || dayMs > to + DAY) break;
        if (until !== null) { if (dayMs > until) break; }
        else {
          // cheap day check first, the exact instant only near the limit
          const lim = asUtc(untilT.w);
          if (dayMs > lim + 2 * DAY) break;
          if (dayMs > lim - 2 * DAY) {
            const d = new Date(dayMs);
            const at = { ...t0, w: { ...t0.w, y: d.getUTCFullYear(), mo: d.getUTCMonth() + 1, d: d.getUTCDate() } };
            if (icsMs(at) > wallToUtc(untilT.w, untilT.tz === 'UTC' ? 'UTC' : t0.tz)) break;
          }
        }
        if (dayMs + length + 2 * DAY < from) continue;
        push(dayMs);
      }
      if (!any) push(day0); // a rule this reader doesn't know: at least the first one
    }
    return out.sort((a, b) => a.start - b.start || (b.allDay - a.allDay) || a.title.localeCompare(b.title));
  }

  /* ---------- site search ---------- */

  // the site a half-typed query points at: "yt", "yout" and "youtube.c" are all
  // YouTube. sites: [{ key, name, url, alias? }], first match wins; a key beats
  // a name, a name beats an address.
  function matchSite(q, sites) {
    const low = q.trim().toLowerCase();
    if (low.length < 2) return null;
    const host = low.replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/$/, '');
    const hostOf = s => { try { return new URL(s.url).hostname.replace(/^www\./, ''); } catch (e) { return ''; } };
    return sites.find(s => s.key === low)
      || sites.find(s => [s.name, ...(s.alias || [])].some(n => n.toLowerCase().startsWith(low)))
      || (host.length > 1 && sites.find(s => hostOf(s).startsWith(host)))
      || null;
  }

  return {
    matchSite,
    wallParts, wallToUtc, findZone, cityOf, dayDiff, convertTime,
    convertUnits, currencyQuery, convertCurrency, parseIcs, expandEvents,
  };
})();

if (typeof module !== 'undefined') module.exports = HomeLib;
