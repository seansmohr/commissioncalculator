/*
 * Commission lookup data for the Mohr Insurance Services commission calculator.
 *
 * SOURCE OF TRUTH
 * ---------------
 *   - "Carrier Advances_Commission schedules.xlsx"  -> carriers, advance arrangements, appointed states
 *   - The carrier commission schedules linked from that spreadsheet -> commission percentages
 *
 * Every rate below is transcribed from our own contracted schedules at our own
 * contract level (Aetna GA level 12, Healthspring/Loyal GA-60, Physicians Mutual
 * General Agent street, ManhattanLife MGA Level 5, Aflac/Tier One GA 8, American
 * Benefit Life GA 10, Liberty Bankers GA10 / Level 10, Medico MGA Level 4,
 * Bankers Fidelity General Agent, United American Level 01). No street-level or publicly published rates
 * are used anywhere in this file.
 *
 * Rates are FIRST-YEAR (policy year 1) rates, which is what the calculator needs.
 * Renewal-year rates are intentionally not modeled in Version 1.
 *
 * See data/SOURCES.md for provenance notes and known gaps.
 */

(function (root) {
  'use strict';

  // Two carriers area-rate by the applicant's ZIP; the charts live in their own
  // file because of their size.
  var ZIP = typeof module !== 'undefined' && module.exports
    ? require('./zip-areas.js')
    : root.ZIP_AREAS;

  // ---------------------------------------------------------------------------
  // Appointed states (spreadsheet, column F)
  // ---------------------------------------------------------------------------
  var APPOINTED_STATES = {
    AZ: 'Arizona',
    CA: 'California',
    FL: 'Florida',
    ID: 'Idaho',
    IL: 'Illinois',
    LA: 'Louisiana',
    NC: 'North Carolina',
    NJ: 'New Jersey',
    NV: 'Nevada',
    OH: 'Ohio',
    PA: 'Pennsylvania',
    TX: 'Texas',
    VA: 'Virginia'
  };

  // ---------------------------------------------------------------------------
  // Advance arrangements (spreadsheet, column B - authoritative)
  //
  // `default` applies to every product category unless the category is listed
  // explicitly. Categories: medicare_supplement | ancillary | life |
  // final_expense | long_term_care
  // ---------------------------------------------------------------------------
  var ADVANCES = {
    'Aetna Senior Supplemental': {
      default: 12,
      source: 'Spreadsheet: "12 month advance"'
    },
    'Mutual of Omaha': {
      default: 12,
      source: 'Spreadsheet: "12 month advance". Contract summary also notes a 9 month advance on the Accidental Death product only.'
    },
    'Healthspring': {
      default: 12,
      source: 'Spreadsheet: "12 month advance"'
    },
    'Physicians Mutual': {
      default: 9,
      source: 'Spreadsheet: "9 month advance"'
    },
    'Manhattan Life': {
      default: 6,
      source: 'Confirmed with the agency: 6 month advance on all products. This supersedes the spreadsheet, which recorded "No advance".'
    },
    'Aflac': {
      default: 12,
      source: 'Spreadsheet: "12 month advance"'
    },
    'American Benefit Life': {
      default: 12,
      source: 'Spreadsheet: "12 month advance"'
    },
    'GTL': {
      default: 9,
      source: 'Spreadsheet: "9 month advance"'
    },
    'Liberty Bankers': {
      default: 9,
      byCategory: { medicare_supplement: 0 },
      source: 'Spreadsheet: "9 month advance for ancillary ; No advance for Medicare supplement"'
    },
    'Medico': {
      default: 9,
      source: 'Spreadsheet: "9 month advance"'
    },
    'Bankers Fidelity': {
      default: 6,
      byCategory: { medicare_supplement: 9 },
      source: 'Spreadsheet: "9 month advance for Medicare Supplement ; 6 month advance for ancillary". The MGA commission schedule states no advance term of its own.'
    },
    'Humana': {
      default: 0,
      source: 'No advance. Medicare Supplement first-year commission is paid annually in one payment; subsequent years are paid monthly from the 13th month.'
    },
    'UNL': {
      default: 9,
      source: 'Confirmed with the agency: 9 month advance on all products. The rank workbook states no advance term of its own.'
    },
    'NCD': {
      default: 0,
      source: 'SGA compensation schedule, General Rules: "Commissions are paid out as earned."'
    },
    'Everest': {
      default: null,
      source: 'Not on file. The MGA2 schedules refer to "chargebacks on unearned advanced premiums", so an advance exists, but neither schedule states its term.'
    },
    'Blue Shield of California': {
      default: null,
      source: null
    },
    'Anthem Blue Cross': {
      default: 9,
      source: 'California Medicare Supplement schedule: "Anthem Blue Cross (Company) will advance commissions for 9 months for new Medicare Supplement members in a lump sum payment based on the initial month\u2019s commission calculation." The pre-65 administrative fee is not advanced.'
    },
    'UnitedHealthcare': {
      default: 9,
      source: 'AARP Medicare Supplement schedule, condition (c): "A nine-month commission advance is paid on all AARP Med Supp Plan sales once the first month premium has been paid." No advance is paid on internal replacements.'
    },
    'United American': {
      default: 0,
      source: 'Confirmed with the agency: no advance, commission is paid as earned. The schedule itself states no advance terms.'
    },
    'Heartland': {
      default: 9,
      source: 'Confirmed with the agency: 9 month advance, GA1 level. The Medicare Supplement schedule adds: "Commissions are not advanced on policies for Under 65 or 81+ policyholders."'
    }
  };

  // ---------------------------------------------------------------------------
  // Commission rules
  //
  //   carrier   - carrier name (must match ADVANCES key)
  //   states    - array of appointed-state codes this rule covers
  //   category  - drives which advance applies
  //   product   - the label shown in the Product dropdown
  //   minAge    - inclusive lower bound of the age band (omit for no lower bound)
  //   maxAge    - inclusive upper bound of the age band (omit for no upper bound)
  //   rate      - first-year commission rate as a decimal
  //   note      - optional rule/exception text shown on the results card
  //   verify    - optional: rate transcribed from a multi-column PDF table whose
  //               column-to-state mapping should be spot-checked before relying on it
  // ---------------------------------------------------------------------------

  // Shorthand state groups used repeatedly below.
  var ALL = ['AZ', 'CA', 'FL', 'ID', 'IL', 'LA', 'NC', 'NJ', 'NV', 'OH', 'PA', 'TX', 'VA'];

  var RULES = [];

  function add(rules) {
    RULES = RULES.concat(rules);
  }

  function round2(n) { return Math.round(n * 100) / 100; }

  // ===========================================================================
  // AETNA SENIOR SUPPLEMENTAL  (GA level 12) - 12 month advance
  // ===========================================================================
  add([
    // --- Medicare Supplement -------------------------------------------------
    {
      carrier: 'Aetna Senior Supplemental', states: ['CA'], category: 'medicare_supplement',
      product: 'Medicare Supplement - All marketed plans (incl. Plan N)',
      minAge: 65, rate: 0.25
    },
    {
      carrier: 'Aetna Senior Supplemental', states: ['CA'], category: 'medicare_supplement',
      product: 'Medicare Supplement - All marketed plans (incl. Plan N)',
      maxAge: 64, rate: 0.015, note: 'Under age 65 rate.'
    },

    {
      carrier: 'Aetna Senior Supplemental', states: ['AZ', 'LA', 'NC', 'NJ', 'NV', 'VA'], category: 'medicare_supplement',
      product: 'Medicare Supplement - All plans except Plan N',
      minAge: 65, rate: 0.25
    },
    {
      carrier: 'Aetna Senior Supplemental', states: ['LA', 'NC', 'NJ', 'NV', 'VA'], category: 'medicare_supplement',
      product: 'Medicare Supplement - All plans except Plan N',
      maxAge: 64, rate: 0.015, note: 'Under age 65 rate.'
    },
    {
      carrier: 'Aetna Senior Supplemental', states: ['AZ', 'LA', 'NC', 'NJ', 'NV', 'VA'], category: 'medicare_supplement',
      product: 'Medicare Supplement - Plan N',
      minAge: 65, rate: 0.30
    },
    {
      carrier: 'Aetna Senior Supplemental', states: ['LA', 'NV'], category: 'medicare_supplement',
      product: 'Medicare Supplement - Plan N',
      maxAge: 64, rate: 0.015,
      note: 'Under age 65 rate. Plan N is not available to Medicare beneficiaries under age 65 in AZ, NC, NJ or VA.'
    },

    {
      carrier: 'Aetna Senior Supplemental', states: ['FL'], category: 'medicare_supplement',
      product: 'Medicare Supplement - All marketed plans (incl. Plan N)',
      minAge: 65, rate: 0.24
    },
    {
      carrier: 'Aetna Senior Supplemental', states: ['FL'], category: 'medicare_supplement',
      product: 'Medicare Supplement - All marketed plans (incl. Plan N)',
      maxAge: 64, rate: 0.065, note: 'Under age 65 rate.'
    },

    {
      carrier: 'Aetna Senior Supplemental', states: ['ID'], category: 'medicare_supplement',
      product: 'Medicare Supplement - All plans except Plan N', rate: 0.25
    },
    {
      carrier: 'Aetna Senior Supplemental', states: ['ID'], category: 'medicare_supplement',
      product: 'Medicare Supplement - Plan N', rate: 0.30
    },

    {
      carrier: 'Aetna Senior Supplemental', states: ['IL'], category: 'medicare_supplement',
      product: 'Medicare Supplement - All plans except Plan N',
      maxAge: 64, rate: 0.125, note: 'Under age 65 rate.'
    },
    {
      carrier: 'Aetna Senior Supplemental', states: ['IL'], category: 'medicare_supplement',
      product: 'Medicare Supplement - All plans except Plan N',
      minAge: 65, maxAge: 79, rate: 0.25
    },
    {
      carrier: 'Aetna Senior Supplemental', states: ['IL'], category: 'medicare_supplement',
      product: 'Medicare Supplement - All plans except Plan N',
      minAge: 80, rate: 0.125, note: 'Illinois pays a reduced rate at ages 80+.'
    },
    {
      carrier: 'Aetna Senior Supplemental', states: ['IL'], category: 'medicare_supplement',
      product: 'Medicare Supplement - Plan N',
      maxAge: 64, rate: 0.15, note: 'Under age 65 rate.'
    },
    {
      carrier: 'Aetna Senior Supplemental', states: ['IL'], category: 'medicare_supplement',
      product: 'Medicare Supplement - Plan N',
      minAge: 65, maxAge: 79, rate: 0.30
    },
    {
      carrier: 'Aetna Senior Supplemental', states: ['IL'], category: 'medicare_supplement',
      product: 'Medicare Supplement - Plan N',
      minAge: 80, rate: 0.15, note: 'Illinois pays a reduced rate at ages 80+.'
    },

    {
      carrier: 'Aetna Senior Supplemental', states: ['OH'], category: 'medicare_supplement',
      product: 'Medicare Supplement - All plans except Plan N',
      minAge: 65, rate: 0.24,
      note: 'Plans are not available to Medicare beneficiaries under age 65 in OH.'
    },
    {
      carrier: 'Aetna Senior Supplemental', states: ['OH'], category: 'medicare_supplement',
      product: 'Medicare Supplement - Plan N',
      minAge: 65, rate: 0.29,
      note: 'Plans are not available to Medicare beneficiaries under age 65 in OH.'
    },

    {
      carrier: 'Aetna Senior Supplemental', states: ['PA'], category: 'medicare_supplement',
      product: 'Medicare Supplement - All plans except Plan N', minAge: 65, rate: 0.25
    },
    {
      carrier: 'Aetna Senior Supplemental', states: ['PA'], category: 'medicare_supplement',
      product: 'Medicare Supplement - All plans except Plan N', maxAge: 64, rate: 0.0325,
      note: 'Under age 65 rate.'
    },
    {
      carrier: 'Aetna Senior Supplemental', states: ['PA'], category: 'medicare_supplement',
      product: 'Medicare Supplement - Plan N', minAge: 65, rate: 0.30
    },
    {
      carrier: 'Aetna Senior Supplemental', states: ['PA'], category: 'medicare_supplement',
      product: 'Medicare Supplement - Plan N', maxAge: 64, rate: 0.0325,
      note: 'Under age 65 rate.'
    },

    {
      carrier: 'Aetna Senior Supplemental', states: ['TX'], category: 'medicare_supplement',
      product: 'Medicare Supplement - All plans except Plan N', minAge: 65, rate: 0.25
    },
    {
      carrier: 'Aetna Senior Supplemental', states: ['TX'], category: 'medicare_supplement',
      product: 'Medicare Supplement - All plans except Plan N', maxAge: 64, rate: 0.015,
      note: 'Under age 65 rate.'
    },
    {
      carrier: 'Aetna Senior Supplemental', states: ['TX'], category: 'medicare_supplement',
      product: 'Medicare Supplement - Plan N', minAge: 65, rate: 0.30,
      note: 'Plan N is not available to Medicare beneficiaries under age 65 in TX.'
    },

    // --- Complementary Health (ancillary) -----------------------------------
    {
      carrier: 'Aetna Senior Supplemental', states: ['CA'], category: 'ancillary',
      product: 'Cancer and Heart Attack or Stroke Plus',
      minAge: 18, maxAge: 64, rate: 1.00,
      note: 'In California issue ages are 18 to 64.'
    },
    {
      carrier: 'Aetna Senior Supplemental', states: ['ID', 'IL', 'LA', 'NC', 'NV', 'PA', 'TX', 'VA'], category: 'ancillary',
      product: 'Cancer and Heart Attack or Stroke Plus', minAge: 18, maxAge: 84, rate: 1.00
    },
    {
      carrier: 'Aetna Senior Supplemental', states: ['ID', 'IL', 'LA', 'NC', 'NV', 'PA', 'TX', 'VA'], category: 'ancillary',
      product: 'Cancer and Heart Attack or Stroke Plus', minAge: 85, maxAge: 89, rate: 0.80
    },
    {
      carrier: 'Aetna Senior Supplemental', states: ['AZ', 'FL', 'OH'], category: 'ancillary',
      product: 'Cancer and Heart Attack or Stroke Plus', minAge: 18, maxAge: 84, rate: 0.95
    },
    {
      carrier: 'Aetna Senior Supplemental', states: ['AZ', 'FL', 'OH'], category: 'ancillary',
      product: 'Cancer and Heart Attack or Stroke Plus', minAge: 85, maxAge: 89, rate: 0.75
    },
    {
      carrier: 'Aetna Senior Supplemental', states: ['NJ'], category: 'ancillary',
      product: 'Cancer and Heart Attack or Stroke Plus', minAge: 18, maxAge: 84, rate: 0.91
    },
    {
      carrier: 'Aetna Senior Supplemental', states: ['NJ'], category: 'ancillary',
      product: 'Cancer and Heart Attack or Stroke Plus', minAge: 85, maxAge: 89, rate: 0.60
    },

    {
      carrier: 'Aetna Senior Supplemental', states: ['AZ', 'CA', 'FL', 'ID', 'IL', 'LA', 'NV', 'OH', 'PA', 'TX'], category: 'ancillary',
      product: 'Dental, Vision and Hearing', minAge: 18, maxAge: 70, rate: 0.57
    },
    {
      carrier: 'Aetna Senior Supplemental', states: ['AZ', 'CA', 'FL', 'ID', 'IL', 'LA', 'NV', 'OH', 'PA', 'TX'], category: 'ancillary',
      product: 'Dental, Vision and Hearing', minAge: 71, maxAge: 89, rate: 0.52
    },
    {
      carrier: 'Aetna Senior Supplemental', states: ['NJ'], category: 'ancillary',
      product: 'Dental, Vision and Hearing', maxAge: 64, rate: 0.57
    },
    {
      carrier: 'Aetna Senior Supplemental', states: ['NJ'], category: 'ancillary',
      product: 'Dental, Vision and Hearing', minAge: 65, maxAge: 89, rate: 0.42
    },

    {
      carrier: 'Aetna Senior Supplemental', states: ['AZ', 'CA', 'FL', 'ID', 'IL', 'LA', 'NJ', 'OH', 'PA', 'TX'], category: 'ancillary',
      product: 'Dental, Vision and Hearing Plus', minAge: 18, maxAge: 70, rate: 0.57
    },
    {
      carrier: 'Aetna Senior Supplemental', states: ['AZ', 'CA', 'FL', 'ID', 'IL', 'LA', 'NJ', 'OH', 'PA', 'TX'], category: 'ancillary',
      product: 'Dental, Vision and Hearing Plus', minAge: 71, maxAge: 89, rate: 0.52
    },
    {
      carrier: 'Aetna Senior Supplemental', states: ['NV'], category: 'ancillary',
      product: 'Dental, Vision and Hearing Plus', minAge: 18, maxAge: 70, rate: 0.22
    },
    {
      carrier: 'Aetna Senior Supplemental', states: ['NV'], category: 'ancillary',
      product: 'Dental, Vision and Hearing Plus', minAge: 71, maxAge: 89, rate: 0.17
    },

    // --- Final Expense -------------------------------------------------------
    {
      carrier: 'Aetna Senior Supplemental', states: ALL, category: 'final_expense',
      product: 'ACC Final Expense - Level Benefit (Standard / Preferred / Super Preferred)',
      minAge: 40, maxAge: 89, rate: 1.37,
      note: 'No commission on policy fee or policy conversions. An additional 18% Super Preferred rate may apply if the client also places a qualifying underwritten Aetna Medicare Supplement policy within 6 months.'
    },
    {
      carrier: 'Aetna Senior Supplemental', states: ALL, category: 'final_expense',
      product: 'ACC Final Expense - Modified Benefit (Standard)',
      minAge: 40, maxAge: 75, rate: 1.27,
      note: 'No commission on policy fee or policy conversions.'
    }
  ]);

  // --- Aetna Complementary Health, remaining products ------------------------
  // Transcribed from pages 6-8 of the schedule (Dental Vision and Hearing Flex
  // and Recovery Care Choice are scanned pages, read visually; the Protection
  // Series / Legacy tables on page 7 were read from the PDF text layer with
  // column coordinates and confirmed against a render of the page).
  (function aetnaComplementaryHealth() {
    function ah(states, product, bands, note) {
      bands.forEach(function (b) {
        add([{
          carrier: 'Aetna Senior Supplemental', states: states, category: 'ancillary',
          product: product, minAge: b[0], maxAge: b[1], rate: b[2], note: note
        }]);
      });
    }

    // Dental Vision and Hearing Flex (page 6). Not available in VA.
    ah(['AZ', 'CA', 'ID', 'IL', 'LA', 'NC', 'NJ', 'OH', 'PA', 'TX'],
      'Dental Vision and Hearing Flex', [[18, 70, 0.57], [71, 89, 0.52]]);
    ah(['FL'], 'Dental Vision and Hearing Flex', [[18, 70, 0.47], [71, 89, 0.42]]);
    ah(['NV'], 'Dental Vision and Hearing Flex - Dental Only',
      [[18, 70, 0.17], [71, 89, 0.12]], 'Nevada has separate rates for the Dental Only plan.');
    ah(['NV'], 'Dental Vision and Hearing Flex - Dental, Vision and Hearing',
      [[18, 70, 0.26], [71, 89, 0.21]], 'Nevada has separate rates for the full Dental, Vision and Hearing plan.');

    // Protection Series - Home Care Plus (page 7)
    ah(['ID', 'IL', 'LA', 'NC', 'NV', 'OH', 'PA', 'TX'], 'Home Care Plus', [[50, 89, 0.625]]);
    ah(['AZ', 'VA'], 'Home Care Plus', [[50, 89, 0.58]]);

    // Protection Series - Home Recovery Care (page 7). Texas only.
    ah(['TX'], 'Home Recovery Care', [[50, 89, 0.625]]);

    // Protection Series - Hospital Indemnity Flex (page 7)
    ah(['CA', 'ID', 'IL', 'LA', 'NC', 'NV', 'OH', 'PA', 'TX'], 'Hospital Indemnity Flex', [[18, 89, 0.625]]);
    ah(['AZ', 'FL', 'VA'], 'Hospital Indemnity Flex', [[18, 89, 0.58]]);
    ah(['NJ'], 'Hospital Indemnity Flex', [[18, 89, 0.58]]);

    // Protection Series - Recovery Care (page 7)
    ah(['ID', 'IL', 'LA', 'NC', 'NV', 'OH', 'PA', 'TX', 'VA'], 'Recovery Care', [[50, 89, 0.625]]);
    ah(['AZ'], 'Recovery Care', [[50, 89, 0.58]]);

    // Legacy - Nursing Facility Care (HFN-97) (page 7). Pennsylvania only.
    ah(['PA'], 'Nursing Facility Care (HFN-97)', [[50, 89, 0.625]]);

    // Recovery Care Choice (page 8). Not available in CA, FL, ID, NJ, PA or VA.
    ah(['AZ', 'IL', 'LA', 'NC', 'NV', 'OH', 'TX'], 'Recovery Care Choice', [[40, 89, 0.625]]);
  }());

  // ===========================================================================
  // MUTUAL OF OMAHA - 12 month advance (health products)
  //
  // The schedule PDF contains only the Long Term Care compensation schedule
  // (MT0044_0526, MUTUAL LONG TERM CARE MC8). Our Mutual of Omaha appointments
  // are CA, PA and VA. California has its own policy form (LTC09M-CA);
  // Pennsylvania has its own table with two variants; Virginia falls under the
  // National table.
  // ===========================================================================
  (function mutualOfOmaha() {
    function ltc(states, product, bands, note) {
      bands.forEach(function (b) {
        add([{
          carrier: 'Mutual of Omaha', states: states, category: 'long_term_care',
          product: product, minAge: b[0], maxAge: b[1], rate: b[2], note: note
        }]);
      });
    }

    // California (policy form LTC09M-CA) and Virginia (National) pay the same
    // new-business rates.
    ltc(['CA', 'VA'], 'Long Term Care - Individual (new business)',
      [[null, 69, 0.60], [70, 74, 0.40], [75, 79, 0.35]]);
    ltc(['CA', 'VA'], 'Long Term Care - Association / Sponsored Group / Common Employer (new business)',
      [[null, 69, 0.55], [70, 74, 0.35], [75, 79, 0.30]]);

    // Pennsylvania pays two different new-business scales depending on whether
    // the writing General Agent has other General Agents in their downline.
    // The agency has confirmed it has no downline General Agents, so the lower
    // scale applies. (The downline scale would be 60/40/35 and 55/35/30.)
    var paNote = 'Pennsylvania pays a lower scale to a writing General Agent with no downline General Agents. Revisit this if the agency ever takes on downline GAs.';

    ltc(['PA'], 'Long Term Care - Individual (new business)',
      [[null, 69, 0.50], [70, 74, 0.30], [75, 79, 0.25]], paNote);
    ltc(['PA'], 'Long Term Care - Association / Sponsored Group / Common Employer (new business)',
      [[null, 69, 0.45], [70, 74, 0.25], [75, 79, 0.20]], paNote);
  }());

  // ===========================================================================
  // HEALTHSPRING - 12 month advance
  //
  // Two schedules, from two underwriting companies at two contract levels:
  //
  //   Medicare Supplement - Medco Containment Life Insurance Company (MCLIC),
  //     level AMGA-70, effective 09/22/2025. This replaced the Loyal American
  //     California-only Medicare Supplement rates previously loaded here.
  //   Everything else - Loyal American Life, GA-60, effective 04/07/2025.
  //
  // The MCLIC schedule gives three columns per row - years 1-6, 7-10 and 11-30.
  // Only the first-year (years 1-6) column is loaded, as everywhere else in this
  // file.
  // ===========================================================================
  // Every appointed state except Idaho, which the MCLIC schedule calls out.
  var HS_GENERAL = ['AZ', 'CA', 'FL', 'IL', 'LA', 'NC', 'NJ', 'NV', 'OH', 'PA', 'TX', 'VA'];
  var HS_ID_NOTE = 'Idaho pays one rate for all issue ages and all enrollment types, guaranteed issue included.';
  var HS_ID_HDG = 'Idaho has its own block for Plan HDF but does not name Plan HDG, so this falls back to the all-states HDF/HDG rate. Confirm with Healthspring whether Idaho\u2019s 21% also covers HDG.';

  add([
    // --- Medicare Supplement (MCLIC, level AMGA-70, eff. 09/22/2025) ---------
    //
    // "All states unless otherwise noted below" covers every appointed state
    // except Idaho, which the schedule gives its own block. The schedule's other
    // named states - Maine, Oregon, Vermont, Washington - are outside our
    // licensing and are not transcribed.
    //
    // Each plan group's first row reads "Issue Ages <= 64 (...) + Guaranteed
    // Issue Business" at 0%, listing two categories that share the rate. Page 1
    // of the schedule agrees for the second of them: "All Medicare Supplement
    // policies, based on guaranteed issue requirements of the Balanced Budget
    // Act, will receive 0% in years 1-6". Guaranteed issue is carried in the
    // product name because nothing else in the calculator can identify it.
    {
      carrier: 'Healthspring', states: HS_GENERAL, category: 'medicare_supplement',
      product: 'Medicare Supplement - Plan A', minAge: 65, rate: 0.05
    },
    {
      carrier: 'Healthspring', states: HS_GENERAL, category: 'medicare_supplement',
      product: 'Medicare Supplement - Plan A', maxAge: 64, rate: 0, verify: true,
      note: 'The schedule contradicts itself on Plan A under age 65: one row pays 0% for issue ages 64 and under, a second row pays 5% for the same ages. The 0% row matches every other plan on this schedule; the 5% row repeats the 65+ figures exactly. Confirm with Healthspring before quoting.'
    },
    {
      carrier: 'Healthspring', states: HS_GENERAL, category: 'medicare_supplement',
      product: 'Medicare Supplement - Plan A (Guaranteed Issue)', rate: 0,
      note: 'Guaranteed issue business pays 0% in years 1-6.'
    },

    {
      carrier: 'Healthspring', states: HS_GENERAL, category: 'medicare_supplement',
      product: 'Medicare Supplement - Plans F & G', minAge: 65, maxAge: 79, rate: 0.23
    },
    {
      carrier: 'Healthspring', states: HS_GENERAL, category: 'medicare_supplement',
      product: 'Medicare Supplement - Plans F & G', minAge: 80, rate: 0.115
    },
    {
      carrier: 'Healthspring', states: HS_GENERAL, category: 'medicare_supplement',
      product: 'Medicare Supplement - Plans F & G', maxAge: 64, rate: 0,
      note: 'Issue ages 64 and under pay 0% in years 1-6.'
    },
    {
      carrier: 'Healthspring', states: HS_GENERAL, category: 'medicare_supplement',
      product: 'Medicare Supplement - Plans F & G (Guaranteed Issue)', rate: 0,
      note: 'Guaranteed issue business pays 0% in years 1-6.'
    },

    {
      carrier: 'Healthspring', states: HS_GENERAL, category: 'medicare_supplement',
      product: 'Medicare Supplement - Plans HDF / HDG', minAge: 65, maxAge: 79, rate: 0.28
    },
    {
      carrier: 'Healthspring', states: HS_GENERAL, category: 'medicare_supplement',
      product: 'Medicare Supplement - Plans HDF / HDG', minAge: 80, rate: 0.165
    },
    {
      carrier: 'Healthspring', states: HS_GENERAL, category: 'medicare_supplement',
      product: 'Medicare Supplement - Plans HDF / HDG', maxAge: 64, rate: 0,
      note: 'Issue ages 64 and under pay 0% in years 1-6.'
    },
    {
      carrier: 'Healthspring', states: HS_GENERAL, category: 'medicare_supplement',
      product: 'Medicare Supplement - Plans HDF / HDG (Guaranteed Issue)', rate: 0,
      note: 'Guaranteed issue business pays 0% in years 1-6.'
    },

    {
      carrier: 'Healthspring', states: HS_GENERAL, category: 'medicare_supplement',
      product: 'Medicare Supplement - Plan N', minAge: 65, maxAge: 79, rate: 0.27
    },
    {
      carrier: 'Healthspring', states: HS_GENERAL, category: 'medicare_supplement',
      product: 'Medicare Supplement - Plan N', minAge: 80, rate: 0.135
    },
    {
      carrier: 'Healthspring', states: HS_GENERAL, category: 'medicare_supplement',
      product: 'Medicare Supplement - Plan N', maxAge: 64, rate: 0,
      note: 'Issue ages 64 and under pay 0% in years 1-6.'
    },
    {
      carrier: 'Healthspring', states: HS_GENERAL, category: 'medicare_supplement',
      product: 'Medicare Supplement - Plan N (Guaranteed Issue)', rate: 0,
      note: 'Guaranteed issue business pays 0% in years 1-6.'
    },

    // Idaho is a flat 21% for all issue ages and all enrollment types, so it
    // needs no age bands and no separate guaranteed-issue product. The schedule
    // names Plan HDF for Idaho but not Plan HDG, so Idaho's HDG falls back to
    // the "all states" HDF/HDG rates above and is listed as its own product to
    // keep the two apart.
    {
      carrier: 'Healthspring', states: ['ID'], category: 'medicare_supplement',
      product: 'Medicare Supplement - Plan A', rate: 0.21, note: HS_ID_NOTE
    },
    {
      carrier: 'Healthspring', states: ['ID'], category: 'medicare_supplement',
      product: 'Medicare Supplement - Plans F & G', rate: 0.21, note: HS_ID_NOTE
    },
    {
      carrier: 'Healthspring', states: ['ID'], category: 'medicare_supplement',
      product: 'Medicare Supplement - Plan HDF', rate: 0.21,
      note: HS_ID_NOTE + ' The schedule names only Plan HDF for Idaho, not Plan HDG.'
    },
    {
      carrier: 'Healthspring', states: ['ID'], category: 'medicare_supplement',
      product: 'Medicare Supplement - Plan N', rate: 0.21, note: HS_ID_NOTE
    },
    {
      carrier: 'Healthspring', states: ['ID'], category: 'medicare_supplement',
      product: 'Medicare Supplement - Plan HDG', minAge: 65, maxAge: 79, rate: 0.28,
      verify: true, note: HS_ID_HDG
    },
    {
      carrier: 'Healthspring', states: ['ID'], category: 'medicare_supplement',
      product: 'Medicare Supplement - Plan HDG', minAge: 80, rate: 0.165,
      verify: true, note: HS_ID_HDG
    },
    {
      carrier: 'Healthspring', states: ['ID'], category: 'medicare_supplement',
      product: 'Medicare Supplement - Plan HDG', maxAge: 64, rate: 0,
      verify: true, note: HS_ID_HDG
    },

    // --- Ancillary -----------------------------------------------------------
    {
      carrier: 'Healthspring', states: ['AZ', 'FL', 'ID', 'IL', 'LA', 'NC', 'NJ', 'OH', 'PA', 'TX', 'VA'], category: 'ancillary',
      product: 'Dental, Vision, Hearing (Heaped)', minAge: 18, maxAge: 89, rate: 0.55
    },
    {
      carrier: 'Healthspring', states: ['CA'], category: 'ancillary',
      product: 'Dental, Vision, Hearing (Heaped)', minAge: 18, maxAge: 89, rate: 0.375
    },
    {
      carrier: 'Healthspring', states: ['NV'], category: 'ancillary',
      product: 'Dental, Vision, Hearing (Heaped)', minAge: 18, maxAge: 89, rate: 0.15
    },

    {
      carrier: 'Healthspring', states: ALL, category: 'ancillary',
      product: 'Choice Short Term Care', maxAge: 79, rate: 0.61,
      note: 'Rate is based on the issue age of the primary insured (and spouse, if applicable).'
    },
    {
      carrier: 'Healthspring', states: ALL, category: 'ancillary',
      product: 'Choice Short Term Care', minAge: 80, rate: 0.50,
      note: 'Rate is based on the issue age of the primary insured (and spouse, if applicable).'
    },

    {
      carrier: 'Healthspring', states: ['AZ', 'CA', 'FL', 'ID', 'IL', 'LA', 'NC', 'NV', 'OH', 'PA', 'TX', 'VA'], category: 'ancillary',
      product: 'Choice Hospital Indemnity', rate: 0.55
    },
    {
      carrier: 'Healthspring', states: ['NJ'], category: 'ancillary',
      product: 'Choice Hospital Indemnity', rate: 0.35
    },

    {
      carrier: 'Healthspring', states: ['AZ', 'FL', 'ID', 'IL', 'LA', 'NC', 'NJ', 'NV', 'OH', 'PA', 'TX', 'VA'], category: 'ancillary',
      product: 'Flexible Choice Hospital Indemnity Senior', minAge: 50, maxAge: 85, rate: 0.55,
      note: 'Not available in CA, CT, NH, NY or UT.'
    },

    {
      carrier: 'Healthspring', states: ['AZ', 'CA', 'FL', 'ID', 'IL', 'LA', 'NC', 'NJ', 'NV', 'PA', 'TX', 'VA'], category: 'ancillary',
      product: 'Choice Accident', rate: 0.60
    },
    {
      carrier: 'Healthspring', states: ['OH'], category: 'ancillary',
      product: 'Choice Accident', rate: 0.55
    },

    {
      carrier: 'Healthspring', states: ['AZ', 'CA', 'ID', 'IL', 'LA', 'NC', 'NJ', 'NV', 'OH', 'PA', 'TX', 'VA'], category: 'ancillary',
      product: 'Accident Treatment', rate: 0.60
    },
    {
      carrier: 'Healthspring', states: ['FL'], category: 'ancillary',
      product: 'Accident Treatment', rate: 0.50
    },

    {
      carrier: 'Healthspring', states: ['AZ', 'CA', 'ID', 'IL', 'LA', 'NC', 'NJ', 'NV', 'OH', 'PA', 'TX', 'VA'], category: 'ancillary',
      product: 'Accident Expense', rate: 0.45
    },
    {
      carrier: 'Healthspring', states: ['FL'], category: 'ancillary',
      product: 'Accident Expense', rate: 0.20
    },

    {
      carrier: 'Healthspring', states: ['AZ', 'CA', 'ID', 'IL', 'LA', 'NC', 'NV', 'OH', 'PA', 'TX', 'VA'], category: 'ancillary',
      product: 'Flexible Choice Cancer / Heart Attack & Stroke / Cancer Treatment', rate: 0.60
    },
    {
      carrier: 'Healthspring', states: ['FL', 'NJ'], category: 'ancillary',
      product: 'Flexible Choice Cancer / Heart Attack & Stroke / Cancer Treatment', rate: 0.50
    },

    // --- Dental, Vision, Hearing: Level variant (all years, no heaping) ------
    {
      carrier: 'Healthspring', states: ['AZ', 'FL', 'ID', 'IL', 'LA', 'NC', 'NJ', 'OH', 'PA', 'TX', 'VA'], category: 'ancillary',
      product: 'Dental, Vision, Hearing (Level)', minAge: 18, maxAge: 89, rate: 0.15,
      note: 'Level plan pays the same rate in all policy years.'
    },
    {
      carrier: 'Healthspring', states: ['CA'], category: 'ancillary',
      product: 'Dental, Vision, Hearing (Level)', minAge: 18, maxAge: 89, rate: 0.08,
      note: 'Level plan pays the same rate in all policy years.'
    },
    {
      carrier: 'Healthspring', states: ['NV'], category: 'ancillary',
      product: 'Dental, Vision, Hearing (Level)', minAge: 18, maxAge: 89, rate: 0.05,
      note: 'Level plan pays the same rate in all policy years.'
    },

    // --- Flexible Choice Hospital Indemnity Riders ---------------------------
    // Not available in CA, CT, DC, ID, MA, NH, NJ, NY or UT.
    {
      carrier: 'Healthspring', states: ['AZ', 'IL', 'LA', 'NC', 'NV', 'OH', 'PA', 'TX', 'VA'], category: 'ancillary',
      product: 'Flexible Choice Hospital Indemnity - Accident Rider', rate: 0.45
    },
    {
      carrier: 'Healthspring', states: ['FL'], category: 'ancillary',
      product: 'Flexible Choice Hospital Indemnity - Accident Rider', rate: 0.45
    },
    {
      carrier: 'Healthspring', states: ['AZ', 'IL', 'LA', 'NC', 'NV', 'OH', 'PA', 'TX', 'VA'], category: 'ancillary',
      product: 'Flexible Choice Hospital Indemnity - Lump Sum Heart, Stroke and Restoration Rider', rate: 0.60
    },
    {
      carrier: 'Healthspring', states: ['FL'], category: 'ancillary',
      product: 'Flexible Choice Hospital Indemnity - Lump Sum Heart, Stroke and Restoration Rider', rate: 0.55
    },
    {
      carrier: 'Healthspring', states: ['AZ', 'IL', 'LA', 'NC', 'NV', 'OH', 'PA', 'TX', 'VA'], category: 'ancillary',
      product: 'Flexible Choice Hospital Indemnity - Lump Sum Cancer Recurrence Rider', rate: 0.60
    },
    {
      carrier: 'Healthspring', states: ['FL'], category: 'ancillary',
      product: 'Flexible Choice Hospital Indemnity - Lump Sum Cancer Recurrence Rider', rate: 0.55
    },
    {
      carrier: 'Healthspring', states: ['AZ', 'IL', 'LA', 'NC', 'NV', 'OH', 'PA', 'TX', 'VA'], category: 'ancillary',
      product: 'Flexible Choice Hospital Indemnity - Specified Disease Rider', rate: 0.55
    },
    {
      carrier: 'Healthspring', states: ['FL'], category: 'ancillary',
      product: 'Flexible Choice Hospital Indemnity - Specified Disease Rider', rate: 0.55
    },

    // --- Return of Premium Rider ---------------------------------------------
    {
      carrier: 'Healthspring', states: ALL, category: 'ancillary',
      product: 'Return of Premium Rider (on selected products)', rate: 0.50,
      note: 'Pays first year only; renewal years are 0%.'
    },

    // --- Whole Life ----------------------------------------------------------
    {
      carrier: 'Healthspring', states: ALL, category: 'life',
      product: 'Individual Whole Life - Level Plan', minAge: 50, maxAge: 79, rate: 1.10,
      note: 'Maximum advance for all Whole Life production is $1,500 for the writing agent.'
    },
    {
      carrier: 'Healthspring', states: ALL, category: 'life',
      product: 'Individual Whole Life - Level Plan', minAge: 80, maxAge: 85, rate: 0.875,
      note: 'Maximum advance for all Whole Life production is $1,500 for the writing agent.'
    },
    {
      carrier: 'Healthspring', states: ALL, category: 'life',
      product: 'Individual Whole Life - Modified Plan', minAge: 50, maxAge: 79, rate: 0.875,
      note: 'Maximum advance for all Whole Life production is $1,500 for the writing agent.'
    },
    {
      carrier: 'Healthspring', states: ALL, category: 'life',
      product: 'Individual Whole Life - Modified Plan', minAge: 80, maxAge: 85, rate: 0.675,
      note: 'Maximum advance for all Whole Life production is $1,500 for the writing agent.'
    },
    {
      carrier: 'Healthspring', states: ALL, category: 'life',
      product: 'Companion Whole Life', minAge: 64, maxAge: 79, rate: 1.00,
      note: 'Maximum advance for all Whole Life production is $1,500 for the writing agent.'
    },
    {
      carrier: 'Healthspring', states: ALL, category: 'life',
      product: 'Companion Whole Life', minAge: 80, maxAge: 85, rate: 0.75,
      note: 'Maximum advance for all Whole Life production is $1,500 for the writing agent.'
    }
  ]);

  // ===========================================================================
  // PHYSICIANS MUTUAL - General Agent (street) - 9 month advance
  // ===========================================================================
  add([
    {
      carrier: 'Physicians Mutual', states: ALL, category: 'medicare_supplement',
      product: 'Medicare Supplement (Medigap) - Open Enrollment',
      minAge: 65, maxAge: 79, rate: 0.21
    },
    {
      carrier: 'Physicians Mutual', states: ALL, category: 'medicare_supplement',
      product: 'Medicare Supplement (Medigap) - Open Enrollment',
      minAge: 80, rate: 0.01,
      note: 'Issue ages 80+ pay the reduced "All Other Guaranteed Issue, Underage & Issue Ages 80+" rate.'
    },
    {
      carrier: 'Physicians Mutual', states: ALL, category: 'medicare_supplement',
      product: 'Medicare Supplement (Medigap) - Open Enrollment',
      maxAge: 64, rate: 0.01,
      note: 'Underage business pays the reduced "All Other Guaranteed Issue, Underage & Issue Ages 80+" rate.'
    },
    {
      carrier: 'Physicians Mutual', states: ALL, category: 'medicare_supplement',
      product: 'Medicare Supplement (Medigap) - Underwritten',
      minAge: 65, maxAge: 79, rate: 0.21
    },
    {
      carrier: 'Physicians Mutual', states: ALL, category: 'medicare_supplement',
      product: 'Medicare Supplement (Medigap) - Underwritten',
      minAge: 80, rate: 0.01,
      note: 'Issue ages 80+ pay the reduced "All Other Guaranteed Issue, Underage & Issue Ages 80+" rate.'
    },
    {
      carrier: 'Physicians Mutual', states: ALL, category: 'medicare_supplement',
      product: 'Medicare Supplement (Medigap) - Underwritten',
      maxAge: 64, rate: 0.01,
      note: 'Underage business pays the reduced "All Other Guaranteed Issue, Underage & Issue Ages 80+" rate.'
    },

    {
      carrier: 'Physicians Mutual', states: ALL, category: 'medicare_supplement',
      product: 'Medicare Supplement (Medigap) - Internal Replacement', rate: 0.125,
      note: 'Internal replacements pay a reduced rate at every age.'
    },

    {
      carrier: 'Physicians Mutual', states: ALL, category: 'ancillary',
      product: 'Dental (P154 / C254) - Standard', rate: 0.25
    },
    {
      carrier: 'Physicians Mutual', states: ALL, category: 'ancillary',
      product: 'Dental (P154 / C254) - Internal Replacement', rate: 0.05
    },

    {
      carrier: 'Physicians Mutual', states: ALL, category: 'life',
      product: 'L780 Whole Life', rate: 1.00,
      note: 'Whole Life and term riders are commissioned, advanced and charged back separately.'
    },
    {
      carrier: 'Physicians Mutual', states: ALL, category: 'life',
      product: 'LR175 5-Year Term Rider', rate: 0.70,
      note: 'Term riders may be added to the Whole Life policy at issue only.'
    },
    {
      carrier: 'Physicians Mutual', states: ALL, category: 'life',
      product: 'LR175 10-Year Term Rider', rate: 0.85,
      note: 'Term riders may be added to the Whole Life policy at issue only.'
    },
    {
      carrier: 'Physicians Mutual', states: ALL, category: 'life',
      product: 'LR175 15-Year Term Rider', rate: 0.95,
      note: 'Term riders may be added to the Whole Life policy at issue only.'
    },
    {
      carrier: 'Physicians Mutual', states: ALL, category: 'life',
      product: 'LR175 20-Year Term Rider', rate: 1.00,
      note: 'Term riders may be added to the Whole Life policy at issue only.'
    }
  ]);

  // ===========================================================================
  // MANHATTAN LIFE - MGA Level 5 - NO ADVANCE (as-earned)
  // ===========================================================================
  (function manhattanLife() {
    var flat = [
      ['Voluntary Group Accident', 0.47],
      ['Critical Protection CPR - Critical Illness', 0.50],
      ['Dental, Vision, Hearing & Dental, Vision, Hearing Select', 0.45],
      ['Central Income Security DI', 0.50],
      ['Disability Income - Group', 0.49],
      ['PAID Personal Accident & DI Rider / Accident Express', 0.55],
      ['GAP Express', 0.15],
      ['Home Health Care', 0.70],
      ['Cancer, Heart Attack, Stroke', 0.60],
      ['Accident Guard', 0.45]
    ];
    flat.forEach(function (row) {
      add([{
        carrier: 'Manhattan Life', states: ALL, category: 'ancillary',
        product: row[0], rate: row[1]
      }]);
    });

    add([
      // Products with a Florida-specific rate
      {
        carrier: 'Manhattan Life', states: ['AZ', 'CA', 'ID', 'IL', 'LA', 'NC', 'NJ', 'NV', 'OH', 'PA', 'TX', 'VA'], category: 'ancillary',
        product: 'Affordable Choice', rate: 0.32
      },
      {
        carrier: 'Manhattan Life', states: ['FL'], category: 'ancillary',
        product: 'Affordable Choice', rate: 0.28
      },
      {
        carrier: 'Manhattan Life', states: ['AZ', 'CA', 'ID', 'IL', 'LA', 'NC', 'NJ', 'NV', 'OH', 'PA', 'TX', 'VA'], category: 'ancillary',
        product: 'CP4000 CancerCare / Cancer Express / FOB First Diagnosis and Riders',
        maxAge: 69, rate: 0.55, note: 'FOB First Diagnosis and Riders: issue ages to 69.'
      },
      {
        carrier: 'Manhattan Life', states: ['FL'], category: 'ancillary',
        product: 'CP4000 CancerCare / Cancer Express / FOB First Diagnosis and Riders',
        maxAge: 69, rate: 0.475, note: 'Cancer FL4000 - Florida rate. Issue ages to 69.'
      },
      {
        carrier: 'Manhattan Life', states: ['AZ', 'CA', 'ID', 'IL', 'LA', 'NC', 'NJ', 'NV', 'OH', 'PA', 'TX', 'VA'], category: 'ancillary',
        product: 'Out-Of-Pocket Protection Plan', rate: 0.35
      },
      {
        carrier: 'Manhattan Life', states: ['FL'], category: 'ancillary',
        product: 'Out-Of-Pocket Protection Plan', rate: 0.275
      },

      // 24 Hour Accident excludes AZ and CO; AZ has its own rate
      {
        carrier: 'Manhattan Life', states: ['CA', 'FL', 'ID', 'IL', 'LA', 'NC', 'NJ', 'NV', 'OH', 'PA', 'TX', 'VA'], category: 'ancillary',
        product: '24 Hour Accident', rate: 0.35
      },
      {
        carrier: 'Manhattan Life', states: ['AZ'], category: 'ancillary',
        product: '24 Hour Accident', rate: 0.325
      },

      // Short Term Care - state bands
      {
        carrier: 'Manhattan Life', states: ['ID', 'IL', 'LA', 'NC', 'NV', 'PA', 'TX'], category: 'ancillary',
        product: 'Short Term Care', minAge: 45, maxAge: 79, rate: 0.60
      },
      {
        carrier: 'Manhattan Life', states: ['ID', 'IL', 'LA', 'NC', 'NV', 'PA', 'TX'], category: 'ancillary',
        product: 'Short Term Care', minAge: 80, rate: 0.50
      },
      {
        carrier: 'Manhattan Life', states: ['AZ', 'FL', 'OH', 'VA'], category: 'ancillary',
        product: 'Short Term Care', minAge: 45, maxAge: 79, rate: 0.525
      },
      {
        carrier: 'Manhattan Life', states: ['AZ', 'FL', 'OH', 'VA'], category: 'ancillary',
        product: 'Short Term Care', minAge: 80, rate: 0.35
      },
      {
        carrier: 'Manhattan Life', states: ['NJ'], category: 'ancillary',
        product: 'Short Term Care', minAge: 45, maxAge: 79, rate: 0.30
      },
      {
        carrier: 'Manhattan Life', states: ['NJ'], category: 'ancillary',
        product: 'Short Term Care', minAge: 80, rate: 0.22
      },

      // Hospital Indemnity Select - all states
      {
        carrier: 'Manhattan Life', states: ALL, category: 'ancillary',
        product: 'Hospital Indemnity Select', minAge: 18, maxAge: 79, rate: 0.63
      },
      {
        carrier: 'Manhattan Life', states: ALL, category: 'ancillary',
        product: 'Hospital Indemnity Select', minAge: 80, rate: 0.475
      }
    ]);
  }());

  // ===========================================================================
  // AFLAC (Tier One Insurance Company) - GA 8 - 12 month advance
  // Medicare Supplement only.
  // ===========================================================================
  (function aflac() {
    function medSupp(states, product, bands, note) {
      bands.forEach(function (b) {
        add([{
          carrier: 'Aflac', states: states, category: 'medicare_supplement',
          product: product, minAge: b[0], maxAge: b[1], rate: b[2], note: note
        }]);
      });
    }

    // California and Virginia, Nevada, Idaho - flat 7.0%
    medSupp(['CA'], 'Medicare Supplement - Plans A, F, G', [[null, 64, 0.07], [65, 79, 0.07], [80, null, 0.07]]);
    medSupp(['CA'], 'Medicare Supplement - Plan N', [[null, 64, 0.07], [65, 79, 0.07], [80, null, 0.07]]);
    medSupp(['VA'], 'Medicare Supplement - All marketed plans (incl. Plan N)', [[null, 64, 0.07], [65, 79, 0.07], [80, null, 0.07]]);
    medSupp(['NV'], 'Medicare Supplement - Plans A, F, G', [[null, 64, 0.07], [65, 79, 0.07], [80, null, 0.07]]);
    medSupp(['NV'], 'Medicare Supplement - Plan N', [[null, 64, 0.07], [65, 79, 0.07], [80, null, 0.07]]);
    medSupp(['ID'], 'Medicare Supplement - Plans A, F, G', [[null, 64, 0.07], [65, 79, 0.07], [80, null, 0.07]]);
    medSupp(['ID'], 'Medicare Supplement - Plan N', [[null, 64, 0.07], [65, 79, 0.07], [80, null, 0.07]]);

    // AZ / LA / NC / TX
    medSupp(['LA', 'NC', 'TX'], 'Medicare Supplement - Plans A, F, G',
      [[null, 64, 0.008], [65, 79, 0.22], [80, null, 0.11]]);
    medSupp(['AZ'], 'Medicare Supplement - Plans A, F, G',
      [[65, 79, 0.22], [80, null, 0.11]],
      'Plans are not available to Medicare beneficiaries under age 65 in AZ.');
    medSupp(['LA', 'NC', 'TX'], 'Medicare Supplement - Plan N',
      [[null, 64, 0.008], [65, 79, 0.26], [80, null, 0.13]]);
    medSupp(['AZ'], 'Medicare Supplement - Plan N',
      [[65, 79, 0.26], [80, null, 0.13]],
      'Plans are not available to Medicare beneficiaries under age 65 in AZ.');

    // Florida
    medSupp(['FL'], 'Medicare Supplement - All marketed plans (incl. Plan N)',
      [[null, 64, 0.0525], [65, 79, 0.20], [80, null, 0.10]]);

    // Illinois
    medSupp(['IL'], 'Medicare Supplement - Plans A, F, G',
      [[null, 64, 0.11], [65, 79, 0.22], [80, null, 0.11]]);
    medSupp(['IL'], 'Medicare Supplement - Plan N',
      [[null, 64, 0.13], [65, 79, 0.26], [80, null, 0.13]]);

    // New Jersey
    medSupp(['NJ'], 'Medicare Supplement - Plans A, F, G, C, D',
      [[null, 64, 0.008], [65, 79, 0.22], [80, null, 0.11]],
      'Only Plans C and D are available under age 65 in NJ.');
    medSupp(['NJ'], 'Medicare Supplement - Plan N',
      [[65, 79, 0.26], [80, null, 0.13]]);

    // Ohio
    medSupp(['OH'], 'Medicare Supplement - Plans A, F, G',
      [[65, 79, 0.21], [80, null, 0.105]]);
    medSupp(['OH'], 'Medicare Supplement - Plan N',
      [[65, 79, 0.25], [80, null, 0.125]]);

    // Pennsylvania
    medSupp(['PA'], 'Medicare Supplement - Plans A, B, F, G',
      [[null, 64, 0.028], [65, 79, 0.22], [80, null, 0.11]]);
    medSupp(['PA'], 'Medicare Supplement - Plan N',
      [[null, 64, 0.028], [65, 79, 0.26], [80, null, 0.13]]);

    // --- Final Expense (page 4 of the schedule, a scanned page) -------------
    // All states where the product is available.
    var feNote = 'No commissions on policy fee or policy conversions. Full commission on all plan riders.';
    add([
      {
        carrier: 'Aflac', states: ALL, category: 'final_expense',
        product: 'Final Expense - Level Benefit', minAge: 45, maxAge: 80, rate: 1.08, note: feNote
      },
      {
        carrier: 'Aflac', states: ALL, category: 'final_expense',
        product: 'Final Expense - Modified', minAge: 40, maxAge: 75, rate: 0.95, note: feNote
      }
    ]);
  }());

  // ===========================================================================
  // AMERICAN BENEFIT LIFE - GA 10 - 12 month advance
  // Medicare Supplement only.
  // ===========================================================================
  (function americanBenefitLife() {
    function abl(states, product, bands, note) {
      bands.forEach(function (b) {
        add([{
          carrier: 'American Benefit Life', states: states, category: 'medicare_supplement',
          product: product, minAge: b[0], maxAge: b[1], rate: b[2], note: note
        }]);
      });
    }

    // Group: AL, AZ, GA, KY, LA, MS, NH, NM, ND, RI, SD, TN, UT, VT, VA, WV, WY
    abl(['LA', 'VA'], 'Medicare Supplement - Plan A',
      [[null, 64, 0.009], [65, 79, 0.009], [80, null, 0.005]]);
    abl(['AZ'], 'Medicare Supplement - Plan A',
      [[65, 79, 0.009], [80, null, 0.005]],
      'Plans are not available to Medicare beneficiaries under age 65 in AZ.');
    abl(['LA', 'VA'], 'Medicare Supplement - Plans F & G',
      [[null, 64, 0.009], [65, 79, 0.245], [80, null, 0.1225]]);
    abl(['AZ'], 'Medicare Supplement - Plans F & G',
      [[65, 79, 0.245], [80, null, 0.1225]],
      'Plans are not available to Medicare beneficiaries under age 65 in AZ.');
    abl(['LA', 'VA'], 'Medicare Supplement - Plan N',
      [[null, 64, 0.009], [65, 79, 0.295], [80, null, 0.1475]]);
    abl(['AZ'], 'Medicare Supplement - Plan N',
      [[65, 79, 0.295], [80, null, 0.1475]],
      'Plans are not available to Medicare beneficiaries under age 65 in AZ.');

    // Florida
    abl(['FL'], 'Medicare Supplement - Plan A',
      [[null, 64, 0.0025], [65, 79, 0.009], [80, null, 0.005]]);
    abl(['FL'], 'Medicare Supplement - Plans F & G',
      [[null, 64, 0.055], [65, 79, 0.245], [80, null, 0.1225]]);
    abl(['FL'], 'Medicare Supplement - Plan N',
      [[null, 64, 0.065], [65, 79, 0.295], [80, null, 0.1475]]);

    // Illinois
    abl(['IL'], 'Medicare Supplement - Plan A',
      [[null, 64, 0.0045], [65, 79, 0.009], [80, null, 0.005]]);
    abl(['IL'], 'Medicare Supplement - Plans F & G',
      [[null, 64, 0.0613], [65, 79, 0.225], [80, null, 0.1025]]);
    abl(['IL'], 'Medicare Supplement - Plan N',
      [[null, 64, 0.0738], [65, 79, 0.275], [80, null, 0.1275]]);

    // North Carolina
    abl(['NC'], 'Medicare Supplement - Plan A',
      [[null, 64, 0.009], [65, 79, 0.009], [80, null, 0.005]]);
    abl(['NC'], 'Medicare Supplement - Plans F & G',
      [[null, 64, 0.009], [65, 79, 0.245], [80, null, 0.1225]]);
    abl(['NC'], 'Medicare Supplement - Plan N',
      [[65, 79, 0.295], [80, null, 0.1475]]);

    // Pennsylvania
    abl(['PA'], 'Medicare Supplement - Plan A',
      [[null, 64, 0.029], [65, 79, 0.089], [80, null, 0.0445]]);
    abl(['PA'], 'Medicare Supplement - Plans F & G',
      [[null, 64, 0.029], [65, 79, 0.245], [80, null, 0.1225]]);
    abl(['PA'], 'Medicare Supplement - Plan N',
      [[null, 64, 0.029], [65, 79, 0.295], [80, null, 0.1475]]);

    // New Jersey. Plans C and D are also offered here; the schedule's GI note
    // treats them separately from A/F/G/N.
    abl(['NJ'], 'Medicare Supplement - Plan A',
      [[null, 64, 0.005], [65, 79, 0.009], [80, null, 0.0]]);
    abl(['NJ'], 'Medicare Supplement - Plans F & G',
      [[65, 79, 0.245], [80, null, 0.1225]],
      'The schedule shows no under age 65 rate for Plans F and G in NJ.');
    abl(['NJ'], 'Medicare Supplement - Plan N',
      [[65, 79, 0.295], [80, null, 0.1475]],
      'The schedule shows no under age 65 rate for Plan N in NJ.');

    // Ohio. No under-65 column, and renewals are 0% from year 6.
    abl(['OH'], 'Medicare Supplement - Plan A',
      [[65, 79, 0.009], [80, null, 0.005]]);
    abl(['OH'], 'Medicare Supplement - Plans F & G',
      [[65, 79, 0.245], [80, null, 0.1225]]);
    abl(['OH'], 'Medicare Supplement - Plan N',
      [[65, 79, 0.295], [80, null, 0.1475]]);

    // Nevada pays noticeably less than the other states at 65+ and 80+.
    abl(['NV'], 'Medicare Supplement - Plan A',
      [[null, 64, 0.0045], [65, 79, 0.009], [80, null, 0.005]]);
    abl(['NV'], 'Medicare Supplement - Plans F & G',
      [[null, 64, 0.0045], [65, 79, 0.145], [80, null, 0.0225]]);
    abl(['NV'], 'Medicare Supplement - Plan N',
      [[null, 64, 0.0045], [65, 79, 0.20], [80, null, 0.0475]]);

    // Texas
    abl(['TX'], 'Medicare Supplement - Plan A',
      [[null, 64, 0.0], [65, 79, 0.009], [80, null, 0.005]]);
    abl(['TX'], 'Medicare Supplement - Plans F & G',
      [[65, 79, 0.245], [80, null, 0.1225]]);
    abl(['TX'], 'Medicare Supplement - Plan N',
      [[65, 79, 0.295], [80, null, 0.1475]]);
  }());

  // ===========================================================================
  // LIBERTY BANKERS - GA10 (Med Supp, NO advance) / Level 10 (ancillary, 9 month)
  // ===========================================================================
  (function libertyBankers() {
    function lbl(states, product, bands, note) {
      bands.forEach(function (b) {
        add([{
          carrier: 'Liberty Bankers', states: states, category: 'medicare_supplement',
          product: product, minAge: b[0], maxAge: b[1], rate: b[2], note: note
        }]);
      });
    }

    // Virginia (grouped with AL, SD, UT)
    lbl(['VA'], 'Medicare Supplement - Plan A', [[null, 64, 0.0045], [65, 79, 0.0045], [80, null, 0.0025]]);
    lbl(['VA'], 'Medicare Supplement - Plans F & G', [[null, 64, 0.008], [65, 79, 0.228], [80, null, 0.114]]);
    lbl(['VA'], 'Medicare Supplement - Plan N', [[null, 64, 0.008], [65, 79, 0.278], [80, null, 0.139]]);

    // Illinois
    lbl(['IL'], 'Medicare Supplement - Plan A', [[null, 64, 0.0025], [65, 79, 0.0045], [80, null, 0.0025]]);
    lbl(['IL'], 'Medicare Supplement - Plans F & G', [[null, 64, 0.0613], [65, 79, 0.225], [80, null, 0.1025]]);
    lbl(['IL'], 'Medicare Supplement - Plan N', [[null, 64, 0.074], [65, 79, 0.275], [80, null, 0.1275]]);

    // New Jersey
    lbl(['NJ'], 'Medicare Supplement - Plan A', [[65, 79, 0.0045], [80, null, 0.0]]);
    lbl(['NJ'], 'Medicare Supplement - Plans F & G', [[65, 79, 0.228], [80, null, 0.114]]);
    lbl(['NJ'], 'Medicare Supplement - Plan N', [[65, 79, 0.278], [80, null, 0.139]]);

    // Ohio
    lbl(['OH'], 'Medicare Supplement - Plan A', [[65, 79, 0.0045], [80, null, 0.0025]]);
    lbl(['OH'], 'Medicare Supplement - Plans F & G', [[65, 79, 0.228], [80, null, 0.114]]);
    lbl(['OH'], 'Medicare Supplement - Plan N', [[65, 79, 0.278], [80, null, 0.139]]);

    // North Carolina
    lbl(['NC'], 'Medicare Supplement - Plan A', [[null, 64, 0.0045], [65, 79, 0.0045], [80, null, 0.0025]]);
    lbl(['NC'], 'Medicare Supplement - Plans F & G', [[null, 64, 0.008], [65, 79, 0.228], [80, null, 0.114]]);
    lbl(['NC'], 'Medicare Supplement - Plan N', [[65, 79, 0.278], [80, null, 0.139]]);

    // Pennsylvania
    lbl(['PA'], 'Medicare Supplement - Plan A', [[null, 64, 0.029], [65, 79, 0.0445], [80, null, 0.0225]]);
    lbl(['PA'], 'Medicare Supplement - Plans F & G', [[null, 64, 0.029], [65, 79, 0.228], [80, null, 0.114]]);
    lbl(['PA'], 'Medicare Supplement - Plan N', [[null, 64, 0.029], [65, 79, 0.278], [80, null, 0.139]]);

    // Texas
    lbl(['TX'], 'Medicare Supplement - Plan A', [[null, 64, 0.0], [65, 79, 0.0045], [80, null, 0.0025]]);
    lbl(['TX'], 'Medicare Supplement - Plans F & G', [[65, 79, 0.228], [80, null, 0.114]]);
    lbl(['TX'], 'Medicare Supplement - Plan N', [[65, 79, 0.278], [80, null, 0.139]]);

    // AZ, FL, LA, NV - schedule pays 0% at every age and plan
    var zeroNote = 'This schedule pays 0% in every policy year for this state.';
    ['Medicare Supplement - Plan A', 'Medicare Supplement - Plans F & G', 'Medicare Supplement - Plan N'].forEach(function (p) {
      lbl(['AZ', 'FL', 'LA', 'NV'], p, [[null, 64, 0.0], [65, 79, 0.0], [80, null, 0.0]], zeroNote);
    });

    // --- Supplemental Health (ancillary), Heaped Version, Level 10 -----------
    // Verified against the source PDF by column position: the left-hand table
    // is the 50%/60% state group and the right-hand table the 55%/65% group.
    var shNote = null;
    var group50 = ['FL', 'ID', 'IL', 'LA', 'NC', 'NV', 'PA', 'TX'];
    var group55 = ['AZ', 'OH', 'VA'];
    var group65 = ['NJ'];

    var shRates = [
      // product,                                   50% states 18-75, 76-85,   55% states 18-75, 76-85,   NJ 18-75, 76-85
      ['Hospital Indemnity Policy',                 0.725, 0.575,   0.625, 0.475,   0.475, 0.325],
      ['Cancer Policy / CAN Rider',                 0.95,  0.65,    0.85,  0.54,    0.62,  0.37],
      ['Heart or Stroke Policy / HS Rider',         0.95,  0.65,    0.85,  0.54,    0.62,  0.37],
      ['Critical Care Policy / CC Rider',           0.95,  0.65,    0.85,  0.54,    0.62,  0.37],
      ['Return of Premium Rider(s)',                0.5438, 0.4313, 0.4688, 0.3563, 0.3563, 0.2438],
      ['All Other Riders',                          0.725, 0.575,   0.625, 0.475,   0.475, 0.325]
    ];
    shRates.forEach(function (r) {
      add([
        { carrier: 'Liberty Bankers', states: group50, category: 'ancillary', product: r[0], minAge: 18, maxAge: 75, rate: r[1] },
        { carrier: 'Liberty Bankers', states: group50, category: 'ancillary', product: r[0], minAge: 76, maxAge: 85, rate: r[2] },
        { carrier: 'Liberty Bankers', states: group55, category: 'ancillary', product: r[0], minAge: 18, maxAge: 75, rate: r[3] },
        { carrier: 'Liberty Bankers', states: group55, category: 'ancillary', product: r[0], minAge: 76, maxAge: 85, rate: r[4] },
        { carrier: 'Liberty Bankers', states: group65, category: 'ancillary', product: r[0], minAge: 18, maxAge: 75, rate: r[5] },
        { carrier: 'Liberty Bankers', states: group65, category: 'ancillary', product: r[0], minAge: 76, maxAge: 85, rate: r[6] }
      ]);
    });
    // Accident has no 76-85 band (N/A on the schedule)
    add([
      { carrier: 'Liberty Bankers', states: group50, category: 'ancillary', product: 'Accident Policy / ACC Rider', minAge: 18, maxAge: 75, rate: 0.725 },
      { carrier: 'Liberty Bankers', states: group55, category: 'ancillary', product: 'Accident Policy / ACC Rider', minAge: 18, maxAge: 75, rate: 0.625 },
      { carrier: 'Liberty Bankers', states: group65, category: 'ancillary', product: 'Accident Policy / ACC Rider', minAge: 18, maxAge: 75, rate: 0.475 }
    ]);
  }());

  // ===========================================================================
  // MEDICO (Wellabe) - MGA Level 4 - 9 month advance
  // ===========================================================================
  (function medico() {
    function med(states, product, bands, note) {
      bands.forEach(function (b) {
        add([{
          carrier: 'Medico', states: states, category: 'medicare_supplement',
          product: product, minAge: b[0], maxAge: b[1], rate: b[2], note: note
        }]);
      });
    }

    // Arizona
    med(['AZ'], 'Medicare Supplement - All plans except Plan N',
      [[65, 79, 0.22], [80, 85, 0.175], [86, null, 0.105]]);
    med(['AZ'], 'Medicare Supplement - Plan N',
      [[65, 79, 0.26], [80, 85, 0.195], [86, null, 0.125]]);

    // Florida
    med(['FL'], 'Medicare Supplement - All plans except Plan N',
      [[null, 64, 0.03], [65, 79, 0.20], [80, 85, 0.155], [86, null, 0.095]]);
    med(['FL'], 'Medicare Supplement - Plan N',
      [[null, 64, 0.03], [65, 79, 0.23], [80, 85, 0.185], [86, null, 0.115]]);

    // New Jersey and Texas (grouped with GA and KS)
    med(['NJ', 'TX'], 'Medicare Supplement - All plans except Plan N',
      [[null, 64, 0.01], [65, 79, 0.23], [80, 85, 0.185], [86, null, 0.115]]);
    med(['NJ', 'TX'], 'Medicare Supplement - Plan N',
      [[null, 64, 0.01], [65, 79, 0.27], [80, 85, 0.205], [86, null, 0.135]]);

    // Illinois
    med(['IL'], 'Medicare Supplement - All plans except Plan N',
      [[null, 64, 0.05], [65, 79, 0.23], [80, 85, 0.185], [86, null, 0.115]]);
    med(['IL'], 'Medicare Supplement - Plan N',
      [[null, 64, 0.05], [65, 79, 0.27], [80, 85, 0.205], [86, null, 0.135]]);

    // Louisiana
    med(['LA'], 'Medicare Supplement - All plans except Plan N',
      [[null, 64, 0.0], [65, 79, 0.23], [80, 85, 0.185], [86, null, 0.115]]);
    med(['LA'], 'Medicare Supplement - Plan N',
      [[null, 64, 0.0], [65, 79, 0.27], [80, 85, 0.205], [86, null, 0.135]]);

    // North Carolina (grouped with NH)
    med(['NC'], 'Medicare Supplement - All plans except Plan N',
      [[null, 64, 0.0], [65, 79, 0.23], [80, 85, 0.185], [86, null, 0.115]]);
    med(['NC'], 'Medicare Supplement - Plan N',
      [[null, 64, 0.0], [65, 79, 0.27], [80, 85, 0.205], [86, null, 0.135]]);

    // Ohio
    med(['OH'], 'Medicare Supplement - All plans except Plan N',
      [[65, 79, 0.23], [80, 85, 0.185], [86, null, 0.115]]);
    med(['OH'], 'Medicare Supplement - Plan N',
      [[65, 79, 0.27], [80, 85, 0.205], [86, null, 0.135]]);

    // Pennsylvania
    med(['PA'], 'Medicare Supplement - All plans except Plan N',
      [[null, 64, 0.01], [65, 79, 0.23], [80, 85, 0.185], [86, null, 0.115]]);
    med(['PA'], 'Medicare Supplement - Plan N',
      [[null, 64, 0.01], [65, 79, 0.27], [80, 85, 0.205], [86, null, 0.135]]);

    // --- Other Medico products ---------------------------------------------
    add([
      {
        carrier: 'Medico', states: ALL, category: 'ancillary',
        product: 'Short Term Care', rate: 0.65
      },
      {
        carrier: 'Medico', states: ['AZ', 'FL', 'IL', 'LA', 'NC', 'OH', 'PA', 'TX', 'VA'], category: 'ancillary',
        product: 'Medico Dental', minAge: 18, maxAge: 89, rate: 0.59
      },
      {
        carrier: 'Medico', states: ['NV'], category: 'ancillary',
        product: 'Medico Dental', minAge: 18, maxAge: 89, rate: 0.18
      },
      {
        carrier: 'Medico', states: ['IL', 'LA', 'NC', 'PA', 'TX'], category: 'ancillary',
        product: 'Hospital Indemnity', rate: 0.65
      },
      {
        carrier: 'Medico', states: ['AZ', 'FL', 'OH', 'VA'], category: 'ancillary',
        product: 'Hospital Indemnity', rate: 0.54
      },
      {
        carrier: 'Medico', states: ['ID', 'NV', 'PA'], category: 'ancillary',
        product: 'First Diagnosis Cancer - without Inflation Protection', minAge: 18, maxAge: 79, rate: 0.60
      },
      {
        carrier: 'Medico', states: ['ID', 'NV', 'PA'], category: 'ancillary',
        product: 'First Diagnosis Cancer - with Inflation Protection', minAge: 18, maxAge: 79, rate: 0.67
      },
      {
        carrier: 'Medico', states: ALL, category: 'ancillary',
        product: 'Critical Illness', rate: 0.70
      }
    ]);
  }());

  // ===========================================================================
  // BANKERS FIDELITY - Managing General Agent (MGA)
  // Medicare Supplement 9 month advance / ancillary 6 month advance
  //
  // Source: the 5-page "Managing General Agent" schedule, revision (7-26). This
  // replaced the General Agent schedule previously loaded here; MGA pays
  // slightly more across almost every product.
  //
  // Bankers Fidelity splits Medicare Supplement by underwriting company
  // (BFLIC, BFAC, ACLAC and pairings of them) and then by state, with the
  // policy-year bands differing between blocks - 1st Year, 1-5, 1-6 or 1-7
  // Years depending on the block. Only the first-year column is loaded, as
  // everywhere else in this file.
  //
  // Medicare Supplement is not on this schedule for California, Florida, Idaho
  // or Nevada, so the calculator offers none there. The ancillary and final
  // expense products do reach some of those states.
  // ===========================================================================
  (function bankersFidelity() {
    function bf(states, product, bands, note) {
      bands.forEach(function (b) {
        add([{
          carrier: 'Bankers Fidelity', states: states, category: 'medicare_supplement',
          product: product, minAge: b[0], maxAge: b[1], rate: b[2], note: note
        }]);
      });
    }

    var PREF = 'Medicare Supplement - Preferred / Standard';
    var HD = 'Medicare Supplement - Plans HDF, HDG & K';
    var DIS = 'Medicare Supplement - Disability (under 65)';
    var DIS_HD = 'Medicare Supplement - Disability, Plans HDF, HDG & K (under 65)';

    // Illinois (ACLAC). The block's plan-code column is asterisked
    // "*Disability Plans are included", so disability pays the same as
    // Preferred / Standard rather than carrying its own rate.
    bf(['IL'], PREF, [[null, 80, 0.24], [81, null, 0.12]]);
    bf(['IL'], HD, [[65, 80, 0.29], [81, null, 0.145]]);
    bf(['IL'], DIS, [[null, 64, 0.24]],
      'Illinois folds the disability plan codes into the Preferred / Standard row, so disability pays the same rate.');
    bf(['IL'], DIS_HD, [[null, 64, 0.29]],
      'Illinois folds the disability plan codes into the Preferred / Standard row, so disability pays the same rate.');

    // AZ, NC, NJ, OH, VA (BFAC/ACLAC group)
    bf(['AZ', 'NC', 'NJ', 'OH', 'VA'], PREF, [[null, 80, 0.24], [81, null, 0.12]]);
    bf(['AZ', 'NC', 'NJ', 'OH', 'VA'], HD, [[65, 80, 0.29], [81, null, 0.145]]);

    // Pennsylvania (BFAC)
    bf(['PA'], PREF, [[null, 80, 0.24], [81, null, 0.12]]);
    bf(['PA'], HD, [[65, 80, 0.29], [81, null, 0.145]]);

    // Louisiana (BFAC/ACLAC, grouped with Mississippi on page 5)
    bf(['LA'], PREF, [[null, 80, 0.24], [81, null, 0.12]]);
    bf(['LA'], HD, [[65, 80, 0.29], [81, null, 0.145]]);

    // Texas (ACLAC). Its bands run 1-7 / 8-10 years rather than 1-6 / 7-10,
    // which only affects renewals, and it pays a point less than the rest.
    bf(['TX'], PREF, [[null, 80, 0.23], [81, null, 0.115]]);
    bf(['TX'], HD, [[65, 80, 0.26], [81, null, 0.13]]);

    // Disability plans (forms 8121 / 8126 / 8133, and 8236 for the
    // high-deductible plans). Most states pay a flat few percent; Pennsylvania
    // and Louisiana pay many times that.
    bf(['AZ', 'NC', 'NJ', 'OH', 'VA'], DIS, [[null, 64, 0.04]]);
    bf(['TX'], DIS, [[null, 64, 0.05]]);
    bf(['PA'], DIS, [[null, 64, 0.12]]);
    bf(['PA'], DIS_HD, [[null, 64, 0.145]]);
    bf(['LA'], DIS, [[null, 64, 0.24]]);
    bf(['LA'], DIS_HD, [[null, 64, 0.29]]);

    // --- Ancillary (6 month advance) ---------------------------------------
    add([
      {
        carrier: 'Bankers Fidelity', states: ['AZ', 'FL', 'ID', 'IL', 'LA', 'NC', 'NJ', 'NV', 'OH', 'PA', 'TX'], category: 'ancillary',
        product: 'Vantage Flex Plus (Hospital Indemnity)', rate: 0.695
      },
      {
        carrier: 'Bankers Fidelity', states: ['VA'], category: 'ancillary',
        product: 'Vantage Flex Plus (Hospital Indemnity)', rate: 0.545
      },

      {
        carrier: 'Bankers Fidelity', states: ['AZ', 'ID', 'IL', 'LA', 'NC', 'NV', 'PA', 'TX', 'VA'], category: 'ancillary',
        product: 'Vantage Care (Lump Sum Cancer)', minAge: 18, maxAge: 84, rate: 1.05
      },
      {
        carrier: 'Bankers Fidelity', states: ['AZ', 'ID', 'IL', 'LA', 'NC', 'NV', 'PA', 'TX', 'VA'], category: 'ancillary',
        product: 'Vantage Care (Lump Sum Cancer)', minAge: 85, rate: 0.75
      },
      {
        carrier: 'Bankers Fidelity', states: ['OH'], category: 'ancillary',
        product: 'Vantage Care (Lump Sum Cancer)', minAge: 18, maxAge: 84, rate: 1.00
      },
      {
        carrier: 'Bankers Fidelity', states: ['OH'], category: 'ancillary',
        product: 'Vantage Care (Lump Sum Cancer)', minAge: 85, rate: 0.75
      },
      {
        carrier: 'Bankers Fidelity', states: ['NJ'], category: 'ancillary',
        product: 'Vantage Care (Lump Sum Cancer)', minAge: 18, maxAge: 84, rate: 0.92
      },
      {
        carrier: 'Bankers Fidelity', states: ['NJ'], category: 'ancillary',
        product: 'Vantage Care (Lump Sum Cancer)', minAge: 85, rate: 0.67
      },

      {
        carrier: 'Bankers Fidelity', states: ['IL', 'LA', 'NC', 'NV', 'PA', 'TX'], category: 'ancillary',
        product: 'Vantage Recovery (Short-Term Care)', rate: 0.625
      },
      {
        carrier: 'Bankers Fidelity', states: ['AZ', 'OH'], category: 'ancillary',
        product: 'Vantage Recovery (Short-Term Care)', rate: 0.525
      },

      {
        carrier: 'Bankers Fidelity', states: ALL, category: 'final_expense',
        product: 'LifeVantage Secure Final Expense Whole Life', minAge: 45, maxAge: 75, rate: 1.40
      },
      {
        carrier: 'Bankers Fidelity', states: ALL, category: 'final_expense',
        product: 'LifeVantage Secure Final Expense Whole Life', minAge: 76, maxAge: 85, rate: 0.90
      }
    ]);
  }());

  // ===========================================================================
  // HEARTLAND NATIONAL - GA1 level - 9 month advance
  //
  // Read from all 10 pages of the schedule. Pages 7-9 are blank. The product on
  // page 2 (form 93017) is Secure Advantage Flex - its name appears only in a
  // logo image, which is why flat text extraction could not identify it.
  // ===========================================================================
  (function heartland() {
    // Medicare Supplement is not advanced at these ages even though the carrier
    // advances 9 months normally, so those rules override the advance to 0.
    var noAdvance = 'Heartland does not advance commissions on Medicare Supplement policies for under 65 or 81+ policyholders, so this pays as-earned.';

    // --- Simply Secure Cancer, Heart Attack & Stroke (page 1) ---------------
    add([
      {
        carrier: 'Heartland', states: ['AZ', 'IL', 'LA', 'NC', 'NV', 'OH', 'PA', 'TX', 'VA'], category: 'ancillary',
        product: 'Simply Secure Cancer, Heart Attack & Stroke', minAge: 18, maxAge: 84, rate: 0.80
      },
      {
        carrier: 'Heartland', states: ['AZ', 'IL', 'LA', 'NC', 'NV', 'OH', 'PA', 'TX', 'VA'], category: 'ancillary',
        product: 'Simply Secure Cancer, Heart Attack & Stroke', minAge: 85, maxAge: 90, rate: 0.60
      },
      {
        carrier: 'Heartland', states: ['FL'], category: 'ancillary',
        product: 'Simply Secure Cancer, Heart Attack & Stroke', minAge: 18, maxAge: 84, rate: 0.65
      },
      {
        carrier: 'Heartland', states: ['FL'], category: 'ancillary',
        product: 'Simply Secure Cancer, Heart Attack & Stroke', minAge: 85, maxAge: 90, rate: 0.45
      }
    ]);

    // --- Secure Advantage Flex hospital coverage (page 2, form 93017) -------
    add([
      {
        carrier: 'Heartland', states: ['IL', 'LA', 'NC', 'NV', 'PA', 'TX'], category: 'ancillary',
        product: 'Secure Advantage Flex (Hospital Coverage)', maxAge: 80, rate: 0.60
      },
      {
        carrier: 'Heartland', states: ['IL', 'LA', 'NC', 'NV', 'PA', 'TX'], category: 'ancillary',
        product: 'Secure Advantage Flex (Hospital Coverage)', minAge: 81, maxAge: 85, rate: 0.40
      },
      {
        carrier: 'Heartland', states: ['AZ', 'FL', 'OH', 'VA'], category: 'ancillary',
        product: 'Secure Advantage Flex (Hospital Coverage)', maxAge: 80, rate: 0.55
      },
      {
        carrier: 'Heartland', states: ['AZ', 'FL', 'OH', 'VA'], category: 'ancillary',
        product: 'Secure Advantage Flex (Hospital Coverage)', minAge: 81, maxAge: 85, rate: 0.35
      }
    ]);

    // --- Secure Choice Short-Term Home Health Care (page 10) ----------------
    add([
      {
        carrier: 'Heartland', states: ['AZ', 'IL', 'LA', 'NC', 'NV', 'OH', 'PA', 'TX', 'VA'], category: 'ancillary',
        product: 'Secure Choice Short-Term Home Health Care', minAge: 40, maxAge: 75, rate: 0.55
      },
      {
        carrier: 'Heartland', states: ['AZ', 'IL', 'LA', 'NC', 'NV', 'OH', 'PA', 'TX', 'VA'], category: 'ancillary',
        product: 'Secure Choice Short-Term Home Health Care', minAge: 76, rate: 0.50
      }
    ]);

    // --- Medicare Supplement (pages 3-6, eff. 06/01/2019) -------------------
    // Our appointed states on this schedule: NC, OH, PA.
    function hms(states, product, bands) {
      bands.forEach(function (b) {
        var rule = {
          carrier: 'Heartland', states: states, category: 'medicare_supplement',
          product: product, minAge: b[0], maxAge: b[1], rate: b[2]
        };
        // Under 65 and 81+ are not advanced.
        if ((b[1] != null && b[1] <= 64) || (b[0] != null && b[0] >= 81)) {
          rule.advanceMonths = 0;
          rule.note = noAdvance;
        }
        add([rule]);
      });
    }

    // North Carolina. The 0-64 table sits inside the PLAN A box on the page -
    // Plan G and Plan N have no under-65 rate here.
    hms(['NC'], 'Medicare Supplement - Plan A',
      [[null, 64, 0.009], [65, 80, 0.016], [81, null, 0.016]]);
    hms(['NC'], 'Medicare Supplement - Plan G',
      [[65, 80, 0.18], [81, null, 0.04]]);
    hms(['NC'], 'Medicare Supplement - Plan N',
      [[65, 80, 0.20], [81, null, 0.0925]]);

    // Ohio has no under-65 rates on any plan.
    hms(['OH'], 'Medicare Supplement - Plan A',
      [[65, 80, 0.028], [81, null, 0.028]]);
    hms(['OH'], 'Medicare Supplement - Plans C & G',
      [[65, 80, 0.19], [81, null, 0.05]]);
    hms(['OH'], 'Medicare Supplement - Plan N',
      [[65, 80, 0.21], [81, null, 0.1025]]);

    // Pennsylvania. GI business pays 4% to the writing agent, years 1-6.
    hms(['PA'], 'Medicare Supplement - Plans A, B, C, G',
      [[null, 64, 0.016], [65, 80, 0.18], [81, null, 0.04]]);
    hms(['PA'], 'Medicare Supplement - Plan N',
      [[null, 64, 0.016], [65, 80, 0.20], [81, null, 0.0925]]);
  }());

  // ===========================================================================
  // GTL - 9 month advance
  //
  // Source is the "GTL Commission Rates" panel from the carrier portal, which
  // lists first-year/renewal pairs by product code and nothing else. It carries
  // NO state breakdown and NO age bands, so every rule below is written to all
  // appointed states at all ages and is flagged for verification. Several
  // products on the panel show no rate at all and are therefore not loaded.
  //
  // GTL's advance is a flat 9 months for every product, so the product category
  // below does not affect the calculation.
  // ===========================================================================
  (function gtl() {
    // This panel is what GTL provides - there is no fuller commission schedule to
    // check against - so the rules are not flagged for verification. The note is
    // kept so the reader knows the source carries no state or age breakdown.
    var src = 'GTL supplies a rates panel rather than a commission schedule, so this first-year rate carries no state or age breakdown.';

    [
      ['24HR', 0.45, 'ancillary'],
      ['ADV+', 0.50, 'ancillary'],
      ['Cancer 2.0', 0.45, 'ancillary'],
      ['CP+', 0.55, 'ancillary'],
      ['Heritage', 0.80, 'ancillary'],
      ['HHC', 0.60, 'ancillary'],
      ['MedSup', 0.23, 'medicare_supplement'],
      ['PCare', 0.45, 'ancillary'],
      ['RecoverCash', 0.60, 'ancillary']
    ].forEach(function (row) {
      add([{
        carrier: 'GTL', states: ALL, category: row[2],
        product: row[0], rate: row[1],
        note: row[0] === 'ADV+'
          ? src + ' The panel also shows "N25" against this product; its meaning is not established.'
          : src
      }]);
    });
  }());


  // ===========================================================================
  // UNITED AMERICAN INSURANCE COMPANY  (Level 01, Non-Lead Contract) - no advance
  //
  // Three schedules, one per product family, all written at LEVEL 01:
  //   1H96  Medicare Supplement       (rev. 03-01-22)
  //   1H97  Other Health Products     (effective 01-01-2018)
  //   1L98  Life & Annuity Products   (effective 01-01-2018)
  //
  // Each schedule gives a STANDARD rate plus state-specific overrides. Per the
  // schedule footer, "Standard Rates shall apply unless state specific rates are
  // provided herein", so a state we are appointed in that is not named in an
  // override takes the standard rate. Only overrides naming one of our states
  // are reproduced below; the rest (IN, WA, WV, KS, MT, MO, ME, CO, MD, SD, NH)
  // are outside our licensing.
  //
  // The Medicare Supplement schedule splits under-65 disability business two
  // ways - medically underwritten versus open enrollment / guaranteed issue /
  // ESRD - at very different rates. Age alone cannot tell those apart, so the
  // basis is carried in the product name and the agent chooses it.
  // ===========================================================================
  (function unitedAmerican() {
    var UA = 'United American';

    // Applies to every United American product.
    var CARD = 'Commission is 3% less when the initial premium payment is made by credit or debit card.';
    var PARTB = 'No commission is paid on the portion of premium attributable to the Medicare Part B deductible. Plans C, F and HDF are closed to newly eligible beneficiaries on or after 1/1/2020. ' + CARD;
    var UW = 'Under age 65 disability business, medically underwritten. ' + CARD;
    var OE = 'Under age 65 disability business taken on an open enrollment, guaranteed issue or ESRD basis. ' + CARD;
    var CODE = 'United American identifies this product by its schedule code only. ' + CARD;

    // --- 1H96  Medicare Supplement, age 65 and over --------------------------
    add([
      {
        carrier: UA, states: ALL, category: 'medicare_supplement',
        product: 'Medicare Supplement A, B, C, D, F, G, MC48 - Age 65+',
        minAge: 65, rate: 0.13, note: PARTB
      },
      {
        carrier: UA, states: ['AZ', 'CA', 'FL', 'IL', 'LA', 'NC', 'NJ', 'NV', 'OH', 'PA', 'TX', 'VA'], category: 'medicare_supplement',
        product: 'Medicare Supplement HDF & HDG - Age 65+',
        minAge: 65, rate: 0.10, note: PARTB
      },
      {
        carrier: UA, states: ['ID'], category: 'medicare_supplement',
        product: 'Medicare Supplement HDF & HDG - Age 65+',
        minAge: 65, rate: 0.13, note: PARTB
      },
      {
        carrier: UA, states: ALL, category: 'medicare_supplement',
        product: 'Medicare Supplement K, L, N - Age 65+ (Attained Age)',
        minAge: 65, maxAge: 69, rate: 0.18, note: PARTB
      },
      {
        carrier: UA, states: ALL, category: 'medicare_supplement',
        product: 'Medicare Supplement K, L, N - Age 65+ (Attained Age)',
        minAge: 70, maxAge: 74, rate: 0.13, note: PARTB
      },
      {
        carrier: UA, states: ALL, category: 'medicare_supplement',
        product: 'Medicare Supplement K, L, N - Age 65+ (Attained Age)',
        minAge: 75, rate: 0.08, note: PARTB
      },
      {
        carrier: UA, states: ['AZ', 'CA', 'FL', 'IL', 'LA', 'NC', 'NJ', 'NV', 'OH', 'PA', 'TX', 'VA'], category: 'medicare_supplement',
        product: 'Medicare Supplement K, L, N - Age 65+ (Issue Age)',
        minAge: 65, maxAge: 69, rate: 0.15, note: PARTB
      },
      {
        carrier: UA, states: ['AZ', 'CA', 'FL', 'IL', 'LA', 'NC', 'NJ', 'NV', 'OH', 'PA', 'TX', 'VA'], category: 'medicare_supplement',
        product: 'Medicare Supplement K, L, N - Age 65+ (Issue Age)',
        minAge: 70, maxAge: 74, rate: 0.13, note: PARTB
      },
      {
        carrier: UA, states: ['AZ', 'CA', 'FL', 'IL', 'LA', 'NC', 'NJ', 'NV', 'OH', 'PA', 'TX', 'VA'], category: 'medicare_supplement',
        product: 'Medicare Supplement K, L, N - Age 65+ (Issue Age)',
        minAge: 75, rate: 0.11, note: PARTB
      },
      {
        carrier: UA, states: ['ID'], category: 'medicare_supplement',
        product: 'Medicare Supplement K, L, N - Age 65+ (Issue Age)',
        minAge: 65, rate: 0.13, note: PARTB
      },
    ]);

    // --- 1H96  Under 65 disability, medically underwritten -------------------
    add([
      {
        carrier: UA, states: ALL, category: 'medicare_supplement',
        product: 'Medicare Supplement A, B, C, D, F, G, MC48 - Under 65 Disability (Underwritten)',
        maxAge: 64, rate: 0.13, note: UW
      },
      {
        carrier: UA, states: ALL, category: 'medicare_supplement',
        product: 'Medicare Supplement HDF & HDG - Under 65 Disability (Underwritten)',
        maxAge: 64, rate: 0.10, note: UW
      },
      {
        carrier: UA, states: ALL, category: 'medicare_supplement',
        product: 'Medicare Supplement K, L, N - Under 65 Disability (Underwritten)',
        maxAge: 64, rate: 0.10, note: UW
      },
    ]);

    // --- 1H96  Under 65 disability, open enrollment / GI / ESRD --------------
    // The standard rate here is 0%; only FL, ID, CA and IL pay anything.
    add([
      {
        carrier: UA, states: ['AZ', 'LA', 'NC', 'NJ', 'NV', 'OH', 'PA', 'TX', 'VA'], category: 'medicare_supplement',
        product: 'Medicare Supplement A, B, C, D, F, G, MC48 - Under 65 Disability (OE/GI/ESRD)',
        maxAge: 64, rate: 0, note: OE
      },
      {
        carrier: UA, states: ['FL'], category: 'medicare_supplement',
        product: 'Medicare Supplement A, B, C, D, F, G, MC48 - Under 65 Disability (OE/GI/ESRD)',
        maxAge: 64, rate: 0.032, note: OE
      },
      {
        carrier: UA, states: ['ID'], category: 'medicare_supplement',
        product: 'Medicare Supplement A, B, C, D, F, G, MC48 - Under 65 Disability (OE/GI/ESRD)',
        maxAge: 64, rate: 0.13, note: OE
      },
      {
        carrier: UA, states: ['CA', 'IL'], category: 'medicare_supplement',
        product: 'Medicare Supplement A, B, C, D, F, G, MC48 - Under 65 Disability (OE/GI/ESRD)',
        maxAge: 64, rate: 0.13, note: OE
      },
      {
        carrier: UA, states: ['AZ', 'LA', 'NC', 'NJ', 'NV', 'OH', 'PA', 'TX', 'VA'], category: 'medicare_supplement',
        product: 'Medicare Supplement HDF & HDG - Under 65 Disability (OE/GI/ESRD)',
        maxAge: 64, rate: 0, note: OE
      },
      {
        carrier: UA, states: ['FL'], category: 'medicare_supplement',
        product: 'Medicare Supplement HDF & HDG - Under 65 Disability (OE/GI/ESRD)',
        maxAge: 64, rate: 0.025, note: OE
      },
      {
        carrier: UA, states: ['ID'], category: 'medicare_supplement',
        product: 'Medicare Supplement HDF & HDG - Under 65 Disability (OE/GI/ESRD)',
        maxAge: 64, rate: 0.13, note: OE
      },
      {
        carrier: UA, states: ['CA', 'IL'], category: 'medicare_supplement',
        product: 'Medicare Supplement HDF & HDG - Under 65 Disability (OE/GI/ESRD)',
        maxAge: 64, rate: 0.10, note: OE
      },
      {
        carrier: UA, states: ['AZ', 'LA', 'NC', 'NJ', 'NV', 'OH', 'PA', 'TX', 'VA'], category: 'medicare_supplement',
        product: 'Medicare Supplement K, L, N - Under 65 Disability (OE/GI/ESRD)',
        maxAge: 64, rate: 0, note: OE
      },
      {
        carrier: UA, states: ['FL'], category: 'medicare_supplement',
        product: 'Medicare Supplement K, L, N - Under 65 Disability (OE/GI/ESRD)',
        maxAge: 64, rate: 0.027, note: OE
      },
      {
        carrier: UA, states: ['ID'], category: 'medicare_supplement',
        product: 'Medicare Supplement K, L, N - Under 65 Disability (OE/GI/ESRD)',
        maxAge: 64, rate: 0.13, note: OE
      },
      {
        carrier: UA, states: ['CA', 'IL'], category: 'medicare_supplement',
        product: 'Medicare Supplement K, L, N - Under 65 Disability (OE/GI/ESRD)',
        maxAge: 64, rate: 0.08, note: OE
      },
    ]);

    // --- 1H97  Other Health Products -----------------------------------------
    // The schedule names these products by their carrier code only, so that is
    // what the dropdown shows. CANB is listed for MT and NH alone and carries no
    // standard rate, so it is not loaded.
    add([
      {
        carrier: UA, states: ['AZ', 'FL', 'ID', 'IL', 'LA', 'NC', 'NJ', 'NV', 'OH', 'PA', 'TX', 'VA'],
        category: 'ancillary', product: 'MMGAP', rate: 0.15, note: CODE
      },
      {
        carrier: UA, states: ['CA'], category: 'ancillary',
        product: 'MMGAP', rate: 0.03, note: CODE
      },
      {
        carrier: UA, states: ALL, category: 'ancillary',
        product: 'CILS', rate: 0.30, note: CODE
      },
      {
        carrier: UA, states: ['FL'], category: 'ancillary',
        product: 'CANLS', rate: 0.30,
        note: 'The schedule lists CANLS for Florida only and gives it no standard rate. ' + CODE
      },
      {
        carrier: UA, states: ALL, category: 'ancillary',
        product: 'CANLS-2', rate: 0.40, note: CODE
      },
      {
        carrier: UA, states: ALL, category: 'ancillary',
        product: 'UA250', rate: 0.30, note: CODE
      },
      {
        carrier: UA, states: ['CA'], category: 'ancillary',
        product: 'INDEM1', rate: 0.10,
        note: 'The schedule lists INDEM1 for California only and gives it no standard rate. ' + CODE
      }
    ]);

    // --- 1L98  Life & Annuity Products ---------------------------------------
    // Standard rates only - the schedule's single state override (MD) is outside
    // our licensing.
    add([
      {
        carrier: UA, states: ALL, category: 'life',
        product: 'Fundamental Life - 10 Year Renewable Term',
        minAge: 0, maxAge: 60, rate: 0.65, note: CARD
      },
      {
        carrier: UA, states: ALL, category: 'life',
        product: 'Fundamental Life - 10 Year & 20 Year Term',
        minAge: 20, maxAge: 70, rate: 0.20, note: CARD
      },
      {
        carrier: UA, states: ALL, category: 'final_expense',
        product: 'Final Expense Whole Life',
        minAge: 50, maxAge: 74, rate: 0.90, note: CARD
      },
      {
        carrier: UA, states: ALL, category: 'final_expense',
        product: 'Final Expense Whole Life',
        minAge: 75, maxAge: 80, rate: 0.80, note: CARD
      },
      {
        carrier: UA, states: ALL, category: 'final_expense',
        product: 'Final Expense Whole Life GET/GEU',
        minAge: 50, maxAge: 74, rate: 0.80, note: CARD
      },
      {
        carrier: UA, states: ALL, category: 'final_expense',
        product: 'Final Expense Juvenile Whole Life',
        minAge: 0, maxAge: 18, rate: 0.90, note: CARD
      },
      {
        carrier: UA, states: ALL, category: 'life',
        product: 'Accidental Death Policy (ADP)',
        minAge: 18, maxAge: 68, rate: 0,
        note: 'The schedule shows 0.00% in every policy year for ADP - no commission is paid on this product. ' + CARD
      }
    ]);
  }());


  // ===========================================================================
  // UNITEDHEALTHCARE  (AARP Medicare Supplement) - 9 month advance
  //
  // Source: "2026 AARP Medicare Supplement Insurance Plans / Age 65+ Commission
  // Schedule", Exhibit 3 of the UnitedHealthcare agent agreement amendment dated
  // September 9, 2025. For applicant signature dates on or after 10/01/2025 and
  // policy effective dates on or after 01/01/2026.
  //
  // UnitedHealthcare pays a FLAT DOLLAR amount per policy year rather than a
  // percentage of premium, so these rules carry `flatAmount` (the policy-year-1
  // amount) instead of `rate`. Premium does not enter the calculation.
  //
  // Amounts are Agent-level and "net of compensation payable to all lower sales
  // levels".
  //
  // Four of our states are AREA-RATED by the applicant's residential ZIP code -
  // Florida (4 areas), Louisiana (2), Nevada (2) and Pennsylvania (3). Those
  // rules carry an `area` number and are matched against the ZIP chart in
  // data/zip-areas.js.
  //
  // Only policy year 1 is modeled, as everywhere else in this file. Note that
  // Ohio and Texas band their renewal years 2-7 and 8-10 rather than 2-6 and
  // 7-10; that distinction only affects renewal years.
  //
  // This is the schedule for AARP plans insured by UnitedHealthcare Insurance
  // Company. The separate, much lower schedule for plans insured by
  // UnitedHealthcare Insurance Company OF AMERICA is deliberately not loaded -
  // it applies only to agents "specifically authorized by way of a separate
  // notice from the Company", which we have not confirmed. See SOURCES.md.
  // ===========================================================================
  (function unitedHealthcare() {
    var UHC = 'UnitedHealthcare';
    var PREFIX = 'AARP Medicare Supplement - ';

    // Year-1 Agent-level amounts, age 65+. Each entry is
    //   [states, area (null when the state is not area-rated), plan label, amount]
    var SCHEDULE = [
      [['AZ', 'IL', 'NC'], null, 'Plans B, C, D, F, G, Select G', 315.00],
      [['AZ', 'IL', 'NC'], null, 'Plans N, Select N', 252.00],
      [['AZ', 'IL', 'NC'], null, 'Plans A, K, L', 126.00],

      [['ID'], null, 'Plans B, C, F, G', 100.00],
      [['ID'], null, 'Plan N', 50.00],
      [['ID'], null, 'Plans A, K, L', 0],

      [['VA'], null, 'Plans B, C, F, G, Select G', 360.00],
      [['VA'], null, 'Plans N, Select N', 288.00],
      [['VA'], null, 'Plans A, K, L', 96.00],

      [['OH', 'TX'], null, 'Plans B, C, D, F, G, Select G', 315.00],
      [['OH', 'TX'], null, 'Plans N, Select N', 252.00],
      [['OH', 'TX'], null, 'Plans A, K, L', 126.00],

      [['CA'], null, 'Plans B, C, F, G', 360.00],
      [['CA'], null, 'Plan N', 288.00],
      [['CA'], null, 'Plans A, K, L', 144.00],

      [['NJ'], null, 'Plans B, C, D, F, G', 510.00],
      [['NJ'], null, 'Plan N', 408.00],
      [['NJ'], null, 'Plans A, K, L', 126.00],

      [['FL'], 1, 'Plans B, C, F, G, Select G', 582.00],
      [['FL'], 1, 'Plans N, Select N', 397.50],
      [['FL'], 1, 'Plans A, K, L', 198.75],
      [['FL'], 1, 'High-Deductible G', 141.50],
      [['FL'], 2, 'Plans B, C, F, G, Select G', 468.25],
      [['FL'], 2, 'Plans N, Select N', 320.50],
      [['FL'], 2, 'Plans A, K, L', 160.25],
      [['FL'], 2, 'High-Deductible G', 114.25],
      [['FL'], 3, 'Plans B, C, F, G, Select G', 431.00],
      [['FL'], 3, 'Plans N, Select N', 295.00],
      [['FL'], 3, 'Plans A, K, L', 147.50],
      [['FL'], 3, 'High-Deductible G', 105.00],
      [['FL'], 4, 'Plans B, C, F, G, Select G', 443.25],
      [['FL'], 4, 'Plans N, Select N', 303.25],
      [['FL'], 4, 'Plans A, K, L', 151.75],
      [['FL'], 4, 'High-Deductible G', 108.00],

      [['LA'], 1, 'Plans B, C, F, G, Select G', 315.00],
      [['LA'], 1, 'Plans N, Select N', 252.00],
      [['LA'], 1, 'Plans A, K, L', 126.00],
      [['LA'], 2, 'Plans B, C, F, G, Select G', 255.00],
      [['LA'], 2, 'Plans N, Select N', 204.00],
      [['LA'], 2, 'Plans A, K, L', 102.00],

      [['NV'], 1, 'Plans B, C, F, G', 360.00],
      [['NV'], 1, 'Plan N', 288.00],
      [['NV'], 1, 'Plans A, K, L', 96.00],
      [['NV'], 2, 'Plans B, C, F, G', 270.00],
      [['NV'], 2, 'Plan N', 216.00],
      [['NV'], 2, 'Plans A, K, L', 78.00],

      [['PA'], 1, 'Plans B, C, F, G', 360.00],
      [['PA'], 1, 'Plan N', 288.00],
      [['PA'], 1, 'Plans A, K, L', 144.00],
      [['PA'], 2, 'Plans B, C, F, G', 315.00],
      [['PA'], 2, 'Plan N', 252.00],
      [['PA'], 2, 'Plans A, K, L', 126.00],
      [['PA'], 3, 'Plans B, C, F, G', 255.00],
      [['PA'], 3, 'Plan N', 204.00],
      [['PA'], 3, 'Plans A, K, L', 102.00]
    ];

    // Under-65 treatment, from the schedule's condition (g): "Commissions are
    // not payable for any individual/applicant who is under the age of 65 as of
    // their plan effective date except as noted in the following states where
    // required". Of our states that exception list names CA, FL, ID, IL and PA.
    //
    //   full   - the age 65+ amount applies
    //   0.05   - PA: "for years 1-6, commissions for all levels will be paid at
    //            5% of the 65+ rates"
    //   none   - not payable
    var UNDER65 = {
      FL: 1, ID: 1, IL: 1,
      CA: 1,     // but only during the first six months of Part B enrollment
      PA: 0.05
    };

    var UNDER65_NOTE = {
      CA: 'Payable for an under-65 applicant only during the first six months of Medicare Part B enrollment, at the age 65+ amount. No commission is payable beyond year 6.',
      PA: 'Under-65 business in Pennsylvania is paid at 5% of the age 65+ amount for years 1-6. No commission is payable beyond year 6.',
      FL: 'Florida is one of the states where under-65 business is payable, at the age 65+ amount.',
      ID: 'Idaho is one of the states where under-65 business is payable, at the age 65+ amount.',
      IL: 'Illinois is one of the states where under-65 business is payable, at the age 65+ amount.'
    };

    var NOT_PAYABLE = 'The schedule does not pay commission on an applicant under age 65 in this state.';

    var BASE = 'Flat Agent-level amount for policy year 1, not a percentage of premium. Amounts are net of compensation payable to lower sales levels.';
    var AREA_NOTE = 'The amount depends on the applicant’s permanent residential ZIP code.';

    SCHEDULE.forEach(function (row) {
      var states = row[0];
      var area = row[1];
      var product = PREFIX + row[2];
      var amount = row[3];

      states.forEach(function (state) {
        var note = BASE + (area === null ? '' : ' ' + AREA_NOTE);

        var age65 = {
          carrier: UHC, states: [state], category: 'medicare_supplement',
          product: product, minAge: 65, flatAmount: amount, note: note
        };
        if (area !== null) { age65.area = area; }
        add([age65]);

        var factor = UNDER65[state];
        var under = {
          carrier: UHC, states: [state], category: 'medicare_supplement',
          product: product, maxAge: 64,
          flatAmount: factor ? round2(amount * factor) : 0,
          note: note + ' ' + (factor ? UNDER65_NOTE[state] : NOT_PAYABLE)
        };
        if (area !== null) { under.area = area; }
        add([under]);
      });
    });
  }());


  // ===========================================================================
  // ANTHEM BLUE CROSS  (California only) - 9 month advance
  //
  // Source: "CALIFORNIA Medicare Supplement Commission Schedule, Effective
  // March 1, 2026" (2026 March_CA MedSup schedule final, lbah12162025tg01142026).
  // Applies to individual Medicare Supplement policies with a coverage effective
  // date on or after 03/01/2026.
  //
  // We write Anthem in California only, so every rule below is CA.
  //
  // Like UnitedHealthcare, Anthem pays a flat dollar amount per policy year
  // rather than a percentage of premium, so these rules carry `flatAmount`.
  // The schedule states the 65+ figures as annual amounts paid monthly
  // ("$720.00/12 = $60 a month").
  //
  // The 65+ table splits by ENROLLMENT TYPE, and the gap is threefold - $720 on
  // open enrollment or underwritten business against $240 on guaranteed issue.
  // Age cannot distinguish those, so the enrollment type is carried in the
  // product name and the agent picks it.
  // ===========================================================================
  (function anthemBlueCross() {
    var ANTHEM = 'Anthem Blue Cross';
    var PLANS = 'Plans A, F, Innovative F, G, N';

    var BASE = 'Flat amount for policy year 1, not a percentage of premium. The schedule states 65+ figures as an annual rate paid monthly ($720.00/12 = $60 a month). Applies to coverage effective on or after 03/01/2026.';

    add([
      {
        carrier: ANTHEM, states: ['CA'], category: 'medicare_supplement',
        product: 'Medicare Supplement 65+ - ' + PLANS + ' (Open Enrollment or Underwritten)',
        minAge: 65, flatAmount: 720.00,
        note: BASE + ' Open enrollment covers applicants turning 65 or enrolling in Medicare Part B for the first time; underwritten covers applicants who go through medical underwriting and are approved.'
      },
      {
        carrier: ANTHEM, states: ['CA'], category: 'medicare_supplement',
        product: 'Medicare Supplement 65+ - ' + PLANS + ' (Guaranteed Issue)',
        minAge: 65, flatAmount: 240.00,
        note: BASE + ' Guaranteed issue covers applicants who have a GI right situation, apply within the required timeframe and are approved. It pays a third of the open enrollment / underwritten amount.'
      },

      // Pre-65 is not a commission at all - the schedule pays a flat $5 yearly
      // administrative fee for years 1-6. It is neither advanced nor paid
      // monthly, so the rule says so rather than letting the card divide it by
      // twelve.
      {
        carrier: ANTHEM, states: ['CA'], category: 'medicare_supplement',
        product: 'Medicare Supplement Pre-65 - ' + PLANS,
        maxAge: 64, flatAmount: 5.00,
        advanceMonths: 0, paidAnnually: true,
        note: 'Anthem pays no commission on pre-65 Medicare Supplement. The schedule pays a $5 yearly administrative fee for years 1 through 6, which is the figure shown. It is not advanced and not paid monthly.'
      }
    ]);
  }());


  // ===========================================================================
  // BLUE SHIELD OF CALIFORNIA  (California only) - no advance
  //
  // Supplied by the agency rather than read from a carrier schedule PDF: Plans
  // F, G and N pay a flat $480 first-year commission for any beneficiary aged
  // 65 or older. Like UnitedHealthcare and Anthem, this is a set dollar amount
  // rather than a percentage of premium.
  //
  // There is no advance arrangement on file and none is claimed, so `noAdvanceTerm`
  // keeps the advance section off the results card entirely - the $480 is the
  // whole answer.
  //
  // Nothing is on file for beneficiaries under 65, so the calculator returns
  // "not found" there rather than assuming the 65+ amount carries over. Nothing
  // is on file for renewal years or for any plan other than F, G and N either.
  // ===========================================================================
  add([
    {
      carrier: 'Blue Shield of California', states: ['CA'], category: 'medicare_supplement',
      product: 'Medicare Supplement - Plans F, G, N',
      minAge: 65, flatAmount: 480.00, noAdvanceTerm: true,
      note: 'Flat first-year commission, not a percentage of premium. Applies to any beneficiary aged 65 or older.'
    }
  ]);


  // ===========================================================================
  // EVEREST  (MGA2 Commission Level, HEAPED) - advance term not on file
  //
  // Two schedules, both revised 08/15/2026:
  //   Hospital Indemnity Plan
  //   Cancer, Heart Attack & Stroke
  //
  // Each gives Year 1 and Years 2+ by state group and issue age. Only Year 1 is
  // loaded, as everywhere else in this file. Years 2+ is a flat 6.25% on
  // Hospital Indemnity and 3.25% on Cancer/Heart Attack & Stroke.
  //
  // Everest groups the states four ways. Three of our appointed states - CA, PA
  // and VA - appear in NO group on either schedule, so Everest is not offered
  // there and the calculator returns "not found". The schedules omit the same
  // seven states throughout (CA, KS, NM, NY, PA, UT, VA), which reads as the
  // set where the product is not filed.
  //
  // The two schedules band age differently: Hospital Indemnity stops at 85,
  // Cancer/Heart Attack & Stroke at 90. Above those ages there is no rate.
  // ===========================================================================
  (function everest() {
    var EV = 'Everest';

    // Everest's four state groups, reduced to the states we are appointed in.
    // Group 3 (SD, WA) contains none of ours and is therefore absent.
    var G1 = ['AZ', 'ID', 'IL', 'LA', 'NC', 'NV', 'TX'];
    var G2 = ['FL', 'OH'];
    var G4 = ['NJ'];

    var HI_NOTE = 'MGA2 heaped level, year 1. Renewal years 2+ pay 6.25%. Policy and application fees are not commissionable, and commission is not payable on an approved premium increase.';
    var CHAS_NOTE = 'MGA2 heaped level, year 1. Renewal years 2+ pay 3.25%. Policy and application fees are not commissionable, and commission is not payable on an approved premium increase.';

    // [product, note, maxIssueAge, [[states, rate 0-80, rate upper band], ...]]
    [
      ['Hospital Indemnity', HI_NOTE, 85, [
        [G1, 0.76, 0.64],
        [G2, 0.56, 0.44],
        [G4, 0.16, 0.16]
      ]],
      ['Cancer, Heart Attack & Stroke', CHAS_NOTE, 90, [
        [G1, 1.00, 0.88],
        [G2, 0.80, 0.68],
        [G4, 0.40, 0.28]
      ]]
    ].forEach(function (schedule) {
      var product = schedule[0];
      var note = schedule[1];
      var maxAge = schedule[2];

      schedule[3].forEach(function (band) {
        add([
          {
            carrier: EV, states: band[0], category: 'ancillary',
            product: product, minAge: 0, maxAge: 80, rate: band[1], note: note
          },
          {
            carrier: EV, states: band[0], category: 'ancillary',
            product: product, minAge: 81, maxAge: maxAge, rate: band[2],
            note: note + ' Issue ages ' + 81 + '-' + maxAge + ' band; the schedule carries no rate above age ' + maxAge + '.'
          }
        ]);
      });
    });
  }());


  // ===========================================================================
  // NCD  (SGA contract level) - no advance, paid as earned
  //
  // Source: "Compensation Schedule and Contract Level Requirements - All
  // Products | SGA Contract Level", effective 07/09/2026. One page, one table:
  // five contract levels against three products. We are SGA, the top level.
  //
  // The schedule carries NO state breakdown and NO age bands - one rate per
  // product, full stop - so these rules are written to all appointed states at
  // all ages. Unlike the GTL panel, this is the carrier's own schedule rather
  // than a portal screenshot, so the absence of that detail is the schedule's
  // actual content rather than a gap in what we were given.
  //
  // The table's "New members per year" and "New revenue per year" columns are
  // the production requirements for holding each level, not commission, and are
  // deliberately not modeled.
  // ===========================================================================
  (function ncd() {
    var FEES = 'Commission on dental and vision is paid on premium only - NWFA Association fees are not commissionable. Accident-only enrollments do pay commission on the NWFA Association.';
    var FLAT = 'SGA contract level. The schedule carries one rate per product with no state or age breakdown.';

    [
      ['MetLife Dental', 0.24],
      ['VSP Vision', 0.37],
      ['AccidentPrime', 0.39]
    ].forEach(function (row) {
      add([{
        carrier: 'NCD', states: ALL, category: 'ancillary',
        product: row[0], rate: row[1],
        note: FLAT + ' ' + FEES
      }]);
    });
  }());


  // ===========================================================================
  // UNL - 9 month advance on all products
  //
  // Source: "Mohr Insurance Services UNL Commissions with Ranks.xlsx", five
  // sheets, one per product. Each sheet lists every UNL rank from street level
  // upward; the row shaded blue and labelled "Mohr Insurance Services Comps" is
  // ours, and it is the only row loaded. Our rank differs by product - 60 on
  // Cancer Shield, 47 on Dental Shield, 60 on Home Health Care, 75 on Hospital
  // Indemnity Shield and 50 on the G.I. Hospital Indemnity Shield.
  //
  // Each sheet's header names the "Basic States" its rates apply to, at a 50%
  // or 55% loss ratio, and then adds a note naming states that "have different
  // loss ratios and will have a lower commission percentage" WITHOUT giving the
  // figure. Those states get no rule - loading the basic-state rate there would
  // overstate the commission. The affected combinations are noted in
  // data/SOURCES.md.
  //
  // California and New Jersey appear on no sheet at all.
  // ===========================================================================
  (function unl() {
    var UNL = 'UNL';

    // Basic states per product, reduced to the states we are appointed in.
    var CANCER = ['AZ', 'FL', 'ID', 'IL', 'LA', 'NC', 'NV', 'PA', 'TX'];
    var DENTAL = ['AZ', 'FL', 'ID', 'IL', 'LA', 'NC', 'OH', 'PA', 'TX', 'VA'];
    var HHC = ['AZ', 'ID', 'IL', 'LA', 'NC', 'NV', 'OH', 'PA', 'TX'];
    var HOSP = ['FL', 'ID', 'IL', 'LA', 'NC', 'NV', 'OH', 'PA', 'TX'];
    var GI_HOSP = ['AZ', 'FL', 'ID', 'IL', 'LA', 'NC', 'NV', 'OH', 'PA', 'TX', 'VA'];

    function unlNote(rank, lossRatio, renewals) {
      return 'UNL rank ' + rank + ', our contracted level. Basic-state rate at a ' +
        lossRatio + '% loss ratio. Renewals: ' + renewals + '.';
    }

    var C = unlNote(60, 50, 'years 2-10 pay 17% at issue ages 18-75 and 14.5% at 76-85; years 11+ pay 12% and 9.5%');
    var D = unlNote(47, 50, 'years 2-5 pay 15% at issue ages 18-80 and 10% at 81-89; years 6+ pay 11% and 6%');
    var H = unlNote(60, 55, 'years 2+ pay 12%');
    var HI = unlNote(75, 50, 'years 2-10 pay 12.5% and years 11+ pay 6%, at both issue-age bands');
    var GI = unlNote(50, 55, 'years 2-10 pay 6% and years 11+ pay 5%, at both issue-age bands');

    add([
      {
        carrier: UNL, states: CANCER, category: 'ancillary',
        product: 'Cancer Shield 2.0', minAge: 18, maxAge: 75, rate: 0.65, note: C
      },
      {
        carrier: UNL, states: CANCER, category: 'ancillary',
        product: 'Cancer Shield 2.0', minAge: 76, maxAge: 85, rate: 0.60, note: C
      },

      {
        carrier: UNL, states: DENTAL, category: 'ancillary',
        product: 'Dental Shield 2.0 & DV', minAge: 18, maxAge: 80, rate: 0.525, note: D
      },
      {
        carrier: UNL, states: DENTAL, category: 'ancillary',
        product: 'Dental Shield 2.0 & DV', minAge: 81, maxAge: 89, rate: 0.475, note: D
      },

      {
        carrier: UNL, states: HHC, category: 'ancillary',
        product: 'Short-Term Home Health Care Shield', minAge: 55, maxAge: 85, rate: 0.70, note: H
      },

      {
        carrier: UNL, states: HOSP, category: 'ancillary',
        product: 'Hospital Indemnity Shield', minAge: 50, maxAge: 79, rate: 0.725, note: HI
      },
      {
        carrier: UNL, states: HOSP, category: 'ancillary',
        product: 'Hospital Indemnity Shield', minAge: 80, maxAge: 85, rate: 0.625, note: HI
      },

      {
        carrier: UNL, states: GI_HOSP, category: 'ancillary',
        product: 'G.I. Hospital Indemnity Shield', minAge: 50, maxAge: 79, rate: 0.45, note: GI
      },
      {
        carrier: UNL, states: GI_HOSP, category: 'ancillary',
        product: 'G.I. Hospital Indemnity Shield', minAge: 80, maxAge: 85, rate: 0.35, note: GI
      }
    ]);
  }());


  // ===========================================================================
  // HUMANA  (Medicare Supplement) - first year paid annually, no advance
  //
  // Source: Humana Producer Partnership Plan GHHN7GKEN 01/2027 B, Medicare
  // Supplement section (pages 30-44), for policies with effective dates on or
  // after 01/01/2027. Two product families with separate schedules:
  //
  //   Standard Core and Value - pages 31-35. Those rate tables are supplied as
  //                             images with no text layer and were read from
  //                             page renders.
  //   Achieve                 - pages 36-42, read by coordinate extraction.
  //
  // Humana splits Medicare Supplement three ways at once: by state, by issue
  // age (under 65 / 65-80 / 81+) and by ENROLLMENT TYPE - Open Enrollment,
  // Underwritten, Guaranteed Issue. The three often pay very differently;
  // California under 65 pays 5% on open enrollment and 0% underwritten, and
  // Illinois under 65 pays 11% on either against 1% guaranteed issue. Nothing
  // else in the calculator can identify the enrollment type, so each is its own
  // product and the agent picks it.
  //
  // Achieve additionally separates Plan N from the other plans, and pays
  // guaranteed-issue business a flat $25 - $50 in Pennsylvania - rather than a
  // percentage.
  //
  // THE ACHIEVE CONTRACT LEVEL IS AN ASSUMPTION. The schedule prints Level 4
  // and Level 5 side by side and states "Producers default to Level 4 unless
  // otherwise specified". Level 4 is loaded, the level is written into the
  // product name so it is visible at the point of use, and every Achieve rule
  // is flagged for verification. Level 5 pays about a point more throughout.
  //
  // Only policy year 1 is loaded. Humana pays the first year annually in one
  // payment rather than advancing it, so these rules carry `paidAnnually` and
  // the results card shows no advance and no monthly figure.
  //
  // Idaho and Nevada appear on the Standard Core and Value tables but on no
  // Achieve table.
  // ===========================================================================
  (function humana() {
    var H = 'Humana';
    var D25 = { flat: 25 };
    var D50 = { flat: 50 };

    var SCV_NOTE = 'Standard Core and Value schedule, policy year 1, paid annually in one payment. Subsequent years are paid monthly from the 13th month. Commission is not paid on premium increases, nor on the portion of premium covering the Part B deductible.';
    var ACH_NOTE = 'Achieve schedule at Level 4, policy year 1, paid annually in one payment. Humana prints Level 4 and Level 5 side by side and states that producers default to Level 4 unless otherwise specified - confirm our level, as Level 5 pays about a point more throughout.';

    var ENROLLMENT = ['Open Enrollment', 'Underwritten', 'Guaranteed Issue'];
    var BANDS = [
      { minAge: null, maxAge: 64 },
      { minAge: 65, maxAge: 80 },
      { minAge: 81, maxAge: null }
    ];

    function emit(product, state, band, value, note, verify) {
      var rule = {
        carrier: H, states: [state], category: 'medicare_supplement',
        product: product, paidAnnually: true, advanceMonths: 0, note: note
      };
      if (band.minAge != null) { rule.minAge = band.minAge; }
      if (band.maxAge != null) { rule.maxAge = band.maxAge; }
      if (value && typeof value === 'object') {
        rule.flatAmount = value.flat;
      } else {
        rule.rate = value;
      }
      if (verify) { rule.verify = true; }
      add([rule]);
    }

    // --- Standard Core and Value --------------------------------------------
    // state: [ under 65, ages 65-80, ages 81+ ], each [OE, Underwritten, GI].
    var STANDARD = {
      AZ: [[0, 0, 0], [0.22, 0.22, 0.03], [0.11, 0.11, 0.01]],
      CA: [[0.05, 0, 0], [0.22, 0.22, 0.22], [0.11, 0.11, 0.11]],
      FL: [[0.05, 0.05, 0.05], [0.22, 0.22, 0.22], [0.22, 0.22, 0.22]],
      ID: [[0.22, 0.22, 0.22], [0.22, 0.22, 0.22], [0.22, 0.22, 0.22]],
      IL: [[0.11, 0.11, 0.01], [0.22, 0.22, 0.03], [0.11, 0.11, 0.01]],
      LA: [[0, 0, 0], [0.22, 0.22, 0.03], [0.11, 0.11, 0.01]],
      NC: [[0, 0, 0], [0.22, 0.22, 0.03], [0.11, 0.11, 0.01]],
      NJ: [[0, 0, 0], [0.22, 0.22, 0.03], [0.11, 0.11, 0.01]],
      NV: [[0, 0, 0], [0.2, 0.2, 0.2], [0.1, 0.1, 0.1]],
      OH: [[0, 0, 0], [0.24, 0.24, 0.03], [0.12, 0.12, 0.01]],
      PA: [[0.04, 0.04, 0.04], [0.22, 0.22, 0.04], [0.11, 0.11, 0.04]],
      TX: [[0, 0, 0], [0.22, 0.22, 0.03], [0.11, 0.11, 0.01]],
      VA: [[0, 0, 0], [0.22, 0.22, 0.03], [0.22, 0.22, 0.03]],
    };

    Object.keys(STANDARD).forEach(function (state) {
      STANDARD[state].forEach(function (band, i) {
        band.forEach(function (value, e) {
          emit('Medicare Supplement Standard Core & Value - ' + ENROLLMENT[e],
            state, BANDS[i], value, SCV_NOTE, false);
        });
      });
    });

    // --- Achieve, Level 4 ----------------------------------------------------
    // state: [ under 65, ages 65-80, ages 81+ ], each [ plans excluding N,
    // Plan N ], each [OE, Underwritten, GI].
    var ACHIEVE = {
      AZ: [[[0, 0, 0], [0, 0, 0]], [[0.22, 0.22, D25], [0.26, 0.26, D25]], [[0.11, 0.11, D25], [0.13, 0.13, D25]]],
      CA: [[[0.05, 0, 0], [0.05, 0, 0]], [[0.22, 0.22, 0.22], [0.26, 0.26, 0.26]], [[0.11, 0.11, 0.11], [0.13, 0.13, 0.13]]],
      FL: [[[0.01, 0.01, 0.01], [0.01, 0.01, 0.01]], [[0.22, 0.22, 0.22], [0.26, 0.26, 0.26]], [[0.11, 0.11, 0.11], [0.13, 0.13, 0.13]]],
      IL: [[[0.11, 0.11, D25], [0.13, 0.13, D25]], [[0.22, 0.22, D25], [0.26, 0.26, D25]], [[0.11, 0.11, D25], [0.13, 0.13, D25]]],
      LA: [[[0, 0, 0], [0, 0, 0]], [[0.22, 0.22, D25], [0.26, 0.26, D25]], [[0.11, 0.11, D25], [0.13, 0.13, D25]]],
      NC: [[[0, 0, 0], [0, 0, 0]], [[0.22, 0.22, D25], [0.26, 0.26, D25]], [[0.11, 0.11, D25], [0.13, 0.13, D25]]],
      NJ: [[[0, 0, 0], [0, 0, 0]], [[0.22, 0.22, D25], [0.26, 0.26, D25]], [[0.11, 0.11, D25], [0.13, 0.13, D25]]],
      OH: [[[0, 0, 0], [0, 0, 0]], [[0.24, 0.24, D25], [0.29, 0.29, D25]], [[0.12, 0.12, D25], [0.145, 0.145, D25]]],
      PA: [[[0.01, 0.01, D50], [0.01, 0.01, D50]], [[0.22, 0.22, D50], [0.26, 0.26, D50]], [[0.11, 0.11, D50], [0.13, 0.13, D50]]],
      TX: [[[0, 0, 0], [0, 0, 0]], [[0.22, 0.22, D25], [0.26, 0.26, D25]], [[0.11, 0.11, D25], [0.13, 0.13, D25]]],
      VA: [[[0, 0, 0], [0, 0, 0]], [[0.22, 0.22, D25], [0.26, 0.26, D25]], [[0.11, 0.11, D25], [0.13, 0.13, D25]]],
    };

    var PLAN_GROUP = ['Plans excluding N', 'Plan N'];

    Object.keys(ACHIEVE).forEach(function (state) {
      ACHIEVE[state].forEach(function (band, i) {
        band.forEach(function (group, g) {
          group.forEach(function (value, e) {
            emit('Medicare Supplement Achieve (Level 4) - ' + PLAN_GROUP[g] + ', ' + ENROLLMENT[e],
              state, BANDS[i], value, ACH_NOTE, true);
          });
        });
      });
    });
  }());


  // ===========================================================================
  // MUTUAL OF OMAHA - three more schedules from the Contract Summary
  //
  // The Contract Summary listed seven schedules beyond Long Term Care. Three of
  // them are now on file and loaded here:
  //
  //   UN0036_0826   United of Omaha Life Insurance Company, Medicare
  //                 Supplement AM2, eff. 08/28/2026. Written in Delaware, Iowa,
  //                 Maine, Pennsylvania and Rhode Island only - of ours, just
  //                 PENNSYLVANIA.
  //   W24642_0826   United World Medicare Supplement R62, eff. 08/28/2026.
  //                 Written in CA, FL, KS, KY, MS, MO, NH, NJ, OR, RI and WA -
  //                 of ours, CALIFORNIA, FLORIDA and NEW JERSEY.
  //   MT0134_0926   Mutual of Omaha Insurance Company Hospital Indemnity Plan
  //                 V09, eff. 09/01/2026. National, so all 13 of our states.
  //
  // Neither Medicare Supplement schedule carries a general "all other states"
  // table: each is written state by state, and a state with no table is a state
  // the product is not sold in.
  //
  // Both split by REPLACEMENT TYPE as well as by age, and the three rows pay
  // very differently - an affiliate-company replacement earns 90% of what new
  // business earns, and guaranteed issue collapses to 2.5%. Nothing else in the
  // calculator can tell them apart, so each is its own product.
  //
  // Florida on the United World schedule is AREA-RATED BY ZIP, using 3-digit
  // prefixes rather than full ZIP codes. The chart is in data/zip-areas.js
  // under this carrier; UnitedHealthcare divides Florida quite differently.
  //
  // Only policy year 1 is loaded, as everywhere else in this file.
  // ===========================================================================
  (function mutualOfOmahaMore() {
    var MOO = 'Mutual of Omaha';

    var STD = 'Plans other than HDF, HDG & N';
    var HIGH = 'Plans HDF, HDG & N';
    var NEW = 'New Business or Internal/External Replacement';
    var AFF = 'Affiliate Company Replacement';
    var GI = 'Guaranteed Issue';
    var KIND = [NEW, AFF, GI];

    var AM2 = 'Medicare Supplement United of Omaha AM2 - ';
    var R62 = 'Medicare Supplement United World R62 - ';

    var AM2_NOTE = 'United of Omaha Life Insurance Company, schedule UN0036_0826 effective 08/28/2026. Commission is paid by Mutual of Omaha Insurance Company. This product is written in Delaware, Iowa, Maine, Pennsylvania and Rhode Island only.';
    var R62_NOTE = 'United World Medicare Supplement, schedule W24642_0826 effective 08/28/2026. This product is written in CA, FL, KS, KY, MS, MO, NH, NJ, OR, RI and WA only.';
    var FL_NOTE = R62_NOTE + ' Florida is area-rated: the rate depends on the applicant’s ZIP code. Florida merges guaranteed issue into the main row, so it pays the same as new business.';
    var NJ_U65 = ' New Jersey pays an under-65 commission on Plans C and D only; every other plan pays 0% under 65.';

    // --- Pennsylvania, United of Omaha AM2 ----------------------------------
    // [under 65, ages 65+] for each of New Business / Affiliate / GI.
    [
      [STD,  [[0.025, 0.0225, 0.025], [0.215, 0.1935, 0.025]]],
      [HIGH, [[0.025, 0.0225, 0.025], [0.255, 0.2295, 0.025]]]
    ].forEach(function (row) {
      var plans = row[0];
      row[1].forEach(function (band, b) {
        band.forEach(function (rate, k) {
          var rule = {
            carrier: MOO, states: ['PA'], category: 'medicare_supplement',
            product: AM2 + plans + ' - ' + KIND[k], rate: rate, note: AM2_NOTE
          };
          if (b === 0) { rule.maxAge = 64; } else { rule.minAge = 65; }
          add([rule]);
        });
      });
    });

    // --- California, United World R62 ---------------------------------------
    // [under 65, ages 65-80, ages 81+].
    [
      [STD,  [[0, 0, 0], [0.195, 0.14625, 0.025], [0.0975, 0.073125, 0.025]]],
      [HIGH, [[0, 0, 0], [0.235, 0.17625, 0.025], [0.1175, 0.088125, 0.025]]]
    ].forEach(function (row) {
      var plans = row[0];
      row[1].forEach(function (band, b) {
        band.forEach(function (rate, k) {
          var rule = {
            carrier: MOO, states: ['CA'], category: 'medicare_supplement',
            product: R62 + plans + ' - ' + KIND[k], rate: rate, note: R62_NOTE
          };
          if (b === 0) { rule.maxAge = 64; }
          if (b === 1) { rule.minAge = 65; rule.maxAge = 80; }
          if (b === 2) { rule.minAge = 81; }
          add([rule]);
        });
      });
    });

    // --- New Jersey, United World R62 ---------------------------------------
    [
      [STD,  [[0.025, 0.0225, 0.025], [0.23, 0.207, 0.025], [0.115, 0.1035, 0.025]]],
      [HIGH, [[0, 0, 0], [0.27, 0.243, 0.025], [0.135, 0.1215, 0.025]]]
    ].forEach(function (row) {
      var plans = row[0];
      row[1].forEach(function (band, b) {
        band.forEach(function (rate, k) {
          var rule = {
            carrier: MOO, states: ['NJ'], category: 'medicare_supplement',
            product: R62 + plans + ' - ' + KIND[k], rate: rate,
            note: R62_NOTE + (b === 0 && plans === STD ? NJ_U65 : '')
          };
          if (b === 0) { rule.maxAge = 64; }
          if (b === 1) { rule.minAge = 65; rule.maxAge = 80; }
          if (b === 2) { rule.minAge = 81; }
          add([rule]);
        });
      });
    });

    // --- Florida, United World R62 (area-rated, 4 age bands) ----------------
    // Both plan groups pay identically in Florida, and guaranteed issue is
    // folded into the New Business row, so it takes the same rate.
    // area -> [under 65, 65-74, 75-80, 81+], each [New Business, Affiliate].
    var FLORIDA = {
      1: [[0.038, 0.0285], [0.19, 0.1425], [0.1425, 0.106875], [0.1235, 0.092625]],
      2: [[0.0323, 0.024225], [0.1615, 0.121125], [0.121125, 0.090844], [0.104975, 0.078731]],
      3: [[0.0285, 0.021375], [0.1425, 0.106875], [0.106875, 0.080156], [0.092625, 0.069469]]
    };
    var FL_BANDS = [
      { maxAge: 64 }, { minAge: 65, maxAge: 74 },
      { minAge: 75, maxAge: 80 }, { minAge: 81 }
    ];

    Object.keys(FLORIDA).forEach(function (area) {
      FLORIDA[area].forEach(function (pair, b) {
        // New Business and Guaranteed Issue share the first figure in Florida.
        [[NEW, pair[0]], [AFF, pair[1]], [GI, pair[0]]].forEach(function (entry) {
          [STD, HIGH].forEach(function (plans) {
            var rule = {
              carrier: MOO, states: ['FL'], category: 'medicare_supplement',
              product: R62 + plans + ' - ' + entry[0],
              rate: entry[1], area: Number(area), note: FL_NOTE
            };
            Object.keys(FL_BANDS[b]).forEach(function (key) { rule[key] = FL_BANDS[b][key]; });
            add([rule]);
          });
        });
      });
    });

    // --- Hospital Indemnity Plan V09 (national, with state exceptions) ------
    var HIP_NOTE = 'Mutual of Omaha Insurance Company Hospital Indemnity Plan, schedule MT0134_0926 effective 09/01/2026. Commission is calculated on the initial premium including any active rider premium at issue.';
    [
      [['AZ', 'ID', 'IL', 'LA', 'NC', 'NV', 'PA', 'TX'], 0.70, ' National rate.'],
      [['CA'], 0.06, ' California is the lowest state on this schedule by a wide margin.'],
      [['FL', 'OH', 'VA'], 0.65, ''],
      [['NJ'], 0.30, '']
    ].forEach(function (row) {
      add([{
        carrier: MOO, states: row[0], category: 'ancillary',
        product: 'Hospital Indemnity Plan', rate: row[1], note: HIP_NOTE + row[2]
      }]);
    });
  }());

  // ---------------------------------------------------------------------------
  // Carriers with no usable rate data yet (kept out of the dropdown, listed in
  // SOURCES.md).
  // ---------------------------------------------------------------------------
  var CARRIERS_WITHOUT_DATA = [];

  // ---------------------------------------------------------------------------
  // MAPD (Medicare Advantage Prescription Drug)
  //
  // MAPD pays a flat CMS-capped dollar amount per enrollment rather than a
  // percentage of premium, and the amount is the same whichever carrier the plan
  // is written through - it varies only by state group and effective year. It is
  // therefore held separately from the percentage-of-premium rules above and is
  // offered under its own entry in the carrier list.
  // ---------------------------------------------------------------------------
  var MAPD_CARRIER = 'MAPD (Medicare Advantage)';
  var MAPD_PRODUCT = 'MAPD';

  var MAPD = {
    carrier: MAPD_CARRIER,
    product: MAPD_PRODUCT,

    // State groups. Only our licensed states appear, so National here means
    // "the licensed states that are not CA, NJ or PA".
    stateGroups: [
      { name: 'CA/NJ', states: ['CA', 'NJ'] },
      { name: 'PA', states: ['PA'] },
      { name: 'National', states: ['AZ', 'NV', 'LA', 'TX', 'NC', 'ID', 'OH', 'IL', 'VA', 'FL'] }
    ],

    // Annual rates by effective year and state group.
    rates: {
      2026: {
        'CA/NJ': { initial: 864, renewal: 432 },
        'PA': { initial: 781, renewal: 391 },
        'National': { initial: 694, renewal: 347 }
      },
      2027: {
        'CA/NJ': { initial: 902, renewal: 451 },
        'PA': { initial: 816, renewal: 408 },
        'National': { initial: 725, renewal: 363 }
      }
    },

    // Kept for tracking only - enrollment period does not decide the rate.
    enrollmentTypes: ['IEP', 'AEP', 'SEP'],

    // The member's current coverage is what decides Initial/FYC vs Renewal.
    currentCoverage: [
      { value: 'New to Medicare', commissionType: 'initial' },
      { value: 'Original Medicare', commissionType: 'initial' },
      { value: 'PDP', commissionType: 'initial' },
      { value: 'Employer Group Plan', commissionType: 'initial' },
      { value: 'MA', commissionType: 'renewal' },
      { value: 'MAPD', commissionType: 'renewal' }
    ],

    note: 'MAPD commission is a flat CMS-capped amount per enrollment, so it does not depend on the carrier or on the premium. Enrollment type is recorded for tracking; the member\u2019s current coverage is what decides Initial/FYC versus Renewal.'
  };

  var DATA = {
    appointedStates: APPOINTED_STATES,
    zipAreas: ZIP,
    mapd: MAPD,
    advances: ADVANCES,
    rules: RULES,
    carriersWithoutData: CARRIERS_WITHOUT_DATA
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = DATA;
  } else {
    root.COMMISSION_DATA = DATA;
  }
}(typeof self !== 'undefined' ? self : this));
