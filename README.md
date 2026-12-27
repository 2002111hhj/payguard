# PayGuard

**Verify the payment before you send it.**

PayGuard checks a payment-related email against what you already know about that
vendor — their real domain, the bank account on file, their usual invoice amounts,
their phone number — and shows, as one picture, whether anything changed.

The opinionated rule at the center: **a bank-account change can never pass on
email alone.** No score overrides it. If the account in the email differs from the
account on file, PayGuard stops the payment and forces a callback to the number
already on file — never the number in the email.

Built for ForgeHacks December 2026, AI + Cybersecurity track. Solo entry by AZU.

## Run it

No build step, no dependencies, no server required:

```
open index.html        # or serve the folder with any static file server
node test.js           # 14 rule-engine tests
```

Everything runs in the browser. Nothing is uploaded.

## How it works

1. **Pick a sample email or paste your own** (headers included if you have them).
2. **Provenance check** — sender domain vs. the vendor record (exact match,
   lookalike by edit distance and homoglyph folding, or first-seen), Reply-To
   domain mismatch, SPF/DKIM/DMARC results parsed from pasted headers.
3. **Change diff** — bank account, amount vs. the vendor's typical range,
   invoice-number pattern, phone number, urgency and secrecy language.
4. **Verdict with reasons** — `Looks consistent` / `Check before paying` /
   `Do not pay yet`. Every verdict lists the specific signals behind it.
5. **Callback checklist** — forced whenever payment is stopped: call the number
   on file (shown large, with the email's number struck through), have the vendor
   read the account digits aloud, second-person approval.
6. **Audit log** — every check, checklist step and decision is logged and
   exportable as JSON.

The demo inbox has six fictional messages: two legitimate (one with a benign
template change) and four attacks — lookalike domain, Reply-To trap, a thread
hijack where *only* the account changed, and executive pressure. The thread
hijack is the point: everything looks right except the account, and the hard
gate still stops it.

## Design choices

- **Deterministic rules decide.** There is no AI model in the verdict path, so
  the verdict is explainable signal by signal and cannot be talked out of the
  hard gate by a well-written email. An LLM layer for tone-drift comparison was
  scoped in the spec and deliberately cut before any safety feature.
- **Chart-first UI.** The gate diagram, the old→new diff and the risk
  distribution carry the verdict before any paragraph is read. Body type is
  16px minimum; account digits are 32px+.
- **Sample data is fictional** and labeled as such in the UI. No real company,
  person or account appears anywhere.

## Limitations (stated plainly)

- Paste/sample inbox only — no live mailbox or forwarding integration yet.
- Vendor history is seed data in this demo; a real deployment needs the vendor
  records maintained, or the comparisons have nothing to compare against.
- Header authentication is only checked when headers are pasted in; absent
  headers are never guessed at.
- PayGuard flags changes; it cannot prove an unchanged email is genuine.

## Files

- `index.html` — the whole UI
- `payguard.js` — rule engine (browser + Node, no dependencies)
- `test.js` — 14 tests: all six samples, the hard gate in isolation, lookalike
  and Reply-To detection, empty input, unknown vendor, failed SPF, amount outlier
