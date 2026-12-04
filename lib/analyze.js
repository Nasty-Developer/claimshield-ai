'use strict';

// ClaimShield denial playbook. One shared source of truth: the analyzer
// endpoint, the local dev server and the on-page assistant all read from here.

const PLAYBOOK = {
  priorAuth: {
    key: 'priorAuth',
    label: 'Missing Prior Authorization / Referral',
    short: 'Prior authorization',
    overturn: '80.7%',
    overturnLow: 80,
    overturnHigh: 81,
    citation: 'ERISA Section 503 & ACA Internal/External Appeal Rights (45 CFR 147.136)',
    plainEnglish:
      'The insurer says it never approved this service before it happened. That is the single most reversible denial there is: appeals on prior-authorization denials are overturned far more often than any other type, especially when the care was urgent or your doctor can confirm it was medically necessary.',
    issues: [
      'Retroactive authorization or an emergency exception may apply.',
      'The provider may simply have failed to attach an authorization number they already had.',
      'An urgent or emergency service does not need prior approval before treatment.',
    ],
    checklist: [
      'Call your doctor\u2019s billing office and ask whether a prior authorization was ever submitted, and for its number.',
      'Ask your physician for a retroactive authorization or a peer-to-peer review.',
      'Send the appeal letter below within 180 days of the denial notice.',
    ],
    documents: [
      'The denial letter and Explanation of Benefits',
      'Your physician\u2019s office notes for the date of service',
      'Any authorization or referral number your provider already holds',
    ],
  },
  outOfNetwork: {
    key: 'outOfNetwork',
    label: 'Out-of-Network / Surprise Billing',
    short: 'Surprise billing',
    overturn: '55% \u2013 75%',
    overturnLow: 55,
    overturnHigh: 75,
    citation: 'Federal No Surprises Act (45 CFR 149.410)',
    plainEnglish:
      'You were billed at out-of-network rates. If this was an emergency, or you went to an in-network hospital and were treated by an out-of-network specialist such as an anesthesiologist or radiologist, federal law most likely protects you from that bill entirely.',
    issues: [
      'Potential violation of the federal No Surprises Act.',
      'A network adequacy exception may apply if no in-network specialist was available.',
      'Emergency services must be billed at in-network rates regardless of where you were treated.',
    ],
    checklist: [
      'Confirm whether the facility itself was in-network on the date of service.',
      'Do not pay the balance bill yet. Tell the provider in writing that you are disputing it under the No Surprises Act.',
      'Submit the appeal letter below citing surprise billing protections.',
    ],
    documents: [
      'The itemized bill showing every provider and their network status',
      'Your Explanation of Benefits',
      'Proof of the emergency, or of the in-network facility',
    ],
  },
  duplicate: {
    key: 'duplicate',
    label: 'Duplicate Charge / Billing Error',
    short: 'Billing error',
    overturn: '70% \u2013 90%',
    overturnLow: 70,
    overturnHigh: 90,
    citation: 'ACA claims and appeals rules (45 CFR 147.136) plus your plan\u2019s billing-error correction policy',
    plainEnglish:
      'The claim or bill appears to contain a duplicate line item, an unbundled code, or a coding mismatch. This is the easiest kind of denial to fix, because you are correcting an arithmetic error rather than arguing about medical judgement.',
    issues: [
      'Possible duplicate CPT code or a service billed twice.',
      'Possible unbundling: parts of one procedure billed as separate procedures.',
      'The diagnosis code on the claim may not match the service performed.',
    ],
    checklist: [
      'Request a fully itemized bill showing CPT/HCPCS and ICD-10 codes for every line.',
      'Mark the duplicate or mismatched lines and compare them with the EOB.',
      'Send the dispute letter to the insurer and to the provider\u2019s billing department.',
    ],
    documents: [
      'Fully itemized bill with codes on every line',
      'The Explanation of Benefits',
      'Any receipt showing you already paid part of it',
    ],
  },
  necessity: {
    key: 'necessity',
    label: 'Medical Necessity / Experimental',
    short: 'Medical necessity',
    overturn: '34% \u2013 50%',
    overturnLow: 34,
    overturnHigh: 50,
    citation: 'ERISA Section 503 & ACA Internal/External Appeal Rights (45 CFR 147.136)',
    plainEnglish:
      'A reviewer, often an automated one, decided this treatment was not strictly necessary. These denials are frequently reversed once your own doctor submits clinical notes explaining why this specific treatment was required for your specific history.',
    issues: [
      'The insurer may have applied generic criteria instead of your medical history.',
      'The reviewer may not be a specialist in the field in question.',
      'You are entitled to the exact clinical guideline they used.',
    ],
    checklist: [
      'Ask your doctor for a letter of medical necessity and the relevant chart notes.',
      'Request the exact clinical guidelines and reviewer credentials used to deny the claim.',
      'Submit a formal internal appeal with your doctor\u2019s notes attached.',
    ],
    documents: [
      'Letter of medical necessity from your treating physician',
      'Chart notes and test results supporting the treatment',
      'The clinical guideline the insurer says you failed to meet',
    ],
  },
  admin: {
    key: 'admin',
    label: 'Administrative / Coding Error',
    short: 'Administrative',
    overturn: '34% \u2013 65%',
    overturnLow: 34,
    overturnHigh: 65,
    citation: 'ERISA Section 503 & ACA Internal/External Appeal Rights (45 CFR 147.136)',
    plainEnglish:
      'This denial is procedural rather than clinical: a processing, documentation, coordination-of-benefits or timely-filing problem. The care itself was not judged unnecessary, which means the fix usually sits with paperwork rather than with your doctor.',
    issues: [
      'The insurer is legally required to state a specific reason and its clinical basis.',
      'Coordination of benefits may have failed if you hold two policies.',
      'A filing deadline may have been missed by the provider, not by you.',
    ],
    checklist: [
      'Request the specific denial code and a full copy of the Explanation of Benefits.',
      'Ask your provider\u2019s billing team to verify the CPT and ICD-10 codes on the claim.',
      'Submit the formal appeal letter to protect your 180-day appeal window.',
    ],
    documents: [
      'The denial notice with its denial code',
      'The Explanation of Benefits',
      'Any secondary insurance details if you hold two policies',
    ],
  },
};

const SIGNALS = [
  { key: 'priorAuth', words: ['prior auth', 'priorauth', 'pre-authorization', 'preauthorization', 'pre authorization', 'authorization', 'referral', 'no auth', 'auth required'] },
  { key: 'outOfNetwork', words: ['out-of-network', 'out of network', 'outofnetwork', 'non-participating', 'nonparticipating', 'non participating', 'surprise bill', 'balance bill', 'oon'] },
  { key: 'duplicate', words: ['duplicate', 'already paid', 'already billed', 'upcod', 'unbundl', 'billed twice', 'same service', 'double charge'] },
  { key: 'necessity', words: ['medical necessity', 'not medically necessary', 'medically necessary', 'experimental', 'investigational', 'not indicated', 'no clinical'] },
];

function detectCategory(text) {
  const lower = String(text || '').toLowerCase();
  let best = null;
  let bestScore = 0;
  for (const signal of SIGNALS) {
    let score = 0;
    for (const word of signal.words) {
      if (lower.includes(word)) score += word.length > 6 ? 2 : 1;
    }
    if (score > bestScore) {
      bestScore = score;
      best = signal.key;
    }
  }
  return best || 'admin';
}

// CARC codes we are confident about. A code is only a hint: the notice text wins.
const CODE_HINTS = {
  '197': 'priorAuth',
  '15': 'priorAuth',
  '50': 'necessity',
  '96': 'admin',
  '16': 'admin',
  '97': 'duplicate',
};

function detectByCode(code) {
  const digits = String(code || '').replace(/[^0-9]/g, '');
  if (!digits) return null;
  return CODE_HINTS[digits] || null;
}

function formatToday() {
  return new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
}

function buildLetter({ category, playbook, patientName, insurer, claimNumber, serviceDate, amount, denialCode, issues }) {
  const pName = patientName || '[Your Full Name]';
  const insName = insurer || '[Insurance Company Name]';
  const cNum = claimNumber || '[Claim / Reference Number]';
  const sDate = serviceDate || '[Date of Service]';
  const amt = amount || '[Billed Amount]';
  const dCode = (denialCode || '').trim();
  const codeLine = dCode ? `\nDenial Code: ${dCode}` : '';

  return `${formatToday()}

To: Appeals & Grievances Department
${insName}

RE: Formal Appeal of Denied Claim
Patient Name: ${pName}
Claim Number: ${cNum}
Date of Service: ${sDate}
Disputed Amount: ${amt}
Denial Category: ${category}${codeLine}

Dear Appeals Committee,

I am writing to formally appeal the denial of the above-referenced claim for services rendered on ${sDate}. Your notice states that this claim was denied under the category of "${category}."

I believe this denial is incorrect and should be overturned for the following reasons:

1. The care provided was ordered by my treating physician, was appropriate for my condition, and is covered under my active policy.
2. Under ${playbook.citation}, I am entitled to a full and fair review of this claim, including access to all documents, clinical guidelines, and records relevant to this determination.
3. ${issues[0] || 'Any administrative or coding discrepancy should be resolved with the rendering provider rather than shifting the financial burden to the patient.'}

I am requesting that you:

- Reverse this denial and process the claim at the appropriate in-network benefit level.
- Provide, in writing, the exact policy language, denial code, and clinical criteria used in this determination.
- Confirm the name and credentials of the reviewer who made the decision.
- Send me instructions and deadlines for requesting an independent external review.

If any part of this claim is upheld, I intend to exercise my right to external review, and I ask that you treat this letter as my formal request for the complete claim file.

Thank you for your prompt attention to this matter. I expect a written response within the timeframe required under ${playbook.citation}.

Sincerely,

${pName}
[Your Phone Number]
[Your Email Address]

Enclosures: denial notice, Explanation of Benefits, supporting clinical documentation.`;
}

function analyzeClaimText(input) {
  const data = input || {};
  const text = typeof data.text === 'string' ? data.text : '';
  const key = detectByCode(data.denialCode) || detectCategory(text);
  const playbook = PLAYBOOK[key];

  return {
    category: playbook.label,
    categoryKey: playbook.key,
    categoryShort: playbook.short,
    overturnRate: playbook.overturn,
    overturnLow: playbook.overturnLow,
    overturnHigh: playbook.overturnHigh,
    plainEnglish: playbook.plainEnglish,
    legalCitation: playbook.citation,
    issues: playbook.issues.slice(),
    checklist: playbook.checklist.slice(),
    documents: playbook.documents.slice(),
    appealLetter: buildLetter({
      category: playbook.label,
      playbook,
      patientName: (data.patientName || '').trim(),
      insurer: (data.insurer || '').trim(),
      claimNumber: (data.claimNumber || '').trim(),
      serviceDate: (data.serviceDate || '').trim(),
      amount: (data.amount || '').trim(),
      denialCode: (data.denialCode || '').trim(),
      issues: playbook.issues,
    }),
  };
}

module.exports = { analyzeClaimText, PLAYBOOK, detectCategory };
