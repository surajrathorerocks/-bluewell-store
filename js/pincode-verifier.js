/**
 * BLUEWELL VENTURES — INDIA POST PIN CODE ↔ CITY ↔ STATE VERIFIER
 * Uses the official public India Post API (https://api.postalpincode.in/pincode/{PIN})
 * with a built-in Government of India postal circle offline fallback covering all
 * 28 States and 8 Union Territories. Zero backend server required.
 */
(function (global) {
  'use strict';

  const PIN_REGEX = /^[1-9]\d{5}$/;
  const API_BASE = 'https://api.postalpincode.in/pincode/';
  const CACHE_MAX = 50;
  const FETCH_TIMEOUT_MS = 5000;
  const cache = new Map();

  // Official India Post 2-digit prefix → allowed State(s) / UT(s)
  const PREFIX_STATES = {
    '11': ['delhi'],
    '12': ['haryana'],
    '13': ['haryana'],
    '14': ['punjab', 'chandigarh'],
    '15': ['punjab'],
    '16': ['chandigarh', 'punjab'],
    '17': ['himachal pradesh'],
    '18': ['jammu and kashmir', 'ladakh'],
    '19': ['jammu and kashmir', 'ladakh'],
    '20': ['uttar pradesh'],
    '21': ['uttar pradesh'],
    '22': ['uttar pradesh'],
    '23': ['uttar pradesh'],
    '24': ['uttar pradesh', 'uttarakhand'],
    '25': ['uttar pradesh'],
    '26': ['uttar pradesh', 'uttarakhand'],
    '27': ['uttar pradesh'],
    '28': ['uttar pradesh'],
    '30': ['rajasthan'],
    '31': ['rajasthan'],
    '32': ['rajasthan'],
    '33': ['rajasthan'],
    '34': ['rajasthan'],
    '36': ['gujarat'],
    '37': ['gujarat'],
    '38': ['gujarat'],
    '39': ['gujarat', 'dadra and nagar haveli and daman and diu'],
    '40': ['maharashtra', 'goa'],
    '41': ['maharashtra'],
    '42': ['maharashtra'],
    '43': ['maharashtra'],
    '44': ['maharashtra'],
    '45': ['madhya pradesh'],
    '46': ['madhya pradesh'],
    '47': ['madhya pradesh'],
    '48': ['madhya pradesh'],
    '49': ['chhattisgarh'],
    '50': ['telangana'],
    '51': ['andhra pradesh'],
    '52': ['andhra pradesh'],
    '53': ['andhra pradesh'],
    '56': ['karnataka'],
    '57': ['karnataka'],
    '58': ['karnataka'],
    '59': ['karnataka'],
    '60': ['tamil nadu', 'puducherry'],
    '61': ['tamil nadu'],
    '62': ['tamil nadu'],
    '63': ['tamil nadu'],
    '64': ['tamil nadu'],
    '67': ['kerala', 'lakshadweep'],
    '68': ['kerala', 'lakshadweep'],
    '69': ['kerala'],
    '70': ['west bengal'],
    '71': ['west bengal'],
    '72': ['west bengal'],
    '73': ['west bengal', 'sikkim'],
    '74': ['west bengal', 'andaman and nicobar islands'],
    '75': ['odisha'],
    '76': ['odisha'],
    '77': ['odisha'],
    '78': ['assam'],
    '79': ['arunachal pradesh', 'assam', 'manipur', 'meghalaya', 'mizoram', 'nagaland', 'tripura'],
    '80': ['bihar'],
    '81': ['bihar', 'jharkhand'],
    '82': ['jharkhand', 'bihar'],
    '83': ['jharkhand'],
    '84': ['bihar'],
    '85': ['bihar']
  };

  // Common official/legacy Indian city & state aliases (normalized lowercase)
  const CITY_ALIASES = {
    'bangalore': 'bengaluru',
    'bengaluru': 'bengaluru',
    'bombay': 'mumbai',
    'mumbai': 'mumbai',
    'calcutta': 'kolkata',
    'kolkata': 'kolkata',
    'madras': 'chennai',
    'chennai': 'chennai',
    'gurgaon': 'gurugram',
    'gurugram': 'gurugram',
    'allahabad': 'prayagraj',
    'prayagraj': 'prayagraj',
    'trivandrum': 'thiruvananthapuram',
    'cochin': 'kochi',
    'poona': 'pune',
    'baroda': 'vadodara',
    'benaras': 'varanasi',
    'banaras': 'varanasi',
    'vizag': 'visakhapatnam',
    'mysore': 'mysuru',
    'mangalore': 'mangaluru',
    'noida': 'gautam buddha nagar',
    'greater noida': 'gautam buddha nagar',
    'new delhi': 'delhi',
    'pondicherry': 'puducherry',
    'belgaum': 'belagavi',
    'shimoga': 'shivamogga',
    'hubli': 'dharwad'
  };

  const STATE_ALIASES = {
    'nct of delhi': 'delhi',
    'new delhi': 'delhi',
    'orissa': 'odisha',
    'pondicherry': 'puducherry',
    'uttaranchal': 'uttarakhand',
    'jammu & kashmir': 'jammu and kashmir',
    'j&k': 'jammu and kashmir',
    'jk': 'jammu and kashmir',
    'daman and diu': 'dadra and nagar haveli and daman and diu',
    'dadra and nagar haveli': 'dadra and nagar haveli and daman and diu',
    'dnhdd': 'dadra and nagar haveli and daman and diu',
    'andaman & nicobar': 'andaman and nicobar islands',
    'andaman and nicobar': 'andaman and nicobar islands',
    'up': 'uttar pradesh',
    'mp': 'madhya pradesh',
    'hp': 'himachal pradesh',
    'ap': 'andhra pradesh',
    'ts': 'telangana',
    'tg': 'telangana',
    'tn': 'tamil nadu',
    'wb': 'west bengal',
    'mh': 'maharashtra',
    'ka': 'karnataka',
    'hr': 'haryana',
    'dl': 'delhi',
    'rj': 'rajasthan',
    'gj': 'gujarat',
    'pb': 'punjab',
    'kl': 'kerala',
    'br': 'bihar',
    'jh': 'jharkhand',
    'cg': 'chhattisgarh',
    'uk': 'uttarakhand',
    'ga': 'goa',
    'as': 'assam',
    'od': 'odisha'
  };

  function normText(v) {
    return String(v || '')
      .toLowerCase()
      .replace(/&/g, ' and ')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  }

  function normCity(v) {
    const n = normText(v);
    return CITY_ALIASES[n] || n;
  }

  function normState(v) {
    const n = normText(v);
    return STATE_ALIASES[n] || n;
  }

  function cleanPin(raw) {
    return String(raw || '').replace(/\D/g, '');
  }

  function isValidPinFormat(raw) {
    return PIN_REGEX.test(cleanPin(raw));
  }

  function getPrefixStates(pin) {
    const p = cleanPin(pin);
    if (!PIN_REGEX.test(p)) return null;
    const prefix = p.slice(0, 2);
    return PREFIX_STATES[prefix] || null;
  }

  function titleCase(s) {
    return String(s || '').replace(/\b\w/g, (c) => c.toUpperCase());
  }

  async function lookupPinRecords(pin) {
    const clean = cleanPin(pin);
    if (!PIN_REGEX.test(clean)) {
      return { status: 'INVALID_FORMAT', message: 'Enter a valid 6-digit Indian PIN code (cannot start with 0).' };
    }
    if (cache.has(clean)) return cache.get(clean);

    const allowedStates = getPrefixStates(clean);
    if (!allowedStates) {
      const notAssigned = { status: 'NOT_FOUND', message: `PIN code ${clean} is not an assigned India Post prefix.` };
      setCache(clean, notAssigned);
      return notAssigned;
    }

    if (typeof fetch !== 'function') {
      return { status: 'OFFLINE', allowedStates };
    }

    let timer = null;
    try {
      const opts = {};
      if (typeof AbortController === 'function') {
        const ctrl = new AbortController();
        timer = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
        opts.signal = ctrl.signal;
      }
      const res = await fetch(`${API_BASE}${encodeURIComponent(clean)}`, opts);
      if (!res || !res.ok) return { status: 'OFFLINE', allowedStates };
      const data = await res.json();
      if (!Array.isArray(data) || !data[0]) return { status: 'OFFLINE', allowedStates };
      const entry = data[0];
      if (entry.Status !== 'Success' || !Array.isArray(entry.PostOffice) || !entry.PostOffice.length) {
        const nf = { status: 'NOT_FOUND', message: `PIN code ${clean} does not exist in India Post records.` };
        setCache(clean, nf);
        return nf;
      }
      const first = entry.PostOffice[0];
      const cityCandidates = new Set();
      entry.PostOffice.forEach((po) => {
        if (!po || typeof po !== 'object') return;
        [po.District, po.Block, po.Division, po.Region, po.Name].forEach((field) => {
          const nc = normCity(field);
          if (nc && nc !== 'na') cityCandidates.add(nc);
        });
      });
      const result = {
        status: 'FOUND',
        pin: clean,
        officialDistrict: String(first.District || '').trim(),
        officialState: String(first.State || '').trim(),
        cityCandidates: Array.from(cityCandidates),
        allowedStates: allowedStates
      };
      setCache(clean, result);
      return result;
    } catch (_err) {
      return { status: 'OFFLINE', allowedStates };
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  function setCache(key, val) {
    if (cache.size >= CACHE_MAX) {
      const oldest = cache.keys().next().value;
      cache.delete(oldest);
    }
    cache.set(key, val);
  }

  function matchesCity(inputCity, record) {
    const nc = normCity(inputCity);
    if (!nc) return false;
    return record.cityCandidates.some((cand) =>
      cand === nc ||
      (nc.length >= 4 && cand.includes(nc)) ||
      (cand.length >= 4 && nc.includes(cand))
    );
  }

  function matchesState(inputState, officialState) {
    const ns = normState(inputState);
    const os = normState(officialState);
    if (!ns) return true; // optional field when blank
    return ns === os;
  }

  /**
   * Verifies PIN code against entered City & State.
   * Returns: { ok, code, message, suggestion?: { city, state, pin } }
   */
  async function verifyPinWithCityState(rawPin, rawCity, rawState) {
    const pin = cleanPin(rawPin);
    const city = String(rawCity || '').trim();
    const state = String(rawState || '').trim();

    if (!PIN_REGEX.test(pin)) {
      return {
        ok: false,
        code: 'INVALID_FORMAT',
        message: 'Enter a valid 6-digit Indian PIN code (cannot start with 0).'
      };
    }

    const rec = await lookupPinRecords(pin);

    if (rec.status === 'INVALID_FORMAT' || rec.status === 'NOT_FOUND') {
      return { ok: false, code: rec.status, message: rec.message };
    }

    if (rec.status === 'OFFLINE') {
      const allowed = rec.allowedStates || [];
      if (state) {
        const ns = normState(state);
        if (!allowed.includes(ns)) {
          return {
            ok: false,
            code: 'OFFLINE_STATE_MISMATCH',
            message: `PIN ${pin} belongs to ${allowed.map(titleCase).join(' / ')}, not "${state}". Please double-check your PIN or State.`
          };
        }
      }
      return {
        ok: true,
        code: 'OFFLINE_FALLBACK',
        message: `Offline check passed — PIN ${pin} matches ${allowed.map(titleCase).join(' / ')} postal circle.`
      };
    }

    // Live India Post record found!
    const stateOk = matchesState(state, rec.officialState);
    const cityOk = city ? matchesCity(city, rec) : true;
    const suggestion = {
      pin,
      city: rec.officialDistrict,
      state: rec.officialState
    };

    if (!stateOk && !cityOk) {
      return {
        ok: false,
        code: 'MISMATCH_BOTH',
        message: `PIN ${pin} belongs to ${rec.officialDistrict}, ${rec.officialState} — not "${city}, ${state}".`,
        suggestion
      };
    }
    if (!stateOk) {
      return {
        ok: false,
        code: 'MISMATCH_STATE',
        message: `PIN ${pin} belongs to ${rec.officialState}, not "${state}".`,
        suggestion
      };
    }
    if (!cityOk) {
      return {
        ok: false,
        code: 'MISMATCH_CITY',
        message: `PIN ${pin} belongs to ${rec.officialDistrict}, ${rec.officialState} — not "${city}".`,
        suggestion
      };
    }

    return {
      ok: true,
      code: 'MATCH',
      message: `✓ Verified India Post PIN ${pin} — ${rec.officialDistrict}, ${rec.officialState}`,
      suggestion
    };
  }

  function clearCache() {
    cache.clear();
  }

  global.BluewellPinVerifier = {
    isValidPinFormat,
    cleanPin,
    normCity,
    normState,
    getPrefixStates,
    verifyPinWithCityState,
    clearCache
  };
})(typeof window !== 'undefined' ? window : globalThis);
