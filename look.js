// node look.js    (needs Playwright, which is not part of the tool)
// Opens the finished program in a real browser, does one exercise of each kind with mouse and keyboard and saves pictures in shots/.
// Fails on an error in the program, a refused connection, a wrong score or a page that is wider than the screen.
const { chromium } = require('playwright');
const { execFileSync } = require('node:child_process');
const TOOL = require('./tool.js');
(async () => {
  execFileSync(process.execPath, [`${__dirname}/build.js`]);
  const browser = await chromium.launch(), problems = [];
  // The four screens run side by side, each in its own window.
  await Promise.all([['nl-NL', 'light', 1280, 800], ['en-GB', 'dark', 1280, 800], ['nl-NL', 'dark', 390, 844], ['en-GB', 'light', 390, 844]].map(async ([locale, colorScheme, width, height]) => {
    const name = `${locale.slice(0, 2)}-${colorScheme}-${width}`;
    const context = await browser.newContext({ locale, colorScheme, viewport: { width, height }, deviceScaleFactor: 2 });
    await context.route(/^https?:/, (r) => r.abort()); // no real requests during a test
    const page = await context.newPage();
    page.on('pageerror', (e) => problems.push(`${name}: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED/.test(m.text())) problems.push(`${name}: ${m.text()}`); });
    await page.goto(`file://${__dirname}/dist/${TOOL.file}`);
    const shot = async (part) => {
      const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      if (over > 0) problems.push(`${name} ${part}: ${over} px too wide`);
      if (/undefined|false|null|NaN/.test(await page.locator('body').innerText())) problems.push(`${name} ${part}: a missing text on the page`);
      await page.waitForTimeout(120);
      await page.screenshot({ path: `${__dirname}/shots/${name}-${part}.png`, fullPage: width < 900 });
    };
    const check = (ok, what) => { if (!ok) problems.push(`${name}: ${what}`); };
    const load = async (code) => { await page.fill('#code', code); await page.press('#code', 'Enter'); await page.waitForFunction((c) => ex.code === c, code); };
    const see = (v) => page.evaluate((k) => t('view_' + k), v).then((text) => page.locator('#views').getByRole('button', { name: text, exact: true }).click());
    const pick = (key) => page.evaluate((k) => t(k), key).then((text) => page.locator('#task').getByRole('button', { name: text, exact: true }).last().click());
    // Indentation: read it in side light, lay the right note over it, choose it.
    await load('P1-0001');
    await see('side'); await page.locator('#side').fill('60'); await shot('side');
    const p = await page.evaluate(() => ({ answer: ex.answer, truth: ex.truth }));
    await page.fill('#text_indent', p.answer); await page.press('#text_indent', 'Enter');
    await see('esda'); await page.locator('.note button').nth(0).click(); await shot('esda');
    await (p.truth < 0 ? pick('noNote') : page.locator('.note').nth(p.truth).locator('button').last().click());
    check(await page.locator('#task p.good').count() === 2, 'indentation: not everything was correct');
    // Alterations: one of every kind, all answered correctly.
    for (const kind of ['addition', 'overwriting', 'abrasion', 'chemical', 'obliteration']) {
      const code = await page.evaluate((k) => { for (let i = 0; ; i++) { const e = Exercise.build(`W2-${String(i).padStart(4, '0')}`); if (e.kind === k && e.readable) return e.code; } }, kind);
      await load(code);
      const w = await page.evaluate(() => ({ field: ex.field, kind: ex.kind, original: ex.original }));
      await shot(`${kind}-white`);
      for (const v of { addition: ['luminescence'], overwriting: ['luminescence'], abrasion: ['side', 'through', 'luminescence'], chemical: ['uv', 'luminescence'], obliteration: ['infrared'] }[kind]) { await see(v); if (v === 'infrared') await page.locator('#nm').fill('770'); await page.waitForTimeout(250); await shot(`${kind}-${v}`); }
      await pick(`form_${w.field}`); await pick(`k_${w.kind}`); await page.fill('#text_original', w.original); await page.press('#text_original', 'Enter');
      check(await page.locator('#task p.good').count() === 3, `${kind}: not everything was correct`);
    }
    await shot('altered-done');
    // Inks, with a wrong answer.
    await load(await page.evaluate(() => { for (let i = 0; ; i++) { const e = Exercise.build(`I1-${String(i).padStart(4, '0')}`); if (e.how === 'infrared') return e.code; } }));
    await see('infrared'); await page.locator('#nm').fill('780'); await page.waitForTimeout(250);
    await shot('ink');
    await page.locator('#task .act').click(); await pick('c_later');
    check(await page.locator('#task p.bad').count() === 2 && await page.locator('#task p.good').count() === 0, 'ink: wrong score');
    await shot('ink-done');
    await page.focus('#field');
    for (const k of ['+', '+', 'ArrowDown']) await page.keyboard.press(k);
    await page.waitForTimeout(400);
    check(await page.evaluate(() => look.zoom > 1.5 && look.y > 350), 'keyboard: the sheet did not move');
    await shot('zoom');
    await page.click('#help');
    const link = await page.evaluate(() => [...document.querySelectorAll('a')].map((x) => x.href).find((h) => h.includes('#voortgang=')));
    const sent = link && JSON.parse(Buffer.from(link.split('=')[1], 'base64url'));
    check(sent && sent.p.length === 7 && sent.p.every(([, , r, n]) => r <= n) && sent.p.reduce((s, x) => s + x[3], 0) === 19, `progress link: ${JSON.stringify(sent)}`);
    await shot('help');
    await context.close();
  }));
  await browser.close();
  console.log(problems.length ? problems.join('\n') : 'No problems. Now look at the pictures in shots/.');
  process.exitCode = problems.length ? 1 : 0;
})();
