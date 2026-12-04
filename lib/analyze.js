'use strict';

// Shared claim-denial analysis logic used by both the local dev server
// and the Vercel serverless function in api/analyze.js.

function analyzeClaimText({ text, insurer, patientName, claimNumber, serviceDate, amount }) {
  const lower = (text || '').toLowerCase();

  let category = 'Administrative / Coding Error';
  let overturnRate = '34% – 65%';
  let plainEnglish = 'Your insurer denied this claim due to a processing, coding, or documentation mismatch—not because the care was unnecessary.';
  let issues = [];
  let checklist = [];
  let legalCitation = 'ERISA Section 503 & ACA Internal/External Appeal Rights (45 CFR § 147.136)';

  if (lower.includes('prior auth') || lower.includes('pre-authorization') || lower.includes('preauthorization') || lower.includes('referral')) {
    category = 'Missing Prior Authorization / Referral';
    overturnRate = '80.7%';
    plainEnglish = 'The insurer claims they did not approve this service before it happened. However, 80.7% of prior-authorization denials that are appealed get overturned, especially if the care was urgent or your doctor can confirm medical necessity.';
    issues.push('Retroactive authorization or emergency exception may apply.');
    issues.push('Provider may have failed to attach the existing referral/auth number.');
    checklist = [
      'Call your doctor’s billing office and ask if a prior authorization was submitted.',
      'Request a "Retroactive Authorization" or "Peer-to-Peer Review" from your physician.',
      'Send the appeal letter below within 180 days of the denial notice.',
    ];
  } else if (lower.includes('out-of-network') || lower.includes('out of network') || lower.includes('non-participating')) {
    category = 'Out-of-Network / Surprise Billing';
    overturnRate = '55% – 75%';
    plainEnglish = 'You were billed at out-of-network rates. If this was an emergency, or if you went to an in-network hospital but were treated by an out-of-network specialist (like an anesthesiologist), federal law likely protects you.';
    legalCitation = 'Federal No Surprises Act (45 CFR § 149.410)';
    issues.push('Potential violation of the Federal No Surprises Act.');
    issues.push('Network adequacy exception may apply if no in-network specialist was available.');
    checklist = [
      'Verify whether the facility itself was in-network.',
      'Do NOT pay the balance bill yet—notify the provider you are disputing under the No Surprises Act.',
      'Submit the appeal letter citing surprise billing protections.',
    ];
  } else if (lower.includes('duplicate') || lower.includes('already paid') || lower.includes('upcod')) {
    category = 'Duplicate Charge / Billing Error';
    overturnRate = '70% – 90%';
    plainEnglish = 'The bill or claim appears to contain a duplicate line item or a coding mismatch. This is one of the easiest errors to fix.';
    issues.push('Potential duplicate CPT code or unbundled billing.');
    checklist = [
      'Request a fully itemized bill with CPT/HCPCS codes from the provider.',
      'Highlight the duplicate or mismatched line items.',
      'Send the dispute letter to both the insurer and the provider’s billing department.',
    ];
  } else if (lower.includes('medical necessity') || lower.includes('not medically necessary') || lower.includes('experimental')) {
    category = 'Medical Necessity';
    overturnRate = '34% – 50%';
    plainEnglish = 'The insurer’s automated system or reviewer decided this treatment wasn’t strictly necessary. These are frequently overturned when your doctor submits clinical notes explaining why it was required.';
    issues.push('Insurer may have used generic criteria rather than your specific medical history.');
    checklist = [
      'Ask your doctor for a "Letter of Medical Necessity" and relevant chart notes.',
      'Request the exact clinical guidelines the insurer used to deny the claim.',
      'Submit the formal internal appeal with your doctor’s supporting notes.',
    ];
  } else {
    issues.push('Unspecified or administrative denial ("Other" / coding mismatch).');
    issues.push('Insurer is legally required to provide a specific reason and clinical basis.');
    checklist = [
      'Request the specific denial code and Explanation of Benefits (EOB).',
      'Ask your provider’s billing team to verify the CPT and ICD-10 diagnosis codes.',
      'Submit the formal appeal letter below to preserve your 180-day appeal window.',
    ];
  }

  const today = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  const pName = patientName || '[Your Full Name]';
  const insName = insurer || '[Insurance Company Name]';
  const cNum = claimNumber || '[Claim / Reference Number]';
  const sDate = serviceDate || '[Date of Service]';
  const amt = amount || '[Billed Amount]';

  const appealLetter = `${today}

To: Appeals & Grievances Department
${insName}

RE: Formal Appeal of Denied Claim
Patient Name: ${pName}
Claim Number: ${cNum}
Date of Service: ${sDate}
Disputed Amount: ${amt}
Denial Category: ${category}

Dear Appeals Committee,

I am writing to formally appeal the denial of the above-referenced claim for services rendered on ${sDate}. According to your notice, this claim was denied under the category of "${category}."

I believe this denial is incorrect and should be overturned for the following reasons:
1. The care provided was appropriate, ordered by my treating physician, and covered under my active policy.
2. Under ${legalCitation}, I am entitled to a full and fair review of this claim, including access to all documents, clinical guidelines, and records relevant to this determination.
3. ${issues[0] || 'Any administrative or coding discrepancy should be resolved in coordination with the rendering provider rather than shifting the financial burden to the patient.'}

Enclosed/referenced with this appeal are the relevant supporting details from my Explanation of Benefits and medical records. I respectfully request that you reverse this denial and process the claim for payment at the appropriate in-network benefit level.

If you uphold this denial, please provide a written explanation citing the exact policy language and clinical criteria used, as well as instructions for requesting an Independent External Review.

Thank you for your prompt attention to this matter.

Sincerely,

${pName}
[Your Phone Number]
[Your Email Address]`;

  return {
    category,
    overturnRate,
    plainEnglish,
    legalCitation,
    issues,
    checklist,
    appealLetter,
  };
}

module.exports = { analyzeClaimText };
