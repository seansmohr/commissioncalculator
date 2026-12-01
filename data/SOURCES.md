# Where the numbers come from

Every rate in `data/commission-data.js` was transcribed from our own carrier
commission schedules at our own contracted levels. No street-level or publicly
published rates are used anywhere.

## Source documents

| Carrier | Schedule read | Our contract level |
|---|---|---|
| Blue Shield of California | **No document on file** — rate supplied directly by the agency | not stated |
| Anthem Blue Cross | `brk-2026CAMedSup CommSch.pdf` — **both pages** (California Medicare Supplement, effective 03/01/2026) | Broker (the schedule states one level) |
| Aetna Senior Supplemental | `aetna senior supplemental commission schedule.pdf` (rev. 07/23/2026, BRKPRDXX2_12) — **all 9 pages** | General Agent, Level 12 |
| Mutual of Omaha — Long Term Care | `Mutual of Omaha Commission Schedule.pdf` (MT0044_0526, eff. 05/01/2026) — **all 16 pages** | General Agent (BMO151) |
| Mutual of Omaha — Med Supp AM2 | `Commission Schedule 08 28 2026 (1).pdf` (UN0036_0826) — **all 9 pages** | United of Omaha Life Insurance Company |
| Mutual of Omaha — Med Supp R62 | `Commission Schedule 08 28 2026.pdf` (W24642_0826) — **all 16 pages** | United World Medicare Supplement |
| Mutual of Omaha — Hospital Indemnity | `Commission Schedule 09 01 2026.pdf` (MT0134_0926) — **all 3 pages** | Mutual of Omaha Insurance Company |
| Humana | `Humana Individual Products PPP.pdf` (GHHN7GKEN 01/2027 B) — **Medicare Supplement section, pages 30-44** | Standard Core & Value: no level; Achieve: **Level 4 assumed** |
| Healthspring — Medicare Supplement | `mclic-amga-sa-hs.pdf` — **both pages** (Medco Containment Life Insurance Company, eff. 09/22/2025) | AMGA-70 |
| Healthspring — everything else | Loyal American Life commission schedule (eff. 04/07/2025) — **all 5 pages** | GA-60 |
| Physicians Mutual | `physicians mutual commission schedules.xlsx` — **all sheets, confirmed against screenshots** | General Agent (topline street), Level 5 |
| Manhattan Life | `manhattan life commission schedule` (JU Level 5, 2-2026) — **all 4 pages, scanned; read visually** | MGA |
| Aflac | `aflac commission schedule.pdf` — Tier One Insurance Company (TERBRKXX01_08, eff. 05/01/2026) — **all 4 pages** | GA 8 |
| American Benefit Life | `American Benefit Life Commission Schedule.pdf` (ABLBRKMS1_10, eff. 11/01/2025) — **all 3 pages** | GA 10 |
| Liberty Bankers | `Liberty Bankers Commission Schedules` — **all 5 pages** (Med Supp eff. 08/01/2026; Supplemental Health eff. 05/01/2026) | GA10 / Level 10 Heaped |
| UNL | `Mohr Insurance Services UNL Commissions with Ranks.xlsx` — **all 5 sheets** | varies by product: ranks 47-75 |
| NCD | `SGA_All_Products_Combo_eff_7.9.26.pdf` — **one page** (eff. 07/09/2026) | SGA (top of five levels) |
| Medico (Wellabe) | `wellabe/medico commission schedules.pdf` (eff. 09/01/2026) — **all 12 pages** | MGA Level 4 |
| Bankers Fidelity | `MGA.pdf` (MGA, rev. 7-26) — **all 5 pages** | Managing General Agent |
| Everest | `MGA2_Heaped.pdf` (Cancer, Heart Attack & Stroke) and `MGA2_Heaped_1.pdf` (Hospital Indemnity), both rev. 08/15/2026 | MGA2, heaped |
| GTL | "GTL Commission Rates" panel from the carrier portal (screenshot) | not stated on the panel |
| Heartland | `heartland commission schedules` — **all 10 pages** (Med Supp eff. 06/01/2019; Cancer/HAS eff. 08/26/2024; Secure Advantage Flex form 93017; Short-Term Home Health Care rev. 10/23) | GA1 |
| United American | `United American Commission Schedules.pdf` — **all 7 pages** (Med Supp 1H96 rev. 03-01-22; Other Health 1H97 eff. 01-01-2018; Life & Annuity 1L98 eff. 01-01-2018) | Level 01, Non-Lead Contract |
| UnitedHealthcare | `uhc commissions.pdf` — **all 69 pages** (agent agreement amendment 09/09/2025; AARP Med Supp schedule for signature dates on/after 10/01/2025 and effective dates on/after 01/01/2026) | Agent level, UnitedHealthcare Insurance Company |

Advance arrangements come from column B of
`Carrier Advances_Commission schedules.xlsx` and nowhere else — the spreadsheet
is the source of truth for advances, and each one is quoted verbatim in the
`source` field of the `ADVANCES` table.

Appointed states come from column F of the same spreadsheet:
AZ, CA, FL, ID, IL, LA, NC, NJ, NV, OH, PA, TX, VA. Rules are limited to these
13 states, so the state dropdown only ever offers states we can actually write in.

## MAPD

MAPD is held separately from the carrier rules because it works differently: it
pays a **flat CMS-capped dollar amount per enrollment**, identical whichever
carrier the plan is written through, varying only by state group and effective
year. It is therefore reached by its own tab rather than being
duplicated as a product under all twelve carriers, and it takes no carrier, age
or premium.

| Group | States | 2026 Initial / Renewal | 2027 Initial / Renewal |
|---|---|---|---|
| CA/NJ | CA, NJ | $864 / $432 | $902 / $451 |
| PA | PA | $781 / $391 | $816 / $408 |
| National | AZ, NV, LA, TX, NC, ID, OH, IL, VA, FL | $694 / $347 | $725 / $363 |

The member's **current coverage** decides Initial/FYC versus Renewal — New to
Medicare, Original Medicare, PDP and Employer Group Plan are Initial; MA and
MAPD are like-plan Renewals. Enrollment type (IEP / AEP / SEP) is recorded for
tracking and deliberately does **not** affect the rate.

Renewals are prorated as `annual rate ÷ 12 × (13 − effective month)`. Initial/FYC
is never prorated. An effective date outside 2026-2027 returns a message naming
the year rather than falling back to a nearby schedule.

### These are CMS caps, and one carrier is known to pay less on PPOs

The table above is the CMS-published maximum. UnitedHealthcare's own 2026 MA
schedule (Exhibit 2 of its agent agreement amendment) shows the Agent-level
amounts it actually pays, and they split by plan type:

| | CA / NJ | PA | All other states |
|---|---|---|---|
| Initial — HMO plans and all SNPs | $864 | $781 | $694 |
| **Initial — non-SNP PPOs** | **$510** | **$465** | **$406** |
| Renewal — all MA plans | $432 | $391 | $347 |
| PDP — initial and renewal | $0 | $0 | $0 |

The HMO/SNP row and the renewal row match the CMS caps exactly. The PPO row does
not: on a UnitedHealthcare non-SNP PPO the MAPD tab currently overstates the
initial commission by $288-$354, roughly 41%. UnitedHealthcare also pays **$0**
on standalone Part D.

The tab is deliberately carrier-agnostic, so this has not been changed. Fixing
it properly means adding a carrier and plan-type selection to the MAPD tab; the
data for UnitedHealthcare is transcribed above and ready if we want it.

## What's modeled

Rates in the lookup table are **first-year (policy year 1)** rates, since that
is what the calculator needs. Renewal-year rates, override/upline columns, and
guaranteed-issue flat-dollar payments are deliberately not modeled in Version 1.

Where a schedule pays a documented **0%** (for example Liberty Bankers Medicare
Supplement in AZ, FL, LA and NV), the calculator reports $0 and says so. That is
different from "not found" — the rate exists, it is just zero.

## Known gaps

These are omissions, not guesses. The calculator returns
"Commission information not found for this selection." for anything below rather
than estimating.

1. **UnitedHealthcare — the AARP Medicare Supplement schedule is loaded; two
   other exhibits in the same document are not.**

   - **UnitedHealthcare Insurance Company OF AMERICA** (Exhibit 3, page 8) is a
     separate, much lower schedule for the same AARP plans — $100 / $50 / $0 in
     AZ, IL, NC, NJ and PA, $0 in full for several states. It applies only to
     agents "specifically authorized by way of a separate notice from the
     Company". We have not confirmed that authorization, so it is not loaded.
     If we hold it, the calculator needs to know which insurer wrote the policy.
   - **Exhibit 2, the 2026 PDP and MA schedule**, is not loaded — the MAPD tab
     covers Medicare Advantage from the CMS caps. See the note under **MAPD**
     below: UnitedHealthcare's non-SNP PPO amounts are materially lower than
     the figures that tab currently shows.

   An earlier file supplied for UHC was a five-page DocuSign *Certificate Of
   Completion* rather than the document it certified. The full 69-page schedule
   has since been supplied and is what is transcribed here.

2. **GTL — a rates panel is all the carrier provides.** The source is the
   carrier portal's "GTL Commission Rates" list, which gives a first-year/renewal
   pair per product code and nothing else. The agency has confirmed this is what
   GTL supplies, so the rules are **not** flagged for verification — there is no
   fuller schedule to check them against. Each GTL result does carry a note
   saying the rate has no state or age breakdown. The limitations to keep in
   mind:

   - **No state breakdown.** The panel does not vary by state, so the rules are
     written to all 13 appointed states. If GTL's rates actually differ by
     state — as every other carrier's Medicare Supplement does — these will be
     wrong outside whichever state the panel reflects.
   - **No age bands.** Same issue. **MedSup at a flat 23% is the one to check
     hardest**: every other carrier in this calculator varies Medicare
     Supplement by age (under 65 / 65-79 / 80+), so a single flat rate is
     unusual and may be a headline figure rather than the whole picture.
   - **The panel screenshot is cut off** at "GmGap" and "SupSel", so there may be
     further products below the visible area. A second screenshot scrolled down
     would complete the list.

   Products listed on the panel with **no rate shown** are deliberately not
   loaded: CCash, CHS Pro+, CI, DVH, LifeSelect, Indemnity Plus, IndGap.

   The `ADV+` entry reads "50/3 N25" on the panel. It is loaded at 50%; the
   meaning of "N25" is not established and is recorded in the rule's note.

3. **Mutual of Omaha — everything except Long Term Care.** The schedule PDF was
   re-supplied in full (16 pages) and confirmed: it contains the cover letter,
   the producer FAQ, the Contract Summary and then the Long Term Care schedule
   (MT0044_0526, "Page 1 of 8" through "Page 8 of 8"). No page is a scan hiding
   further tables. The Contract Summary lists seven other schedules on our
   contract whose rate documents are simply **not in this file**:

   | Product | Schedule code | Status |
   |---|---|---|
   | Medicare Supplement (United Health) | AM2.001 | **loaded** — UN0036_0826 |
   | Medicare Supplement (United World) | R62.005 | **loaded** — W24642_0826 |
   | Hospital Indemnity | V09.001 | **loaded** — MT0134_0926 |
   | Medicare Supplement (Mutual Health) | Q64.021 | still missing |
   | Accidental Death | JF9.001 | still missing |
   | Dental | K18.001 | still missing |
   | Dental Savings | K73.001 | still missing |

   Four to go. The Accidental Death schedule still needs its own advance entry
   when it arrives: the Contract Summary puts it at 9 months against 12 for the
   other health products.

   Each is a separate document on Sales Professional Access (Profile →
   Communications → commission schedules). Note the Accidental Death product
   carries a **9-month** advance versus 12 months for other Mutual of Omaha
   health products, so it needs its own advance entry once rates arrive.

## Carriers read from the full source PDF

Where a carrier's schedule has been supplied directly as a PDF, it is re-read
from the source using **word-level x/y coordinates**, which recovers the true
column structure that flat text extraction destroys. Scanned pages with no text
layer are read visually from page renders. This is how the Aetna, Mutual of
Omaha, Healthspring and Physicians Mutual entries were produced, and it is the
right way to add the remaining carriers.

### Humana — two product families, three enrollment types, one assumption

The Medicare Supplement section of Humana's Producer Partnership Plan
(GHHN7GKEN 01/2027 B), for policies effective on or after **01/01/2027**. Two
product families with separate schedules:

- **Standard Core and Value** (pages 31-35) — the rate tables are **images with
  no text layer**, so they were read from page renders rather than extracted.
- **Achieve** (pages 36-42) — text layer, read by coordinate extraction.

**Three dimensions at once.** Humana splits by state, by issue age (under 65 /
65-80 / 81+) **and by enrollment type** — Open Enrollment, Underwritten,
Guaranteed Issue. The three are not interchangeable:

| | Open Enrollment | Underwritten | Guaranteed Issue |
|---|---|---|---|
| California, under 65 | **5%** | 0% | 0% |
| Illinois, under 65 | 11% | 11% | **1%** |
| Arizona, 65-80 | 22% | 22% | **3%** |

Nothing else in the calculator can identify the enrollment type, so each is its
own product and the agent picks it — the same approach used for Anthem and
Healthspring. Three products on Standard Core & Value, six on Achieve, which
also separates **Plan N** (it pays about four points more) from the rest.

**The 81+ band is not simply half the 65-80 band.** Most states halve — Arizona
22% to 11%, Ohio 24% to 12% — but **Florida, Idaho and Virginia hold their full
22% past 80**. Nevada runs 20% then 10%, and Ohio is the only state above 22% at
65-80.

**Achieve guaranteed issue pays flat dollars**, not a percentage: **$25**, or
**$50 in Pennsylvania**. California and Florida are exceptions — their Achieve
GI stays a percentage.

#### The Achieve contract level is assumed

The Achieve schedule prints **Level 4 and Level 5 side by side** and states
"Producers default to Level 4 unless otherwise specified". We were not told
which level is ours, so:

- **Level 4 is loaded**, per the schedule's own stated default.
- **The level is written into the product name** — "Achieve (Level 4) - ..." —
  so the assumption is visible at the point of use, not buried in a note.
- **Every Achieve rule is flagged for verification** and its note says to
  confirm the level.

Level 5 pays roughly a point more throughout (23% against 22% at ages 65-80,
27% against 26% on Plan N). One sentence confirming our level closes this; if it
is Level 5, the fix is a one-line change to the generator table.

The **Standard Core and Value** tables carry no contract level at all, so
nothing about them is assumed and none of those rules is flagged.

**Idaho and Nevada** are on the Standard Core and Value tables but appear on no
Achieve table, so they get the three Standard products and no Achieve ones.

**Advance: none.** First-year commission is paid **annually in one payment**,
with subsequent years paid monthly from the 13th month, so these rules carry
`paidAnnually` and the card shows no advance and no monthly figure.

Carried as notes rather than modeled: commission is not paid on premium
increases (attained-age or experience), nor on the portion of premium covering
the Part B deductible (except in Indiana and Washington), and policy fees are
not commissionable. Washington is paid monthly for the life of the policy, but
we are not appointed there.

### UNL — our own rank picked out of five rank ladders

A workbook with one sheet per product. Each sheet lists every UNL rank from
street level upward, and the row shaded blue and labelled **"Mohr Insurance
Services Comps"** is ours. That is the only row loaded on each sheet; the yellow
row below it is **"UNL's Street Level"** and is deliberately left out. A test
asserts none of the five street-level figures appears anywhere in the file.

Our rank is not the same on every product:

| Product | Our rank | Issue ages | 1st year | Street level |
|---|---|---|---|---|
| Cancer Shield 2.0 | 60 | 18-75 / 76-85 | **65% / 60%** | 36 (50%) |
| Dental Shield 2.0 & DV | 47 | 18-80 / 81-89 | **52.5% / 47.5%** | 38 (45%) |
| Short-Term Home Health Care Shield | 60 | 55-85 | **70%** | 50 (60%) |
| Hospital Indemnity Shield | 75 | 50-79 / 80-85 | **72.5% / 62.5%** | 65 (65%) |
| G.I. Hospital Indemnity Shield | 50 | 50-79 / 80-85 | **45% / 35%** | 40 (40%) |

Renewal rates are recorded in each rule's note rather than modeled, as
everywhere else in this file.

#### States are per product, and two kinds of state are left out

Each sheet names the **Basic States** its rates apply to, at a 50% or 55% loss
ratio, and then adds a note naming states that "have different loss ratios and
will have a lower commission percentage" — **without giving the figure**.

States in the second category get **no rule for that product**: we know the
basic-state rate is wrong for them, and we know it is too high, so loading it
would overstate what the agency is owed. The combinations this costs us:

| Product | Our states on the lower-loss-ratio list |
|---|---|
| Cancer Shield 2.0 | **OH** |
| Hospital Indemnity Shield | **AZ**, **VA** |
| Dental Shield, Home Health Care, G.I. Hospital Indemnity | none |

Those states still get the products whose sheets do list them — Ohio has Dental
Shield, Arizona and Virginia have the G.I. Hospital Indemnity Shield. Asking UNL
for the adjusted percentages would close these three gaps.

**California and New Jersey appear on no sheet at all**, so UNL offers nothing
in either. Florida is absent from Home Health Care only, and Nevada from Dental
Shield only.

**Advance:** 9 months on all products, confirmed with the agency. The workbook
states no advance term of its own.

### NCD — one table, three products, SGA level

A single page: five contract levels against three products, effective
**07/09/2026**. We are **SGA**, the top of the five.

| Contract level | MetLife Dental | VSP Vision | AccidentPrime |
|---|---|---|---|
| **SGA (ours)** | **24%** | **37%** | **39%** |
| MGA | 23% | 36% | 38% |
| GA | 22% | 35% | 37% |
| Street | 21% | 34% | 36% |
| LOA | 0% | 0% | 0% |

Only the SGA row is loaded; a test asserts the only NCD rates in the file are
24%, 37% and 39%, so a lower level cannot creep in.

The table's last two columns — **New members per year** (250) and **New revenue
per year** ($225,000) — are the production requirements for holding the SGA
level, not commission, and are deliberately not modeled.

**No state breakdown and no age bands.** One rate per product, full stop, so the
rules are written to all 13 appointed states at all ages. This looks like the
GTL situation but is not: GTL's rules are flagged for verification because a
portal rates panel is a weaker source than a schedule. This *is* the carrier's
own compensation schedule, so the absence of state and age detail is the
schedule's actual content rather than a gap in what we hold, and the rules are
not flagged.

**Advance: none.** The General Rules say so outright — "Commissions are paid
out as earned."

Carried as a note rather than modeled: commission on dental and vision is paid
on premium only, with NWFA Association fees non-commissionable, while
Accident-only enrollments **do** pay commission on the NWFA Association.

### Everest — two ancillary schedules, ten of our thirteen states

Two one-page schedules, both at the **MGA2 commission level, heaped**, both
revised **08/15/2026**: the **Hospital Indemnity Plan** and **Cancer, Heart
Attack & Stroke**. Read with coordinate extraction and confirmed against a page
render — the carrier's name appears only in a logo image, so the text layer
alone never says "Everest".

Each schedule gives **Year 1** and **Years 2+** across four state groups and two
issue-age bands. Only Year 1 is loaded. Years 2+ is a flat **6.25%** on Hospital
Indemnity and **3.25%** on Cancer/Heart Attack & Stroke, recorded in the rule
note rather than modeled.

**Year 1 rates, reduced to the states we are appointed in:**

| Everest state group | Our states | Hospital Indemnity 0-80 / 81-85 | Cancer, HA & Stroke 0-80 / 81-90 |
|---|---|---|---|
| AK, AL, AR, **AZ**, CT, DE, GA, HI, IA, **ID**, **IL**, **LA**, MD, ME, MO, MS, MT, **NC**, NE, NH, **NV**, OK, OR, RI, **TX**, VT, WI, WV, WY | AZ, ID, IL, LA, NC, NV, TX | **76%** / 64% | **100%** / 88% |
| CO, DC, **FL**, IN, KY, MI, ND, **OH**, SC, TN | FL, OH | **56%** / 44% | **80%** / 68% |
| SD, WA | — | 36% / 24% | 60% / 48% |
| MA, MN, **NJ** | NJ | **16%** / 16% | **40%** / 28% |

New Jersey pays the same rate in both age bands on Hospital Indemnity; every
other group steps down at 81.

**California, Pennsylvania and Virginia are on no group, on either schedule.**
Everest therefore offers nothing in those three states and the calculator says
so. This is not a transcription gap: both schedules omit the same seven states
throughout — CA, KS, NM, NY, PA, UT, VA — which reads as the set where the
product is not filed. Worth confirming with Everest if we expect to write there.

**The two schedules band age differently.** Hospital Indemnity runs to **85**,
Cancer/Heart Attack & Stroke to **90**. Above those ages neither schedule
carries a rate, so the calculator returns "not found" rather than extending the
top band.

**Advance: not on file.** Neither schedule states a term. They do refer to
"chargebacks on unearned advanced premiums", so an advance exists — we just do
not know its length. The results card reports the first-year commission and says
the upfront figure cannot be calculated. One sentence from the agency closes it.

Also carried as notes rather than math: the policy/application fee is not
commissionable, commission is not payable on an approved premium increase, and
a rescinded policy is charged back 100%.

### Blue Shield of California — supplied by the agency, not read from a schedule

The only carrier in this file whose rate did not come from a commission schedule
document. The agency supplied it directly: **Plans F, G and N pay a flat $480
first-year commission for any beneficiary aged 65 or older**, in California.
It is a set dollar amount rather than a percentage of premium, like
UnitedHealthcare and Anthem.

**There is no advance**, confirmed with the agency. The rule carries
`noAdvanceTerm`, which drops the advance section from the results card
altogether rather than printing "Advance: None" or dividing $480 into a monthly
figure. The card shows the $480 and nothing else. This is the only carrier that
suppresses that section, and a test keeps it that way.

What is **not** on file, and therefore not in the calculator:

- **Beneficiaries under 65.** The rate was given as applying to age 65 and
  older, so under 65 returns "not found" rather than assuming the same $480.
- **Renewal years**, which are not modeled for any carrier.
- **Any plan other than F, G and N.** If Blue Shield pays on Plan A, K, L, N
  Select or a high-deductible plan, those are missing.

Getting the actual Blue Shield commission schedule would settle all three at
once and let this entry be verified the way every other carrier's was.

### Anthem Blue Cross — California only, flat dollar amounts

Two pages, read with coordinate extraction and confirmed against a render of
page 1. The schedule is the California Medicare Supplement Commission Schedule
effective **March 1, 2026**, and applies to individual policies with a coverage
effective date on or after that day. We write Anthem in California only, so
every rule is CA.

Anthem is the second flat-amount carrier in the calculator: it pays a set dollar
figure per policy year, not a percentage of premium. The schedule is explicit
that the 65+ figures are annual and paid monthly — "$720.00/12 = $60 a month".

**Age 65+ — Plans A, F, Innovative F, G and N:**

| Enrollment type | Year 1 | Years 2-6 | Years 7-10 | Years 11+ |
|---|---|---|---|---|
| Open Enrollment & Underwritten | **$720.00** | $360.00 | $300.00 | $120.00 |
| Guaranteed Issue | **$240.00** | $180.00 | $120.00 | $0.00 |

**Enrollment type needed a product split.** Guaranteed issue pays a third of
what open enrollment or underwritten business pays — $240 against $720 — and
nothing in the calculator's inputs can tell those apart, since both are age 65+
on the same plans. So the enrollment type is carried in the product name and the
agent picks it, the same approach used for United American's under-65 split. The
schedule's own definitions are on the results card: open enrollment is an
applicant turning 65 or enrolling in Part B for the first time, underwritten is
one who goes through medical underwriting and is approved, and guaranteed issue
is one with a GI right situation who applies in the required timeframe.

**Pre-65 pays no commission at all.** The second table gives a flat **$5 yearly
administrative fee** for years 1-6 on the same plans. That is what the
calculator reports, with a note saying plainly that it is a fee rather than a
commission. It is neither advanced nor paid monthly, so the rule carries
`paidAnnually` and the card shows "Paid Annually" instead of dividing $5 by
twelve and printing 42 cents a month.

**Advance:** nine months, stated on the schedule — "Anthem Blue Cross (Company)
will advance commissions for 9 months for new Medicare Supplement members in a
lump sum payment based on the initial month's commission calculation". On the
$720 band that is $540 up front, which is exactly the schedule's own $60 a month
× 9. The advance is tracked monthly as it earns out, and Anthem reserves the
right to discontinue the advance program without notice.

Only policy year 1 is modeled, as everywhere else in this file.

### UnitedHealthcare — AARP Medicare Supplement, flat dollar amounts

Read from all 69 pages. The document is the September 9, 2025 amendment to the
agent agreement; rate content sits in four exhibits, of which Exhibit 3 is the
Medicare Supplement schedule loaded here, for **applicant signature dates on or
after 10/01/2025 and policy effective dates on or after 01/01/2026**.

**This carrier pays flat dollars, not a percentage.** Every other carrier in the
calculator pays a percentage of premium; UnitedHealthcare pays a set amount per
policy year that does not vary with premium at all. Rules therefore carry
`flatAmount` rather than `rate`, and the premium input disappears from the form
when one of these products is selected — asking for a number that cannot change
the answer would imply that it does. Amounts are Agent-level and, per the
schedule, "net of compensation payable to all lower sales levels".

**Four of our states are area-rated by ZIP code.** The schedule says plainly:
"The applicable Area is determined based on the applicant's permanent
residential address and the applicable AREA CHART for the state [in Appendix
C]". Florida has 4 areas, Louisiana 2, Nevada 2, Pennsylvania 3 — and the
spread is large: Florida Plans B/C/F/G pay **$582** in Area 1 against **$431**
in Area 3, a $151 difference on the same policy. The calculator asks for the
applicant's ZIP in those four states and nowhere else.

Appendix C's charts for those four states are transcribed into
`data/uhc-areas.js` — 4,667 ZIP codes stored as inclusive ranges. The areas
partition cleanly; a test walks every range and asserts no ZIP falls in two
areas of the same state. The charts for MI, MO, NE, NY and WI are not
transcribed, as we are not appointed there.

**Year-1 Agent-level amounts, age 65+, for our states:**

| State | Plan group | Year 1 |
|---|---|---|
| AZ, IL, NC | B, C, D, F, G, Select G / N, Select N / A, K, L | $315 / $252 / $126 |
| OH, TX | B, C, D, F, G, Select G / N, Select N / A, K, L | $315 / $252 / $126 |
| VA | B, C, F, G, Select G / N, Select N / A, K, L | $360 / $288 / $96 |
| CA | B, C, F, G / N / A, K, L | $360 / $288 / $144 |
| NJ | B, C, D, F, G / N / A, K, L | $510 / $408 / $126 |
| ID | B, C, F, G / N / A, K, L | $100 / $50 / **$0** |
| FL Areas 1-4 | B, C, F, G, Select G | $582 / $468.25 / $431 / $443.25 |
| FL Areas 1-4 | High-Deductible G | $141.50 / $114.25 / $105 / $108 |
| LA Areas 1-2 | B, C, F, G, Select G | $315 / $255 |
| NV Areas 1-2 | B, C, F, G | $360 / $270 |
| PA Areas 1-3 | B, C, F, G | $360 / $315 / $255 |

High-Deductible G appears on the Florida rows only. Idaho's Plans A, K and L
pay a documented **$0** — reported as $0, not as a missing lookup.

**Under 65 is handled, because the rules differ sharply by state.** Condition
(g) of the schedule says commission is not payable for an applicant under 65
"except as noted in the following states where required", and of our states
that list names CA, FL, ID, IL and PA. So:

- **AZ, LA, NC, NJ, NV, OH, TX, VA** — nothing is payable under 65.
- **FL, ID, IL** — the full age 65+ amount applies.
- **PA** — "for years 1-6, commissions for all levels will be paid at 5% of the
  65+ rates", so a PA Area 1 Plan G under 65 pays $18.00 rather than $360.00.
- **CA** — the 65+ amount, but only during the applicant's first six months of
  Medicare Part B enrollment. The results card carries that condition.

**Advance:** nine months, stated in the schedule itself — "A nine-month
commission advance is paid on all AARP Med Supp Plan sales once the first month
premium has been paid". No advance is paid on internal replacements. For a flat
amount the advance is nine twelfths of the year-1 figure.

**Modeled as year 1 only, as everywhere else.** Two renewal-side details are
worth knowing even so: Ohio and Texas band their renewal years 2-7 and 8-10
rather than 2-6 and 7-10, and guaranteed-issue business outside open enrollment
pays only 5% of the 65+ amount for years 1-6 (1-7 in OH and TX) in every one of
our states except FL and ID. A sale replacing another carrier's Medicare
Supplement pays the year 2 amount in year 1.

**Not loaded, deliberately:** the schedule for AARP plans insured by
UnitedHealthcare Insurance Company **of America** (a separate, much lower table
on the following page) and Exhibit 2, the 2026 PDP and MA schedule. Both are
covered under **Known gaps**.

### United American — loaded from all three schedules

Read from all 7 pages with coordinate extraction. The file holds **three
schedules, one per product family**, each labelled `LEVEL 01` and
`Non-Lead Contract`:

| Contract | Family | Effective |
|---|---|---|
| 1H96 | Medicare Supplement | rev. 03-01-22 |
| 1H97 | Other Health Products | 01-01-2018 |
| 1L98 | Life & Annuity Products | 01-01-2018 |

They are not three alternative contract levels to choose between — all three are
ours, one per family. Pages 5–7 are Globe Life's social media and trademark
policy and carry no rate content.

**Reading the schedule.** Each row is *policy type → plans → ages → states →
rates by policy year*. Only the **1st Year** column is loaded. The footer sets
the fallback rule: "Standard Rates shall apply unless state specific rates are
provided herein", so an appointed state absent from every override takes the
Standard row. Overrides naming IN, WA, WV, KS, MT, MO, ME, CO, MD, SD or NH are
outside our licensing and are not transcribed.

**The state overrides that do reach us:**

| Product | Standard | Our exceptions |
|---|---|---|
| Med Supp A, B, C, D, F, G, MC48 (65+) | 13% | ID also 13% — no difference |
| Med Supp HDF & HDG (65+) | 10% | **ID 13%** |
| Med Supp K, L, N attained age (65+) | 18 / 13 / 8% by band | none |
| Med Supp K, L, N issue age (65+) | 15 / 13 / 11% by band | **ID flat 13% at all ages 65+** |
| Under-65 disability, underwritten | 13% / 10% / 10% | none |
| Under-65 disability, OE/GI/ESRD | **0%** | FL 3.20 / 2.50 / 2.70%; ID 13%; CA & IL 13 / 10 / 8% |
| MMGAP | 15% | **CA 3%** |

**Under-65 disability needed a product split.** The schedule prices under-65
disability business two ways at very different rates — medically underwritten
versus open enrollment / guaranteed issue / ESRD — and age alone cannot tell
them apart. Taking Plans A–G in Florida: 13% underwritten against 3.20% on a
GI basis, a 4× difference. Since the calculator's inputs are carrier, state,
product, age and premium, the underwriting basis is carried in the **product
name** and the agent picks it. Guessing either way would have been wrong most of
the time.

The OE/GI/ESRD standard rate is a real, documented **0%** in AZ, LA, NC, NJ, NV,
OH, PA, TX and VA. The calculator reports $0 there rather than "not found" — the
rate exists and it is zero. Same for the Accidental Death Policy (ADP), which
the Life schedule shows at 0.00% in every policy year.

**Products listed for one state only.** CANLS appears for Florida alone and
INDEM1 for California alone, neither with a Standard row, so each is written to
that state only. **CANB is not loaded at all** — it is listed for MT and NH,
which we are not appointed in, and has no Standard rate.

**Product codes.** The Other Health schedule names its products only by code
(MMGAP, CILS, CANLS, CANLS-2, UA250, INDEM1), so that is what the Product
dropdown shows, with a note saying so. Plain-English names to be supplied.

**Advance:** none — confirmed with the agency; commission is paid as earned. The
schedules themselves state no advance terms.

**Carried as notes, not as math:** commission is 3% less when the initial
premium is paid by credit or debit card (this note is on every United American
rule); no commission is paid on the portion of Medicare Supplement premium
attributable to the Part B deductible; plans C, F and HDF are closed to newly
eligible beneficiaries on or after 1/1/2020; and renewal commission is 0% in
policy years 7+ on Medicare Supplement issued guaranteed-issue to replace a
Medicare Advantage policy — renewal years are not modeled in Version 1 either
way.

**Not to be confused with** Mutual of Omaha's "United Health" (AM2.001) and
"United World" (R62.005) Medicare Supplement schedules listed in its Contract
Summary, or with UnitedHealthcare. Three different companies.

### Healthspring — Medicare Supplement replaced, ancillary unchanged

Healthspring now runs on **two schedules from two underwriting companies**, and
only the Medicare Supplement half was replaced:

- **Medicare Supplement** — Medco Containment Life Insurance Company (MCLIC),
  level **AMGA-70**, effective **09/22/2025**. This superseded the Loyal
  American California-only Medicare Supplement rates previously loaded.
- **Everything else** — Loyal American Life, **GA-60**, effective 04/07/2025,
  untouched.

The old data covered **California only** at Loyal American's GA-60 rates. The
new schedule covers every state, and the rates are materially higher — Plans
F & G at ages 65-79 went from **15% to 23%**, Plan N from **18% to 27%**. Plans
HDF/HDG were not on the old schedule at all.

**Reading the table.** The columns are policy-year bands, not contract levels:
**Yrs 1-6 / Yrs 7-10 / Yrs 11-30**, under one level heading, *AMGA - 70*. The
text layer of the PDF extracts three stray numbers ("14 15 16") above those
columns that do not appear on the rendered page; the page render is what the
transcription follows. Only the years 1-6 column is loaded.

**First-year rates, all states except Idaho:**

| Plan group | Ages ≤ 64 | 65-79 | 80+ | Guaranteed Issue |
|---|---|---|---|---|
| Plan A | see below | 5% (65+) | 5% (65+) | 0% |
| Plans F & G | 0% | **23%** | **11.5%** | 0% |
| Plans HDF / HDG | 0% | **28%** | **16.5%** | 0% |
| Plan N | 0% | **27%** | **13.5%** | 0% |

**Idaho** gets its own block: a flat **21%** for Plan A, Plans F & G, Plan HDF
and Plan N at **all issue ages and all enrollment types**, guaranteed issue
included. The schedule's other named states — Maine, Oregon, Vermont,
Washington — are outside our licensing and are not transcribed.

**Guaranteed issue is a separate product.** Each plan group's first row reads
"Issue Ages ≤ 64 (...) + Guaranteed Issue Business" at 0%, listing two
categories that share the rate. Page 1 of the schedule confirms the second:
"All Medicare Supplement policies, based on guaranteed issue requirements of the
Balanced Budget Act, will receive 0% in years 1-6". Nothing else in the
calculator can identify guaranteed-issue business, so it is carried in the
product name, the same approach used for Anthem's enrollment types.

That the "+" lists two categories rather than intersecting them is settled by
the Oregon block, which reads "All Issue Ages (...) + Guaranteed Issue Business"
— an intersection reading would leave Oregon with no rate for ordinary
business at all.

#### Two things the schedule does not settle

Both are loaded at the reading that fits the rest of the document, **flagged for
verification**, and shown with a caution note on the results card.

1. **Plan A under age 65 contradicts itself.** One row pays **0%** for issue ages
   64 and under; a second row immediately below pays **5%** for the same ages.
   Loaded at 0%, which is what every other plan group on this schedule pays
   under 65. The 5% row repeats the 65+ figures (5% / 5% / 2%) exactly, which is
   what a stale duplicated row looks like. Worth confirming with Healthspring.

2. **Idaho names Plan HDF but not Plan HDG.** The all-states block covers
   "Plans HDF/HDG" together; Idaho's block covers "Plans HDF" alone. Read
   literally, Idaho's HDG falls back to the all-states 28% / 16.5% bands rather
   than Idaho's flat 21%. Idaho therefore lists HDF and HDG as separate products
   so the two cannot be confused. Worth confirming whether Idaho's 21% was meant
   to cover both.

### Physicians Mutual — verified

All rates confirmed against the Level 5 / General Agent (topline street) column.
Nothing was wrong. Two products were added: **Medigap Internal Replacement**
(12.5%) and **Dental Internal Replacement** (5%), both of which pay materially
less than new business.

### Medico — verified, nothing wrong

Confirmed against all 12 pages. Every Medicare Supplement state block, plus
Short Term Care, Medico Dental, Hospital Indemnity, First Diagnosis Cancer and
Critical Illness, matched what was already loaded. No changes were needed.

### Bankers Fidelity — moved from General Agent to MGA

Replaced wholesale with the 5-page **Managing General Agent** schedule,
revision **(7-26)**, superseding the General Agent schedule previously loaded.
MGA pays more on almost everything.

**Reading the schedule.** Bankers Fidelity splits Medicare Supplement first by
underwriting company — BFLIC, BFAC, ACLAC and pairings of them — and then by
state, and the policy-year bands differ between blocks: 1st Year, 1-5 Years,
1-6 Years or 1-7 Years depending on which one you are in. Only the first-year
column is loaded, so the differing bands matter only for renewals. The blocks
run across all five pages, and **page 5 carries Louisiana** — easy to miss if
you stop at the page headed "Medicare Supplement (Cont'd.)".

**What changed, General Agent to MGA:**

| Product | GA | MGA |
|---|---|---|
| Med Supp Pref/Standard ≤80 (AZ, IL, LA, NC, NJ, OH, PA, VA) | 23% | **24%** |
| Med Supp Pref/Standard ≤80 (TX) | 22% | **23%** |
| Med Supp Plans HDF, HDG & K 65-80 | 28% | **29%** |
| Med Supp Plans HDF, HDG & K 65-80 (TX) | 26% | 26% — unchanged |
| Disability, AZ/NC/NJ/OH/VA | 4% | 4% — unchanged |
| Disability, TX | 4% | **5%** |
| Disability, PA | 11.5% | **12%** |
| Disability HDF/HDG/K, PA | 14% | **14.5%** |
| Disability, LA | 23% | **24%** |
| Disability HDF/HDG/K, LA | 28% | **29%** |
| Vantage Flex Plus (Hospital Indemnity) | 67% / 52% | **69.5% / 54.5%** |
| Vantage Care (Lump Sum Cancer) | 100% / 95% / 87% | **105% / 100% / 92%** |
| Vantage Recovery (Short-Term Care) | 60% / 50% | **62.5% / 52.5%** |
| LifeVantage Secure Final Expense | 135% / 87.5% | **140% / 90%** |

**Illinois pays full freight on disability.** Its block asterisks the plan-code
column with "*Disability Plans are included", meaning the disability forms
(8121, 8126) sit inside the Preferred / Standard row rather than carrying a
token rate of their own. So Illinois disability pays **24%**, not the 4% that
AZ, NC, NJ, OH and VA pay. Illinois had no disability rule at all under the
General Agent data; it does now.

**Medicare Supplement is not on this schedule for California, Florida, Idaho or
Nevada.** None of the Medicare Supplement state groups names them, so the
calculator offers no Bankers Fidelity Medicare Supplement there. The ancillary
side still reaches some of them — Florida and Idaho get Hospital Indemnity,
California gets Final Expense only.

**Advance is unchanged:** 9 months on Medicare Supplement, 6 on ancillary, from
the spreadsheet. The MGA schedule states no advance term of its own.

Also carried as a note rather than modeled: future rate increases on base or
rider premium are non-commissionable (except Indiana Medicare Supplement), as
are policy fees, and guaranteed-issue business pays a one-time **$25 writing
compensation** to the writing agent instead of a percentage — $50 in the first
year in Pennsylvania, with $25 in years 2-6.

### Liberty Bankers — verified, nothing wrong

Confirmed against all 5 pages. Both previously-flagged readings turned out to be
correct and their caution flags are removed:

- **Supplemental Health state groups.** The left-hand table is the 50%/60% group
  and the right-hand table the 55%/65% group, exactly as transcribed. So Hospital
  Indemnity pays 72.50%/57.50% in the 50% states (FL, ID, IL, LA, NC, NV, PA,
  TX), 62.50%/47.50% in the 55% states (AZ, OH, VA) and 47.50%/32.50% in New
  Jersey.
- **Medicare Supplement**, every appointed state, matched the source exactly —
  including Ohio and New Jersey having no under-65 rate on Plans F & G or Plan N,
  and the AZ / FL / LA / NV group paying a genuine 0%.

### Heartland — complete, and both open questions closed

Read from all 10 pages (7-9 are blank). Two things that had been outstanding are
now resolved:

- **The advance term is 9 months** at GA1 level, confirmed by the agency. It had
  been blank in the spreadsheet and unstated in the schedule, so the calculator
  had been showing "Advance: Not on file" rather than an upfront figure.
- **The unidentified rate table on page 2 (form 93017) is Secure Advantage Flex**
  hospital coverage. Its name appears only inside a logo image, which is why flat
  text extraction could not find it. Now loaded: 60% / 40% (ages 0-80 / 81-85) in
  IL, LA, NC, NV, PA and TX, and 55% / 35% in AZ, FL, OH and VA.

One correction: **North Carolina's under-65 rate of 0.90% applies to Plan A
only.** The 0-64 block sits inside the Plan A table on the page; Plan G and
Plan N have no under-65 rate in NC. This had previously been applied to all
three plans and was noted as the one reading inferred from layout — the render
settles it.

**Medicare Supplement is not advanced under 65 or at 81+**, even though the
carrier advances 9 months normally. Those rules carry a per-rule advance
override of 0 so the calculator reports them as-earned instead of showing an
upfront amount that would not be paid. Ancillary products at 81-85 are still
advanced normally.

### American Benefit Life — ambiguity resolved

The five state blocks previously left out (New Jersey, Ohio, Nevada, Iowa,
Nebraska) were unreadable only because flat text extraction separated each
block's heading from its rate row. Reading the PDF with column coordinates
resolved them completely — the rate cells sit at fixed x positions that identify
the plan and age band unambiguously.

Three of the five are states we are appointed in and are now loaded:

- **New Jersey** — Plan A pays 0.50% under 65, 0.90% at 65-79 and **0%** at 80+.
  Plans F & G and Plan N have no under-65 rate at all on this schedule.
- **Ohio** — no under-65 rates on any plan, and renewals drop to 0% from year 6.
- **Nevada** — pays materially less than every other state: F & G at **14.50%**
  (65-79) and **2.25%** (80+), Plan N at **20%** and **4.75%**, versus the usual
  24.50% / 12.25% and 29.50% / 14.75%.

Iowa and Nebraska were also recovered but are not states we are appointed in, so
they are not loaded. Every previously-loaded American Benefit Life state was
re-verified against the source and is unchanged.

### Aflac (Tier One) — verified, Final Expense added

All Medicare Supplement state blocks confirmed correct, including the flat-7%
states (CA, ID, NV, VA), the states with no under-65 availability (AZ, OH), and
New Jersey's split where Plans C and D are available under 65 but Plan N is not.

**Page 4 is a scanned page and had been missed entirely.** It carries the Tier
One **Final Expense** schedule, now loaded: Level Benefit (issue ages 45-80) at
108% and Modified (issue ages 40-75) at 95%, available in all states where the
product is sold. No commission on policy fee or conversions; full commission on
all plan riders.

### Manhattan Life — verified, one state fixed

All 4 pages of this schedule are **scanned images with no text layer at all**,
so coordinate extraction does not apply; the pages were read visually from
renders. Every flat rate on the Health and Disability Products table, the
Florida-only variants, the Arizona 24 Hour Accident rate and Hospital Indemnity
Select were confirmed correct.

One error was found and fixed: **Nevada belongs in the top Short Term Care band**
(60% ages 45-79, 50% ages 80+). It had been dropped when the state list was
first transcribed, so Nevada Short Term Care returned "not found" instead of a
rate. Every other Short Term Care band was correct.

**Advance: 6 months on all products**, confirmed with the agency. This
supersedes the spreadsheet, which recorded "No advance" — Manhattan Life was
the carrier that entry was read from, and it was wrong. The schedule itself
states no advance term, so the agency's word is the source. Every Manhattan Life
result now shows a six-month advance with the remaining six months as earned.

### Mutual of Omaha — three more schedules, and Florida twice over

Three of the seven schedules named in the Contract Summary are now on file:

| Schedule | Product | Our states |
|---|---|---|
| UN0036_0826 | United of Omaha Medicare Supplement **AM2** | **PA** only |
| W24642_0826 | United World Medicare Supplement **R62** | **CA, FL, NJ** |
| MT0134_0926 | Mutual of Omaha **Hospital Indemnity Plan V09** | all 13 |

**Neither Medicare Supplement schedule has an "all other states" table.** Each
is written state by state — AM2 covers Delaware, Iowa, Maine, Pennsylvania and
Rhode Island; R62 covers CA, FL, KS, KY, MS, MO, NH, NJ, OR, RI and WA — so a
state with no table is a state the product is not sold in, not a gap in the
transcription.

**Replacement type had to become a product.** Every table splits three ways and
the rows are far apart:

| California, ages 65-80, standard plans | Year 1 |
|---|---|
| New business, internal or external replacement | **19.5%** |
| Affiliate company replacement | **14.625%** |
| Guaranteed issue | **2.5%** |

An affiliate-company replacement earns three quarters of new business, and
guaranteed issue collapses to a flat 2.5% almost everywhere. Nothing else in the
calculator can identify which applies, so each is its own product.

Each schedule also splits **plans HDF, HDG and N** from the rest; they pay
several points more (PA 25.5% against 21.5%, NJ 27% against 23%).

**First-year rates loaded:**

| | Under 65 | 65-80 | 81+ |
|---|---|---|---|
| PA, AM2, other plans | 2.5% | **21.5%** (65+) | — |
| PA, AM2, HDF/HDG/N | 2.5% | **25.5%** (65+) | — |
| CA, R62, other plans | 0% | **19.5%** | 9.75% |
| CA, R62, HDF/HDG/N | 0% | **23.5%** | 11.75% |
| NJ, R62, other plans | 2.5% | **23%** | 11.5% |
| NJ, R62, HDF/HDG/N | 0% | **27%** | 13.5% |

New Jersey pays its under-65 commission on **Plans C and D only**; every other
plan pays 0% under 65, which the results card says.

#### Florida is area-rated, and the two carriers disagree about Florida

The United World schedule prices Florida by the applicant's ZIP, in three areas,
listed as **three-digit ZIP prefixes** rather than full ZIP codes. It also uses
**four** age bands rather than three — under 65, 65-74, 75-80, 81+:

| Florida, new business, year 1 | Under 65 | 65-74 | 75-80 | 81+ |
|---|---|---|---|---|
| Area 1 (320-329, 338-342, 344, 347) | 3.8% | **19.0%** | 14.25% | 12.35% |
| Area 2 (322, 334-337, 346, 349) | 3.23% | **16.15%** | 12.1125% | 10.4975% |
| Area 3 (330-333) | 2.85% | **14.25%** | 10.6875% | 9.2625% |

Florida folds guaranteed issue into the new-business row, so GI pays the same
there as new business rather than 2.5%.

This forced two changes to how area rating works:

1. **The ZIP chart is now keyed by carrier**, in `data/zip-areas.js` (renamed
   from `uhc-areas.js`). Both carriers area-rate Florida and they carve it up
   completely differently — Miami 33101 is **UnitedHealthcare Area 1** but
   **Mutual of Omaha Area 3**. The file also records how each carrier matches:
   full five-digit ranges for UnitedHealthcare, three-digit prefixes for Mutual
   of Omaha.
2. **Asking for a ZIP is now per product, not per carrier and state.** Mutual of
   Omaha area-rates its Medicare Supplement in Florida but not its Hospital
   Indemnity Plan, and the old carrier-and-state test would have demanded a ZIP
   for a Hospital Indemnity quote where it cannot change the answer.

#### Hospital Indemnity Plan V09

National, no age bands, four rates — and California is an outlier by a wide
margin:

| States | Year 1 |
|---|---|
| AZ, ID, IL, LA, NC, NV, PA, TX (national rate) | **70%** |
| FL, OH, VA | **65%** |
| NJ | **30%** |
| CA | **6%** |

Advance stays at the carrier's 12 months from the spreadsheet; none of the three
schedules states an advance term of its own.

### Mutual of Omaha — Pennsylvania resolved

Pennsylvania Long Term Care has two new-business scales depending on whether the
writing General Agent has other General Agents in their downline. **The agency
has confirmed it has no downline General Agents**, so the lower scale applies and
the other has been removed:

| | Under 70 | 70-74 | 75-79 |
|---|---|---|---|
| Individual (loaded) | 50% | 30% | 25% |
| Association / Sponsored Group (loaded) | 45% | 25% | 20% |
| *Downline-GA scale (not loaded)* | *60% / 55%* | *40% / 35%* | *35% / 30%* |

Pennsylvania now offers the same two products as California and Virginia, at its
own rates. **Revisit this if the agency ever takes on downline General Agents** —
the rules carry a note to that effect. California and Virginia pay the higher
scale and were verified correct.

## Aetna: fully transcribed

The Aetna schedule was originally read through the Drive connector, which
flattened its multi-column tables and left several sections unreadable. It has
since been re-read from the source PDF with **word-level x/y coordinates**,
which recovers the true column structure, and pages 6 and 8 — which are scanned
images with no text layer — were read visually from page renders.

That resolved the two previously-listed Aetna gaps and corrected one error:

- **Florida Medicare Supplement, under age 65** was loaded as 24%. The correct
  rate is **6.5%**; 24% is the age 65+ rate. This was a real error, now fixed.
- **Illinois Medicare Supplement, under age 65** was previously omitted. It is
  12.5% for all plans except Plan N, and 15% for Plan N.

Seven products were missing entirely and are now loaded: Dental Vision and
Hearing Flex (page 6, including Nevada's separate Dental Only and full plans),
Home Care Plus, Home Recovery Care, Hospital Indemnity Flex, Recovery Care,
Nursing Facility Care (HFN-97) (page 7), and Recovery Care Choice (page 8).

Products on the schedule that are deliberately **not** loaded because we are not
appointed in the only states they cover: Cancer and Heart Attack or Stroke
(non-Plus, Kansas only) and Home Care (HC-96) (Colorado and Kentucky only).

## Flagged for spot-check

Nothing. Every rule has been checked against its carrier's own schedule, except
GTL's, where the portal rates panel is the only source the carrier provides and
a caution to "check the schedule" would point at a document that does not exist.

## Discrepancy worth knowing about

For **Liberty Bankers**, the spreadsheet says *"9 month advance for ancillary;
No advance for Medicare supplement,"* and the agency has since confirmed that
again. The PDF's Supplemental Health schedule, however, shows **"☒ No Advance"**
checked. The calculator follows the agency's instruction and advances ancillary
9 months. The Medicare Supplement side agrees in both sources: no advance.

This is the one place where a loaded advance term contradicts the carrier
document, so it is worth a call to Liberty Bankers to settle which is current.

## Updating the data

`data/commission-data.js` is a plain list of rule objects. Each rule identifies
carrier, states, product category, product, plan (as part of the product name),
min/max age, commission percentage, and any rule or exception text. Advance
months are resolved separately from the `ADVANCES` table by carrier and product
category, so a carrier with different advances per product category is handled by
adding a `byCategory` entry rather than duplicating rates.

After any edit, run `npm test`. The suite checks for overlapping
age bands, unknown states, out-of-range rates, and products that appear in a
dropdown but resolve at no age.
