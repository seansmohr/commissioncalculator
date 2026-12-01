/* Plain-Node test suite: `node test/engine.test.js` */
'use strict';

var assert = require('assert');
var engine = require('../engine.js');
var DATA = engine.data;

var passed = 0;
var failed = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log('  ok   ' + name);
  } catch (err) {
    failed++;
    console.log('  FAIL ' + name);
    console.log('       ' + err.message);
  }
}

function close(actual, expected, label) {
  assert.ok(
    Math.abs(actual - expected) < 0.005,
    (label || 'value') + ': expected ' + expected + ', got ' + actual
  );
}

console.log('\nData integrity');

test('every rule has a carrier with a known advance arrangement', function () {
  DATA.rules.forEach(function (r) {
    assert.ok(DATA.advances[r.carrier], 'no advance entry for ' + r.carrier);
  });
});

test('every rule state is an appointed state', function () {
  DATA.rules.forEach(function (r) {
    r.states.forEach(function (s) {
      assert.ok(DATA.appointedStates[s], 'unknown state ' + s + ' on ' + r.carrier + ' / ' + r.product);
    });
  });
});

test('every rule prices either as a rate or as a flat amount, never both', function () {
  DATA.rules.forEach(function (r) {
    var where = r.carrier + ' / ' + r.product;
    var hasRate = r.rate != null;
    var hasFlat = r.flatAmount != null;
    assert.ok(hasRate !== hasFlat, where + ' must have exactly one of rate / flatAmount');
    if (hasRate) {
      assert.ok(typeof r.rate === 'number' && isFinite(r.rate), 'bad rate on ' + where);
      assert.ok(r.rate >= 0 && r.rate <= 2, 'out-of-range rate ' + r.rate + ' on ' + where);
    } else {
      assert.ok(typeof r.flatAmount === 'number' && isFinite(r.flatAmount), 'bad flatAmount on ' + where);
      assert.ok(r.flatAmount >= 0 && r.flatAmount <= 2000, 'out-of-range flatAmount ' + r.flatAmount + ' on ' + where);
    }
  });
});

test('every rule has a known product category', function () {
  var known = ['medicare_supplement', 'ancillary', 'life', 'final_expense', 'long_term_care'];
  DATA.rules.forEach(function (r) {
    assert.ok(known.indexOf(r.category) !== -1, 'unknown category ' + r.category + ' on ' + r.carrier);
  });
});

test('age bands within a carrier/state/product do not overlap', function () {
  var buckets = {};
  DATA.rules.forEach(function (r) {
    r.states.forEach(function (s) {
      var key = r.carrier + '|' + s + '|' + r.product + '|' + (r.area == null ? '-' : r.area);
      (buckets[key] = buckets[key] || []).push(r);
    });
  });
  Object.keys(buckets).forEach(function (key) {
    var bands = buckets[key].map(function (r) {
      return [r.minAge == null ? 0 : r.minAge, r.maxAge == null ? 120 : r.maxAge];
    }).sort(function (a, b) { return a[0] - b[0]; });
    for (var i = 1; i < bands.length; i++) {
      assert.ok(bands[i][0] > bands[i - 1][1], 'overlapping age bands for ' + key);
    }
  });
});

test('every product listed in a dropdown resolves for at least one age', function () {
  // MAPD pays a flat amount per enrollment rather than an age-banded rate, so
  // it is checked separately below.
  engine.getCarriers().filter(function (c) { return !engine.isMapd(c); }).forEach(function (carrier) {
    engine.getStates(carrier).forEach(function (state) {
      var chart = DATA.zipAreas.zipAreas[carrier];
      var areas = (engine.needsZip(carrier, state.code) && chart && chart.states[state.code])
        ? Object.keys(chart.states[state.code]).map(Number)
        : [null];
      engine.getProducts(carrier, state.code).forEach(function (product) {
        areas.forEach(function (area) {
          var hit = false;
          for (var age = 0; age <= 100 && !hit; age++) {
            if (engine.findRule(carrier, state.code, product, age, area)) { hit = true; }
          }
          assert.ok(hit, 'no age resolves ' + carrier + ' / ' + state.code + ' / ' + product +
            (area == null ? '' : ' / area ' + area));
        });
      });
    });
  });
});

console.log('\nAdvance arrangements (spreadsheet is source of truth)');

test('Bankers Fidelity advances differ by product category', function () {
  assert.strictEqual(engine.getAdvanceMonths('Bankers Fidelity', 'medicare_supplement'), 9);
  assert.strictEqual(engine.getAdvanceMonths('Bankers Fidelity', 'ancillary'), 6);
  assert.strictEqual(engine.getAdvanceMonths('Bankers Fidelity', 'final_expense'), 6);
});

test('Liberty Bankers advances differ by product category', function () {
  assert.strictEqual(engine.getAdvanceMonths('Liberty Bankers', 'medicare_supplement'), 0);
  assert.strictEqual(engine.getAdvanceMonths('Liberty Bankers', 'ancillary'), 9);
});

test('advance lookup distinguishes a real term, no advance, unknown term and unknown carrier', function () {
  assert.strictEqual(engine.getAdvanceMonths('NCD', 'ancillary'), 0, 'a genuine no-advance carrier');
  assert.strictEqual(engine.getAdvanceMonths('United American', 'ancillary'), 0, 'another');
  assert.strictEqual(engine.getAdvanceMonths('Heartland', 'ancillary'), 9, 'a real term');
  assert.strictEqual(engine.getAdvanceMonths('Everest', 'ancillary'), null, 'carrier known, term not on file');
  assert.strictEqual(engine.getAdvanceMonths('Nonexistent Carrier', 'ancillary'), undefined, 'unknown carrier');
});

test('flat-advance carriers apply the same advance to every category', function () {
  assert.strictEqual(engine.getAdvanceMonths('Aetna Senior Supplemental', 'medicare_supplement'), 12);
  assert.strictEqual(engine.getAdvanceMonths('Aetna Senior Supplemental', 'final_expense'), 12);
  assert.strictEqual(engine.getAdvanceMonths('Manhattan Life', 'ancillary'), 6);
  assert.strictEqual(engine.getAdvanceMonths('Manhattan Life', 'medicare_supplement'), 6);
  assert.strictEqual(engine.getAdvanceMonths('Physicians Mutual', 'life'), 9);
});

console.log('\nCalculations');

test('12-month advance: Aetna CA Med Supp, age 68, $100/mo', function () {
  var r = engine.calculate({
    carrier: 'Aetna Senior Supplemental',
    state: 'CA',
    product: 'Medicare Supplement - All marketed plans (incl. Plan N)',
    age: 68,
    monthlyPremium: 100
  });
  assert.ok(r.found);
  close(r.rate, 0.25, 'rate');
  close(r.annualizedPremium, 1200, 'annualized premium');
  close(r.totalFirstYearCommission, 300, 'total first-year commission');
  assert.strictEqual(r.advanceMonths, 12);
  close(r.upfrontCommission, 300, 'upfront');
  close(r.remainingAsEarned, 0, 'remaining as-earned');
});

test('9-month advance leaves 3 months as-earned', function () {
  var r = engine.calculate({
    carrier: 'Physicians Mutual',
    state: 'CA',
    product: 'Medicare Supplement (Medigap) - Open Enrollment',
    age: 70,
    monthlyPremium: 200
  });
  assert.ok(r.found);
  close(r.rate, 0.21, 'rate');
  close(r.totalFirstYearCommission, 200 * 12 * 0.21, 'total');
  assert.strictEqual(r.advanceMonths, 9);
  close(r.upfrontCommission, 200 * 9 * 0.21, 'upfront');
  close(r.remainingAsEarned, 200 * 3 * 0.21, 'remaining');
  assert.strictEqual(r.remainingMonths, 3);
});

test('6-month advance on Bankers Fidelity ancillary leaves 6 months as-earned', function () {
  var r = engine.calculate({
    carrier: 'Bankers Fidelity',
    state: 'TX',
    product: 'Vantage Flex Plus (Hospital Indemnity)',
    age: 60,
    monthlyPremium: 150
  });
  assert.ok(r.found);
  assert.strictEqual(r.advanceMonths, 6);
  close(r.upfrontCommission, 150 * 6 * 0.695, 'upfront');
  close(r.remainingAsEarned, 150 * 6 * 0.695, 'remaining');
  assert.strictEqual(r.remainingMonths, 6);
});

test('same Bankers Fidelity state uses a 9-month advance for Medicare Supplement', function () {
  var r = engine.calculate({
    carrier: 'Bankers Fidelity',
    state: 'TX',
    product: 'Medicare Supplement - Preferred / Standard',
    age: 70,
    monthlyPremium: 150
  });
  assert.ok(r.found);
  assert.strictEqual(r.advanceMonths, 9);
  close(r.rate, 0.23, 'rate');
});

test('no advance: NCD pays as-earned monthly', function () {
  var r = engine.calculate({
    carrier: 'NCD',
    state: 'TX',
    product: 'VSP Vision',
    age: 60,
    monthlyPremium: 100
  });
  assert.ok(r.found);
  assert.strictEqual(r.advanceMonths, 0);
  assert.strictEqual(r.paymentMethod, 'as-earned');
  close(r.monthlyCommission, 37, 'monthly commission');
  assert.strictEqual(r.upfrontCommission, undefined);
});

test('Liberty Bankers Medicare Supplement is as-earned, ancillary is advanced', function () {
  var ms = engine.calculate({
    carrier: 'Liberty Bankers', state: 'PA',
    product: 'Medicare Supplement - Plan N', age: 70, monthlyPremium: 100
  });
  assert.ok(ms.found);
  assert.strictEqual(ms.paymentMethod, 'as-earned');
  close(ms.monthlyCommission, 27.80, 'monthly');

  var anc = engine.calculate({
    carrier: 'Liberty Bankers', state: 'PA',
    product: 'Hospital Indemnity Policy', age: 70, monthlyPremium: 100
  });
  assert.ok(anc.found);
  assert.strictEqual(anc.paymentMethod, 'advance');
  assert.strictEqual(anc.advanceMonths, 9);
});

console.log('\nAge-based and plan-based rules');

test('Plan N pays a different rate than other Medicare Supplement plans', function () {
  var other = engine.findRule('Aetna Senior Supplemental', 'PA', 'Medicare Supplement - All plans except Plan N', 70);
  var planN = engine.findRule('Aetna Senior Supplemental', 'PA', 'Medicare Supplement - Plan N', 70);
  close(other.rate, 0.25, 'non-N rate');
  close(planN.rate, 0.30, 'Plan N rate');
});

test('age selects the right band automatically (Medico Ohio)', function () {
  var p = 'Medicare Supplement - All plans except Plan N';
  close(engine.findRule('Medico', 'OH', p, 70).rate, 0.23, 'age 70');
  close(engine.findRule('Medico', 'OH', p, 82).rate, 0.185, 'age 82');
  close(engine.findRule('Medico', 'OH', p, 90).rate, 0.115, 'age 90');
});

test('under-65 rate applies below age 65 (Aetna Texas)', function () {
  var p = 'Medicare Supplement - All plans except Plan N';
  close(engine.findRule('Aetna Senior Supplemental', 'TX', p, 62).rate, 0.015, 'age 62');
  close(engine.findRule('Aetna Senior Supplemental', 'TX', p, 66).rate, 0.25, 'age 66');
});

test('Physicians Mutual drops to the underage/80+ rate at both ends', function () {
  var p = 'Medicare Supplement (Medigap) - Open Enrollment';
  close(engine.findRule('Physicians Mutual', 'TX', p, 60).rate, 0.01, 'age 60');
  close(engine.findRule('Physicians Mutual', 'TX', p, 72).rate, 0.21, 'age 72');
  close(engine.findRule('Physicians Mutual', 'TX', p, 81).rate, 0.01, 'age 81');
});

console.log('\nNever guess');

test('unavailable age band returns the not-found message', function () {
  // Plan N is not available under age 65 in Texas on the Aetna schedule.
  var r = engine.calculate({
    carrier: 'Aetna Senior Supplemental', state: 'TX',
    product: 'Medicare Supplement - Plan N', age: 60, monthlyPremium: 100
  });
  assert.strictEqual(r.found, false);
  assert.strictEqual(r.message, engine.NOT_FOUND);
});

test('carrier/state combination with no schedule returns the not-found message', function () {
  var r = engine.calculate({
    carrier: 'American Benefit Life', state: 'CA',
    product: 'Medicare Supplement - Plans F & G', age: 70, monthlyPremium: 100
  });
  assert.strictEqual(r.found, false);
  assert.strictEqual(r.message, engine.NOT_FOUND);
});

test('unknown product returns the not-found message', function () {
  var r = engine.calculate({
    carrier: 'Aflac', state: 'CA', product: 'Whole Life Deluxe', age: 70, monthlyPremium: 100
  });
  assert.strictEqual(r.found, false);
  assert.strictEqual(r.message, engine.NOT_FOUND);
});

test('a contracted 0% rate is reported, not treated as missing', function () {
  var r = engine.calculate({
    carrier: 'Liberty Bankers', state: 'AZ',
    product: 'Medicare Supplement - Plans F & G', age: 70, monthlyPremium: 100
  });
  assert.strictEqual(r.found, true);
  assert.strictEqual(r.rate, 0);
  assert.strictEqual(r.totalFirstYearCommission, 0);
});

test('invalid age and premium are rejected before any lookup', function () {
  var badAge = engine.calculate({
    carrier: 'Aflac', state: 'CA',
    product: 'Medicare Supplement - Plan N', age: '', monthlyPremium: 100
  });
  assert.strictEqual(badAge.found, false);

  var badPremium = engine.calculate({
    carrier: 'Aflac', state: 'CA',
    product: 'Medicare Supplement - Plan N', age: 70, monthlyPremium: 0
  });
  assert.strictEqual(badPremium.found, false);
});

console.log('\nHeartland (full 10-page schedule, 9 month advance)');

test('Heartland advance is 9 months', function () {
  assert.strictEqual(engine.getAdvanceMonths('Heartland', 'ancillary'), 9);
  assert.strictEqual(engine.getAdvanceMonths('Heartland', 'medicare_supplement'), 9);
  var r = engine.calculate({
    carrier: 'Heartland', state: 'TX',
    product: 'Secure Advantage Flex (Hospital Coverage)', age: 70, monthlyPremium: 100
  });
  assert.ok(r.found);
  assert.strictEqual(r.advanceMonths, 9);
  assert.strictEqual(r.paymentMethod, 'advance');
  close(r.upfrontCommission, 100 * 9 * 0.60, 'upfront');
  close(r.remainingAsEarned, 100 * 3 * 0.60, 'remaining');
});

test('Medicare Supplement is not advanced under 65 or at 81+', function () {
  var mid = engine.calculate({
    carrier: 'Heartland', state: 'PA',
    product: 'Medicare Supplement - Plan N', age: 70, monthlyPremium: 100
  });
  assert.strictEqual(mid.advanceMonths, 9, 'ages 65-80 are advanced');
  assert.strictEqual(mid.paymentMethod, 'advance');

  [['PA', 'Medicare Supplement - Plan N', 60], ['PA', 'Medicare Supplement - Plan N', 83]].forEach(function (c) {
    var r = engine.calculate({
      carrier: 'Heartland', state: c[0], product: c[1], age: c[2], monthlyPremium: 100
    });
    assert.ok(r.found, 'age ' + c[2] + ' should resolve');
    assert.strictEqual(r.advanceMonths, 0, 'age ' + c[2] + ' must not be advanced');
    assert.strictEqual(r.paymentMethod, 'as-earned', 'age ' + c[2] + ' pays as-earned');
    assert.strictEqual(r.upfrontCommission, undefined, 'age ' + c[2] + ' has no upfront figure');
  });
});

test('a per-rule advance override beats the carrier default', function () {
  // Ancillary at 81+ still uses the carrier's 9 months; only Med Supp overrides.
  var anc = engine.calculate({
    carrier: 'Heartland', state: 'TX',
    product: 'Secure Advantage Flex (Hospital Coverage)', age: 83, monthlyPremium: 100
  });
  assert.strictEqual(anc.advanceMonths, 9, 'ancillary at 81-85 is still advanced');
  close(anc.rate, 0.40, 'ancillary 81-85 rate');
});

test('Secure Advantage Flex is loaded with its real name and state bands', function () {
  var p = 'Secure Advantage Flex (Hospital Coverage)';
  ['IL', 'LA', 'NC', 'NV', 'PA', 'TX'].forEach(function (st) {
    close(engine.findRule('Heartland', st, p, 70).rate, 0.60, st + ' ages 0-80');
    close(engine.findRule('Heartland', st, p, 83).rate, 0.40, st + ' ages 81-85');
  });
  ['AZ', 'FL', 'OH', 'VA'].forEach(function (st) {
    close(engine.findRule('Heartland', st, p, 70).rate, 0.55, st + ' ages 0-80');
    close(engine.findRule('Heartland', st, p, 83).rate, 0.35, st + ' ages 81-85');
  });
  ['CA', 'ID', 'NJ'].forEach(function (st) {
    assert.ok(engine.getProducts('Heartland', st).indexOf(p) === -1, st + ' is not on this schedule');
  });
  assert.strictEqual(engine.findRule('Heartland', 'TX', p, 90), null, 'no rate above 85');
});

test('North Carolina under-65 applies to Plan A only', function () {
  close(engine.findRule('Heartland', 'NC', 'Medicare Supplement - Plan A', 60).rate, 0.009, 'Plan A under 65');
  assert.strictEqual(engine.findRule('Heartland', 'NC', 'Medicare Supplement - Plan G', 60), null,
    'NC Plan G has no under-65 rate');
  assert.strictEqual(engine.findRule('Heartland', 'NC', 'Medicare Supplement - Plan N', 60), null,
    'NC Plan N has no under-65 rate');
});

test('Heartland Medicare Supplement rates and plan splits', function () {
  close(engine.findRule('Heartland', 'NC', 'Medicare Supplement - Plan G', 70).rate, 0.18, 'NC Plan G 65-80');
  close(engine.findRule('Heartland', 'NC', 'Medicare Supplement - Plan N', 83).rate, 0.0925, 'NC Plan N 81+');
  close(engine.findRule('Heartland', 'OH', 'Medicare Supplement - Plans C & G', 70).rate, 0.19, 'OH C&G 65-80');
  close(engine.findRule('Heartland', 'OH', 'Medicare Supplement - Plan N', 70).rate, 0.21, 'OH Plan N 65-80');
  assert.strictEqual(engine.findRule('Heartland', 'OH', 'Medicare Supplement - Plan A', 60), null,
    'OH has no under-65 rates');
  close(engine.findRule('Heartland', 'PA', 'Medicare Supplement - Plans A, B, C, G', 70).rate, 0.18, 'PA 65-80');
});

test('Heartland Medicare Supplement is only offered in NC, OH and PA', function () {
  ['NC', 'OH', 'PA'].forEach(function (st) {
    assert.ok(engine.getProducts('Heartland', st).some(function (p) { return p.indexOf('Medicare Supplement') === 0; }), st);
  });
  ['AZ', 'FL', 'IL', 'LA', 'NV', 'TX', 'VA'].forEach(function (st) {
    assert.ok(!engine.getProducts('Heartland', st).some(function (p) { return p.indexOf('Medicare Supplement') === 0; }), st);
  });
});

test('Heartland ancillary products keep their state bands', function () {
  var c = 'Simply Secure Cancer, Heart Attack & Stroke';
  close(engine.findRule('Heartland', 'TX', c, 50).rate, 0.80, 'generic 18-84');
  close(engine.findRule('Heartland', 'FL', c, 50).rate, 0.65, 'FL 18-84');
  var h = 'Secure Choice Short-Term Home Health Care';
  close(engine.findRule('Heartland', 'TX', h, 60).rate, 0.55, 'HHC 40-75');
  close(engine.findRule('Heartland', 'TX', h, 80).rate, 0.50, 'HHC 76+');
});

console.log('\nMutual of Omaha, Healthspring, Physicians Mutual (full PDFs)');

test('Mutual of Omaha Long Term Care age bands, CA and VA', function () {
  var p = 'Long Term Care - Individual (new business)';
  ['CA', 'VA'].forEach(function (st) {
    close(engine.findRule('Mutual of Omaha', st, p, 65).rate, 0.60, st + ' under 70');
    close(engine.findRule('Mutual of Omaha', st, p, 72).rate, 0.40, st + ' 70-74');
    close(engine.findRule('Mutual of Omaha', st, p, 77).rate, 0.35, st + ' 75-79');
    assert.strictEqual(engine.findRule('Mutual of Omaha', st, p, 82), null, st + ' has no rate above 79');
  });
});

test('Pennsylvania Long Term Care uses the no-downline scale', function () {
  var p = 'Long Term Care - Individual (new business)';
  var g = 'Long Term Care - Association / Sponsored Group / Common Employer (new business)';
  var ltc = engine.getProducts('Mutual of Omaha', 'PA').filter(function (x) {
    return x.indexOf('Long Term Care') === 0;
  });
  // Pennsylvania offers the same two LTC products as CA and VA, at its own
  // rates, alongside the Medicare Supplement and Hospital Indemnity schedules.
  assert.deepStrictEqual(ltc.sort(), [g, p].sort());
  close(engine.findRule('Mutual of Omaha', 'PA', p, 65).rate, 0.50, 'PA individual under 70');
  close(engine.findRule('Mutual of Omaha', 'PA', p, 72).rate, 0.30, 'PA individual 70-74');
  close(engine.findRule('Mutual of Omaha', 'PA', p, 77).rate, 0.25, 'PA individual 75-79');
  close(engine.findRule('Mutual of Omaha', 'PA', g, 65).rate, 0.45, 'PA group under 70');
  // California and Virginia are unaffected and still pay the higher scale.
  close(engine.findRule('Mutual of Omaha', 'CA', p, 65).rate, 0.60, 'CA is unchanged');
  close(engine.findRule('Mutual of Omaha', 'VA', p, 65).rate, 0.60, 'VA is unchanged');
});

test('Long Term Care is still California, Pennsylvania and Virginia only', function () {
  var ltcStates = {};
  DATA.rules.filter(function (r) {
    return r.carrier === 'Mutual of Omaha' && r.product.indexOf('Long Term Care') === 0;
  }).forEach(function (r) {
    r.states.forEach(function (st) { ltcStates[st] = true; });
  });
  assert.deepStrictEqual(Object.keys(ltcStates).sort(), ['CA', 'PA', 'VA']);
  // The Hospital Indemnity Plan, added later, is national.
  assert.strictEqual(engine.getStates('Mutual of Omaha').length, 13);
});

test('Healthspring Dental Vision Hearing has both Heaped and Level variants', function () {
  var products = engine.getProducts('Healthspring', 'TX');
  assert.ok(products.indexOf('Dental, Vision, Hearing (Heaped)') !== -1);
  assert.ok(products.indexOf('Dental, Vision, Hearing (Level)') !== -1);
  close(engine.findRule('Healthspring', 'TX', 'Dental, Vision, Hearing (Heaped)', 60).rate, 0.55, 'TX heaped');
  close(engine.findRule('Healthspring', 'TX', 'Dental, Vision, Hearing (Level)', 60).rate, 0.15, 'TX level');
  close(engine.findRule('Healthspring', 'CA', 'Dental, Vision, Hearing (Level)', 60).rate, 0.08, 'CA level');
  close(engine.findRule('Healthspring', 'NV', 'Dental, Vision, Hearing (Level)', 60).rate, 0.05, 'NV level');
});

test('Healthspring Flexible Choice HI riders are excluded where the schedule says so', function () {
  var rider = 'Flexible Choice Hospital Indemnity - Accident Rider';
  assert.ok(engine.getProducts('Healthspring', 'TX').indexOf(rider) !== -1, 'TX offers the riders');
  ['CA', 'ID', 'NJ'].forEach(function (st) {
    assert.ok(engine.getProducts('Healthspring', st).indexOf(rider) === -1,
      st + ' is on the not-available list for these riders');
  });
  close(engine.findRule('Healthspring', 'TX', 'Flexible Choice Hospital Indemnity - Lump Sum Cancer Recurrence Rider', 60).rate, 0.60, 'TX LSCR');
  close(engine.findRule('Healthspring', 'FL', 'Flexible Choice Hospital Indemnity - Lump Sum Cancer Recurrence Rider', 60).rate, 0.55, 'FL LSCR');
});

test('Healthspring Medicare Supplement matches the MCLIC AMGA-70 schedule', function () {
  var find = function (state, product, age) {
    return engine.findRule('Healthspring', state, 'Medicare Supplement - ' + product, age);
  };
  // "All states unless otherwise noted" - checked in two of the twelve.
  ['CA', 'TX'].forEach(function (st) {
    close(find(st, 'Plan A', 70).rate, 0.05, st + ' Plan A 65+');
    close(find(st, 'Plans F & G', 70).rate, 0.23, st + ' F&G 65-79');
    close(find(st, 'Plans F & G', 82).rate, 0.115, st + ' F&G 80+');
    close(find(st, 'Plans HDF / HDG', 70).rate, 0.28, st + ' HDF/HDG 65-79');
    close(find(st, 'Plans HDF / HDG', 82).rate, 0.165, st + ' HDF/HDG 80+');
    close(find(st, 'Plan N', 70).rate, 0.27, st + ' Plan N 65-79');
    close(find(st, 'Plan N', 82).rate, 0.135, st + ' Plan N 80+');
  });
});

test('the new Healthspring schedule covers every appointed state, not just CA', function () {
  var states = engine.getStates('Healthspring').map(function (s) { return s.code; });
  states.forEach(function (st) {
    assert.ok(
      engine.getProducts('Healthspring', st).some(function (p) {
        return p.indexOf('Medicare Supplement') === 0;
      }),
      st + ' should offer Healthspring Medicare Supplement'
    );
  });
});

test('Healthspring guaranteed issue pays 0% in years 1-6', function () {
  ['Plan A', 'Plans F & G', 'Plans HDF / HDG', 'Plan N'].forEach(function (plan) {
    var r = engine.calculate({
      carrier: 'Healthspring', state: 'PA',
      product: 'Medicare Supplement - ' + plan + ' (Guaranteed Issue)',
      age: 70, monthlyPremium: 150
    });
    assert.ok(r.found, plan + ' GI should resolve');
    close(r.rate, 0, plan + ' GI');
  });
});

test('Healthspring under-65 pays 0% on F&G, HDF/HDG and N', function () {
  ['Plans F & G', 'Plans HDF / HDG', 'Plan N'].forEach(function (plan) {
    close(engine.findRule('Healthspring', 'PA', 'Medicare Supplement - ' + plan, 60).rate, 0, plan);
  });
});

test('Healthspring Idaho is a flat 21% at every age', function () {
  ['Plan A', 'Plans F & G', 'Plan HDF', 'Plan N'].forEach(function (plan) {
    [55, 70, 85].forEach(function (age) {
      close(engine.findRule('Healthspring', 'ID', 'Medicare Supplement - ' + plan, age).rate,
        0.21, plan + ' at ' + age);
    });
  });
  // Idaho's block names HDF but not HDG, so HDG keeps the all-states bands.
  close(engine.findRule('Healthspring', 'ID', 'Medicare Supplement - Plan HDG', 70).rate, 0.28, 'ID HDG');
  assert.ok(engine.getProducts('Healthspring', 'ID').indexOf('Medicare Supplement - Plans HDF / HDG') === -1,
    'Idaho should not also offer the combined HDF/HDG product');
});

test('the Idaho-only and all-states Healthspring products do not bleed into each other', function () {
  assert.ok(engine.getProducts('Healthspring', 'ID').indexOf('Medicare Supplement - Plan HDF') !== -1);
  assert.ok(engine.getProducts('Healthspring', 'TX').indexOf('Medicare Supplement - Plan HDF') === -1);
  assert.ok(engine.getProducts('Healthspring', 'TX').indexOf('Medicare Supplement - Plans HDF / HDG') !== -1);
});

test('Healthspring Return of Premium rider is available everywhere we write', function () {
  engine.getStates('Healthspring').forEach(function (st) {
    close(engine.findRule('Healthspring', st.code, 'Return of Premium Rider (on selected products)', 60).rate,
      0.50, st.code + ' ROP');
  });
});

test('Physicians Mutual internal replacements pay less than new business', function () {
  var oe = engine.findRule('Physicians Mutual', 'TX', 'Medicare Supplement (Medigap) - Open Enrollment', 70);
  var ir = engine.findRule('Physicians Mutual', 'TX', 'Medicare Supplement (Medigap) - Internal Replacement', 70);
  close(oe.rate, 0.21, 'open enrollment');
  close(ir.rate, 0.125, 'internal replacement');

  close(engine.findRule('Physicians Mutual', 'TX', 'Dental (P154 / C254) - Standard', 60).rate, 0.25, 'dental standard');
  close(engine.findRule('Physicians Mutual', 'TX', 'Dental (P154 / C254) - Internal Replacement', 60).rate, 0.05, 'dental replacement');
});

test('Physicians Mutual life rates match the Level 5 street column', function () {
  var cases = [
    ['L780 Whole Life', 1.00],
    ['LR175 5-Year Term Rider', 0.70],
    ['LR175 10-Year Term Rider', 0.85],
    ['LR175 15-Year Term Rider', 0.95],
    ['LR175 20-Year Term Rider', 1.00]
  ];
  cases.forEach(function (c) {
    close(engine.findRule('Physicians Mutual', 'TX', c[0], 60).rate, c[1], c[0]);
  });
});

console.log('\nManhattan Life (scanned schedule, read visually)');

test('Short Term Care state bands match the schedule', function () {
  var p = 'Short Term Care';
  // Top band: AK, AL, AR, DC, DE, GA, HI, IA, ID, IL, KS, LA, MA, MD, ME, MO,
  // MS, NC, NH, NM, NV, OR, PA, TX, UT, WI, WV, WY
  ['ID', 'IL', 'LA', 'NC', 'NV', 'PA', 'TX'].forEach(function (st) {
    close(engine.findRule('Manhattan Life', st, p, 60).rate, 0.60, st + ' ages 45-79');
    close(engine.findRule('Manhattan Life', st, p, 82).rate, 0.50, st + ' ages 80+');
  });
  // Second band: AZ, FL, IN, MT, NE, OH, SC, TN, VA
  ['AZ', 'FL', 'OH', 'VA'].forEach(function (st) {
    close(engine.findRule('Manhattan Life', st, p, 60).rate, 0.525, st + ' ages 45-79');
    close(engine.findRule('Manhattan Life', st, p, 82).rate, 0.35, st + ' ages 80+');
  });
  // MN, NJ, RI band
  close(engine.findRule('Manhattan Life', 'NJ', p, 60).rate, 0.30, 'NJ ages 45-79');
  close(engine.findRule('Manhattan Life', 'NJ', p, 82).rate, 0.22, 'NJ ages 80+');
  // California is on no Short Term Care band.
  assert.ok(engine.getProducts('Manhattan Life', 'CA').indexOf(p) === -1,
    'CA is not on any Short Term Care band');
});

test('Short Term Care has an age floor of 45', function () {
  assert.strictEqual(engine.findRule('Manhattan Life', 'TX', 'Short Term Care', 40), null);
  assert.ok(engine.findRule('Manhattan Life', 'TX', 'Short Term Care', 45));
});

test('Florida-only rates override the general rate', function () {
  close(engine.findRule('Manhattan Life', 'TX', 'Affordable Choice', 60).rate, 0.32, 'TX Affordable Choice');
  close(engine.findRule('Manhattan Life', 'FL', 'Affordable Choice', 60).rate, 0.28, 'FL Affordable Choice');
  close(engine.findRule('Manhattan Life', 'TX', 'Out-Of-Pocket Protection Plan', 60).rate, 0.35, 'TX OOP');
  close(engine.findRule('Manhattan Life', 'FL', 'Out-Of-Pocket Protection Plan', 60).rate, 0.275, 'FL OOP');
  var cancer = 'CP4000 CancerCare / Cancer Express / FOB First Diagnosis and Riders';
  close(engine.findRule('Manhattan Life', 'TX', cancer, 60).rate, 0.55, 'TX cancer');
  close(engine.findRule('Manhattan Life', 'FL', cancer, 60).rate, 0.475, 'FL cancer');
});

test('24 Hour Accident excludes Arizona from the general rate', function () {
  close(engine.findRule('Manhattan Life', 'TX', '24 Hour Accident', 60).rate, 0.35, 'TX');
  close(engine.findRule('Manhattan Life', 'AZ', '24 Hour Accident', 60).rate, 0.325, 'AZ has its own rate');
});

test('Hospital Indemnity Select is all states with two age bands', function () {
  engine.getStates('Manhattan Life').forEach(function (st) {
    close(engine.findRule('Manhattan Life', st.code, 'Hospital Indemnity Select', 60).rate, 0.63, st.code + ' 18-79');
    close(engine.findRule('Manhattan Life', st.code, 'Hospital Indemnity Select', 82).rate, 0.475, st.code + ' 80+');
  });
});

test('every Manhattan Life product carries the 6 month advance', function () {
  var r = engine.calculate({
    carrier: 'Manhattan Life', state: 'NV',
    product: 'Short Term Care', age: 60, monthlyPremium: 120
  });
  assert.ok(r.found);
  assert.strictEqual(r.advanceMonths, 6);
  assert.strictEqual(r.paymentMethod, 'advance');
  close(r.totalFirstYearCommission, 864, 'total first year');
  close(r.upfrontCommission, 432, 'six months up front');
  close(r.remainingAsEarned, 432, 'six months as earned');
  assert.strictEqual(r.remainingMonths, 6);
  assert.strictEqual(r.monthlyCommission, undefined, 'an advanced rule has no monthly figure');

  // The term is the same on every category, not just ancillary.
  var categories = {};
  DATA.rules.filter(function (x) { return x.carrier === 'Manhattan Life'; })
    .forEach(function (x) { categories[x.category] = true; });
  Object.keys(categories).forEach(function (category) {
    assert.strictEqual(engine.getAdvanceMonths('Manhattan Life', category), 6, category);
  });
});

console.log('\nAflac / Tier One (all 4 pages)');

test('Aflac Final Expense is loaded with both plan types', function () {
  var lvl = engine.findRule('Aflac', 'TX', 'Final Expense - Level Benefit', 60);
  var mod = engine.findRule('Aflac', 'TX', 'Final Expense - Modified', 60);
  close(lvl.rate, 1.08, 'Level Benefit');
  close(mod.rate, 0.95, 'Modified');
  // Issue-age windows differ between the two plans.
  assert.strictEqual(engine.findRule('Aflac', 'TX', 'Final Expense - Level Benefit', 42), null, 'Level starts at 45');
  assert.ok(engine.findRule('Aflac', 'TX', 'Final Expense - Modified', 42), 'Modified starts at 40');
  assert.strictEqual(engine.findRule('Aflac', 'TX', 'Final Expense - Modified', 78), null, 'Modified ends at 75');
  assert.ok(engine.findRule('Aflac', 'TX', 'Final Expense - Level Benefit', 78), 'Level runs to 80');
});

test('Aflac Final Expense uses the 12 month advance', function () {
  var r = engine.calculate({
    carrier: 'Aflac', state: 'TX',
    product: 'Final Expense - Level Benefit', age: 60, monthlyPremium: 100
  });
  assert.ok(r.found);
  assert.strictEqual(r.advanceMonths, 12);
  close(r.totalFirstYearCommission, 1296, 'total first year');
  close(r.upfrontCommission, 1296, 'upfront');
});

test('Aflac Medicare Supplement state blocks match the schedule', function () {
  var afg = 'Medicare Supplement - Plans A, F, G';
  var n = 'Medicare Supplement - Plan N';
  // Group 1 states plus Texas, which has its own block at the same rates.
  ['LA', 'NC', 'TX'].forEach(function (st) {
    close(engine.findRule('Aflac', st, afg, 60).rate, 0.008, st + ' under 65');
    close(engine.findRule('Aflac', st, afg, 70).rate, 0.22, st + ' 65-79');
    close(engine.findRule('Aflac', st, afg, 82).rate, 0.11, st + ' 80+');
    close(engine.findRule('Aflac', st, n, 70).rate, 0.26, st + ' Plan N 65-79');
  });
  // Arizona is group 1 but has no under-65 availability.
  assert.strictEqual(engine.findRule('Aflac', 'AZ', afg, 60), null, 'AZ has no under-65 plans');
  close(engine.findRule('Aflac', 'AZ', afg, 70).rate, 0.22, 'AZ 65-79');
  // Flat 7% states.
  ['CA', 'ID', 'NV'].forEach(function (st) {
    close(engine.findRule('Aflac', st, afg, 70).rate, 0.07, st + ' flat 7%');
    close(engine.findRule('Aflac', st, n, 82).rate, 0.07, st + ' Plan N flat 7%');
  });
  close(engine.findRule('Aflac', 'VA', 'Medicare Supplement - All marketed plans (incl. Plan N)', 70).rate, 0.07, 'VA');
  // Ohio has no under-65 row.
  assert.strictEqual(engine.findRule('Aflac', 'OH', afg, 60), null, 'OH has no under-65 plans');
  close(engine.findRule('Aflac', 'OH', afg, 70).rate, 0.21, 'OH 65-79');
  close(engine.findRule('Aflac', 'OH', n, 82).rate, 0.125, 'OH Plan N 80+');
});

test('New Jersey Plan N has no under-65 rate but A/F/G/C/D does', function () {
  close(engine.findRule('Aflac', 'NJ', 'Medicare Supplement - Plans A, F, G, C, D', 60).rate, 0.008, 'NJ C/D under 65');
  assert.strictEqual(engine.findRule('Aflac', 'NJ', 'Medicare Supplement - Plan N', 60), null, 'NJ Plan N under 65');
});

console.log('\nAmerican Benefit Life (previously ambiguous state blocks)');

test('New Jersey, Ohio and Nevada are now loaded', function () {
  ['NJ', 'OH', 'NV'].forEach(function (st) {
    var products = engine.getProducts('American Benefit Life', st);
    ['Medicare Supplement - Plan A', 'Medicare Supplement - Plans F & G', 'Medicare Supplement - Plan N']
      .forEach(function (p) {
        assert.ok(products.indexOf(p) !== -1, st + ' should offer ' + p);
      });
  });
});

test('Nevada pays materially less than the other American Benefit Life states', function () {
  var fg = 'Medicare Supplement - Plans F & G';
  close(engine.findRule('American Benefit Life', 'NV', fg, 70).rate, 0.145, 'NV 65-79');
  close(engine.findRule('American Benefit Life', 'NV', fg, 82).rate, 0.0225, 'NV 80+');
  close(engine.findRule('American Benefit Life', 'NV', 'Medicare Supplement - Plan N', 70).rate, 0.20, 'NV Plan N 65-79');
  close(engine.findRule('American Benefit Life', 'NV', 'Medicare Supplement - Plan N', 82).rate, 0.0475, 'NV Plan N 80+');
  // Most states pay 24.50% / 12.25% on F&G.
  close(engine.findRule('American Benefit Life', 'NJ', fg, 70).rate, 0.245, 'NJ 65-79');
  close(engine.findRule('American Benefit Life', 'OH', fg, 70).rate, 0.245, 'OH 65-79');
});

test('Ohio has no under-65 rates, New Jersey has them only on Plan A', function () {
  ['Medicare Supplement - Plan A', 'Medicare Supplement - Plans F & G', 'Medicare Supplement - Plan N']
    .forEach(function (p) {
      assert.strictEqual(engine.findRule('American Benefit Life', 'OH', p, 60), null, 'OH ' + p + ' under 65');
    });
  close(engine.findRule('American Benefit Life', 'NJ', 'Medicare Supplement - Plan A', 60).rate, 0.005, 'NJ Plan A under 65');
  assert.strictEqual(engine.findRule('American Benefit Life', 'NJ', 'Medicare Supplement - Plans F & G', 60), null,
    'NJ F&G has no under-65 rate');
  assert.strictEqual(engine.findRule('American Benefit Life', 'NJ', 'Medicare Supplement - Plan N', 60), null,
    'NJ Plan N has no under-65 rate');
});

test('New Jersey Plan A pays 0% at 80+, which is a rate not a missing lookup', function () {
  var r = engine.calculate({
    carrier: 'American Benefit Life', state: 'NJ',
    product: 'Medicare Supplement - Plan A', age: 82, monthlyPremium: 100
  });
  assert.strictEqual(r.found, true);
  assert.strictEqual(r.rate, 0);
  assert.strictEqual(r.totalFirstYearCommission, 0);
});

test('previously loaded American Benefit Life states are unchanged', function () {
  var fg = 'Medicare Supplement - Plans F & G';
  close(engine.findRule('American Benefit Life', 'LA', fg, 70).rate, 0.245, 'LA group 1');
  close(engine.findRule('American Benefit Life', 'VA', fg, 60).rate, 0.009, 'VA under 65');
  assert.strictEqual(engine.findRule('American Benefit Life', 'AZ', fg, 60), null, 'AZ has no under-65 plans');
  close(engine.findRule('American Benefit Life', 'FL', fg, 60).rate, 0.055, 'FL under 65');
  close(engine.findRule('American Benefit Life', 'IL', fg, 60).rate, 0.0613, 'IL under 65');
  close(engine.findRule('American Benefit Life', 'PA', 'Medicare Supplement - Plan A', 70).rate, 0.089, 'PA Plan A 65-79');
  close(engine.findRule('American Benefit Life', 'NC', fg, 60).rate, 0.009, 'NC under 65');
  close(engine.findRule('American Benefit Life', 'TX', fg, 70).rate, 0.245, 'TX 65-79');
});

console.log('\nGTL (portal rates panel)');

test('GTL rates load with the 9 month advance', function () {
  var cases = [
    ['24HR', 0.45], ['ADV+', 0.50], ['Cancer 2.0', 0.45], ['CP+', 0.55],
    ['Heritage', 0.80], ['HHC', 0.60], ['MedSup', 0.23], ['PCare', 0.45],
    ['RecoverCash', 0.60]
  ];
  cases.forEach(function (c) {
    var r = engine.calculate({
      carrier: 'GTL', state: 'TX', product: c[0], age: 70, monthlyPremium: 100
    });
    assert.ok(r.found, c[0] + ' should resolve');
    close(r.rate, c[1], c[0]);
    assert.strictEqual(r.advanceMonths, 9, c[0] + ' advance');
    close(r.upfrontCommission, 100 * 9 * c[1], c[0] + ' upfront');
    close(r.remainingAsEarned, 100 * 3 * c[1], c[0] + ' remaining as-earned');
  });
});

test('GTL rules explain their source without asking for an impossible check', function () {
  DATA.rules.filter(function (r) { return r.carrier === 'GTL'; }).forEach(function (r) {
    assert.ok(!r.verify, r.product + ' should not be flagged - there is no fuller schedule to check');
    assert.ok(r.note && r.note.indexOf('no state or age breakdown') !== -1,
      r.product + ' should still say the source carries no state or age breakdown');
  });
});

test('every rule flagged for verification explains why', function () {
  // A flag is only acceptable where the carrier's own schedule is ambiguous or
  // self-contradictory, and the results card has to say so.
  var flagged = DATA.rules.filter(function (r) { return r.verify; });
  flagged.forEach(function (r) {
    assert.ok(r.note && r.note.length > 40,
      r.carrier + '/' + r.product + ' is flagged but carries no explanation');
    assert.ok(/[Cc]onfirm|[Cc]heck|[Dd]ouble-check/.test(r.note),
      r.carrier + '/' + r.product + ' should tell the reader to confirm it');
  });
});

test('only known, documented ambiguities are flagged', function () {
  var flagged = DATA.rules.filter(function (r) { return r.verify; });
  flagged.forEach(function (r) {
    var ok =
      // The carrier's own schedule contradicts itself.
      (r.carrier === 'Healthspring' &&
        (r.product === 'Medicare Supplement - Plan A' ||
         r.product === 'Medicare Supplement - Plan HDG')) ||
      // Our Humana Achieve contract level is assumed, not confirmed.
      (r.carrier === 'Humana' && r.product.indexOf('Achieve (Level 4)') !== -1);
    assert.ok(ok, 'unexpected flagged rule: ' + r.carrier + '/' + r.product);
  });
});

test('no Humana Standard Core & Value rule is flagged', function () {
  // Those tables carry no contract level, so nothing about them is assumed.
  DATA.rules.filter(function (r) {
    return r.carrier === 'Humana' && r.product.indexOf('Standard Core') !== -1;
  }).forEach(function (r) {
    assert.ok(!r.verify, r.product + ' should not be flagged');
  });
});

test('GTL products with no rate on the panel are not loaded', function () {
  var products = engine.getProducts('GTL', 'TX');
  ['CCash', 'CHS Pro+', 'CI', 'DVH', 'LifeSelect', 'Indemnity Plus', 'IndGap'].forEach(function (p) {
    assert.ok(products.indexOf(p) === -1, p + ' has no rate on the panel and must not be loaded');
  });
});

test('GTL is no longer listed as a carrier without data', function () {
  var names = (DATA.carriersWithoutData || []).map(function (c) { return c.name; });
  assert.ok(names.indexOf('GTL') === -1);
  assert.ok(engine.getCarriers().indexOf('GTL') !== -1, 'GTL should appear in the carrier dropdown');
});

console.log('\nAetna schedule (full document, 07/23/2026)');

test('Florida Medicare Supplement pays a different rate under 65', function () {
  var p = 'Medicare Supplement - All marketed plans (incl. Plan N)';
  close(engine.findRule('Aetna Senior Supplemental', 'FL', p, 70).rate, 0.24, 'FL age 70');
  close(engine.findRule('Aetna Senior Supplemental', 'FL', p, 60).rate, 0.065, 'FL age 60');
});

test('Illinois Medicare Supplement has three age bands per plan', function () {
  var other = 'Medicare Supplement - All plans except Plan N';
  var planN = 'Medicare Supplement - Plan N';
  close(engine.findRule('Aetna Senior Supplemental', 'IL', other, 60).rate, 0.125, 'IL non-N under 65');
  close(engine.findRule('Aetna Senior Supplemental', 'IL', other, 70).rate, 0.25, 'IL non-N 65-79');
  close(engine.findRule('Aetna Senior Supplemental', 'IL', other, 82).rate, 0.125, 'IL non-N 80+');
  close(engine.findRule('Aetna Senior Supplemental', 'IL', planN, 60).rate, 0.15, 'IL Plan N under 65');
  close(engine.findRule('Aetna Senior Supplemental', 'IL', planN, 70).rate, 0.30, 'IL Plan N 65-79');
  close(engine.findRule('Aetna Senior Supplemental', 'IL', planN, 82).rate, 0.15, 'IL Plan N 80+');
});

test('Dental Vision and Hearing Flex is distinct from the other two DVH products', function () {
  var products = engine.getProducts('Aetna Senior Supplemental', 'TX');
  ['Dental, Vision and Hearing', 'Dental, Vision and Hearing Plus', 'Dental Vision and Hearing Flex']
    .forEach(function (p) {
      assert.ok(products.indexOf(p) !== -1, 'TX should offer ' + p);
    });
  close(engine.findRule('Aetna Senior Supplemental', 'TX', 'Dental Vision and Hearing Flex', 60).rate, 0.57, 'DVH Flex 18-70');
  close(engine.findRule('Aetna Senior Supplemental', 'TX', 'Dental Vision and Hearing Flex', 75).rate, 0.52, 'DVH Flex 71-89');
  close(engine.findRule('Aetna Senior Supplemental', 'FL', 'Dental Vision and Hearing Flex', 60).rate, 0.47, 'FL DVH Flex 18-70');
});

test('Nevada splits DVH Flex into Dental Only and full plans', function () {
  var products = engine.getProducts('Aetna Senior Supplemental', 'NV');
  assert.ok(products.indexOf('Dental Vision and Hearing Flex - Dental Only') !== -1);
  assert.ok(products.indexOf('Dental Vision and Hearing Flex - Dental, Vision and Hearing') !== -1);
  assert.ok(products.indexOf('Dental Vision and Hearing Flex') === -1, 'NV should not offer the generic DVH Flex');
  close(engine.findRule('Aetna Senior Supplemental', 'NV', 'Dental Vision and Hearing Flex - Dental Only', 60).rate, 0.17, 'NV dental only');
  close(engine.findRule('Aetna Senior Supplemental', 'NV', 'Dental Vision and Hearing Flex - Dental, Vision and Hearing', 60).rate, 0.26, 'NV full plan');
});

test('DVH Flex is not offered in Virginia', function () {
  var products = engine.getProducts('Aetna Senior Supplemental', 'VA');
  assert.ok(!products.some(function (p) { return p.indexOf('Dental Vision and Hearing Flex') === 0; }),
    'VA is not on the DVH Flex schedule');
});

test('Protection Series products split by state group', function () {
  close(engine.findRule('Aetna Senior Supplemental', 'TX', 'Home Care Plus', 60).rate, 0.625, 'TX Home Care Plus');
  close(engine.findRule('Aetna Senior Supplemental', 'AZ', 'Home Care Plus', 60).rate, 0.58, 'AZ Home Care Plus');
  close(engine.findRule('Aetna Senior Supplemental', 'CA', 'Hospital Indemnity Flex', 60).rate, 0.625, 'CA Hospital Indemnity Flex');
  close(engine.findRule('Aetna Senior Supplemental', 'NJ', 'Hospital Indemnity Flex', 60).rate, 0.58, 'NJ Hospital Indemnity Flex');
  close(engine.findRule('Aetna Senior Supplemental', 'VA', 'Recovery Care', 60).rate, 0.625, 'VA Recovery Care');
  close(engine.findRule('Aetna Senior Supplemental', 'AZ', 'Recovery Care', 60).rate, 0.58, 'AZ Recovery Care');
});

test('single-state Protection Series products are offered only in that state', function () {
  assert.ok(engine.getProducts('Aetna Senior Supplemental', 'TX').indexOf('Home Recovery Care') !== -1,
    'Home Recovery Care is a Texas-only table');
  assert.ok(engine.getProducts('Aetna Senior Supplemental', 'PA').indexOf('Home Recovery Care') === -1);
  assert.ok(engine.getProducts('Aetna Senior Supplemental', 'PA').indexOf('Nursing Facility Care (HFN-97)') !== -1,
    'Nursing Facility Care is a Pennsylvania-only table');
  assert.ok(engine.getProducts('Aetna Senior Supplemental', 'TX').indexOf('Nursing Facility Care (HFN-97)') === -1);
});

test('Recovery Care Choice covers only its listed states', function () {
  close(engine.findRule('Aetna Senior Supplemental', 'TX', 'Recovery Care Choice', 60).rate, 0.625, 'TX');
  ['CA', 'FL', 'ID', 'NJ', 'PA', 'VA'].forEach(function (st) {
    assert.ok(engine.getProducts('Aetna Senior Supplemental', st).indexOf('Recovery Care Choice') === -1,
      st + ' is not on the Recovery Care Choice schedule');
  });
});

test('Protection Series age floors are enforced', function () {
  // Home Care Plus / Recovery Care are issue ages 50-89; Recovery Care Choice 40-89.
  assert.strictEqual(engine.findRule('Aetna Senior Supplemental', 'TX', 'Home Care Plus', 45), null);
  assert.strictEqual(engine.findRule('Aetna Senior Supplemental', 'TX', 'Recovery Care Choice', 35), null);
  assert.ok(engine.findRule('Aetna Senior Supplemental', 'TX', 'Recovery Care Choice', 45));
});

test('every Aetna complementary health product uses the 12 month advance', function () {
  ['Home Care Plus', 'Hospital Indemnity Flex', 'Recovery Care', 'Recovery Care Choice',
   'Dental Vision and Hearing Flex'].forEach(function (product) {
    var r = engine.calculate({
      carrier: 'Aetna Senior Supplemental', state: 'TX',
      product: product, age: 60, monthlyPremium: 100
    });
    assert.ok(r.found, product + ' should resolve in TX');
    assert.strictEqual(r.advanceMonths, 12, product + ' should use the 12 month advance');
    close(r.upfrontCommission, r.totalFirstYearCommission, product + ' upfront equals full first year');
  });
});

console.log('\nLiberty Bankers (verified against the source PDF)');

test('Supplemental Health state groups are confirmed, not flagged', function () {
  var hi = 'Hospital Indemnity Policy';
  // 50% states: left-hand table.
  ['FL', 'ID', 'IL', 'LA', 'NC', 'NV', 'PA', 'TX'].forEach(function (st) {
    close(engine.findRule('Liberty Bankers', st, hi, 60).rate, 0.725, st + ' ages 18-75');
    close(engine.findRule('Liberty Bankers', st, hi, 80).rate, 0.575, st + ' ages 76-85');
  });
  // 55% states: right-hand table.
  ['AZ', 'OH', 'VA'].forEach(function (st) {
    close(engine.findRule('Liberty Bankers', st, hi, 60).rate, 0.625, st + ' ages 18-75');
    close(engine.findRule('Liberty Bankers', st, hi, 80).rate, 0.475, st + ' ages 76-85');
  });
  // 65% state: New Jersey.
  close(engine.findRule('Liberty Bankers', 'NJ', hi, 60).rate, 0.475, 'NJ ages 18-75');
  close(engine.findRule('Liberty Bankers', 'NJ', hi, 80).rate, 0.325, 'NJ ages 76-85');
});

test('no Liberty Bankers rule is flagged for verification any more', function () {
  DATA.rules.filter(function (r) { return r.carrier === 'Liberty Bankers'; })
    .forEach(function (r) {
      assert.ok(!r.verify, r.product + ' should no longer be flagged');
    });
});

test('Accident Policy has no 76-85 band, matching the schedule N/A', function () {
  var acc = 'Accident Policy / ACC Rider';
  close(engine.findRule('Liberty Bankers', 'TX', acc, 60).rate, 0.725, 'TX 18-75');
  assert.strictEqual(engine.findRule('Liberty Bankers', 'TX', acc, 80), null, 'no rate at 76-85');
});

test('Medicare Supplement rates match the source in every appointed state', function () {
  var a = 'Medicare Supplement - Plan A';
  var fg = 'Medicare Supplement - Plans F & G';
  var n = 'Medicare Supplement - Plan N';
  // Ohio and New Jersey have no under-65 rates on F&G or N.
  ['OH', 'NJ'].forEach(function (st) {
    close(engine.findRule('Liberty Bankers', st, fg, 70).rate, 0.228, st + ' F&G 65-79');
    close(engine.findRule('Liberty Bankers', st, fg, 82).rate, 0.114, st + ' F&G 80+');
    close(engine.findRule('Liberty Bankers', st, n, 70).rate, 0.278, st + ' Plan N 65-79');
    assert.strictEqual(engine.findRule('Liberty Bankers', st, fg, 60), null, st + ' F&G under 65');
  });
  close(engine.findRule('Liberty Bankers', 'IL', fg, 60).rate, 0.0613, 'IL F&G under 65');
  close(engine.findRule('Liberty Bankers', 'IL', n, 60).rate, 0.074, 'IL Plan N under 65');
  close(engine.findRule('Liberty Bankers', 'PA', a, 70).rate, 0.0445, 'PA Plan A 65-79');
  close(engine.findRule('Liberty Bankers', 'PA', fg, 60).rate, 0.029, 'PA F&G under 65');
  close(engine.findRule('Liberty Bankers', 'NC', fg, 60).rate, 0.008, 'NC F&G under 65');
  close(engine.findRule('Liberty Bankers', 'VA', n, 60).rate, 0.008, 'VA Plan N under 65');
  close(engine.findRule('Liberty Bankers', 'TX', a, 60).rate, 0.0, 'TX Plan A under 65 is a real 0%');
});

test('Arizona, Florida, Louisiana and Nevada pay 0% on Medicare Supplement', function () {
  ['AZ', 'FL', 'LA', 'NV'].forEach(function (st) {
    var r = engine.calculate({
      carrier: 'Liberty Bankers', state: st,
      product: 'Medicare Supplement - Plans F & G', age: 70, monthlyPremium: 100
    });
    assert.strictEqual(r.found, true, st + ' should resolve');
    assert.strictEqual(r.rate, 0, st + ' pays 0%');
  });
});

console.log('\nMedico and Bankers Fidelity (verified against source PDFs)');

test('Medico Medicare Supplement matches the source in every appointed state', function () {
  var other = 'Medicare Supplement - All plans except Plan N';
  var n = 'Medicare Supplement - Plan N';
  close(engine.findRule('Medico', 'AZ', other, 70).rate, 0.22, 'AZ 65-79');
  close(engine.findRule('Medico', 'AZ', other, 82).rate, 0.175, 'AZ 80-85');
  close(engine.findRule('Medico', 'AZ', other, 90).rate, 0.105, 'AZ 86+');
  close(engine.findRule('Medico', 'FL', other, 60).rate, 0.03, 'FL under 65');
  close(engine.findRule('Medico', 'FL', other, 70).rate, 0.20, 'FL 65-79');
  close(engine.findRule('Medico', 'NC', other, 60).rate, 0.0, 'NC under 65 is a real 0%');
  close(engine.findRule('Medico', 'TX', other, 60).rate, 0.01, 'TX under 65');
  close(engine.findRule('Medico', 'IL', other, 60).rate, 0.05, 'IL under 65');
  close(engine.findRule('Medico', 'LA', n, 70).rate, 0.27, 'LA Plan N 65-79');
  close(engine.findRule('Medico', 'OH', n, 90).rate, 0.135, 'OH Plan N 86+');
  close(engine.findRule('Medico', 'PA', other, 60).rate, 0.01, 'PA under 65');
});

test('Medico other product lines match the source', function () {
  close(engine.findRule('Medico', 'TX', 'Short Term Care', 60).rate, 0.65, 'STC all states');
  close(engine.findRule('Medico', 'TX', 'Medico Dental', 60).rate, 0.59, 'dental main group');
  close(engine.findRule('Medico', 'NV', 'Medico Dental', 60).rate, 0.18, 'dental Nevada');
  close(engine.findRule('Medico', 'TX', 'Hospital Indemnity', 60).rate, 0.65, 'HI group 1');
  close(engine.findRule('Medico', 'AZ', 'Hospital Indemnity', 60).rate, 0.54, 'HI group 2');
  close(engine.findRule('Medico', 'NV', 'First Diagnosis Cancer - without Inflation Protection', 60).rate, 0.60, 'FDC plain');
  close(engine.findRule('Medico', 'NV', 'First Diagnosis Cancer - with Inflation Protection', 60).rate, 0.67, 'FDC inflation');
  close(engine.findRule('Medico', 'TX', 'Critical Illness', 60).rate, 0.70, 'critical illness');
});

test('Bankers Fidelity Disability rates are not uniform across states', function () {
  var dis = 'Medicare Supplement - Disability (under 65)';
  var hd = 'Medicare Supplement - Disability, Plans HDF, HDG & K (under 65)';
  ['AZ', 'NC', 'NJ', 'OH', 'VA'].forEach(function (st) {
    close(engine.findRule('Bankers Fidelity', st, dis, 60).rate, 0.04, st + ' disability');
    assert.ok(engine.getProducts('Bankers Fidelity', st).indexOf(hd) === -1,
      st + ' has no separate high-deductible disability rate');
  });
  close(engine.findRule('Bankers Fidelity', 'TX', dis, 60).rate, 0.05, 'TX disability');
  close(engine.findRule('Bankers Fidelity', 'PA', dis, 60).rate, 0.12, 'PA disability');
  close(engine.findRule('Bankers Fidelity', 'PA', hd, 60).rate, 0.145, 'PA HDF/HDG/K disability');
  close(engine.findRule('Bankers Fidelity', 'LA', dis, 60).rate, 0.24, 'LA disability');
  close(engine.findRule('Bankers Fidelity', 'LA', hd, 60).rate, 0.29, 'LA HDF/HDG/K disability');
  // Illinois folds the disability codes into Preferred / Standard, so it pays
  // the full rate rather than a token few percent.
  close(engine.findRule('Bankers Fidelity', 'IL', dis, 60).rate, 0.24, 'IL disability');
  close(engine.findRule('Bankers Fidelity', 'IL', hd, 60).rate, 0.29, 'IL HDF/HDG/K disability');
});

test('Bankers Fidelity Medicare Supplement is not written in CA, FL, ID or NV', function () {
  // The MGA schedule's Medicare Supplement blocks name no state group covering
  // these four, though its ancillary products do reach some of them.
  ['CA', 'FL', 'ID', 'NV'].forEach(function (st) {
    var products = engine.getProducts('Bankers Fidelity', st);
    assert.ok(
      products.every(function (p) { return p.indexOf('Medicare Supplement') !== 0; }),
      st + ' should offer no Bankers Fidelity Medicare Supplement'
    );
  });
  // Florida and Idaho still get Hospital Indemnity.
  assert.ok(engine.getProducts('Bankers Fidelity', 'FL')
    .indexOf('Vantage Flex Plus (Hospital Indemnity)') !== -1);
});

test('Bankers Fidelity Medicare Supplement and ancillary rates match the source', function () {
  var ps = 'Medicare Supplement - Preferred / Standard';
  var hdk = 'Medicare Supplement - Plans HDF, HDG & K';
  ['AZ', 'IL', 'LA', 'NC', 'NJ', 'OH', 'PA', 'VA'].forEach(function (st) {
    close(engine.findRule('Bankers Fidelity', st, ps, 70).rate, 0.24, st + ' Pref/Standard');
    close(engine.findRule('Bankers Fidelity', st, hdk, 70).rate, 0.29, st + ' HDF/HDG/K');
    close(engine.findRule('Bankers Fidelity', st, ps, 85).rate, 0.12, st + ' Pref/Standard 81+');
    close(engine.findRule('Bankers Fidelity', st, hdk, 85).rate, 0.145, st + ' HDF/HDG/K 81+');
  });
  close(engine.findRule('Bankers Fidelity', 'TX', ps, 70).rate, 0.23, 'TX Pref/Standard');
  close(engine.findRule('Bankers Fidelity', 'TX', hdk, 70).rate, 0.26, 'TX HDF/HDG/K');
  close(engine.findRule('Bankers Fidelity', 'TX', ps, 85).rate, 0.115, 'TX Pref/Standard 81+');
  close(engine.findRule('Bankers Fidelity', 'TX', hdk, 85).rate, 0.13, 'TX HDF/HDG/K 81+');

  close(engine.findRule('Bankers Fidelity', 'TX', 'Vantage Flex Plus (Hospital Indemnity)', 60).rate, 0.695, 'TX HI');
  close(engine.findRule('Bankers Fidelity', 'VA', 'Vantage Flex Plus (Hospital Indemnity)', 60).rate, 0.545, 'VA HI');
  close(engine.findRule('Bankers Fidelity', 'TX', 'Vantage Care (Lump Sum Cancer)', 60).rate, 1.05, 'TX Vantage Care');
  close(engine.findRule('Bankers Fidelity', 'OH', 'Vantage Care (Lump Sum Cancer)', 60).rate, 1.00, 'OH Vantage Care');
  close(engine.findRule('Bankers Fidelity', 'NJ', 'Vantage Care (Lump Sum Cancer)', 60).rate, 0.92, 'NJ Vantage Care');
  close(engine.findRule('Bankers Fidelity', 'NJ', 'Vantage Care (Lump Sum Cancer)', 86).rate, 0.67, 'NJ Vantage Care 85+');
  close(engine.findRule('Bankers Fidelity', 'TX', 'Vantage Recovery (Short-Term Care)', 60).rate, 0.625, 'TX Recovery');
  close(engine.findRule('Bankers Fidelity', 'AZ', 'Vantage Recovery (Short-Term Care)', 60).rate, 0.525, 'AZ Recovery');
  close(engine.findRule('Bankers Fidelity', 'TX', 'LifeVantage Secure Final Expense Whole Life', 60).rate, 1.40, 'FE 45-75');
  close(engine.findRule('Bankers Fidelity', 'TX', 'LifeVantage Secure Final Expense Whole Life', 80).rate, 0.90, 'FE 76-85');
});

console.log('\nMAPD');

var MAPD_CARRIER = 'MAPD (Medicare Advantage)';

function mapd(state, enrollmentType, currentCoverage, effectiveDate) {
  return engine.calculateMapd({
    state: state, enrollmentType: enrollmentType,
    currentCoverage: currentCoverage, effectiveDate: effectiveDate
  });
}

test('calculate() still delegates to the MAPD path when handed the MAPD carrier', function () {
  var viaCalculate = engine.calculate({
    carrier: MAPD_CARRIER, state: 'CA', enrollmentType: 'AEP',
    currentCoverage: 'MAPD', effectiveDate: '2026-09-01'
  });
  var direct = engine.calculateMapd({
    state: 'CA', enrollmentType: 'AEP', currentCoverage: 'MAPD', effectiveDate: '2026-09-01'
  });
  assert.deepStrictEqual(viaCalculate, direct);
});

test('MAPD is not a carrier and stays out of the carrier list', function () {
  var carriers = engine.getCarriers();
  assert.strictEqual(carriers.indexOf(MAPD_CARRIER), -1, 'MAPD must not appear as a carrier');
  assert.strictEqual(carriers.length, 20, 'the carrier list is the twenty real carriers');
  assert.ok(engine.isMapd(MAPD_CARRIER));
  assert.ok(!engine.isMapd('Aetna Senior Supplemental'));
  assert.strictEqual(engine.MAPD_CARRIER, MAPD_CARRIER);
});

test('MAPD covers exactly the 13 licensed states', function () {
  var states = engine.getMapdStates().map(function (s) { return s.code; }).sort();
  assert.deepStrictEqual(states,
    ['AZ', 'CA', 'FL', 'ID', 'IL', 'LA', 'NC', 'NJ', 'NV', 'OH', 'PA', 'TX', 'VA'].sort());
  states.forEach(function (code) {
    assert.deepStrictEqual(engine.getProducts(MAPD_CARRIER, code), ['MAPD'], code);
  });
});

test('state groups follow the spec', function () {
  ['CA', 'NJ'].forEach(function (st) { assert.strictEqual(engine.mapdStateGroup(st), 'CA/NJ', st); });
  assert.strictEqual(engine.mapdStateGroup('PA'), 'PA');
  ['AZ', 'NV', 'LA', 'TX', 'NC', 'ID', 'OH', 'IL', 'VA', 'FL'].forEach(function (st) {
    assert.strictEqual(engine.mapdStateGroup(st), 'National', st);
  });
  assert.strictEqual(engine.mapdStateGroup('NY'), null, 'an unlicensed state has no group');
});

test('current coverage decides Initial vs Renewal, not enrollment type', function () {
  ['New to Medicare', 'Original Medicare', 'PDP', 'Employer Group Plan'].forEach(function (c) {
    assert.strictEqual(engine.mapdCommissionType(c), 'initial', c);
  });
  ['MA', 'MAPD'].forEach(function (c) {
    assert.strictEqual(engine.mapdCommissionType(c), 'renewal', c);
  });
  // Same coverage, all three enrollment periods, same answer.
  ['IEP', 'AEP', 'SEP'].forEach(function (e) {
    var r = mapd('TX', e, 'Original Medicare', '2027-01-01');
    assert.strictEqual(r.commissionType, 'initial', e + ' should not change the commission type');
    close(r.expectedCommission, 725, e);
  });
});

test('every worked example from the spec', function () {
  var cases = [
    // state, enrollment, coverage, effective, group, type, annual, months, expected
    ['CA', 'AEP', 'MAPD', '2026-09-01', 'CA/NJ', 'renewal', 432, 4, 144],
    ['PA', 'AEP', 'MAPD', '2027-01-01', 'PA', 'renewal', 408, 12, 408],
    ['TX', 'SEP', 'MAPD', '2026-09-01', 'National', 'renewal', 347, 4, 115.67],
    ['NJ', 'IEP', 'New to Medicare', '2026-10-01', 'CA/NJ', 'initial', 864, null, 864],
    ['CA', 'IEP', 'New to Medicare', '2027-01-01', 'CA/NJ', 'initial', 902, null, 902],
    ['TX', 'AEP', 'Original Medicare', '2027-01-01', 'National', 'initial', 725, null, 725]
  ];
  cases.forEach(function (c) {
    var r = mapd(c[0], c[1], c[2], c[3]);
    var label = c[0] + '/' + c[2] + '/' + c[3];
    assert.ok(r.found, label);
    assert.strictEqual(r.stateGroup, c[4], label + ' group');
    assert.strictEqual(r.commissionType, c[5], label + ' type');
    close(r.annualRate, c[6], label + ' annual rate');
    assert.strictEqual(r.monthsActive, c[7], label + ' months active');
    close(r.expectedCommission, c[8], label + ' expected commission');
  });
});

test('the effective year picks the schedule', function () {
  close(mapd('CA', 'AEP', 'New to Medicare', '2026-06-15').annualRate, 864, '2026 CA/NJ initial');
  close(mapd('CA', 'AEP', 'New to Medicare', '2027-06-15').annualRate, 902, '2027 CA/NJ initial');
  close(mapd('PA', 'AEP', 'MA', '2026-01-01').annualRate, 391, '2026 PA renewal');
  close(mapd('PA', 'AEP', 'MA', '2027-01-01').annualRate, 408, '2027 PA renewal');
  var r = mapd('TX', 'AEP', 'MAPD', '2028-01-01');
  assert.strictEqual(r.found, false, 'a year with no schedule must not be estimated');
  assert.ok(/2028/.test(r.message), 'the message should name the year');
});

test('renewal proration runs across every month', function () {
  for (var m = 1; m <= 12; m++) {
    var iso = '2026-' + (m < 10 ? '0' + m : m) + '-01';
    var r = mapd('TX', 'AEP', 'MA', iso);
    assert.strictEqual(r.monthsActive, 13 - m, 'month ' + m);
    close(r.expectedCommission, Math.round(347 / 12 * (13 - m) * 100) / 100, 'month ' + m);
  }
  // January pays the full annual renewal rate; December pays one month.
  close(mapd('TX', 'AEP', 'MA', '2026-01-01').expectedCommission, 347, 'January');
  close(mapd('TX', 'AEP', 'MA', '2026-12-01').expectedCommission, 28.92, 'December');
});

test('Initial/FYC is never prorated', function () {
  ['2026-01-01', '2026-07-01', '2026-12-01'].forEach(function (d) {
    var r = mapd('NJ', 'IEP', 'New to Medicare', d);
    close(r.expectedCommission, 864, d);
    assert.strictEqual(r.monthsActive, null, d + ' has no months-active figure');
    assert.strictEqual(r.prorated, false, d);
  });
});

test('MA and MAPD both count as like-plan renewals', function () {
  var fromMa = mapd('CA', 'AEP', 'MA', '2026-09-01');
  var fromMapd = mapd('CA', 'AEP', 'MAPD', '2026-09-01');
  close(fromMa.expectedCommission, 144, 'MA switch');
  close(fromMapd.expectedCommission, 144, 'MAPD switch');
});

test('MAPD rejects bad input rather than guessing', function () {
  assert.strictEqual(mapd('NY', 'AEP', 'MAPD', '2026-09-01').found, false, 'unlicensed state');
  assert.strictEqual(mapd('TX', 'XYZ', 'MAPD', '2026-09-01').found, false, 'unknown enrollment type');
  assert.strictEqual(mapd('TX', 'AEP', 'Something Else', '2026-09-01').found, false, 'unknown coverage');
  ['', '09/01/2026', '2026-13-01', 'not a date'].forEach(function (d) {
    assert.strictEqual(mapd('TX', 'AEP', 'MAPD', d).found, false, 'bad date: ' + JSON.stringify(d));
  });
});

test('MAPD results carry no advance or premium fields', function () {
  var r = mapd('CA', 'AEP', 'MAPD', '2026-09-01');
  assert.strictEqual(r.kind, 'mapd');
  assert.strictEqual(r.advanceMonths, undefined, 'MAPD is not advanced');
  assert.strictEqual(r.monthlyPremium, undefined, 'MAPD does not use premium');
  assert.strictEqual(r.rate, undefined, 'MAPD is not a percentage of premium');
});

test('existing percentage-of-premium carriers are untouched by MAPD', function () {
  var r = engine.calculate({
    carrier: 'Aetna Senior Supplemental', state: 'CA',
    product: 'Medicare Supplement - All marketed plans (incl. Plan N)',
    age: 68, monthlyPremium: 100
  });
  assert.ok(r.found);
  assert.strictEqual(r.kind, undefined, 'non-MAPD results keep their original shape');
  close(r.rate, 0.25, 'rate');
  close(r.upfrontCommission, 300, 'upfront');
  assert.strictEqual(r.advanceMonths, 12);
});

console.log('\nMutual of Omaha - the three new schedules');

var AM2 = 'Medicare Supplement United of Omaha AM2 - ';
var R62 = 'Medicare Supplement United World R62 - ';
var STD = 'Plans other than HDF, HDG & N';
var HIGH = 'Plans HDF, HDG & N';
var NEWB = ' - New Business or Internal/External Replacement';
var AFFR = ' - Affiliate Company Replacement';
var GIR = ' - Guaranteed Issue';

function moo(product, state, age, zip) {
  return engine.calculate({
    carrier: 'Mutual of Omaha', state: state, product: product,
    age: age, zip: zip, monthlyPremium: 100
  });
}

test('United of Omaha AM2 is written in Pennsylvania and nowhere else we sell', function () {
  close(moo(AM2 + STD + NEWB, 'PA', 70).rate, 0.215, 'PA standard plans 65+');
  close(moo(AM2 + HIGH + NEWB, 'PA', 70).rate, 0.255, 'PA high-deductible plans pay more');
  close(moo(AM2 + STD + NEWB, 'PA', 60).rate, 0.025, 'PA under 65');
  ['AZ', 'CA', 'FL', 'TX'].forEach(function (st) {
    assert.ok(engine.getProducts('Mutual of Omaha', st).every(function (p) {
      return p.indexOf('United of Omaha AM2') === -1;
    }), st + ' should offer no AM2 product');
  });
});

test('United World R62 reaches California, Florida and New Jersey only', function () {
  ['CA', 'FL', 'NJ'].forEach(function (st) {
    assert.ok(engine.getProducts('Mutual of Omaha', st).some(function (p) {
      return p.indexOf('United World R62') !== -1;
    }), st + ' should offer R62');
  });
  ['AZ', 'ID', 'IL', 'LA', 'NC', 'NV', 'OH', 'PA', 'TX', 'VA'].forEach(function (st) {
    assert.ok(engine.getProducts('Mutual of Omaha', st).every(function (p) {
      return p.indexOf('United World R62') === -1;
    }), st + ' should offer no R62 product');
  });
});

test('replacement type is a product because the three pay very differently', function () {
  // California, ages 65-80, standard plans.
  close(moo(R62 + STD + NEWB, 'CA', 70).rate, 0.195, 'new business');
  close(moo(R62 + STD + AFFR, 'CA', 70).rate, 0.14625, 'affiliate is 75% of that');
  close(moo(R62 + STD + GIR, 'CA', 70).rate, 0.025, 'guaranteed issue collapses to 2.5%');
});

test('United World age bands step down past 80', function () {
  close(moo(R62 + STD + NEWB, 'CA', 80).rate, 0.195, 'CA at 80');
  close(moo(R62 + STD + NEWB, 'CA', 81).rate, 0.0975, 'CA at 81 is half');
  close(moo(R62 + HIGH + NEWB, 'NJ', 70).rate, 0.27, 'NJ high-deductible 65-80');
  close(moo(R62 + HIGH + NEWB, 'NJ', 85).rate, 0.135, 'NJ high-deductible 81+');
});

test('New Jersey pays nothing under 65 on the high-deductible plans', function () {
  close(moo(R62 + STD + NEWB, 'NJ', 60).rate, 0.025, 'standard plans do pay');
  close(moo(R62 + HIGH + NEWB, 'NJ', 60).rate, 0, 'high-deductible plans do not');
  assert.ok(/Plans C and D only/.test(moo(R62 + STD + NEWB, 'NJ', 60).note),
    'the under-65 note should name the Plans C and D restriction');
});

test('California under 65 pays nothing on United World', function () {
  [STD, HIGH].forEach(function (plans) {
    [NEWB, AFFR, GIR].forEach(function (kind) {
      var r = moo(R62 + plans + kind, 'CA', 60);
      assert.ok(r.found, 'CA under 65 should resolve: ' + plans + kind);
      close(r.rate, 0, 'CA under 65 ' + plans + kind);
    });
  });
});

test('Florida United World needs a ZIP and has four age bands', function () {
  assert.strictEqual(engine.needsZip('Mutual of Omaha', 'FL'), true);
  assert.strictEqual(engine.needsZip('Mutual of Omaha', 'CA'), false);
  var noZip = moo(R62 + STD + NEWB, 'FL', 70);
  assert.strictEqual(noZip.found, false);
  assert.ok(/ZIP code/.test(noZip.message), noZip.message);

  // 320xx is Area 1, 334xx Area 2, 331xx Area 3.
  close(moo(R62 + STD + NEWB, 'FL', 70, '32003').rate, 0.19, 'Area 1, 65-74');
  close(moo(R62 + STD + NEWB, 'FL', 70, '33401').rate, 0.1615, 'Area 2, 65-74');
  close(moo(R62 + STD + NEWB, 'FL', 70, '33101').rate, 0.1425, 'Area 3, 65-74');

  // Four bands, not three: 65-74 and 75-80 differ.
  close(moo(R62 + STD + NEWB, 'FL', 74, '32003').rate, 0.19, 'Area 1 at 74');
  close(moo(R62 + STD + NEWB, 'FL', 75, '32003').rate, 0.1425, 'Area 1 at 75');
  close(moo(R62 + STD + NEWB, 'FL', 81, '32003').rate, 0.1235, 'Area 1 at 81');
  close(moo(R62 + STD + NEWB, 'FL', 60, '32003').rate, 0.038, 'Area 1 under 65');
});

test('Florida folds guaranteed issue into the new-business row', function () {
  close(moo(R62 + STD + GIR, 'FL', 70, '32003').rate, 0.19, 'FL GI matches new business');
  close(moo(R62 + STD + AFFR, 'FL', 70, '32003').rate, 0.1425, 'affiliate still differs');
  // Everywhere else guaranteed issue collapses to 2.5%.
  close(moo(R62 + STD + GIR, 'CA', 70).rate, 0.025, 'CA GI');
  close(moo(R62 + STD + GIR, 'NJ', 70).rate, 0.025, 'NJ GI');
});

test('only UnitedHealthcare and Mutual of Omaha area-rate anything', function () {
  var carriers = {};
  DATA.rules.forEach(function (r) { if (r.area != null) { carriers[r.carrier] = true; } });
  assert.deepStrictEqual(Object.keys(carriers).sort(), ['Mutual of Omaha', 'UnitedHealthcare']);
});

test('Hospital Indemnity reaches all 13 states at four different rates', function () {
  ['AZ', 'ID', 'IL', 'LA', 'NC', 'NV', 'PA', 'TX'].forEach(function (st) {
    close(moo('Hospital Indemnity Plan', st, 60).rate, 0.70, st + ' national rate');
  });
  close(moo('Hospital Indemnity Plan', 'CA', 60).rate, 0.06, 'California');
  ['FL', 'OH', 'VA'].forEach(function (st) {
    close(moo('Hospital Indemnity Plan', st, 60).rate, 0.65, st);
  });
  close(moo('Hospital Indemnity Plan', 'NJ', 60).rate, 0.30, 'New Jersey');
});

test('Hospital Indemnity has no age bands and takes the 12 month advance', function () {
  [0, 40, 95].forEach(function (age) {
    assert.ok(moo('Hospital Indemnity Plan', 'TX', age).found, 'age ' + age);
  });
  var r = moo('Hospital Indemnity Plan', 'TX', 60);
  assert.strictEqual(r.advanceMonths, 12);
  close(r.totalFirstYearCommission, 840, 'first year on $100 a month at 70%');
  close(r.upfrontCommission, 840, '12 months advanced is the whole first year');
});

test('Long Term Care is untouched by the new schedules', function () {
  close(engine.findRule('Mutual of Omaha', 'CA', 'Long Term Care - Individual (new business)', 65).rate,
    0.60, 'CA LTC under 70');
  close(engine.findRule('Mutual of Omaha', 'PA', 'Long Term Care - Individual (new business)', 65).rate,
    0.50, 'PA LTC under 70');
});

console.log('\nHumana');

var SCV = 'Medicare Supplement Standard Core & Value - ';
var ACH = 'Medicare Supplement Achieve (Level 4) - ';

function hum(product, state, age) {
  return engine.calculate({
    carrier: 'Humana', state: state, product: product, age: age, monthlyPremium: 100
  });
}

test('Humana is written in all 13 states on Standard Core & Value', function () {
  assert.ok(engine.getCarriers().indexOf('Humana') !== -1);
  ['AZ', 'CA', 'FL', 'ID', 'IL', 'LA', 'NC', 'NJ', 'NV', 'OH', 'PA', 'TX', 'VA'].forEach(function (st) {
    assert.ok(hum(SCV + 'Open Enrollment', st, 70).found, st + ' should resolve');
  });
});

test('Standard Core & Value ages 65-80 match the schedule', function () {
  close(hum(SCV + 'Open Enrollment', 'AZ', 70).rate, 0.22, 'AZ');
  close(hum(SCV + 'Open Enrollment', 'OH', 70).rate, 0.24, 'OH is the high one');
  close(hum(SCV + 'Open Enrollment', 'NV', 70).rate, 0.20, 'NV is the low one');
  close(hum(SCV + 'Guaranteed Issue', 'AZ', 70).rate, 0.03, 'AZ GI');
  close(hum(SCV + 'Guaranteed Issue', 'PA', 70).rate, 0.04, 'PA GI');
  close(hum(SCV + 'Guaranteed Issue', 'CA', 70).rate, 0.22, 'CA pays GI the full rate');
});

test('enrollment type is a product because the three can differ', function () {
  // California under 65: open enrollment pays, underwriting and GI do not.
  close(hum(SCV + 'Open Enrollment', 'CA', 60).rate, 0.05, 'CA under-65 OE');
  close(hum(SCV + 'Underwritten', 'CA', 60).rate, 0, 'CA under-65 UW');
  close(hum(SCV + 'Guaranteed Issue', 'CA', 60).rate, 0, 'CA under-65 GI');
  // Illinois under 65: OE and UW agree, GI is a tenth of them.
  close(hum(SCV + 'Open Enrollment', 'IL', 60).rate, 0.11, 'IL under-65 OE');
  close(hum(SCV + 'Underwritten', 'IL', 60).rate, 0.11, 'IL under-65 UW');
  close(hum(SCV + 'Guaranteed Issue', 'IL', 60).rate, 0.01, 'IL under-65 GI');
});

test('the 81+ band is not simply half of 65-80 everywhere', function () {
  close(hum(SCV + 'Open Enrollment', 'AZ', 85).rate, 0.11, 'AZ halves');
  close(hum(SCV + 'Open Enrollment', 'OH', 85).rate, 0.12, 'OH halves');
  // Florida, Idaho and Virginia hold their full rate past 80.
  close(hum(SCV + 'Open Enrollment', 'FL', 85).rate, 0.22, 'FL holds at 22%');
  close(hum(SCV + 'Open Enrollment', 'ID', 85).rate, 0.22, 'ID holds at 22%');
  close(hum(SCV + 'Open Enrollment', 'VA', 85).rate, 0.22, 'VA holds at 22%');
});

test('Achieve separates Plan N and pays it more', function () {
  close(hum(ACH + 'Plans excluding N, Open Enrollment', 'TX', 70).rate, 0.22, 'TX excl N');
  close(hum(ACH + 'Plan N, Open Enrollment', 'TX', 70).rate, 0.26, 'TX Plan N');
  close(hum(ACH + 'Plans excluding N, Open Enrollment', 'OH', 70).rate, 0.24, 'OH excl N');
  close(hum(ACH + 'Plan N, Open Enrollment', 'OH', 70).rate, 0.29, 'OH Plan N');
  close(hum(ACH + 'Plan N, Open Enrollment', 'OH', 85).rate, 0.145, 'OH Plan N 81+');
});

test('Achieve guaranteed issue pays a flat dollar amount, not a percentage', function () {
  var tx = hum(ACH + 'Plans excluding N, Guaranteed Issue', 'TX', 70);
  assert.strictEqual(tx.pricing, 'flat');
  close(tx.totalFirstYearCommission, 25, 'TX GI is $25');
  assert.strictEqual(tx.rate, undefined, 'a flat rule has no percentage');
  var pa = hum(ACH + 'Plans excluding N, Guaranteed Issue', 'PA', 70);
  close(pa.totalFirstYearCommission, 50, 'Pennsylvania GI is $50');
  // Where the schedule gives Achieve GI as a percentage instead, it stays one.
  var ca = hum(ACH + 'Plans excluding N, Guaranteed Issue', 'CA', 70);
  assert.strictEqual(ca.pricing, 'rate');
  close(ca.rate, 0.22, 'CA Achieve GI is a percentage');
});

test('Idaho and Nevada are on no Achieve table', function () {
  ['ID', 'NV'].forEach(function (st) {
    var achieve = engine.getProducts('Humana', st).filter(function (p) {
      return p.indexOf('Achieve') !== -1;
    });
    assert.deepStrictEqual(achieve, [], st + ' should offer no Achieve product');
    // Standard Core & Value still reaches them.
    assert.ok(hum(SCV + 'Open Enrollment', st, 70).found, st + ' keeps Standard Core & Value');
  });
});

test('every Achieve rule is flagged, because the contract level is assumed', function () {
  var achieve = DATA.rules.filter(function (r) {
    return r.carrier === 'Humana' && r.product.indexOf('Achieve') !== -1;
  });
  assert.ok(achieve.length > 0);
  achieve.forEach(function (r) {
    assert.ok(r.verify, r.product + ' should be flagged');
    assert.ok(/Level 4/.test(r.product), 'the level belongs in the product name');
    assert.ok(/confirm our level/.test(r.note), r.product + ' should say to confirm the level');
  });
});

test('Humana pays the first year annually, with no advance and no monthly figure', function () {
  var r = hum(SCV + 'Open Enrollment', 'TX', 70);
  assert.strictEqual(engine.getAdvanceMonths('Humana', 'medicare_supplement'), 0);
  assert.strictEqual(r.paymentMethod, 'annual');
  assert.strictEqual(r.upfrontCommission, undefined);
  assert.strictEqual(r.monthlyCommission, undefined);
  close(r.totalFirstYearCommission, 264, 'first year on $100 a month at 22%');
});

test('a documented 0% is still a hit, not a missing lookup', function () {
  var r = hum(SCV + 'Open Enrollment', 'TX', 60);
  assert.ok(r.found, 'Texas under 65 pays nothing, but the rate is known');
  close(r.rate, 0, 'TX under-65');
  close(r.totalFirstYearCommission, 0, 'TX under-65 total');
});

test('Humana age bands cover every age without overlapping', function () {
  [0, 64, 65, 80, 81, 100].forEach(function (age) {
    assert.ok(hum(SCV + 'Open Enrollment', 'TX', age).found, 'age ' + age + ' should resolve');
  });
});

console.log('\nUNL');

function unl(product, state, age) {
  return engine.calculate({
    carrier: 'UNL', state: state, product: product, age: age, monthlyPremium: 100
  });
}

test('UNL loads our own rank on each sheet, not street level', function () {
  assert.ok(engine.getCarriers().indexOf('UNL') !== -1);
  close(unl('Cancer Shield 2.0', 'PA', 60).rate, 0.65, 'Cancer rank 60');
  close(unl('Dental Shield 2.0 & DV', 'PA', 60).rate, 0.525, 'Dental rank 47');
  close(unl('Short-Term Home Health Care Shield', 'PA', 60).rate, 0.70, 'HHC rank 60');
  close(unl('Hospital Indemnity Shield', 'PA', 60).rate, 0.725, 'Hosp Indem rank 75');
  close(unl('G.I. Hospital Indemnity Shield', 'PA', 60).rate, 0.45, 'GI Hosp Indem rank 50');
});

test('UNL street-level rates are nowhere in the file', function () {
  // Street level is 50% Cancer, 45% Dental, 60% HHC, 65% Hosp Indem, 40% GI.
  var byProduct = {};
  DATA.rules.filter(function (r) { return r.carrier === 'UNL'; })
    .forEach(function (r) { (byProduct[r.product] = byProduct[r.product] || []).push(r.rate); });
  assert.ok(byProduct['Cancer Shield 2.0'].indexOf(0.50) === -1, 'Cancer street level leaked in');
  assert.ok(byProduct['Dental Shield 2.0 & DV'].indexOf(0.45) === -1, 'Dental street level leaked in');
  assert.ok(byProduct['Short-Term Home Health Care Shield'].indexOf(0.60) === -1, 'HHC street level leaked in');
  assert.ok(byProduct['Hospital Indemnity Shield'].indexOf(0.65) === -1, 'Hosp Indem street level leaked in');
  assert.ok(byProduct['G.I. Hospital Indemnity Shield'].indexOf(0.40) === -1, 'GI street level leaked in');
});

test('UNL issue-age bands match each sheet', function () {
  close(unl('Cancer Shield 2.0', 'PA', 75).rate, 0.65, 'Cancer 75');
  close(unl('Cancer Shield 2.0', 'PA', 76).rate, 0.60, 'Cancer 76');
  assert.strictEqual(unl('Cancer Shield 2.0', 'PA', 86).message, engine.NOT_FOUND);
  assert.strictEqual(unl('Cancer Shield 2.0', 'PA', 17).message, engine.NOT_FOUND);

  close(unl('Dental Shield 2.0 & DV', 'PA', 80).rate, 0.525, 'Dental 80');
  close(unl('Dental Shield 2.0 & DV', 'PA', 81).rate, 0.475, 'Dental 81');
  assert.strictEqual(unl('Dental Shield 2.0 & DV', 'PA', 90).message, engine.NOT_FOUND);

  assert.strictEqual(unl('Short-Term Home Health Care Shield', 'PA', 54).message, engine.NOT_FOUND);
  close(unl('Short-Term Home Health Care Shield', 'PA', 85).rate, 0.70, 'HHC 85');

  close(unl('Hospital Indemnity Shield', 'PA', 79).rate, 0.725, 'Hosp 79');
  close(unl('Hospital Indemnity Shield', 'PA', 80).rate, 0.625, 'Hosp 80');
  assert.strictEqual(unl('Hospital Indemnity Shield', 'PA', 49).message, engine.NOT_FOUND);

  close(unl('G.I. Hospital Indemnity Shield', 'PA', 79).rate, 0.45, 'GI 79');
  close(unl('G.I. Hospital Indemnity Shield', 'PA', 80).rate, 0.35, 'GI 80');
});

test('UNL is on no sheet for California or New Jersey', function () {
  ['CA', 'NJ'].forEach(function (st) {
    assert.deepStrictEqual(engine.getProducts('UNL', st), [], st + ' should offer nothing');
  });
});

test('states flagged for a different loss ratio are left out of that product', function () {
  // Each sheet names states whose loss ratio differs and whose commission is
  // therefore lower, without printing the figure. Loading the basic-state rate
  // there would overstate the commission, so those combinations are absent.
  assert.ok(engine.getProducts('UNL', 'OH').indexOf('Cancer Shield 2.0') === -1,
    'Ohio Cancer Shield has a different loss ratio');
  ['AZ', 'VA'].forEach(function (st) {
    assert.ok(engine.getProducts('UNL', st).indexOf('Hospital Indemnity Shield') === -1,
      st + ' Hospital Indemnity Shield has a different loss ratio');
  });
  // The same states still get the products whose sheets do list them.
  assert.ok(engine.getProducts('UNL', 'OH').indexOf('Dental Shield 2.0 & DV') !== -1);
  assert.ok(engine.getProducts('UNL', 'AZ').indexOf('G.I. Hospital Indemnity Shield') !== -1);
  assert.ok(engine.getProducts('UNL', 'VA').indexOf('G.I. Hospital Indemnity Shield') !== -1);
});

test('UNL advances 9 months on every product', function () {
  var r = unl('Hospital Indemnity Shield', 'PA', 70);
  assert.strictEqual(engine.getAdvanceMonths('UNL', 'ancillary'), 9);
  assert.strictEqual(r.advanceMonths, 9);
  close(r.totalFirstYearCommission, 870, 'first year');
  close(r.upfrontCommission, 652.50, 'advance');
  close(r.remainingAsEarned, 217.50, 'remaining');
});

test('every UNL rule records its rank and renewal rates', function () {
  DATA.rules.filter(function (r) { return r.carrier === 'UNL'; })
    .forEach(function (r) {
      assert.ok(/UNL rank \d+/.test(r.note), r.product + ' should name the rank');
      assert.ok(/Renewals:/.test(r.note), r.product + ' should record its renewal rates');
    });
});

console.log('\nNCD');

function ncd(product, state, age) {
  return engine.calculate({
    carrier: 'NCD', state: state || 'PA', product: product,
    age: age == null ? 55 : age, monthlyPremium: 100
  });
}

test('NCD is loaded at the SGA contract level rates', function () {
  assert.ok(engine.getCarriers().indexOf('NCD') !== -1);
  close(ncd('MetLife Dental').rate, 0.24, 'MetLife Dental');
  close(ncd('VSP Vision').rate, 0.37, 'VSP Vision');
  close(ncd('AccidentPrime').rate, 0.39, 'AccidentPrime');
});

test('the lower NCD contract levels are not loaded', function () {
  // MGA 23/36/38, GA 22/35/37, Street 21/34/36 and LOA 0% are on the same
  // table; only our own SGA row belongs in the calculator.
  var rates = DATA.rules
    .filter(function (r) { return r.carrier === 'NCD'; })
    .map(function (r) { return r.rate; })
    .sort();
  assert.deepStrictEqual(rates, [0.24, 0.37, 0.39]);
});

test('NCD is written in every appointed state at every age', function () {
  ['AZ', 'CA', 'FL', 'ID', 'IL', 'LA', 'NC', 'NJ', 'NV', 'OH', 'PA', 'TX', 'VA'].forEach(function (st) {
    ['MetLife Dental', 'VSP Vision', 'AccidentPrime'].forEach(function (product) {
      [0, 40, 90].forEach(function (age) {
        assert.ok(ncd(product, st, age).found, product + ' should resolve in ' + st + ' at ' + age);
      });
    });
  });
});

test('NCD pays as earned, with no advance', function () {
  var r = ncd('VSP Vision');
  assert.strictEqual(engine.getAdvanceMonths('NCD', 'ancillary'), 0);
  assert.strictEqual(r.advanceMonths, 0);
  assert.strictEqual(r.paymentMethod, 'as-earned');
  assert.strictEqual(r.upfrontCommission, undefined);
  close(r.monthlyCommission, 37, 'monthly');
  close(r.totalFirstYearCommission, 444, 'first year');
});

test('every NCD rule carries the association-fee caveat', function () {
  DATA.rules.filter(function (r) { return r.carrier === 'NCD'; })
    .forEach(function (r) {
      assert.ok(/NWFA Association/.test(r.note), r.product + ' is missing the NWFA note');
    });
});

console.log('\nEverest');

function everest(state, product, age) {
  return engine.calculate({
    carrier: 'Everest', state: state, product: product, age: age, monthlyPremium: 100
  });
}

test('Everest covers ten of our thirteen states', function () {
  assert.ok(engine.getCarriers().indexOf('Everest') !== -1);
  var states = engine.getStates('Everest').map(function (s) { return s.code; }).sort();
  assert.deepStrictEqual(states, ['AZ', 'FL', 'ID', 'IL', 'LA', 'NC', 'NJ', 'NV', 'OH', 'TX']);
});

test('California, Pennsylvania and Virginia are on no Everest state group', function () {
  ['CA', 'PA', 'VA'].forEach(function (st) {
    assert.deepStrictEqual(engine.getProducts('Everest', st), [], st + ' should offer nothing');
    assert.strictEqual(everest(st, 'Hospital Indemnity', 70).message, engine.NOT_FOUND);
  });
});

test('Hospital Indemnity year 1 follows Everest’s state groups', function () {
  // Group 1
  ['AZ', 'ID', 'IL', 'LA', 'NC', 'NV', 'TX'].forEach(function (st) {
    close(everest(st, 'Hospital Indemnity', 70).rate, 0.76, st + ' 0-80');
    close(everest(st, 'Hospital Indemnity', 83).rate, 0.64, st + ' 81-85');
  });
  // Group 2
  ['FL', 'OH'].forEach(function (st) {
    close(everest(st, 'Hospital Indemnity', 70).rate, 0.56, st + ' 0-80');
    close(everest(st, 'Hospital Indemnity', 83).rate, 0.44, st + ' 81-85');
  });
  // Group 4 pays the same in both bands.
  close(everest('NJ', 'Hospital Indemnity', 70).rate, 0.16, 'NJ 0-80');
  close(everest('NJ', 'Hospital Indemnity', 83).rate, 0.16, 'NJ 81-85');
});

test('Cancer, Heart Attack & Stroke year 1 follows the same groups at its own rates', function () {
  ['AZ', 'ID', 'IL', 'LA', 'NC', 'NV', 'TX'].forEach(function (st) {
    close(everest(st, 'Cancer, Heart Attack & Stroke', 70).rate, 1.00, st + ' 0-80');
    close(everest(st, 'Cancer, Heart Attack & Stroke', 85).rate, 0.88, st + ' 81-90');
  });
  ['FL', 'OH'].forEach(function (st) {
    close(everest(st, 'Cancer, Heart Attack & Stroke', 70).rate, 0.80, st + ' 0-80');
    close(everest(st, 'Cancer, Heart Attack & Stroke', 85).rate, 0.68, st + ' 81-90');
  });
  close(everest('NJ', 'Cancer, Heart Attack & Stroke', 70).rate, 0.40, 'NJ 0-80');
  close(everest('NJ', 'Cancer, Heart Attack & Stroke', 85).rate, 0.28, 'NJ 81-90');
});

test('the two Everest schedules stop at different ages', function () {
  // Hospital Indemnity runs to 85, Cancer/HAS to 90.
  assert.ok(everest('TX', 'Hospital Indemnity', 85).found, 'HI should resolve at 85');
  assert.strictEqual(everest('TX', 'Hospital Indemnity', 86).message, engine.NOT_FOUND);
  assert.ok(everest('TX', 'Cancer, Heart Attack & Stroke', 90).found, 'CHAS should resolve at 90');
  assert.strictEqual(everest('TX', 'Cancer, Heart Attack & Stroke', 91).message, engine.NOT_FOUND);
});

test('Everest reports its advance term as unknown rather than guessing', function () {
  var r = everest('TX', 'Hospital Indemnity', 70);
  assert.strictEqual(engine.getAdvanceMonths('Everest', 'ancillary'), null);
  assert.strictEqual(r.paymentMethod, 'advance-unknown');
  assert.strictEqual(r.upfrontCommission, undefined, 'no upfront figure may be invented');
  close(r.totalFirstYearCommission, 912, 'the first-year figure is still correct');
  assert.ok(r.advanceSource && /advance exists/.test(r.advanceSource));
});

test('Everest renewal rates are recorded in the note, not the math', function () {
  assert.ok(/6\.25%/.test(everest('TX', 'Hospital Indemnity', 70).note));
  assert.ok(/3\.25%/.test(everest('TX', 'Cancer, Heart Attack & Stroke', 70).note));
});

console.log('\nBlue Shield of California');

function bscal(age) {
  return engine.calculate({
    carrier: 'Blue Shield of California', state: 'CA',
    product: 'Medicare Supplement - Plans F, G, N', age: age
  });
}

test('Blue Shield of California is California only, Medicare Supplement only', function () {
  assert.ok(engine.getCarriers().indexOf('Blue Shield of California') !== -1);
  assert.deepStrictEqual(
    engine.getStates('Blue Shield of California').map(function (s) { return s.code; }),
    ['CA']
  );
  var rules = DATA.rules.filter(function (r) { return r.carrier === 'Blue Shield of California'; });
  assert.ok(rules.length > 0);
  rules.forEach(function (r) {
    assert.deepStrictEqual(r.states, ['CA']);
    assert.strictEqual(r.category, 'medicare_supplement');
  });
});

test('Plans F, G and N pay a flat $480 at any age 65 or older', function () {
  [65, 70, 79, 80, 99].forEach(function (age) {
    var r = bscal(age);
    assert.ok(r.found, 'age ' + age + ' should resolve');
    assert.strictEqual(r.pricing, 'flat');
    close(r.totalFirstYearCommission, 480, 'age ' + age);
  });
});

test('premium is irrelevant to a Blue Shield answer', function () {
  var cheap = engine.calculate({
    carrier: 'Blue Shield of California', state: 'CA',
    product: 'Medicare Supplement - Plans F, G, N', age: 70, monthlyPremium: 20
  });
  var dear = engine.calculate({
    carrier: 'Blue Shield of California', state: 'CA',
    product: 'Medicare Supplement - Plans F, G, N', age: 70, monthlyPremium: 800
  });
  close(cheap.totalFirstYearCommission, dear.totalFirstYearCommission, 'premium must not matter');
  assert.strictEqual(cheap.rate, undefined);
  assert.strictEqual(cheap.monthlyPremium, undefined);
});

test('nothing is claimed for beneficiaries under 65', function () {
  [0, 50, 64].forEach(function (age) {
    var r = bscal(age);
    assert.strictEqual(r.found, false, 'age ' + age + ' should not resolve');
    assert.strictEqual(r.message, engine.NOT_FOUND);
  });
});

test('the $480 stands alone - no advance, and nothing invented around it', function () {
  var r = bscal(70);
  assert.strictEqual(r.paymentMethod, 'none');
  close(r.totalFirstYearCommission, 480, 'the first-year figure is the whole answer');
  assert.strictEqual(r.upfrontCommission, undefined, 'no upfront figure');
  assert.strictEqual(r.remainingAsEarned, undefined, 'no remaining figure');
  assert.strictEqual(r.monthlyCommission, undefined, 'no monthly figure');
  assert.strictEqual(r.advanceSource, null, 'no advance note on the card');
});

test('no other carrier suppresses its advance section', function () {
  var suppressed = DATA.rules.filter(function (r) { return r.noAdvanceTerm; });
  suppressed.forEach(function (r) {
    assert.strictEqual(r.carrier, 'Blue Shield of California', 'unexpected: ' + r.carrier);
  });
  // A carrier that genuinely pays as-earned still shows its monthly figure.
  var ua = engine.calculate({
    carrier: 'United American', state: 'PA',
    product: 'Medicare Supplement A, B, C, D, F, G, MC48 - Age 65+',
    age: 70, monthlyPremium: 100
  });
  assert.strictEqual(ua.paymentMethod, 'as-earned');
  close(ua.monthlyCommission, 13, 'as-earned carriers keep their monthly figure');
});

console.log('\nAnthem Blue Cross');

var ANTHEM_PLANS = 'Plans A, F, Innovative F, G, N';

function anthem(product, age) {
  return engine.calculate({
    carrier: 'Anthem Blue Cross', state: 'CA', product: product, age: age
  });
}

test('Anthem Blue Cross is California only', function () {
  assert.ok(engine.getCarriers().indexOf('Anthem Blue Cross') !== -1);
  assert.deepStrictEqual(
    engine.getStates('Anthem Blue Cross').map(function (s) { return s.code; }),
    ['CA']
  );
  DATA.rules.filter(function (r) { return r.carrier === 'Anthem Blue Cross'; })
    .forEach(function (r) {
      assert.deepStrictEqual(r.states, ['CA'], r.product + ' should be CA only');
    });
});

test('open enrollment / underwritten pays $720 for policy year 1', function () {
  var r = anthem('Medicare Supplement 65+ - ' + ANTHEM_PLANS + ' (Open Enrollment or Underwritten)', 70);
  assert.ok(r.found);
  assert.strictEqual(r.pricing, 'flat');
  close(r.totalFirstYearCommission, 720, 'year 1');
});

test('guaranteed issue pays a third of that, and the split is by product', function () {
  var gi = anthem('Medicare Supplement 65+ - ' + ANTHEM_PLANS + ' (Guaranteed Issue)', 70);
  close(gi.totalFirstYearCommission, 240, 'GI year 1');
});

test('the 9 month advance is $540, matching the schedule’s own $60 a month', function () {
  var r = anthem('Medicare Supplement 65+ - ' + ANTHEM_PLANS + ' (Open Enrollment or Underwritten)', 70);
  assert.strictEqual(r.advanceMonths, 9);
  assert.strictEqual(r.paymentMethod, 'advance');
  close(r.upfrontCommission, 540, 'advance');
  close(r.remainingAsEarned, 180, 'remaining');
  assert.strictEqual(r.remainingMonths, 3);
});

test('premium never changes an Anthem answer', function () {
  var a = engine.calculate({
    carrier: 'Anthem Blue Cross', state: 'CA',
    product: 'Medicare Supplement 65+ - ' + ANTHEM_PLANS + ' (Guaranteed Issue)',
    age: 70, monthlyPremium: 15
  });
  var b = engine.calculate({
    carrier: 'Anthem Blue Cross', state: 'CA',
    product: 'Medicare Supplement 65+ - ' + ANTHEM_PLANS + ' (Guaranteed Issue)',
    age: 70, monthlyPremium: 750
  });
  close(a.totalFirstYearCommission, b.totalFirstYearCommission, 'premium must not matter');
  assert.strictEqual(a.monthlyPremium, undefined);
});

test('pre-65 is a $5 yearly administrative fee, not advanced and not monthly', function () {
  var r = anthem('Medicare Supplement Pre-65 - ' + ANTHEM_PLANS, 58);
  assert.ok(r.found);
  close(r.totalFirstYearCommission, 5, 'admin fee');
  assert.strictEqual(r.advanceMonths, 0, 'the fee is not advanced');
  assert.strictEqual(r.paymentMethod, 'annual');
  assert.strictEqual(r.monthlyCommission, undefined, 'must not invent a monthly figure');
  assert.strictEqual(r.upfrontCommission, undefined);
  assert.ok(/administrative fee/.test(r.note));
});

test('the 65+ products do not answer for a pre-65 applicant, or the reverse', function () {
  assert.strictEqual(
    anthem('Medicare Supplement 65+ - ' + ANTHEM_PLANS + ' (Guaranteed Issue)', 60).message,
    engine.NOT_FOUND
  );
  assert.strictEqual(
    anthem('Medicare Supplement Pre-65 - ' + ANTHEM_PLANS, 70).message,
    engine.NOT_FOUND
  );
});

test('Anthem needs no ZIP - only UnitedHealthcare is area-rated', function () {
  assert.strictEqual(engine.needsZip('Anthem Blue Cross', 'CA'), false);
});

console.log('\nUnitedHealthcare (AARP Medicare Supplement)');

var MS = 'AARP Medicare Supplement - ';

function uhc(state, product, age, zip) {
  return engine.calculate({
    carrier: 'UnitedHealthcare', state: state, product: MS + product,
    age: age, zip: zip, monthlyPremium: 150
  });
}

test('UnitedHealthcare is in the carrier list with a 9 month advance', function () {
  assert.ok(engine.getCarriers().indexOf('UnitedHealthcare') !== -1);
  assert.strictEqual(engine.getAdvanceMonths('UnitedHealthcare', 'medicare_supplement'), 9);
});

test('a flat schedule pays a set amount and ignores premium entirely', function () {
  var cheap = engine.calculate({
    carrier: 'UnitedHealthcare', state: 'NJ', product: MS + 'Plans B, C, D, F, G',
    age: 70, monthlyPremium: 10
  });
  var dear = engine.calculate({
    carrier: 'UnitedHealthcare', state: 'NJ', product: MS + 'Plans B, C, D, F, G',
    age: 70, monthlyPremium: 900
  });
  assert.ok(cheap.found && dear.found);
  assert.strictEqual(cheap.pricing, 'flat');
  close(cheap.totalFirstYearCommission, 510, 'cheap');
  close(dear.totalFirstYearCommission, 510, 'dear');
  assert.strictEqual(cheap.rate, undefined, 'a flat rule has no percentage rate');
  assert.strictEqual(cheap.monthlyPremium, undefined, 'a flat rule does not echo premium');
  assert.strictEqual(cheap.annualizedPremium, undefined);
});

test('a flat schedule resolves with no premium supplied at all', function () {
  var r = engine.calculate({
    carrier: 'UnitedHealthcare', state: 'NJ', product: MS + 'Plans B, C, D, F, G', age: 70
  });
  assert.ok(r.found, 'premium is not required for a flat-amount product');
  close(r.totalFirstYearCommission, 510, 'amount');
});

test('percentage carriers still require a premium', function () {
  var r = engine.calculate({
    carrier: 'Aetna Senior Supplemental', state: 'CA',
    product: 'Medicare Supplement - All marketed plans (incl. Plan N)', age: 68
  });
  assert.strictEqual(r.found, false);
  assert.strictEqual(r.message, 'Enter a valid monthly premium.');
});

test('the 9 month advance is nine months worth of the flat amount', function () {
  var r = uhc('NJ', 'Plans B, C, D, F, G', 70);
  assert.strictEqual(r.advanceMonths, 9);
  assert.strictEqual(r.paymentMethod, 'advance');
  close(r.upfrontCommission, 382.50, 'upfront');
  close(r.remainingAsEarned, 127.50, 'remaining');
  assert.strictEqual(r.remainingMonths, 3);
});

test('area-rated states ask for a ZIP before answering', function () {
  var r = uhc('PA', 'Plans B, C, F, G', 70);
  assert.strictEqual(r.found, false);
  assert.ok(/ZIP code/.test(r.message), 'should ask for the ZIP, got: ' + r.message);
  assert.notStrictEqual(r.message, engine.NOT_FOUND);
});

test('a ZIP outside the state chart is named as such, not reported as missing data', function () {
  var r = uhc('PA', 'Plans B, C, F, G', 70, '90210');
  assert.strictEqual(r.found, false);
  assert.ok(/not in the Pennsylvania area chart/.test(r.message), r.message);
});

test('the ZIP picks the rating area and the amount follows it', function () {
  var philly = uhc('PA', 'Plans B, C, F, G', 70, '19103');
  var pitt = uhc('PA', 'Plans B, C, F, G', 70, '15213');
  assert.strictEqual(philly.area, 1);
  assert.strictEqual(pitt.area, 2);
  close(philly.totalFirstYearCommission, 360, 'PA area 1');
  close(pitt.totalFirstYearCommission, 315, 'PA area 2');
});

test('all four Florida areas carry their own amounts', function () {
  close(uhc('FL', 'Plans B, C, F, G, Select G', 70, '33101').totalFirstYearCommission, 582.00, 'area 1');
  close(uhc('FL', 'Plans B, C, F, G, Select G', 70, '32003').totalFirstYearCommission, 443.25, 'area 4');
  close(uhc('FL', 'High-Deductible G', 70, '33101').totalFirstYearCommission, 141.50, 'HDG area 1');
  close(uhc('FL', 'High-Deductible G', 70, '32003').totalFirstYearCommission, 108.00, 'HDG area 4');
});

test('High-Deductible G is a Florida-only product on this schedule', function () {
  assert.ok(engine.getProducts('UnitedHealthcare', 'FL').indexOf(MS + 'High-Deductible G') !== -1);
  assert.ok(engine.getProducts('UnitedHealthcare', 'PA').indexOf(MS + 'High-Deductible G') === -1);
});

test('states that are not area-rated need no ZIP', function () {
  ['AZ', 'CA', 'ID', 'IL', 'NC', 'NJ', 'OH', 'TX', 'VA'].forEach(function (st) {
    assert.strictEqual(engine.needsZip('UnitedHealthcare', st), false, st + ' should not need a ZIP');
  });
  ['FL', 'LA', 'NV', 'PA'].forEach(function (st) {
    assert.strictEqual(engine.needsZip('UnitedHealthcare', st), true, st + ' should need a ZIP');
  });
  assert.strictEqual(engine.needsZip('Aetna Senior Supplemental', 'CA'), false);
});

test('under 65 pays nothing in the states the schedule excludes', function () {
  ['AZ', 'NC', 'NJ', 'OH', 'TX', 'VA'].forEach(function (st) {
    var product = st === 'VA' ? 'Plans B, C, F, G, Select G' : 'Plans B, C, D, F, G, Select G';
    if (st === 'NJ') { product = 'Plans B, C, D, F, G'; }
    var r = engine.calculate({
      carrier: 'UnitedHealthcare', state: st, product: MS + product, age: 60
    });
    assert.ok(r.found, st + ': a documented zero is still a hit');
    close(r.totalFirstYearCommission, 0, st);
  });
  close(uhc('LA', 'Plans B, C, F, G, Select G', 60, '70112').totalFirstYearCommission, 0, 'LA');
  close(uhc('NV', 'Plans B, C, F, G', 60, '89101').totalFirstYearCommission, 0, 'NV');
});

test('under 65 pays the full 65+ amount in FL, ID and IL', function () {
  close(uhc('FL', 'Plans B, C, F, G, Select G', 60, '33101').totalFirstYearCommission, 582.00, 'FL');
  close(uhc('ID', 'Plans B, C, F, G', 60).totalFirstYearCommission, 100.00, 'ID');
  close(uhc('IL', 'Plans B, C, D, F, G, Select G', 60).totalFirstYearCommission, 315.00, 'IL');
});

test('Pennsylvania under 65 pays 5% of the 65+ amount', function () {
  close(uhc('PA', 'Plans B, C, F, G', 60, '19103').totalFirstYearCommission, 18.00, 'PA area 1');
  close(uhc('PA', 'Plans B, C, F, G', 60, '15213').totalFirstYearCommission, 15.75, 'PA area 2');
});

test('California under 65 is flagged for the Part B enrollment window', function () {
  var r = uhc('CA', 'Plans B, C, F, G', 60);
  close(r.totalFirstYearCommission, 360.00, 'CA');
  assert.ok(/first six months of Medicare Part B/.test(r.note), 'note should carry the CA condition');
});

test('Idaho plans A, K and L pay a documented zero', function () {
  var r = uhc('ID', 'Plans A, K, L', 70);
  assert.ok(r.found);
  close(r.totalFirstYearCommission, 0, 'ID A/K/L');
  close(r.upfrontCommission, 0, 'advance on zero');
});

test('every UnitedHealthcare rule is a flat amount, never a rate', function () {
  var rules = DATA.rules.filter(function (r) { return r.carrier === 'UnitedHealthcare'; });
  assert.ok(rules.length > 0);
  rules.forEach(function (r) {
    assert.strictEqual(r.rate, undefined, r.product + ' should not carry a percentage rate');
    assert.strictEqual(typeof r.flatAmount, 'number', r.product + ' should carry a flat amount');
  });
});

test('every area-rated rule names an area in a state its carrier charts', function () {
  var CHARTED = {
    'UnitedHealthcare': ['FL', 'LA', 'NV', 'PA'],
    'Mutual of Omaha': ['FL']
  };
  DATA.rules.forEach(function (r) {
    if (r.area == null) { return; }
    var states = CHARTED[r.carrier];
    assert.ok(states, 'unexpected area-rated carrier ' + r.carrier);
    assert.ok(states.indexOf(r.states[0]) !== -1,
      r.carrier + ' has no ZIP chart for ' + r.states[0]);
  });
});

test('a carrier can area-rate one product in a state and not another', function () {
  var r62 = 'Medicare Supplement United World R62 - Plans other than HDF, HDG & N - New Business or Internal/External Replacement';
  assert.strictEqual(engine.needsZip('Mutual of Omaha', 'FL', r62), true);
  assert.strictEqual(engine.needsZip('Mutual of Omaha', 'FL', 'Hospital Indemnity Plan'), false);
  // With no product named the form still asks, because something there might.
  assert.strictEqual(engine.needsZip('Mutual of Omaha', 'FL'), true);
  // And the Hospital Indemnity lookup answers without a ZIP.
  var hip = engine.calculate({
    carrier: 'Mutual of Omaha', state: 'FL',
    product: 'Hospital Indemnity Plan', age: 60, monthlyPremium: 100
  });
  assert.ok(hip.found);
  close(hip.rate, 0.65, 'FL Hospital Indemnity');
});

test('the UnitedHealthcare ZIP chart partitions each state', function () {
  var states = DATA.zipAreas.zipAreas['UnitedHealthcare'].states;
  Object.keys(states).forEach(function (state) {
    var seen = {};
    Object.keys(states[state]).forEach(function (area) {
      states[state][area].forEach(function (range) {
        var dash = range.indexOf('-');
        var lo = dash === -1 ? Number(range) : Number(range.slice(0, dash));
        var hi = dash === -1 ? lo : Number(range.slice(dash + 1));
        assert.ok(hi >= lo, 'backwards range ' + range + ' in ' + state);
        for (var n = lo; n <= hi; n++) {
          assert.ok(!seen[n], 'ZIP ' + n + ' is in two ' + state + ' areas');
          seen[n] = area;
        }
      });
    });
  });
});

test('the Mutual of Omaha Florida chart partitions by 3-digit prefix', function () {
  var states = DATA.zipAreas.zipAreas['Mutual of Omaha'].states;
  assert.deepStrictEqual(Object.keys(states), ['FL'], 'Florida is the only one');
  var seen = {};
  Object.keys(states.FL).forEach(function (area) {
    states.FL[area].forEach(function (prefix) {
      assert.ok(/^[0-9]{3}$/.test(prefix), 'not a 3-digit prefix: ' + prefix);
      assert.ok(!seen[prefix], 'prefix ' + prefix + ' is in two areas');
      seen[prefix] = area;
    });
  });
});

test('the two carriers divide Florida differently', function () {
  var a = DATA.zipAreas.areaForZip;
  // Miami 33101: UnitedHealthcare Area 1, Mutual of Omaha Area 3.
  assert.strictEqual(a('UnitedHealthcare', 'FL', '33101'), 1);
  assert.strictEqual(a('Mutual of Omaha', 'FL', '33101'), 3);
  // A carrier that does not area-rate the state at all.
  assert.strictEqual(a('Mutual of Omaha', 'PA', '19103'), null);
  assert.strictEqual(a('Aetna Senior Supplemental', 'FL', '33101'), null);
});

test('known city ZIPs land in the expected UnitedHealthcare areas', function () {
  var a = function (st, zip) { return DATA.zipAreas.areaForZip('UnitedHealthcare', st, zip); };
  assert.strictEqual(a('FL', '33101'), 1, 'Miami');
  assert.strictEqual(a('LA', '70112'), 1, 'New Orleans');
  assert.strictEqual(a('NV', '89101'), 1, 'Las Vegas');
  assert.strictEqual(a('NV', '89501'), 2, 'Reno');
  assert.strictEqual(a('PA', '19103'), 1, 'Philadelphia');
  assert.strictEqual(a('PA', '15213'), 2, 'Pittsburgh');
  assert.strictEqual(a('TX', '75001'), null, 'TX is not area-rated');
  assert.strictEqual(a('PA', '191'), null, 'a short ZIP is not a match');
  assert.strictEqual(a('PA', 'abcde'), null, 'a non-numeric ZIP is not a match');
});

console.log('\nUnited American');

function ua(state, product, age) {
  return engine.calculate({
    carrier: 'United American', state: state, product: product,
    age: age, monthlyPremium: 100
  });
}

test('United American is in the carrier list and pays as earned', function () {
  assert.ok(engine.getCarriers().indexOf('United American') !== -1);
  assert.strictEqual(engine.getAdvanceMonths('United American', 'medicare_supplement'), 0);
  assert.strictEqual(engine.getAdvanceMonths('United American', 'ancillary'), 0);
  assert.strictEqual(engine.getAdvanceMonths('United American', 'life'), 0);
});

test('Med Supp A-G/MC48 at 65+ is the standard 13% everywhere we write', function () {
  ['AZ', 'CA', 'FL', 'ID', 'IL', 'LA', 'NC', 'NJ', 'NV', 'OH', 'PA', 'TX', 'VA'].forEach(function (st) {
    var r = ua(st, 'Medicare Supplement A, B, C, D, F, G, MC48 - Age 65+', 70);
    assert.ok(r.found, st + ' should have a rate');
    close(r.rate, 0.13, st);
  });
});

test('Idaho pays 13% on HDF & HDG where the standard rate is 10%', function () {
  close(ua('ID', 'Medicare Supplement HDF & HDG - Age 65+', 70).rate, 0.13, 'ID');
  close(ua('PA', 'Medicare Supplement HDF & HDG - Age 65+', 70).rate, 0.10, 'PA');
});

test('K, L, N attained-age bands step 18 / 13 / 8', function () {
  var p = 'Medicare Supplement K, L, N - Age 65+ (Attained Age)';
  close(ua('TX', p, 65).rate, 0.18, '65');
  close(ua('TX', p, 69).rate, 0.18, '69');
  close(ua('TX', p, 70).rate, 0.13, '70');
  close(ua('TX', p, 74).rate, 0.13, '74');
  close(ua('TX', p, 75).rate, 0.08, '75');
  close(ua('TX', p, 90).rate, 0.08, '90');
});

test('K, L, N issue-age bands step 15 / 13 / 11, but Idaho is a flat 13%', function () {
  var p = 'Medicare Supplement K, L, N - Age 65+ (Issue Age)';
  close(ua('TX', p, 66).rate, 0.15, 'TX 66');
  close(ua('TX', p, 72).rate, 0.13, 'TX 72');
  close(ua('TX', p, 80).rate, 0.11, 'TX 80');
  close(ua('ID', p, 66).rate, 0.13, 'ID 66');
  close(ua('ID', p, 80).rate, 0.13, 'ID 80');
});

test('age-65+ Med Supp products do not answer for an under-65 client', function () {
  assert.strictEqual(
    ua('PA', 'Medicare Supplement A, B, C, D, F, G, MC48 - Age 65+', 60).message,
    engine.NOT_FOUND
  );
});

test('under-65 disability splits by underwriting basis, not by age', function () {
  var plan = 'Medicare Supplement A, B, C, D, F, G, MC48 - Under 65 Disability';
  close(ua('FL', plan + ' (Underwritten)', 60).rate, 0.13, 'FL underwritten');
  close(ua('FL', plan + ' (OE/GI/ESRD)', 60).rate, 0.032, 'FL OE/GI/ESRD');
});

test('OE/GI/ESRD under-65 pays nothing outside FL, ID, CA and IL', function () {
  var plan = 'Medicare Supplement HDF & HDG - Under 65 Disability (OE/GI/ESRD)';
  var r = ua('PA', plan, 60);
  assert.ok(r.found, 'a 0% rate is a known rate, not a missing one');
  close(r.rate, 0, 'PA');
  close(r.totalFirstYearCommission, 0, 'PA first-year');
  close(ua('FL', plan, 60).rate, 0.025, 'FL');
  close(ua('ID', plan, 60).rate, 0.13, 'ID');
  close(ua('CA', plan, 60).rate, 0.10, 'CA');
  close(ua('IL', plan, 60).rate, 0.10, 'IL');
});

test('OE/GI/ESRD K, L, N uses its own Florida and CA/IL rates', function () {
  var plan = 'Medicare Supplement K, L, N - Under 65 Disability (OE/GI/ESRD)';
  close(ua('FL', plan, 60).rate, 0.027, 'FL');
  close(ua('CA', plan, 60).rate, 0.08, 'CA');
  close(ua('IL', plan, 60).rate, 0.08, 'IL');
});

test('California MMGAP is 3%, everywhere else 15%', function () {
  close(ua('CA', 'MMGAP', 70).rate, 0.03, 'CA');
  close(ua('FL', 'MMGAP', 70).rate, 0.15, 'FL');
  close(ua('PA', 'MMGAP', 70).rate, 0.15, 'PA');
});

test('products the schedule lists for one state only are offered there only', function () {
  close(ua('FL', 'CANLS', 70).rate, 0.30, 'FL CANLS');
  assert.strictEqual(ua('PA', 'CANLS', 70).message, engine.NOT_FOUND);
  close(ua('CA', 'INDEM1', 70).rate, 0.10, 'CA INDEM1');
  assert.strictEqual(ua('FL', 'INDEM1', 70).message, engine.NOT_FOUND);
});

test('CANB is not loaded - it is listed for MT and NH only', function () {
  assert.strictEqual(
    DATA.rules.filter(function (r) {
      return r.carrier === 'United American' && r.product === 'CANB';
    }).length,
    0
  );
});

test('Other Health standard products are written to all appointed states', function () {
  ['CILS', 'CANLS-2', 'UA250'].forEach(function (product) {
    ['AZ', 'CA', 'FL', 'ID', 'IL', 'LA', 'NC', 'NJ', 'NV', 'OH', 'PA', 'TX', 'VA'].forEach(function (st) {
      assert.ok(ua(st, product, 70).found, product + ' should have a rate in ' + st);
    });
  });
  close(ua('PA', 'CILS', 70).rate, 0.30, 'CILS');
  close(ua('PA', 'CANLS-2', 70).rate, 0.40, 'CANLS-2');
  close(ua('PA', 'UA250', 70).rate, 0.30, 'UA250');
});

test('Final Expense Whole Life steps 90% then 80% and stops at 80', function () {
  close(ua('PA', 'Final Expense Whole Life', 50).rate, 0.90, '50');
  close(ua('PA', 'Final Expense Whole Life', 74).rate, 0.90, '74');
  close(ua('PA', 'Final Expense Whole Life', 75).rate, 0.80, '75');
  close(ua('PA', 'Final Expense Whole Life', 80).rate, 0.80, '80');
  assert.strictEqual(ua('PA', 'Final Expense Whole Life', 81).message, engine.NOT_FOUND);
  assert.strictEqual(ua('PA', 'Final Expense Whole Life', 49).message, engine.NOT_FOUND);
});

test('life products keep their own age windows', function () {
  close(ua('PA', 'Fundamental Life - 10 Year Renewable Term', 60).rate, 0.65, 'term 60');
  assert.strictEqual(ua('PA', 'Fundamental Life - 10 Year Renewable Term', 61).message, engine.NOT_FOUND);
  close(ua('PA', 'Fundamental Life - 10 Year & 20 Year Term', 70).rate, 0.20, 'term 70');
  close(ua('PA', 'Final Expense Juvenile Whole Life', 10).rate, 0.90, 'juvenile');
  close(ua('PA', 'Final Expense Whole Life GET/GEU', 60).rate, 0.80, 'GET/GEU');
});

test('Accidental Death pays a known 0% rather than reporting no data', function () {
  var r = ua('PA', 'Accidental Death Policy (ADP)', 40);
  assert.ok(r.found);
  close(r.rate, 0, 'ADP');
  close(r.totalFirstYearCommission, 0, 'ADP first-year');
});

test('no advance means the whole first year is paid as earned', function () {
  var r = ua('PA', 'Medicare Supplement A, B, C, D, F, G, MC48 - Age 65+', 70);
  assert.strictEqual(r.advanceMonths, 0);
  assert.strictEqual(r.paymentMethod, 'as-earned');
  assert.strictEqual(r.upfrontCommission, undefined);
  close(r.monthlyCommission, 13, 'monthly');
});

test('every United American rule carries the credit-card reduction note', function () {
  DATA.rules.filter(function (r) { return r.carrier === 'United American'; })
    .forEach(function (r) {
      assert.ok(
        r.note && r.note.indexOf('credit or debit card') !== -1,
        r.product + ' is missing the credit/debit card note'
      );
    });
});

console.log('\nDropdown dependency');

test('states are limited to states the carrier has rules for', function () {
  var ablStates = engine.getStates('American Benefit Life').map(function (s) { return s.code; });
  assert.ok(ablStates.indexOf('CA') === -1, 'ABL should not offer California');
  assert.ok(ablStates.indexOf('TX') !== -1, 'ABL should offer Texas');
});

test('products are limited to products available in the selected state', function () {
  var caProducts = engine.getProducts('Healthspring', 'CA');
  var txProducts = engine.getProducts('Healthspring', 'TX');
  assert.ok(caProducts.indexOf('Medicare Supplement - Plan N') !== -1, 'CA should offer Med Supp Plan N');
  assert.ok(txProducts.indexOf('Choice Accident') !== -1, 'TX should offer Choice Accident');
  assert.ok(caProducts.indexOf('Choice Accident') !== -1, 'CA should offer Choice Accident');
  // Flexible Choice Hospital Indemnity Senior is not available in California.
  assert.ok(txProducts.indexOf('Flexible Choice Hospital Indemnity Senior') !== -1, 'TX should offer it');
  assert.ok(caProducts.indexOf('Flexible Choice Hospital Indemnity Senior') === -1, 'CA should not');
});

console.log('\n' + passed + ' passed, ' + failed + ' failed\n');
process.exit(failed === 0 ? 0 : 1);
