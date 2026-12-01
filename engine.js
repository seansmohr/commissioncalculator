/*
 * Commission engine.
 *
 * Pure lookup + arithmetic, no DOM. Shared by the browser UI (app.js) and the
 * test suite (test/engine.test.js).
 */

(function (root, factory) {
  'use strict';
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = factory(require('./data/commission-data.js'));
  } else {
    root.CommissionEngine = factory(root.COMMISSION_DATA);
  }
}(typeof self !== 'undefined' ? self : this, function (DATA) {
  'use strict';

  var NOT_FOUND = 'Commission information not found for this selection.';

  function unique(list) {
    var seen = {};
    var out = [];
    list.forEach(function (item) {
      if (!seen[item]) {
        seen[item] = true;
        out.push(item);
      }
    });
    return out;
  }

  var MAPD = DATA.mapd;

  function isMapd(carrier) { return !!MAPD && carrier === MAPD.carrier; }

  /**
   * Every carrier we hold percentage-of-premium rules for. MAPD is deliberately
   * absent: it is not a carrier, and the UI reaches it with its own tab.
   */
  function getCarriers() {
    return unique(DATA.rules.map(function (r) { return r.carrier; })).sort();
  }

  /** The states MAPD can be written in, as [{code, name}]. */
  function getMapdStates() {
    return getStates(MAPD.carrier);
  }

  /** States this carrier has rules for, as [{code, name}], appointed states only. */
  function getStates(carrier) {
    var codes = [];
    if (isMapd(carrier)) {
      MAPD.stateGroups.forEach(function (g) { codes = codes.concat(g.states); });
      return unique(codes)
        .filter(function (code) { return !!DATA.appointedStates[code]; })
        .map(function (code) { return { code: code, name: DATA.appointedStates[code] }; })
        .sort(function (a, b) { return a.name.localeCompare(b.name); });
    }
    DATA.rules.forEach(function (r) {
      if (r.carrier === carrier) {
        codes = codes.concat(r.states);
      }
    });
    return unique(codes)
      .filter(function (code) { return !!DATA.appointedStates[code]; })
      .map(function (code) { return { code: code, name: DATA.appointedStates[code] }; })
      .sort(function (a, b) { return a.name.localeCompare(b.name); });
  }

  /** Products available for this carrier in this state. */
  function getProducts(carrier, state) {
    if (isMapd(carrier)) {
      return mapdStateGroup(state) ? [MAPD.product] : [];
    }
    return unique(
      DATA.rules
        .filter(function (r) {
          return r.carrier === carrier && r.states.indexOf(state) !== -1;
        })
        .map(function (r) { return r.product; })
    ).sort();
  }

  /**
   * Does this carrier + state + product need the applicant's ZIP code?
   *
   * True only where the matching rules are split by rating area. The product
   * matters: Mutual of Omaha area-rates its United World Medicare Supplement in
   * Florida but not its Hospital Indemnity Plan in the same state, so asking by
   * carrier and state alone would demand a ZIP that cannot change the answer.
   * With no product given the question is "could anything here need a ZIP",
   * which is what the form asks before a product is picked.
   */
  function needsZip(carrier, state, product) {
    if (!carrier || !state) { return false; }
    return DATA.rules.some(function (r) {
      return r.carrier === carrier &&
        r.states.indexOf(state) !== -1 &&
        (!product || r.product === product) &&
        r.area != null;
    });
  }

  /**
   * The rating area for a ZIP, or null when this carrier does not area-rate
   * this state. Two carriers divide Florida differently, so the carrier is part
   * of the lookup.
   */
  function areaForZip(carrier, state, zip) {
    if (!DATA.zipAreas) { return null; }
    return DATA.zipAreas.areaForZip(carrier, state, zip);
  }

  /**
   * True when this carrier + state + product pays a flat dollar amount rather
   * than a percentage of premium, so the premium input is not needed.
   */
  function isFlatAmountProduct(carrier, state, product) {
    return DATA.rules.some(function (r) {
      return r.carrier === carrier &&
        r.states.indexOf(state) !== -1 &&
        r.product === product &&
        r.flatAmount != null;
    });
  }

  function ageMatches(rule, age) {
    if (rule.minAge != null && age < rule.minAge) { return false; }
    if (rule.maxAge != null && age > rule.maxAge) { return false; }
    return true;
  }

  /**
   * Find the single commission rule for carrier + state + product + age.
   * Returns null when nothing matches - the calculator never estimates.
   */
  function findRule(carrier, state, product, age, area) {
    var matches = DATA.rules.filter(function (r) {
      return r.carrier === carrier &&
        r.states.indexOf(state) !== -1 &&
        r.product === product &&
        ageMatches(r, age) &&
        (r.area == null || r.area === area);
    });
    if (matches.length === 0) { return null; }

    // Prefer the most specific age band (narrowest range) if schedules overlap.
    matches.sort(function (a, b) { return bandWidth(a) - bandWidth(b); });
    return matches[0];
  }

  /** Number, or null when the input is blank / not a number. */
  function toNumber(value) {
    if (value == null) { return null; }
    if (typeof value === 'string' && value.trim() === '') { return null; }
    var n = Number(value);
    return isFinite(n) ? n : null;
  }

  function bandWidth(rule) {
    var lo = rule.minAge == null ? 0 : rule.minAge;
    var hi = rule.maxAge == null ? 120 : rule.maxAge;
    return hi - lo;
  }

  /**
   * Advance months for a carrier + product category, per the spreadsheet.
   *
   *   number  - the advance term in months (0 means no advance / as-earned)
   *   null    - carrier is known but its advance term is not on file
   *   undefined - carrier is not in the advance table at all
   */
  function getAdvanceMonths(carrier, category) {
    var entry = DATA.advances[carrier];
    if (!entry) { return undefined; }
    if (entry.byCategory && Object.prototype.hasOwnProperty.call(entry.byCategory, category)) {
      return entry.byCategory[category];
    }
    return entry.default;
  }

  function getAdvanceSource(carrier) {
    var entry = DATA.advances[carrier];
    return entry ? entry.source : null;
  }

  /** The MAPD state group a state belongs to, or null if it is not licensed. */
  function mapdStateGroup(state) {
    if (!MAPD || !state) { return null; }
    var hit = null;
    MAPD.stateGroups.forEach(function (g) {
      if (g.states.indexOf(state) !== -1) { hit = g.name; }
    });
    return hit;
  }

  /** Commission type ('initial' | 'renewal') for a current-coverage value. */
  function mapdCommissionType(currentCoverage) {
    if (!MAPD) { return null; }
    var hit = null;
    MAPD.currentCoverage.forEach(function (c) {
      if (c.value === currentCoverage) { hit = c.commissionType; }
    });
    return hit;
  }

  /**
   * Parse an effective date into {year, month}. Accepts an ISO yyyy-mm-dd date,
   * which is what <input type="date"> produces, and avoids Date parsing so a
   * timezone can never shift the month.
   */
  function parseEffectiveDate(value) {
    if (typeof value !== 'string') { return null; }
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
    if (!m) { return null; }
    var year = Number(m[1]);
    var month = Number(m[2]);
    var day = Number(m[3]);
    if (month < 1 || month > 12 || day < 1 || day > 31) { return null; }
    return { year: year, month: month, day: day };
  }

  function round2(n) { return Math.round(n * 100) / 100; }

  /**
   * Calculate an MAPD enrollment commission.
   *
   * MAPD pays a flat CMS-capped amount rather than a percentage of premium, so
   * this takes no age or premium. Renewal (like-plan) switches are prorated over
   * the months the member will be active on the new plan in the effective year.
   */
  function calculateMapd(input) {
    var state = input.state;
    var enrollmentType = input.enrollmentType;
    var currentCoverage = input.currentCoverage;

    var group = mapdStateGroup(state);
    if (!group) { return { found: false, message: NOT_FOUND }; }

    if (MAPD.enrollmentTypes.indexOf(enrollmentType) === -1) {
      return { found: false, message: 'Select an enrollment type.' };
    }

    var commissionType = mapdCommissionType(currentCoverage);
    if (!commissionType) {
      return { found: false, message: 'Select the member\u2019s current coverage.' };
    }

    var eff = parseEffectiveDate(input.effectiveDate);
    if (!eff) { return { found: false, message: 'Enter a valid effective date.' }; }

    var yearRates = MAPD.rates[eff.year];
    if (!yearRates) {
      return {
        found: false,
        message: 'No MAPD commission schedule on file for ' + eff.year + '.'
      };
    }
    var annualRate = yearRates[group][commissionType];

    var result = {
      found: true,
      kind: 'mapd',
      carrier: MAPD.carrier,
      product: MAPD.product,
      state: state,
      stateName: DATA.appointedStates[state] || state,
      stateGroup: group,
      enrollmentType: enrollmentType,
      currentCoverage: currentCoverage,
      effectiveDate: input.effectiveDate,
      effectiveYear: eff.year,
      effectiveMonth: eff.month,
      commissionType: commissionType,
      commissionTypeLabel: commissionType === 'initial' ? 'Initial / FYC' : 'Renewal / Like-Plan',
      annualRate: annualRate,
      note: MAPD.note
    };

    if (commissionType === 'renewal') {
      // Paid for the months the member is active on the new plan this year.
      result.monthsActive = 13 - eff.month;
      result.expectedCommission = round2(annualRate / 12 * result.monthsActive);
      result.prorated = result.monthsActive < 12;
    } else {
      result.monthsActive = null;
      result.expectedCommission = round2(annualRate);
      result.prorated = false;
    }

    return result;
  }

  /**
   * Calculate the expected commission for a sale.
   *
   * @returns {{found: boolean, message?: string, ...}}
   */
  function calculate(input) {
    if (isMapd(input && input.carrier)) { return calculateMapd(input); }
    var carrier = input.carrier;
    var state = input.state;
    var product = input.product;
    var age = toNumber(input.age);
    var monthlyPremium = toNumber(input.monthlyPremium);

    if (!carrier || !state || !product) {
      return { found: false, message: NOT_FOUND };
    }
    if (age == null || age < 0 || age > 120) {
      return { found: false, message: 'Enter a valid client age.' };
    }

    // Area-rated carriers need the applicant's ZIP before anything can be
    // looked up. Say which input is missing rather than reporting "not found".
    var area = null;
    if (needsZip(carrier, state, product)) {
      var zip = input.zip == null ? '' : String(input.zip).trim();
      if (!/^[0-9]{5}$/.test(zip)) {
        return { found: false, message: 'Enter the applicant\u2019s 5-digit ZIP code.' };
      }
      area = areaForZip(carrier, state, zip);
      if (area == null) {
        return {
          found: false,
          message: 'ZIP ' + zip + ' is not in the ' + (DATA.appointedStates[state] || state) +
            ' area chart for this carrier.'
        };
      }
    }

    var flat = isFlatAmountProduct(carrier, state, product);
    if (!flat && (monthlyPremium == null || monthlyPremium <= 0)) {
      return { found: false, message: 'Enter a valid monthly premium.' };
    }

    var rule = findRule(carrier, state, product, age, area);
    if (!rule) {
      return { found: false, message: NOT_FOUND };
    }

    // A rule may override the carrier's advance term - some schedules withhold
    // the advance for particular ages even though the carrier advances normally.
    var advanceMonths = Object.prototype.hasOwnProperty.call(rule, 'advanceMonths')
      ? rule.advanceMonths
      : getAdvanceMonths(carrier, rule.category);
    if (advanceMonths === undefined) {
      return { found: false, message: NOT_FOUND };
    }

    // A flat-amount rule pays a fixed dollar figure for policy year 1 and takes
    // no premium at all; a rate rule is a percentage of annualized premium.
    var totalFirstYearCommission = rule.flatAmount != null
      ? rule.flatAmount
      : monthlyPremium * 12 * rule.rate;

    var result = {
      found: true,
      carrier: carrier,
      state: state,
      stateName: DATA.appointedStates[state] || state,
      product: product,
      category: rule.category,
      age: age,
      totalFirstYearCommission: totalFirstYearCommission,
      advanceMonths: advanceMonths,
      note: rule.note || null,
      verify: !!rule.verify,
      advanceSource: getAdvanceSource(carrier)
    };

    if (rule.flatAmount != null) {
      result.pricing = 'flat';
      result.flatAmount = rule.flatAmount;
      if (area != null) {
        result.area = area;
        result.zip = String(input.zip).trim();
      }
    } else {
      result.pricing = 'rate';
      result.monthlyPremium = monthlyPremium;
      result.rate = rule.rate;
      result.annualizedPremium = monthlyPremium * 12;
    }

    if (rule.noAdvanceTerm) {
      // No advance arrangement on file for this carrier, and none claimed. The
      // first-year commission is the whole answer, so the card shows just that.
      result.paymentMethod = 'none';
    } else if (advanceMonths === null) {
      // Rate is known, advance term is not. Report the commission and say so
      // rather than inventing an upfront figure.
      result.paymentMethod = 'advance-unknown';
    } else if (advanceMonths > 0) {
      // The advance is that many months' worth of the first-year commission.
      result.paymentMethod = 'advance';
      result.upfrontCommission = round2(totalFirstYearCommission / 12 * advanceMonths);
      result.remainingAsEarned = round2(totalFirstYearCommission - result.upfrontCommission);
      result.remainingMonths = 12 - advanceMonths;
    } else if (rule.paidAnnually) {
      // Paid once for the year. Dividing it by twelve would invent a monthly
      // figure the schedule does not pay.
      result.paymentMethod = 'annual';
    } else {
      result.paymentMethod = 'as-earned';
      result.monthlyCommission = round2(totalFirstYearCommission / 12);
    }

    return result;
  }

  return {
    NOT_FOUND: NOT_FOUND,
    data: DATA,
    getCarriers: getCarriers,
    getStates: getStates,
    getProducts: getProducts,
    findRule: findRule,
    needsZip: needsZip,
    areaForZip: areaForZip,
    isFlatAmountProduct: isFlatAmountProduct,
    getAdvanceMonths: getAdvanceMonths,
    calculate: calculate,
    MAPD_CARRIER: MAPD ? MAPD.carrier : null,
    getMapdStates: getMapdStates,
    isMapd: isMapd,
    mapdStateGroup: mapdStateGroup,
    mapdCommissionType: mapdCommissionType,
    calculateMapd: calculateMapd
  };
}));
