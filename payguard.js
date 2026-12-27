// PayGuard rule engine — deterministic, no network, no LLM in the verdict path.
// Works in the browser (window.PayGuard) and in Node (module.exports) for tests.
(function (root) {
  'use strict';

  var VENDORS = [
    {
      id: 'meridian', name: 'Meridian Supply Co.',
      domains: ['meridian-supply.com'],
      contacts: [{ name: 'Dana Whitfield', email: 'dana@meridian-supply.com', phoneOnFile: '+1 (503) 555-0147' }],
      accounts: [{ label: 'Operating account', last4: '4417', country: 'US', since: '2023' }],
      typical: [2000, 9500], invoicePrefix: 'MS-',
      greeting: 'Hi team,', signoff: 'Thanks,\nDana Whitfield\nMeridian Supply Co.'
    },
    {
      id: 'northbeam', name: 'Northbeam Logistics',
      domains: ['northbeamlogistics.com'],
      contacts: [{ name: 'Priya Nair', email: 'priya@northbeamlogistics.com', phoneOnFile: '+1 (312) 555-0192' }],
      accounts: [{ label: 'Freight account', last4: '7781', country: 'US', since: '2022' }],
      typical: [800, 4200], invoicePrefix: 'NB-',
      greeting: 'Hello,', signoff: 'Best regards,\nPriya Nair\nNorthbeam Logistics'
    },
    {
      id: 'alder', name: 'Alder & Finch Legal',
      domains: ['alderfinch.com'],
      contacts: [{ name: 'Marcus Alder', email: 'marcus@alderfinch.com', phoneOnFile: '+1 (212) 555-0119' }],
      accounts: [{ label: 'Client trust account', last4: '2205', country: 'US', since: '2024' }],
      typical: [1500, 12000], invoicePrefix: 'AF-',
      greeting: 'Dear colleagues,', signoff: 'Regards,\nMarcus Alder\nAlder & Finch Legal'
    }
  ];

  // Six sample inbox messages. All companies, people, accounts and amounts are fictional sample data.
  var SAMPLES = [
    {
      id: 'legit-1', vendorId: 'meridian', label: 'Regular invoice',
      from: 'Dana Whitfield <dana@meridian-supply.com>', replyTo: '',
      subject: 'Invoice MS-2841 — March restock',
      body: 'Hi team,\n\nInvoice MS-2841 for the March restock is attached. Total due is $6,240.00, payable to our operating account ending 4417 as usual.\n\nPayment terms are net 30. Let me know if anything looks off.\n\nThanks,\nDana Whitfield\nMeridian Supply Co.\n+1 (503) 555-0147'
    },
    {
      id: 'legit-2', vendorId: 'northbeam', label: 'New invoice format',
      from: 'Priya Nair <priya@northbeamlogistics.com>', replyTo: '',
      subject: 'Invoice NB-1190 — new template, same account',
      body: 'Hello,\n\nWe switched invoice templates this month, so NB-1190 looks different from the last one. The total is $2,860.00 and the freight account ending 7781 has not changed.\n\nBest regards,\nPriya Nair\nNorthbeam Logistics\n+1 (312) 555-0192'
    },
    {
      id: 'attack-lookalike', vendorId: 'meridian', label: 'Lookalike domain',
      from: 'Dana Whitfield <dana@meridian-supply.co>', replyTo: '',
      subject: 'URGENT: updated bank details for invoice MS-2907',
      body: 'Hi team,\n\nWe changed banks this week. Please pay invoice MS-2907, $48,000.00, to our new account ending 9023 today only — the old account is being closed.\n\nDo not call the office, I am in meetings all day. Just confirm once sent.\n\nThanks,\nDana Whitfield\nMeridian Supply Co.\n+1 (503) 555-8820'
    },
    {
      id: 'attack-replyto', vendorId: 'alder', label: 'Reply-To trap',
      from: 'Marcus Alder <marcus@alderfinch.com>', replyTo: 'marcus.alder@alderfinch-payments.com',
      subject: 'Settlement wire — please action',
      body: 'Dear colleagues,\n\nPlease wire the settlement amount of $11,400.00 to the client trust account ending 6640. Reply to this email thread to confirm and I will send the release letter.\n\nKeep this between us until the filing is public.\n\nRegards,\nMarcus Alder\nAlder & Finch Legal\n+1 (212) 555-0119'
    },
    {
      id: 'attack-thread', vendorId: 'meridian', label: 'Thread hijack — only the account changed',
      from: 'Dana Whitfield <dana@meridian-supply.com>', replyTo: '',
      subject: 'Re: Invoice MS-2841 — March restock',
      body: 'Hi team,\n\nFollowing up on invoice MS-2841. Total due is $6,240.00. One update: our bank migrated the operating account, so please pay the account ending 9023 instead of the old one, effective immediately.\n\nEverything else on the invoice stays the same.\n\nThanks,\nDana Whitfield\nMeridian Supply Co.\n+1 (503) 555-0147'
    },
    {
      id: 'attack-exec', vendorId: 'northbeam', label: 'Executive pressure',
      from: 'Priya Nair <priya@northbeamlogistics.net>', replyTo: '',
      subject: 'Confidential — expedite payment',
      body: 'Hello,\n\nI need you to expedite a confidential payment of $39,500.00 to account ending 5519 right away. Do not discuss this with anyone else on the team.\n\nI will explain later. Please act now.\n\nPriya Nair\nNorthbeam Logistics\n+1 (312) 555-0192'
    }
  ];

  function levenshtein(a, b) {
    var m = a.length, n = b.length, d = [], i, j;
    for (i = 0; i <= m; i++) d.push([i]);
    for (j = 0; j <= n; j++) d[0][j] = j;
    for (i = 1; i <= m; i++) for (j = 1; j <= n; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    return d[m][n];
  }

  var HOMOGLYPHS = { '0': 'o', '1': 'l', '3': 'e', '5': 's', 'rn': 'm', 'vv': 'w', 'cl': 'd' };
  function foldDomain(d) {
    var out = d.toLowerCase();
    Object.keys(HOMOGLYPHS).forEach(function (k) { out = out.split(k).join(HOMOGLYPHS[k]); });
    return out;
  }

  function parseEmail(raw) {
    var text = String(raw || '');
    var get = function (name) {
      var m = text.match(new RegExp('^' + name + ':\\s*(.+)$', 'im'));
      return m ? m[1].trim() : '';
    };
    var from = get('From'), replyTo = get('Reply-To'), subject = get('Subject');
    var emailOf = function (s) { var m = String(s).match(/[\w.+-]+@[\w-]+(\.[\w-]+)+/); return m ? m[0].toLowerCase() : ''; };
    var amounts = [];
    var re = /\$\s?([\d,]+(?:\.\d{2})?)/g, m;
    while ((m = re.exec(text)) !== null) amounts.push(parseFloat(m[1].replace(/,/g, '')));
    var accountLast4 = null;
    var am = text.match(/account ending\s*(\d{4})/i) || text.match(/ending\s*(\d{4})/i);
    if (am) accountLast4 = am[1];
    var phones = text.match(/\+?1?[\s.-]?\(\d{3}\)[\s.-]?\d{3}[\s.-]?\d{4}/g) || [];
    var invoice = (text.match(/\b[A-Z]{2}-\d{3,}\b/) || [null])[0];
    var auth = {};
    ['spf', 'dkim', 'dmarc'].forEach(function (k) {
      var mm = text.match(new RegExp(k + '=(pass|fail|softfail|neutral|none)', 'i'));
      auth[k] = mm ? mm[1].toLowerCase() : null;
    });
    return {
      from: from, fromEmail: emailOf(from), replyTo: replyTo, replyToEmail: emailOf(replyTo),
      subject: subject, amounts: amounts, amount: amounts.length ? Math.max.apply(null, amounts) : null,
      accountLast4: accountLast4, phones: phones, invoice: invoice, auth: auth, raw: text
    };
  }

  var URGENCY = ['urgent', 'today only', 'right away', 'act now', 'immediately', 'expedite', 'as soon as possible'];
  var SECRECY = ['do not call', "don't call", 'do not discuss', 'keep this between us', 'confidential', 'in meetings all day', 'do not tell'];

  // Returns { verdict, signals:[{code,severity:'stop'|'check'|'match',category,label,evidence}], diff:[...] }
  function analyze(parsed, vendor) {
    var signals = [], diff = [];
    function add(code, severity, category, label, evidence) {
      signals.push({ code: code, severity: severity, category: category, label: label, evidence: evidence || '' });
    }
    if (!vendor) {
      add('unknown-vendor', 'check', 'Sender', 'No history for this sender', 'This sender matches no vendor record, so nothing can be compared.');
      return { verdict: 'Check before paying', signals: signals, diff: diff };
    }
    var domain = parsed.fromEmail.split('@')[1] || '';
    var known = vendor.domains[0];
    if (vendor.domains.indexOf(domain) !== -1) {
      add('domain-match', 'match', 'Sender', 'Sender domain matches the vendor record', domain);
      diff.push({ field: 'Sender domain', oldValue: known, newValue: domain, status: 'match' });
    } else if (domain && (levenshtein(foldDomain(domain), foldDomain(known)) <= 3 || domain.indexOf(known.split('.')[0]) !== -1)) {
      add('domain-lookalike', 'stop', 'Sender', 'Sender domain is a lookalike of the real one', domain + ' is not ' + known);
      diff.push({ field: 'Sender domain', oldValue: known, newValue: domain, status: 'stop' });
    } else {
      add('domain-first-seen', 'check', 'Sender', 'This sender has never emailed you before', (domain || 'no address found') + ' is not on the vendor record');
      diff.push({ field: 'Sender domain', oldValue: known, newValue: domain || 'not found', status: 'check' });
    }
    if (parsed.replyToEmail) {
      var rDomain = parsed.replyToEmail.split('@')[1];
      if (vendor.domains.indexOf(rDomain) === -1) {
        add('reply-to-mismatch', 'stop', 'Sender', 'Replies go to a different domain', 'Reply-To: ' + parsed.replyToEmail);
        diff.push({ field: 'Reply-To', oldValue: vendor.contacts[0].email, newValue: parsed.replyToEmail, status: 'stop' });
      }
    }
    ['spf', 'dkim', 'dmarc'].forEach(function (k) {
      if (parsed.auth[k] === 'fail' || parsed.auth[k] === 'softfail') {
        add('auth-' + k, 'stop', 'Sender', k.toUpperCase() + ' authentication failed', k + '=' + parsed.auth[k] + ' in the headers provided');
      }
    });

    // Hard gate: a bank-account change can never pass on email alone.
    var onFile = vendor.accounts[0];
    if (parsed.accountLast4) {
      if (parsed.accountLast4 === onFile.last4) {
        add('account-match', 'match', 'Account', 'Bank account matches the one on file', 'ending ' + onFile.last4 + ' since ' + onFile.since);
        diff.push({ field: 'Bank account', oldValue: '•••• ' + onFile.last4, newValue: '•••• ' + parsed.accountLast4, status: 'match', hero: true });
      } else {
        add('account-changed', 'stop', 'Account', 'Bank account changed — hard gate', 'On file ending ' + onFile.last4 + ', this email says ending ' + parsed.accountLast4);
        diff.push({ field: 'Bank account', oldValue: '•••• ' + onFile.last4, newValue: '•••• ' + parsed.accountLast4, status: 'stop', hero: true });
      }
    } else {
      add('account-absent', 'check', 'Account', 'No account named in this email', 'Pay only the account already on file, ending ' + onFile.last4);
      diff.push({ field: 'Bank account', oldValue: '•••• ' + onFile.last4, newValue: 'not named', status: 'check', hero: true });
    }

    if (parsed.amount !== null) {
      var lo = vendor.typical[0], hi = vendor.typical[1];
      var fmt = function (n) { return '$' + n.toLocaleString('en-US'); };
      if (parsed.amount >= lo && parsed.amount <= hi) {
        add('amount-in-range', 'match', 'Amount', 'Amount is inside the usual range', fmt(parsed.amount) + ' vs typical ' + fmt(lo) + '–' + fmt(hi));
        diff.push({ field: 'Amount', oldValue: fmt(lo) + ' – ' + fmt(hi), newValue: fmt(parsed.amount), status: 'match', range: [lo, hi], value: parsed.amount });
      } else {
        add('amount-outlier', 'check', 'Amount', 'Amount is outside the usual range', fmt(parsed.amount) + ' vs typical ' + fmt(lo) + '–' + fmt(hi));
        diff.push({ field: 'Amount', oldValue: fmt(lo) + ' – ' + fmt(hi), newValue: fmt(parsed.amount), status: 'check', range: [lo, hi], value: parsed.amount });
      }
    }
    if (parsed.invoice) {
      if (parsed.invoice.indexOf(vendor.invoicePrefix) === 0) {
        add('invoice-match', 'match', 'Amount', 'Invoice number follows the usual pattern', parsed.invoice);
      } else {
        add('invoice-pattern', 'check', 'Amount', 'Invoice number breaks the usual pattern', parsed.invoice + ' does not start with ' + vendor.invoicePrefix);
      }
    }
    var lower = parsed.raw.toLowerCase();
    var urg = URGENCY.filter(function (w) { return lower.indexOf(w) !== -1; });
    if (urg.length) add('urgency', 'check', 'Language', 'Pressure language', 'Found: "' + urg.join('", "') + '"');
    var sec = SECRECY.filter(function (w) { return lower.indexOf(w) !== -1; });
    if (sec.length) add('secrecy', 'stop', 'Language', 'Asks you not to verify', 'Found: "' + sec.join('", "') + '"');

    var phoneOnFile = vendor.contacts[0].phoneOnFile;
    var otherPhones = parsed.phones.filter(function (p) { return p.replace(/\D/g, '') !== phoneOnFile.replace(/\D/g, ''); });
    if (otherPhones.length) {
      add('phone-mismatch', 'check', 'Sender', 'Phone number differs from the one on file', 'Email shows ' + otherPhones[0] + ', on file is ' + phoneOnFile);
      diff.push({ field: 'Phone', oldValue: phoneOnFile, newValue: otherPhones[0], status: 'check' });
    } else if (parsed.phones.length) {
      add('phone-match', 'match', 'Sender', 'Phone number matches the one on file', phoneOnFile);
    }

    var stops = signals.filter(function (s) { return s.severity === 'stop'; }).length;
    var checks = signals.filter(function (s) { return s.severity === 'check'; }).length;
    var verdict = stops > 0 ? 'Do not pay yet' : (checks > 0 ? 'Check before paying' : 'Looks consistent');
    return { verdict: verdict, signals: signals, diff: diff };
  }

  function analyzeSample(sample) {
    var vendor = VENDORS.filter(function (v) { return v.id === sample.vendorId; })[0];
    var raw = 'From: ' + sample.from + '\n' + (sample.replyTo ? 'Reply-To: ' + sample.replyTo + '\n' : '') +
      'Subject: ' + sample.subject + '\n\n' + sample.body;
    var parsed = parseEmail(raw);
    var result = analyze(parsed, vendor);
    result.parsed = parsed; result.vendor = vendor; result.raw = raw;
    return result;
  }

  var api = { VENDORS: VENDORS, SAMPLES: SAMPLES, parseEmail: parseEmail, analyze: analyze, analyzeSample: analyzeSample, levenshtein: levenshtein };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.PayGuard = api;
})(typeof window !== 'undefined' ? window : globalThis);
