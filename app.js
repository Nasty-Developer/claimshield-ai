/* ClaimShield AI — interface behaviour */
(function () {
  'use strict';

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------------- loading screen ---------------- */

  var loader = document.getElementById('loader');
  document.body.classList.add('is-loading');

  function hideLoader() {
    if (!loader || loader.classList.contains('done')) return;
    loader.classList.add('done');
    document.body.classList.remove('is-loading');
    window.setTimeout(function () {
      if (loader && loader.parentNode) loader.parentNode.removeChild(loader);
    }, 900);
  }

  window.addEventListener('load', function () {
    window.setTimeout(hideLoader, reduceMotion ? 120 : 900);
  });
  // never let the loader hold the page hostage
  window.setTimeout(hideLoader, 3200);

  /* ---------------- header, progress, menu ---------------- */

  var head = document.getElementById('siteHead');
  var progress = document.getElementById('scrollProgress');
  var navToggle = document.getElementById('navToggle');
  var mobileMenu = document.getElementById('mobileMenu');

  function onScroll() {
    var y = window.scrollY || document.documentElement.scrollTop;
    if (head) head.classList.toggle('scrolled', y > 24);
    if (progress) {
      var max = document.documentElement.scrollHeight - window.innerHeight;
      progress.style.width = (max > 0 ? (y / max) * 100 : 0) + '%';
    }
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  if (navToggle && mobileMenu) {
    navToggle.addEventListener('click', function () {
      var open = mobileMenu.classList.toggle('open');
      navToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      navToggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    });
    mobileMenu.addEventListener('click', function (e) {
      if (e.target.tagName === 'A') {
        mobileMenu.classList.remove('open');
        navToggle.setAttribute('aria-expanded', 'false');
      }
    });
  }

  /* ---------------- reveal on scroll ---------------- */

  var revealables = [].slice.call(document.querySelectorAll('[data-reveal]'));

  if (reduceMotion || !('IntersectionObserver' in window)) {
    revealables.forEach(function (el) { el.classList.add('is-in'); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -60px 0px' });
    revealables.forEach(function (el) { io.observe(el); });
  }

  /* ---------------- stat counters ---------------- */

  var counters = [].slice.call(document.querySelectorAll('[data-count]'));

  function runCounter(el) {
    var target = parseFloat(el.getAttribute('data-count')) || 0;
    var prefix = el.getAttribute('data-prefix') || '';
    var suffix = el.getAttribute('data-suffix') || '';
    if (reduceMotion) { el.textContent = prefix + target + suffix; return; }
    el.textContent = prefix + '0' + suffix;
    var start = performance.now();
    var dur = 1100;
    function tick(now) {
      var p = Math.min((now - start) / dur, 1);
      var eased = 1 - Math.pow(1 - p, 3);
      var val = target * eased;
      el.textContent = prefix + (target % 1 === 0 ? Math.round(val) : val.toFixed(1)) + suffix;
      if (p < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  if (counters.length) {
    if (!('IntersectionObserver' in window)) {
      counters.forEach(runCounter);
    } else {
      var cio = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) { runCounter(entry.target); cio.unobserve(entry.target); }
        });
      }, { threshold: 0.6 });
      counters.forEach(function (el) { cio.observe(el); });
    }
  }

  /* ---------------- analyzer ---------------- */

  var form = document.getElementById('claimForm');
  var analyzeBtn = document.getElementById('analyzeBtn');
  var textarea = document.getElementById('claimText');
  var emptyState = document.getElementById('emptyState');
  var loadingState = document.getElementById('loadingState');
  var resultCard = document.getElementById('resultCard');
  var errorCard = document.getElementById('errorCard');
  var errorMsg = document.getElementById('errorMsg');
  var loadSteps = [].slice.call(document.querySelectorAll('.load-step'));

  var SAMPLES = {
    priorAuth: {
      text: 'Services denied. No prior authorization or referral on file for the procedure performed on 11/12/2026. Pre-authorization was required for this service under your plan. Denial code CO-197.',
      fields: { patientName: 'Alex Rivera', insurer: 'UnitedHealthcare', claimNumber: 'UHC-2026-88412', serviceDate: 'November 12, 2026', amount: '$2,840.00', denialCode: 'CO-197' }
    },
    outOfNetwork: {
      text: 'The rendering provider is out-of-network and non-participating with your plan. Anesthesia services were provided at an in-network facility. You are responsible for the balance bill of $1,240.00.',
      fields: { patientName: 'Priya Nair', insurer: 'Aetna Choice POS', claimNumber: 'AET-77120-04', serviceDate: 'October 2, 2026', amount: '$1,240.00', denialCode: '' }
    },
    duplicate: {
      text: 'Duplicate claim. This service has already been paid under a previously adjudicated claim for the same date of service. Possible unbundling of CPT codes 99214 and 99213. Denial code CO-97.',
      fields: { patientName: 'Marcus Bell', insurer: 'BlueCross BlueShield', claimNumber: 'BCB-5518-22', serviceDate: 'September 18, 2026', amount: '$486.50', denialCode: 'CO-97' }
    },
    necessity: {
      text: 'The requested service is not medically necessary based on our clinical guidelines and is considered experimental or investigational for your condition. Denial code CO-50.',
      fields: { patientName: 'Dana Whitfield', insurer: 'Cigna Health', claimNumber: 'CIG-2026-3307', serviceDate: 'August 30, 2026', amount: '$7,900.00', denialCode: 'CO-50' }
    },
    admin: {
      text: 'Claim rejected. The diagnosis code does not match the service billed, and the claim was received after the timely filing limit. Please resubmit with corrected information. Denial code CO-16.',
      fields: { patientName: 'Samir Patel', insurer: 'Humana', claimNumber: 'HUM-662-19', serviceDate: 'July 14, 2026', amount: '$312.00', denialCode: 'CO-16' }
    }
  };

  function fillSample(key) {
    var sample = SAMPLES[key] || SAMPLES.priorAuth;
    Object.keys(sample.fields).forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.value = sample.fields[id];
    });
    if (textarea) textarea.value = sample.text;
  }

  function setState(state) {
    if (emptyState) emptyState.hidden = state !== 'empty';
    if (loadingState) loadingState.hidden = state !== 'loading';
    if (resultCard) resultCard.hidden = state !== 'result';
    if (errorCard) errorCard.hidden = state !== 'error';
  }

  var stepTimer = null;
  function startSteps() {
    loadSteps.forEach(function (s) { s.classList.remove('active', 'done'); });
    var i = 0;
    loadSteps[0] && loadSteps[0].classList.add('active');
    stepTimer = window.setInterval(function () {
      if (i < loadSteps.length - 1) {
        loadSteps[i].classList.remove('active');
        loadSteps[i].classList.add('done');
        i += 1;
        loadSteps[i].classList.add('active');
      }
    }, 320);
  }
  function stopSteps() {
    if (stepTimer) window.clearInterval(stepTimer);
    stepTimer = null;
    loadSteps.forEach(function (s) { s.classList.remove('active'); s.classList.add('done'); });
  }

  function setMeter(el, pct) {
    if (!el) return;
    el.style.width = '0%';
    window.setTimeout(function () { el.style.width = pct + '%'; }, 80);
  }

  function render(data) {
    document.getElementById('resCategory').textContent = data.category;
    document.getElementById('resBadge').textContent = data.categoryShort || 'Denial';
    document.getElementById('resOverturn').textContent = data.overturnRate;
    document.getElementById('resCitation').textContent = data.legalCitation;
    document.getElementById('resPlain').textContent = data.plainEnglish;

    var mid = ((data.overturnLow || 50) + (data.overturnHigh || 50)) / 2;
    setMeter(document.getElementById('resMeterFill'), Math.min(mid, 100));

    var issues = document.getElementById('resIssues');
    issues.innerHTML = '';
    (data.issues || []).forEach(function (item) {
      var li = document.createElement('li');
      li.textContent = item;
      issues.appendChild(li);
    });

    var checklist = document.getElementById('resChecklist');
    checklist.innerHTML = '';
    (data.checklist || []).forEach(function (item) {
      var li = document.createElement('li');
      li.textContent = item;
      checklist.appendChild(li);
    });

    var docs = document.getElementById('resDocs');
    docs.innerHTML = '';
    (data.documents || []).forEach(function (item) {
      var li = document.createElement('li');
      li.textContent = item;
      docs.appendChild(li);
    });

    document.getElementById('resLetter').textContent = data.appealLetter || '';
    setState('result');
    resultCard.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  }

  function analyze() {
    var text = (textarea && textarea.value || '').trim();
    if (!text) {
      if (textarea) {
        textarea.focus();
        textarea.style.borderColor = '#D08A76';
        window.setTimeout(function () { textarea.style.borderColor = ''; }, 1400);
      }
      return;
    }

    var payload = {
      text: text,
      patientName: (document.getElementById('patientName').value || '').trim(),
      insurer: (document.getElementById('insurer').value || '').trim(),
      claimNumber: (document.getElementById('claimNumber').value || '').trim(),
      serviceDate: (document.getElementById('serviceDate').value || '').trim(),
      amount: (document.getElementById('amount').value || '').trim(),
      denialCode: (document.getElementById('denialCode').value || '').trim()
    };

    if (analyzeBtn) {
      analyzeBtn.classList.add('is-loading');
      analyzeBtn.querySelector('.btn-label').textContent = 'Analyzing';
    }
    setState('loading');
    startSteps();

    var started = Date.now();
    var controller = ('AbortController' in window) ? new AbortController() : null;
    var timeout = window.setTimeout(function () { if (controller) controller.abort(); }, 14000);

    fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller ? controller.signal : undefined
    })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (data) {
        var wait = Math.max(0, 1150 - (Date.now() - started));
        window.setTimeout(function () {
          window.clearTimeout(timeout);
          stopSteps();
          if (analyzeBtn) {
            analyzeBtn.classList.remove('is-loading');
            analyzeBtn.querySelector('.btn-label').textContent = 'Analyze & draft appeal';
          }
          render(data);
        }, wait);
      })
      .catch(function (err) {
        window.clearTimeout(timeout);
        stopSteps();
        if (analyzeBtn) {
          analyzeBtn.classList.remove('is-loading');
          analyzeBtn.querySelector('.btn-label').textContent = 'Analyze & draft appeal';
        }
        if (errorMsg) {
          errorMsg.textContent = err && err.name === 'AbortError'
            ? 'The analysis took too long. Try again, or shorten the text you pasted.'
            : 'The analysis service did not respond. Check your connection and try again.';
        }
        setState('error');
      });
  }

  if (form) {
    form.addEventListener('submit', function (e) { e.preventDefault(); analyze(); });
  }
  var retryBtn = document.getElementById('retryBtn');
  if (retryBtn) retryBtn.addEventListener('click', analyze);

  var sampleBtn = document.getElementById('sampleBtn');
  if (sampleBtn) sampleBtn.addEventListener('click', function () {
    fillSample('priorAuth');
    if (textarea) { textarea.focus(); }
  });

  var clearBtn = document.getElementById('clearBtn');
  if (clearBtn) clearBtn.addEventListener('click', function () {
    ['patientName', 'insurer', 'claimNumber', 'serviceDate', 'amount', 'denialCode'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.value = '';
    });
    if (textarea) textarea.value = '';
    setState('empty');
    if (textarea) textarea.focus();
  });

  // denial-type cards load a matching example
  [].slice.call(document.querySelectorAll('.denial-card')).forEach(function (card) {
    card.addEventListener('click', function () {
      fillSample(card.getAttribute('data-sample'));
      var analyzer = document.getElementById('analyzer');
      if (analyzer) analyzer.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
      if (textarea) window.setTimeout(function () { textarea.focus({ preventScroll: true }); }, 520);
    });
  });

  /* letter actions */

  var letterEl = document.getElementById('resLetter');

  function letterText() {
    return (letterEl && letterEl.textContent) || '';
  }

  var copyBtn = document.getElementById('copyBtn');
  if (copyBtn) copyBtn.addEventListener('click', function () {
    var text = letterText();
    var done = function () {
      copyBtn.classList.add('copied');
      var label = copyBtn.childNodes[copyBtn.childNodes.length - 1];
      var original = label.textContent;
      label.textContent = ' Copied';
      window.setTimeout(function () {
        copyBtn.classList.remove('copied');
        label.textContent = original;
      }, 1900);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, fallback);
    } else { fallback(); }
    function fallback() {
      var ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); done(); } catch (e) { /* ignore */ }
      document.body.removeChild(ta);
    }
  });

  var downloadBtn = document.getElementById('downloadBtn');
  if (downloadBtn) downloadBtn.addEventListener('click', function () {
    var blob = new Blob([letterText()], { type: 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'claimshield-appeal-letter.txt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
  });

  var printBtn = document.getElementById('printBtn');
  if (printBtn) printBtn.addEventListener('click', function () { window.print(); });

  /* ---------------- faq accordion ---------------- */

  var faqItems = [].slice.call(document.querySelectorAll('.faq-item'));
  faqItems.forEach(function (item) {
    item.addEventListener('toggle', function () {
      if (item.open) {
        faqItems.forEach(function (other) { if (other !== item) other.open = false; });
      }
    });
  });

  /* ---------------- chat fab ---------------- */

  var fab = document.getElementById('chatFab');
  if (fab) fab.addEventListener('click', function () {
    var section = document.getElementById('assistant');
    if (section) section.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
    window.setTimeout(function () {
      var input = document.getElementById('chatInput');
      if (input) input.focus({ preventScroll: true });
    }, 600);
  });

  /* expose for the assistant script */
  window.ClaimShield = {
    fillSample: fillSample,
    samples: SAMPLES,
    reduceMotion: reduceMotion
  };
})();
