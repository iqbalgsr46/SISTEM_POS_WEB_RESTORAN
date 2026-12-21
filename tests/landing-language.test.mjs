import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LANDING_COPY, getLandingCopy } from '../src/lib/landing-language.mjs';

test('landing copy has complete ID and EN parity and full MIE ELON MUSK wordmark', () => {
  const idCopy = getLandingCopy('id');
  const enCopy = getLandingCopy('en');

  assert.equal(idCopy.footer.wordmark, 'MIE ELON MUSK');
  assert.equal(enCopy.footer.wordmark, 'MIE ELON MUSK');
  assert.deepEqual(Object.keys(idCopy), Object.keys(enCopy));

  for (const section of Object.keys(LANDING_COPY.id)) {
    const idVal = idCopy[section];
    const enVal = enCopy[section];
    if (Array.isArray(idVal)) {
      assert.equal(enVal.length, idVal.length);
    } else {
      assert.deepEqual(Object.keys(idVal), Object.keys(enVal));
    }
  }

  // Indonesian landing should not retain English hero/marquee/CTA copy
  assert.doesNotMatch(idCopy.hero.line1, /CRISPY/i);
  assert.doesNotMatch(idCopy.featured.ctaLabel, /GRAB A BITE/i);
  assert.doesNotMatch(idCopy.marqueeTop[0], /BITE INTO HAPPINESS/i);
  assert.doesNotMatch(idCopy.combo.headline, /INDULGENCE/i);
  assert.doesNotMatch(idCopy.stories.line1, /EVERY NOODLE/i);

  // SiteHeader exposes ID / EN switcher synced with shared ordering language helper
  const header = readFileSync(new URL('../src/components/layout/site-header.jsx', import.meta.url), 'utf8');
  assert.match(header, /useOrderingLanguage/);
  assert.match(header, /aria-pressed=\{active\}/);
});
