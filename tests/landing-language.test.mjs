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

  // Story gallery provides all 6 authentic Mie Elon Musk dishes and scrollable carousel controls
  assert.equal(idCopy.stories.items.length, 6);
  assert.equal(enCopy.stories.items.length, 6);
  for (let i = 1; i <= 6; i++) {
    assert.equal(idCopy.stories.items[i - 1].image, `/images/story-elon-${i}.jpg`);
  }

  // SiteHeader exposes ID / EN switcher synced with shared ordering language helper
  const header = readFileSync(new URL('../src/components/layout/site-header.jsx', import.meta.url), 'utf8');
  assert.match(header, /useOrderingLanguage/);
  assert.match(header, /aria-pressed=\{active\}/);

  // StoryCommunitySection implements horizontal left/right scrolling across 6 cards
  const stories = readFileSync(new URL('../src/features/home/components/story-community-section.jsx', import.meta.url), 'utf8');
  assert.match(stories, /overflow-x-auto/);
  assert.match(stories, /scrollByCard/);
  assert.match(stories, /aria-label=\{t\.prevLabel\}/);
  assert.match(stories, /aria-label=\{t\.nextLabel\}/);
});
