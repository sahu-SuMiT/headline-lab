// Builds one 1920x1080 frame per narration scene (HTML -> PNG with headless Chrome).
// Usage: node video/slides.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const img = (p) => pathToFileURL(resolve(p)).href;

const css = `
* { box-sizing: border-box; margin: 0; padding: 0; }
body { width: 1920px; height: 1080px; overflow: hidden; background: #0b1020; color: #e8ecf6;
  font-family: 'Segoe UI', system-ui, sans-serif; padding: 70px 110px; display: flex; flex-direction: column; }
.top { display: flex; justify-content: space-between; font-size: 24px; color: #8a93b2; letter-spacing: .04em; }
.top b { color: #a996ff; font-weight: 600; }
h1 { font-size: 64px; line-height: 1.12; font-weight: 700; margin: 34px 0 14px; letter-spacing: -.01em; }
h1 em { font-style: normal; color: #a996ff; }
.sub { font-size: 30px; color: #b4bcd6; line-height: 1.4; }
.main { flex: 1; display: flex; align-items: center; justify-content: center; gap: 56px; margin-top: 28px; min-height: 0; }
.shot { border-radius: 16px; box-shadow: 0 20px 60px rgba(0,0,0,.5); border: 1px solid #2a3150; max-height: 100%; }
.card { background: #141a30; border: 1px solid #2a3150; border-radius: 18px; padding: 30px 36px; }
.label { font-size: 22px; text-transform: uppercase; letter-spacing: .08em; color: #8a93b2; margin-bottom: 10px; }
.big { font-size: 76px; font-weight: 700; }
.pass { color: #4ade80; } .fail { color: #f87171; } .muted { color: #8a93b2; }
table { border-collapse: collapse; font-size: 30px; }
th, td { padding: 18px 28px; text-align: left; border-bottom: 1px solid #2a3150; }
th { font-size: 22px; text-transform: uppercase; letter-spacing: .06em; color: #8a93b2; font-weight: 600; }
tr.hi td { background: #1c2340; font-weight: 700; }
.pill { display: inline-block; padding: 6px 18px; border-radius: 999px; font-size: 24px; font-weight: 700; }
.pill.pass { background: rgba(74,222,128,.15); } .pill.fail { background: rgba(248,113,113,.15); }
pre { font-family: 'Cascadia Code', Consolas, monospace; font-size: 25px; line-height: 1.5; color: #c9d1e8;
  background: #0f1428; border: 1px solid #2a3150; border-radius: 18px; padding: 30px 36px; }
pre .k { color: #c792ea; } pre .s { color: #c3e88d; } pre .c { color: #6b7394; } pre .h { background: rgba(169,150,255,.22); color: #fff; border-radius: 6px; padding: 0 4px; }
ul.points { list-style: none; display: flex; flex-direction: column; gap: 22px; }
ul.points li { font-size: 32px; line-height: 1.35; padding-left: 40px; position: relative; }
ul.points li::before { content: ''; position: absolute; left: 0; top: 16px; width: 16px; height: 16px; border-radius: 50%; background: #a996ff; }
`;

const page = (n, section, body) => `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body>
<div class="top"><span><b>Headline Lab</b> · Flagsmith Experimentation</span><span>${section}</span></div>
${body}</body></html>`;

const slides = {
  '01-hook': page(1, 'Toggle Wars · Track 01', `
    <h1>Flagsmith said: <em>roll it out to everyone.</em><br>I said no.</h1>
    <p class="sub">A pricing-headline A/B test, a guardrail, and a decision rule written down before the data came in.</p>
    <div class="main"><img class="shot" src="${img('video/shots/banner.png')}" style="width:1500px"></div>`),

  '02-test': page(2, 'The test', `
    <h1>One change: <em>the headline</em></h1>
    <p class="sub">Primary metric: clicks on <b>Get started free</b> · 50/50 split by visitor id</p>
    <div class="main">
      <div><div class="label">Control</div><img class="shot" src="${img('video/shots/page-control-crop.png')}" style="width:800px"></div>
      <div><div class="label">Variant · reassurance</div><img class="shot" src="${img('video/shots/page-reassurance-crop.png')}" style="width:800px"></div>
    </div>`),

  '03-worry': page(3, 'The risk', `
    <h1>Would "free forever" <em>hurt the paid plan?</em></h1>
    <p class="sub">So the test has a guardrail, not just a goal.</p>
    <div class="main">
      <div style="position:relative">
        <img class="shot" src="${img('video/shots/page-reassurance-crop.png')}" style="width:1000px;display:block">
        <div style="position:absolute;left:${761 * 1000 / 1440 - 10}px;top:${622 * 1000 / 1440 - 10}px;width:${386 * 1000 / 1440 + 20}px;height:${42 * 1000 / 1440 + 20}px;border:5px solid #f87171;border-radius:12px"></div>
      </div>
      <div style="display:flex;flex-direction:column;gap:28px;width:560px">
        <div class="card"><div class="label">Primary · should rise</div><div style="font-size:34px;font-weight:700">free_plan_click</div></div>
        <div class="card" style="border-color:#f87171"><div class="label">Guardrail · must not fall</div><div style="font-size:34px;font-weight:700">team_plan_interest</div><div class="sub" style="font-size:26px;margin-top:6px">desktop visitors</div></div>
      </div>
    </div>`),

  '04-code': page(4, 'Where Flagsmith fits', `
    <h1>Flagsmith <em>runs the experiment</em></h1>
    <div class="main">
<pre style="width:1060px"><span class="c">// src/flags.js: on every page view</span>
<span class="k">const</span> flag = <span class="k">await</span> flagsmith.<span class="h">getExperimentFlag</span>(
  <span class="s">'pricing_headline'</span>, visitorId, { device }
);  <span class="c">// picks the variant + records exposure</span>

<span class="c">// on every button click</span>
flagsmith.<span class="h">trackEvent</span>(<span class="s">'free_plan_click'</span>,
  { identifier: visitorId, traits });

<span class="c">// Flagsmith unreachable? serve control</span>
defaultFlagHandler: () =&gt;
  <span class="k">new</span> DefaultFlag(<span class="s">'Start free'</span>, <span class="k">true</span>)</pre>
      <ul class="points" style="width:560px;justify-content:center">
        <li><b>One call</b> assigns the headline and logs the exposure</li>
        <li><b>Device</b> sent as a trait</li>
        <li><b>Clicks</b> go back as events</li>
        <li>Flagsmith <b>joins them per visitor</b> and does the stats</li>
      </ul>
    </div>`),

  '05-pilot': page(5, 'Step 1 · Pilot', `
    <h1>Pilot: 2,006 visitors = <em>a coin flip</em></h1>
    <p class="sub">11.5% vs 11.4% · 51% chance to be best. Far too small to see a few-point difference.</p>
    <div class="main"><img class="shot" src="${img('video/shots/pilot.png')}" style="height:100%"></div>`),

  '06-size': page(6, 'Step 2 · Sample size', `
    <h1>Sized in advance: <em>15,000 visitors</em></h1>
    <p class="sub">80% power, 95% confidence. The hardest question sets the size. Judged once, at the end.</p>
    <div class="main"><table>
      <tr><th>Question</th><th>Smallest effect</th><th>Total visitors</th></tr>
      <tr><td>Free click, all visitors</td><td>+3 pts on ~10%</td><td>~3,600</td></tr>
      <tr><td>Free click, mobile only</td><td>+3 pts</td><td>~6,000</td></tr>
      <tr class="hi"><td>Team interest, desktop only</td><td>−1.5 pts on ~5%</td><td>~14,200</td></tr>
    </table></div>`),

  '07-aa': page(7, 'Step 3 · A/A check', `
    <h1>A/A check: same headline, <em>both sides</em></h1>
    <div class="main">
      <img class="shot" src="${img('video/shots/aa.png')}" style="height:100%">
      <div style="display:flex;flex-direction:column;gap:26px;width:780px">
        <div class="card"><div class="label">Pipeline</div><div style="font-size:32px">Counts match our own log exactly: <b>1,988 vs 2,012</b></div></div>
        <div class="card" style="border-color:#f87171"><div class="label">Banner</div><div style="font-size:32px">"Winner confirmed" at <b class="fail">58%</b>, which is a coin flip</div></div>
        <div class="card" style="border-color:#a996ff"><div class="label">Pre-registered rule</div><div style="font-size:32px">Ship only if free clicks rise <b>AND</b> desktop Team interest doesn't fall (p &lt; 0.025)</div></div>
      </div>
    </div>`),

  '08-results': page(8, 'Results · 15,000 visitors', `
    <h1>Free clicks: <em>9.6% → 13.2%</em></h1>
    <div class="main" style="flex-direction:column;gap:40px">
      <div style="display:flex;gap:40px">
        <div class="card" style="width:420px"><div class="label">Lift vs control</div><div class="big pass">+38%</div></div>
        <div class="card" style="width:420px"><div class="label">Chance to be best</div><div class="big pass">&gt;99%</div></div>
        <div class="card" style="width:420px"><div class="label">Flagsmith says</div><div style="font-size:38px;font-weight:700;margin-top:14px">Roll it out</div></div>
      </div>
      <img class="shot" src="${img('video/shots/results-table.png')}" style="width:1100px">
    </div>`),

  '09-guardrail': page(9, 'The pre-registered rule', `
    <h1>The guardrail <em>failed</em></h1>
    <p class="sub">Flagsmith takes one metric per experiment, so the guardrail comes from the app's own event log.</p>
    <div class="main"><table style="font-size:34px">
      <tr><th>Test</th><th>Control</th><th>Reassurance</th><th>Difference</th><th>Verdict</th></tr>
      <tr><td>Free click · all</td><td>9.6%</td><td>13.2%</td><td class="pass">+3.6 pts</td><td><span class="pill pass">PASS</span></td></tr>
      <tr><td>Team interest · desktop</td><td>5.3%</td><td>3.0%</td><td class="fail">−2.3 pts</td><td><span class="pill fail">FAIL</span></td></tr>
    </table></div>
    <p class="sub muted" style="text-align:center;font-size:24px">Both p &lt; 0.001 · decisive threshold p &lt; 0.025 (Bonferroni over 2 tests)</p>`),

  '10-decision': page(10, 'Decision', `
    <h1>Decision: <em>roll out control</em></h1>
    <p class="sub">Ended in Flagsmith with "Roll out control". Everyone sees "Start free". No redeploy.</p>
    <div class="main"><img class="shot" src="${img('video/shots/completed.png')}" style="width:1150px"></div>`),

  '11-honesty': page(11, 'About the traffic', `
    <h1>Simulated traffic, <em>planted effect recovered</em></h1>
    <p class="sub">A behaviour simulator sends visitors through the real app. Flagsmith never sees the planted rates.</p>
    <div class="main"><table>
      <tr><th></th><th>Free click: planted</th><th>measured</th><th>Team interest: planted</th><th>measured</th></tr>
      <tr><td><b>Mobile</b> (60%)</td><td>8% → 12%</td><td class="pass">7.9% → 12.8%</td><td>1.5% → 1.5%</td><td class="pass">1.7% → 1.6%</td></tr>
      <tr><td><b>Desktop</b> (40%)</td><td>12% → 13%</td><td class="pass">12.1% → 13.7%</td><td>5% → 3.5%</td><td class="pass">5.3% → 3.0%</td></tr>
    </table></div>`),

  '12-next': page(12, 'Next', `
    <h1>Next test: <em>mobile only</em></h1>
    <p class="sub">A Flagsmith segment on the device trait. Mobile lift was +4.9 pts with no change in Team interest.</p>
    <div class="main" style="flex-direction:column;gap:30px">
      <div class="card" style="font-size:46px;font-weight:700;padding:36px 60px">github.com/sahu-SuMiT/headline-lab</div>
      <div class="muted" style="font-size:24px">Narration voice generated with ElevenLabs</div>
    </div>`),
};

mkdirSync('video/slides', { recursive: true });
mkdirSync('video/frames', { recursive: true });
for (const [id, html] of Object.entries(slides)) {
  const file = resolve(`video/slides/${id}.html`);
  writeFileSync(file, html);
  execFileSync(CHROME, [
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files',
    '--force-device-scale-factor=1', '--window-size=1920,1080',
    `--screenshot=${resolve(`video/frames/${id}.png`)}`, pathToFileURL(file).href,
  ], { stdio: 'ignore' });
  console.log(`${id}: rendered`);
}
