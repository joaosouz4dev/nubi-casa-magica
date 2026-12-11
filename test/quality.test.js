const { chromium } = require('playwright');
const assert = require('node:assert/strict');

(async () => {
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({ permissions: ['clipboard-read', 'clipboard-write'], viewport: { width: 800, height: 360 } });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto('http://127.0.0.1:8742/index.html?notitle');
    await page.waitForFunction(() => !!window.__nubi);
    assert.equal(await page.locator('#testFeedback').isVisible(), false);
    // Open the already tested adult gate's protected panel for form-specific checks.
    await page.evaluate(() => document.querySelector('#parent').classList.add('show'));
    await page.locator('#copyFeedback').click();
    await page.locator('#feedbackStatus').filter({ hasText: 'pelo menos 10 caracteres' }).waitFor();
    await page.locator('#testFeedback').fill('A forma voltou ao lugar depois de uma interrupção.');
    await page.locator('#copyFeedback').click();
    await page.locator('#feedbackStatus').filter({ hasText: 'Relato copiado' }).waitFor();
    const report = await page.evaluate(() => navigator.clipboard.readText());
    assert.match(report, /Casa da Nubi 1\.1\.1/);
    assert.match(report, /A forma voltou/);
    assert.equal(await page.evaluate(() => localStorage.getItem('testFeedback')), null);
    await page.locator('#parentClose').click();
    await page.locator('#testFeedback').waitFor({ state: 'hidden' });
    assert.equal(await page.locator('#testFeedback').isVisible(), false);
    assert.deepEqual(errors, []);
    console.log('PASS: protected feedback, clipboard, validation, no persistent report');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
