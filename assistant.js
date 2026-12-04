/* ClaimShield AI — assistant.
   Answers come from a fixed, reviewed playbook: same denial logic as the
   analyzer, no generative model, no invented numbers. */
(function () {
  'use strict';

  var log = document.getElementById('chatLog');
  var chips = document.getElementById('chatChips');
  var form = document.getElementById('chatForm');
  var input = document.getElementById('chatInput');
  var reset = document.getElementById('chatReset');
  if (!log || !form || !input) return;

  var reduceMotion = window.ClaimShield && window.ClaimShield.reduceMotion;

  /* ---------------- playbook ---------------- */

  var KB = [
    {
      id: 'greet',
      phrases: ['hi', 'hello', 'hey', 'good morning', 'good evening', 'yo'],
      weight: 1,
      answer: [
        'Hello. I can explain a denial, tell you what your deadline means, or read the wording you paste in.',
        'What are you looking at: a denial letter, a hospital bill, or a claim that was only partly paid?'
      ],
      chips: ['Read my denial', 'How long do I have to appeal?', 'What is surprise billing?']
    },
    {
      id: 'what',
      phrases: ['what is this', 'what does this do', 'what is claimshield', 'how does this work', 'what can you do', 'help me'],
      weight: 2,
      answer: [
        'ClaimShield reads a denial notice, sorts it into one of five denial types, shows the federal rule that governs it, and drafts an appeal letter you can send.',
        'The analyzer does the document work. I explain things in conversation. Neither of us stores what you paste.'
      ],
      chips: ['Read my denial', 'What are the denial types?', 'Is this legal advice?']
    },
    {
      id: 'types',
      phrases: ['denial types', 'types of denial', 'categories', 'kinds of denial', 'which denial'],
      weight: 2,
      answer: [
        'There are five that cover almost everything people bring us:',
        'Prior authorization (the service was never approved in advance), surprise billing (an out-of-network provider at an in-network facility), billing error (a duplicate or unbundled code), medical necessity (a reviewer decided the treatment was not needed), and administrative (a coding, coordination or filing problem).',
        'Paste your notice into the analyzer and it will tell you which one you have. That single step is the one most people get wrong on their own.'
      ],
      bullets: null,
      chips: ['Read my denial', 'What is a billing error denial?', 'What is medical necessity?']
    },
    {
      id: 'priorauth',
      phrases: ['prior auth', 'prior authorization', 'pre authorization', 'preauthorization', 'authorization', 'referral', 'co-197', 'co 197', 'co-15'],
      weight: 3,
      answer: [
        'A prior authorization denial means the insurer says the service was never approved before it happened. It is the most reversible denial there is: appeals in this category are overturned far more often than any other type.',
        'Three things usually fix it:',
        'The authorization number may already exist and simply was not attached to the claim. Your doctor\u2019s billing office can check that in minutes.',
        'An urgent or emergency service does not need approval in advance, so an emergency exception may apply.',
        'You can also ask your physician for a retroactive authorization or a peer-to-peer review.'
      ],
      list: [
        'Call the billing office and ask whether an authorization was ever submitted, and for its number.',
        'Ask your physician for a retroactive authorization or peer-to-peer review.',
        'File the appeal within 180 days of the notice.'
      ],
      chips: ['Read my denial', 'What is a peer-to-peer review?', 'How long do I have to appeal?']
    },
    {
      id: 'surprise',
      phrases: ['surprise bill', 'surprise billing', 'out of network', 'out-of-network', 'balance bill', 'non participating', 'anesthesiologist', 'no surprises act', 'oon'],
      weight: 3,
      answer: [
        'A surprise bill is when you are treated at an in-network facility but an out-of-network clinician, often the anesthesiologist, radiologist or emergency physician, bills you separately.',
        'The federal No Surprises Act generally protects you from that bill for emergency care and for out-of-network providers working at in-network facilities. You should be billed at in-network rates.',
        'Do not pay the balance bill while you dispute it. Tell the provider in writing that you are disputing it under the No Surprises Act, and copy the insurer.'
      ],
      chips: ['Read my denial', 'What should I attach to my appeal?', 'What is an EOB?']
    },
    {
      id: 'necessity',
      phrases: ['medical necessity', 'medically necessary', 'not necessary', 'experimental', 'investigational', 'co-50', 'co 50'],
      weight: 3,
      answer: [
        'A medical necessity denial is not an accusation that you were not sick. It means a reviewer, often an automated one, decided the treatment did not meet their criteria for your condition.',
        'These turn on documentation, so the strongest move is your own doctor: a one-page letter of medical necessity plus the chart notes for that date.',
        'You are also entitled to the exact clinical guideline they applied and the credentials of the reviewer. Ask for both in writing. If the reviewer is not a specialist in that field, say so in your appeal.'
      ],
      chips: ['Read my denial', 'Can my doctor help?', 'What is external review?']
    },
    {
      id: 'billingerror',
      phrases: ['duplicate', 'billing error', 'unbundl', 'upcod', 'billed twice', 'wrong code', 'cpt', 'icd', 'coding error', 'co-97', 'co 97'],
      weight: 3,
      answer: [
        'A billing error denial covers duplicates, unbundled codes, and charges for something that never happened. These are the easiest to reverse because you are correcting arithmetic, not arguing about medical judgement.',
        'Start with a fully itemized bill, not a summary. You want a CPT or HCPCS code and an ICD-10 diagnosis code on every line.',
        'Then compare the itemized bill against the EOB line by line. Duplicates and mismatches are usually obvious once both documents are side by side. Send the dispute to the insurer and the provider\u2019s billing department.'
      ],
      chips: ['Read my denial', 'What is a CPT code?', 'What should I attach to my appeal?']
    },
    {
      id: 'deadline',
      phrases: ['how long', 'deadline', 'time limit', '180 days', 'window', 'too late', 'expired', 'statute'],
      weight: 3,
      answer: [
        'For most employer plans regulated by ERISA you have 180 days from the date on the denial notice to file an internal appeal. Individual and marketplace plans commonly allow the same.',
        'The date that controls is the one printed on your own notice, not the date you opened the envelope.',
        'Miss it and you usually lose the internal appeal, and often the external review that follows. If you are close to the deadline, send a short appeal now with the promise of supporting documents to follow. Filing protects the right.'
      ],
      chips: ['Read my denial', 'What is external review?', 'What is ERISA?']
    },
    {
      id: 'external',
      phrases: ['external review', 'independent review', 'ier', 'outside review', 'second opinion', 'upheld', 'denied again', 'still denied'],
      weight: 3,
      answer: [
        'An independent external review is a fresh decision by an outside organization once your internal appeal has been upheld. Under the ACA most plans must offer it for denials that turn on medical judgement or on whether a treatment is experimental.',
        'You typically have four months from the final internal denial to request it, and your plan must tell you how. The reviewer is not paid by your insurer to reach a particular answer.',
        'It is worth doing when the dispute is clinical, for example medical necessity or an experimental-treatment denial. It is less useful for a pure coding error, which is better solved with the provider.'
      ],
      chips: ['How long do I have to appeal?', 'Read my denial', 'Who else can help?']
    },
    {
      id: 'erisa',
      phrases: ['erisa', '503', 'employer plan', 'self funded', 'self-funded'],
      weight: 2,
      answer: [
        'ERISA is the federal law that governs most employer-sponsored health plans. Section 503 is the part that gives you a right to a full and fair review of a denied claim.',
        'In practice it means the insurer has to tell you the specific reason for the denial, show you the documents and guidelines behind it, and give you a real appeal process with a deadline. That is why the appeal letter cites it.',
        'It does not apply to every plan, which is why the letter also cites the ACA appeal rules at 45 CFR 147.136.'
      ],
      chips: ['What is external review?', 'Read my denial', 'Is this legal advice?']
    },
    {
      id: 'eob',
      phrases: ['eob', 'explanation of benefits', 'what is an eob'],
      weight: 2,
      answer: [
        'The Explanation of Benefits is the insurer\u2019s statement showing what was billed, what they allowed, what they paid and what they say you owe. It is not a bill.',
        'It is the single most useful document in an appeal, because it carries the denial code and the line items. Keep it with the denial letter and attach both.',
        'If the numbers on the EOB do not match the hospital bill, that gap is often the whole appeal.'
      ],
      chips: ['Read my denial', 'What should I attach to my appeal?', 'What is a denial code?']
    },
    {
      id: 'code',
      phrases: ['denial code', 'carc', 'rarc', 'co-16', 'co 16', 'co-96', 'what does co', 'code mean'],
      weight: 2,
      answer: [
        'A denial code, usually a CARC code, is the insurer\u2019s shorthand for why the claim was refused. CO-197 means prior authorization absent, CO-50 means not medically necessary, CO-97 means the service is bundled into another one, CO-16 means the claim lacked information.',
        'Put the code into the analyzer along with the letter text. It sharpens the category, and it tells you which department to argue with.',
        'If your notice has no code at all, you can ask for it. The insurer is required to give you the specific reason for the denial.'
      ],
      chips: ['Read my denial', 'What is a billing error denial?', 'How long do I have to appeal?']
    },
    {
      id: 'attach',
      phrases: ['attach', 'documents', 'what do i send', 'paperwork', 'evidence', 'enclosure'],
      weight: 2,
      answer: [
        'Always the denial letter and the Explanation of Benefits.',
        'Then the document that matches your category: the physician\u2019s notes for medical necessity, the authorization number for prior auth, or the fully itemized bill with codes for a billing error.',
        'Send it in a way you can prove. Certified mail with a return receipt, or the insurer\u2019s appeal fax number with a confirmation page. Keep a full copy of everything you sent.'
      ],
      chips: ['Read my denial', 'What is an EOB?', 'What is a peer-to-peer review?']
    },
    {
      id: 'p2p',
      phrases: ['peer to peer', 'peer-to-peer', 'p2p', 'doctor call', 'physician review'],
      weight: 3,
      answer: [
        'A peer-to-peer review is a phone call between your treating physician and the insurer\u2019s medical director. It is not a formal appeal, and it can happen alongside one.',
        'It works because the person who ordered the treatment can explain the clinical reasoning directly to the person who can reverse the denial. Ask your doctor\u2019s office to request one, and ask them to note the date and the reviewer\u2019s name.',
        'It is most useful for medical necessity and prior authorization denials. It rarely helps with a pure billing error.'
      ],
      chips: ['Can my doctor help?', 'What is medical necessity?', 'Read my denial']
    },
    {
      id: 'paid',
      phrases: ['already paid', 'i paid', 'paid the bill', 'refund', 'reimburse', 'paid under protest'],
      weight: 2,
      answer: [
        'You can still appeal after paying, and a reversal usually means a refund or a credit rather than nothing.',
        'Say in the letter that you paid under protest and ask for reimbursement rather than reprocessing. Keep the receipt and the payment reference.',
        'If the payment was to a hospital rather than the insurer, the dispute may need to go to the provider\u2019s billing department, with the insurer copied.'
      ],
      chips: ['Read my denial', 'What is surprise billing?', 'What should I attach to my appeal?']
    },
    {
      id: 'cost',
      phrases: ['cost', 'price', 'how much', 'free', 'pay for', 'subscription', 'trial'],
      weight: 2,
      answer: [
        'Nothing. There is no account, no trial and no card. The analyzer and this assistant are free to use.',
        'The letter is yours to send as it is.'
      ],
      chips: ['Read my denial', 'Is my information stored?', 'What are the denial types?']
    },
    {
      id: 'privacy',
      phrases: ['privacy', 'stored', 'save my', 'data', 'hipaa', 'secure', 'track'],
      weight: 2,
      answer: [
        'The text you paste is sent to the analysis endpoint, processed in memory and returned. Nothing is written to a database, and nothing is tied to your name.',
        'That also means there is no history: if you reload the page, your letter is gone unless you downloaded it.',
        'Because of that, treat the site like a notepad rather than a record. Keep your own copy of anything you send.'
      ],
      chips: ['Read my denial', 'Does it cost anything?', 'Is this legal advice?']
    },
    {
      id: 'legal',
      phrases: ['legal advice', 'lawyer', 'attorney', 'sue', 'lawsuit', 'is this legal', 'malpractice'],
      weight: 3,
      answer: [
        'No. ClaimShield gives general information and drafts a letter. It is not legal advice and it is not a substitute for a lawyer or a patient advocate.',
        'For anything involving a large bill, a coverage exclusion dispute, or an ongoing course of treatment, a patient advocate or your state insurance department is the right next call. Many states offer a free consumer assistance program.',
        'The letter is written to be accurate and firm, but you should read it before you sign it and check the address and deadline on your own notice.'
      ],
      chips: ['Who else can help?', 'Read my denial', 'Is my information stored?']
    },
    {
      id: 'help',
      phrases: ['who else', 'patient advocate', 'state insurance', 'complaint', 'ombudsman', 'regulator', 'department of insurance', 'human'],
      weight: 2,
      answer: [
        'Three places that cost you nothing:',
        'Your state department of insurance, which takes consumer complaints and can pressure an insurer. Many states run a consumer assistance program that will help you file.',
        'A hospital or clinic patient advocate, who can chase the provider side of a billing dispute.',
        'A nonprofit patient-advocacy group, often free for people below an income threshold.'
      ],
      list: [
        'State department of insurance: consumer complaint.',
        'Hospital patient advocate: provider-side billing errors.',
        'Nonprofit patient advocate: complex or high-value denials.'
      ],
      chips: ['Read my denial', 'Is this legal advice?', 'How long do I have to appeal?']
    },
    {
      id: 'timing',
      phrases: ['how long does the appeal take', 'how long until', 'response time', 'when will they reply', '30 days', '60 days'],
      weight: 2,
      answer: [
        'Insurers have to decide appeals on a clock. For most ERISA plans a post-service appeal is decided within about 60 days, and a pre-service appeal within about 30. Urgent cases are much faster, often within 72 hours.',
        'If the insurer misses its own deadline, that is worth putting in writing, because it can strengthen an external review request.',
        'Keep a dated record of when you filed. It is the only way to prove a missed deadline later.'
      ],
      chips: ['How long do I have to appeal?', 'What is external review?', 'Read my denial']
    },
    {
      id: 'about',
      phrases: ['who made', 'who built', 'who created', 'tanu', 'portfolio', 'developer', 'your owner'],
      weight: 2,
      answer: [
        'ClaimShield AI was designed and built by Tanu Developer, a web and software developer in Mumbai. The portfolio is at tanudeveloper.vercel.app.',
        'The denial categories, appeal rights and letter structure come from public US insurance rules: ERISA Section 503, ACA appeal rights at 45 CFR 147.136, and the No Surprises Act.'
      ],
      chips: ['What are the denial types?', 'Is this legal advice?', 'Read my denial']
    },
    {
      id: 'ai',
      phrases: ['are you ai', 'chatgpt', 'gpt', 'language model', 'llm', 'real ai', 'robot'],
      weight: 2,
      answer: [
        'Honest answer: I am a rule-based assistant, not a generative model. Every reply comes from a written playbook that a human reviewed.',
        'That is deliberate. For insurance paperwork, the same question should always get the same careful answer, with no invented citations and no confident guessing.',
        'The analyzer works the same way: keyword and code matching against five denial categories, then a letter assembled from that category\u2019s playbook.'
      ],
      chips: ['What are the denial types?', 'Read my denial', 'Does it cost anything?']
    },
    {
      id: 'thanks',
      phrases: ['thanks', 'thank you', 'cheers', 'appreciate', 'bye', 'goodbye'],
      weight: 1,
      answer: [
        'Any time. If you paste the denial into the analyzer, it will hand you the letter and the document list.',
        'Send it before the deadline on the notice, and keep a copy of everything.'
      ],
      chips: ['Read my denial', 'How long do I have to appeal?']
    }
  ];

  var GREETING = {
    answer: [
      'Hi, I am the ClaimShield assistant. I can explain a denial category, walk you through your deadlines, or read a denial you paste in.',
      'What would you like to start with?'
    ],
    chips: ['Read my denial', 'How long do I have to appeal?', 'What is surprise billing?', 'What are the denial types?']
  };

  /* ---------------- matching ---------------- */

  function score(entry, text) {
    var s = 0;
    for (var i = 0; i < entry.phrases.length; i++) {
      var p = entry.phrases[i];
      if (text.indexOf(p) !== -1) s += (p.indexOf(' ') !== -1 ? 2 : 1) * (entry.weight || 1);
    }
    return s;
  }

  function bestMatch(text) {
    var best = null;
    var bestScore = 0;
    KB.forEach(function (entry) {
      var s = score(entry, text);
      if (s > bestScore) { bestScore = s; best = entry; }
    });
    return bestScore > 0 ? best : null;
  }

  function looksLikeDenial(text) {
    if (text.length < 110) return false;
    var hints = ['denied', 'denial', 'claim', 'not covered', 'authorization', 'eob', 'billed', 'rejected', 'out-of-network', 'non-covered', 'appeal'];
    var hits = hints.filter(function (h) { return text.indexOf(h) !== -1; }).length;
    return hits >= 2;
  }

  /* ---------------- rendering ---------------- */

  function el(tag, cls) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    return node;
  }

  function addMessage(role, blocks, list, tag) {
    var msg = el('div', 'msg ' + role);
    if (tag) {
      var t = el('span', 'msg-tag');
      t.textContent = tag;
      msg.appendChild(t);
    }
    blocks.forEach(function (text) {
      var p = el('p');
      p.textContent = text;
      msg.appendChild(p);
    });
    if (list && list.length) {
      var ul = el('ul');
      list.forEach(function (item) {
        var li = document.createElement('li');
        li.textContent = item;
        ul.appendChild(li);
      });
      msg.appendChild(ul);
    }
    log.appendChild(msg);
    log.scrollTop = log.scrollHeight;
    return msg;
  }

  function setChips(labels) {
    if (!chips) return;
    chips.innerHTML = '';
    (labels || []).slice(0, 4).forEach(function (label) {
      var b = el('button', 'chat-chip');
      b.type = 'button';
      b.textContent = label;
      b.addEventListener('click', function () { send(label); });
      chips.appendChild(b);
    });
  }

  function typing() {
    var wrap = el('div', 'msg bot');
    var dots = el('div', 'typing');
    dots.innerHTML = '<i></i><i></i><i></i>';
    wrap.appendChild(dots);
    log.appendChild(wrap);
    log.scrollTop = log.scrollHeight;
    return wrap;
  }

  function reply(entry) {
    var node = typing();
    var delay = reduceMotion ? 120 : 620 + Math.random() * 420;
    window.setTimeout(function () {
      if (node.parentNode) node.parentNode.removeChild(node);
      addMessage('bot', entry.answer, entry.list);
      setChips(entry.chips);
    }, delay);
  }

  /* ---------------- denial reading ---------------- */

  function readDenial(text) {
    var node = typing();
    fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: text })
    })
      .then(function (r) { if (!r.ok) throw new Error('bad'); return r.json(); })
      .then(function (data) {
        if (node.parentNode) node.parentNode.removeChild(node);
        addMessage('bot', [
          'That reads like a ' + data.category.toLowerCase() + ' denial. When appealed, this category is overturned roughly ' + data.overturnRate + ' of the time.',
          data.plainEnglish,
          'Your legal footing: ' + data.legalCitation + '.'
        ], data.checklist, 'Denial read');
        var openChip = el('button', 'chat-chip');
        openChip.type = 'button';
        openChip.textContent = 'Draft my appeal letter';
        openChip.addEventListener('click', function () {
          var ta = document.getElementById('claimText');
          if (ta) {
            ta.value = text;
            var analyzer = document.getElementById('analyzer');
            if (analyzer) analyzer.scrollIntoView({ behavior: 'smooth', block: 'start' });
            var btn = document.getElementById('analyzeBtn');
            if (btn) window.setTimeout(function () { btn.click(); }, 700);
          }
        });
        setChips(['How long do I have to appeal?', 'What should I attach to my appeal?']);
        if (chips) chips.insertBefore(openChip, chips.firstChild);
      })
      .catch(function () {
        if (node.parentNode) node.parentNode.removeChild(node);
        addMessage('bot', [
          'I could not reach the analysis service just now, so I will not guess at the category.',
          'Try again in a moment, or paste it into the analyzer above, which runs the same check.'
        ]);
        setChips(['What are the denial types?', 'How long do I have to appeal?']);
      });
  }

  /* ---------------- input ---------------- */

  function send(raw) {
    var text = (raw || '').trim();
    if (!text) return;

    addMessage('user', [text]);
    if (input) input.value = '';
    if (chips) chips.innerHTML = '';

    var lower = text.toLowerCase();

    if (looksLikeDenial(lower)) {
      readDenial(text);
      return;
    }

    var entry = bestMatch(lower);
    if (entry) {
      reply(entry);
    } else {
      reply({
        answer: [
          'I do not have a reviewed answer for that one, and I would rather say so than improvise.',
          'I am strongest on denial categories, deadlines, surprise billing, ERISA, external review, denial codes and what to attach. You can also paste the denial text itself and I will read it.'
        ],
        chips: ['What are the denial types?', 'How long do I have to appeal?', 'Is this legal advice?']
      });
    }
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    send(input.value);
  });

  if (reset) reset.addEventListener('click', function () {
    log.innerHTML = '';
    addMessage('bot', GREETING.answer);
    setChips(GREETING.chips);
    input.focus();
  });

  /* first paint */
  addMessage('bot', GREETING.answer);
  setChips(GREETING.chips);
})();
