// Records a guided screen tour (real pages, visible moving cursor) scene by scene, each scene
// timed to its ElevenLabs narration clip, then joins everything into video/headline-lab-tour.mp4.
//
// Needs: video/.profile signed in to Flagsmith (node video/login.mjs), narration in video/audio,
// ffmpeg (winget Gyan.FFmpeg). Usage: node video/tour.mjs [sceneId ...]
import { chromium } from 'playwright-core';
import { spawn, execFileSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { tmpdir } from 'node:os';

const FF = join(process.env.LOCALAPPDATA || '', 'Microsoft/WinGet/Packages/Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe/ffmpeg-9.1-full_build/bin');
const FFMPEG = existsSync(join(FF, 'ffmpeg.exe')) ? join(FF, 'ffmpeg.exe') : 'ffmpeg';
const FFPROBE = existsSync(join(FF, 'ffprobe.exe')) ? join(FF, 'ffprobe.exe') : 'ffprobe';

const LEAD = 0.35;
const TAIL = 0.55;
const FPS = 30;
const VIEW = { width: 1280, height: 720 }; // rendered at 1.5x = 1920x1080, so text is readable

const FS = 'https://app.flagsmith.com/project/56850/environment/i9odwqjFvxP2JZJrbu7kDT/experiments';
const GH = 'https://github.com/sahu-SuMiT/headline-lab';
const APP = 'http://localhost:3005';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const dur = (f) => Number(execFileSync(FFPROBE, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString().trim());

// ---------- cursor + highlight helpers, injected into every page ----------
const INIT = () => {
  const install = () => {
    if (document.getElementById('__cur')) return;
    const c = document.createElement('div');
    c.id = '__cur';
    c.innerHTML = `<svg width="26" height="26" viewBox="0 0 24 24"><path d="M4 2l15 9.2-6.6 1.4 3.9 7.3-2.8 1.5-3.9-7.4L4 18.8z" fill="#fff" stroke="#111" stroke-width="1.4" stroke-linejoin="round"/></svg>`;
    Object.assign(c.style, { position: 'fixed', left: '0', top: '0', zIndex: 2147483647, pointerEvents: 'none', transform: `translate(${window.__cx ?? 640}px, ${window.__cy ?? 360}px)`, filter: 'drop-shadow(0 2px 3px rgba(0,0,0,.45))' });
    document.documentElement.appendChild(c);
    const st = document.createElement('style');
    st.textContent = `@keyframes __rip{from{transform:translate(-50%,-50%) scale(.2);opacity:.9}to{transform:translate(-50%,-50%) scale(1);opacity:0}}
      @keyframes __glow{0%,100%{box-shadow:0 0 0 4px rgba(124,92,255,.95),0 0 24px 6px rgba(124,92,255,.45)}50%{box-shadow:0 0 0 4px rgba(124,92,255,.95),0 0 34px 12px rgba(124,92,255,.25)}}`;
    document.documentElement.appendChild(st);
    // GitHub README tables: compact, so wide tables fit without a horizontal scrollbar.
    if (location.hostname === 'github.com') {
      const gh = document.createElement('style');
      gh.textContent = '.markdown-body table{font-size:12.5px}.markdown-body table th,.markdown-body table td{padding:5px 9px!important}';
      document.documentElement.appendChild(gh);
    }
  };
  document.addEventListener('mousemove', (e) => {
    window.__cx = e.clientX; window.__cy = e.clientY;
    const c = document.getElementById('__cur');
    if (c) c.style.transform = `translate(${e.clientX - 3}px, ${e.clientY - 2}px)`;
  }, true);
  document.addEventListener('mousedown', (e) => {
    const r = document.createElement('div');
    Object.assign(r.style, { position: 'fixed', left: e.clientX + 'px', top: e.clientY + 'px', width: '46px', height: '46px', borderRadius: '50%', border: '3px solid #7c5cff', zIndex: 2147483646, pointerEvents: 'none', animation: '__rip .5s ease-out forwards' });
    document.documentElement.appendChild(r);
    setTimeout(() => r.remove(), 600);
  }, true);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', install); else install();
  new MutationObserver(install).observe(document, { childList: true, subtree: true });
};

let cur = { x: 640, y: 360 };

async function moveTo(page, x, y, ms = 900) {
  const from = { ...cur };
  const steps = Math.max(8, Math.round(ms / 16));
  for (let i = 1; i <= steps; i++) {
    const k = i / steps;
    const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; // ease in-out
    cur = { x: from.x + (x - from.x) * e, y: from.y + (y - from.y) * e };
    await page.mouse.move(cur.x, cur.y);
    await sleep(ms / steps);
  }
}

async function box(loc) {
  await loc.waitFor({ state: 'visible', timeout: 20000 });
  return loc.boundingBox();
}

// Move the cursor onto an element (dx/dy are fractions of its box; default: just inside the left of the text).
async function pointAt(page, loc, { dx = 0.15, dy = 0.5, ms = 900 } = {}) {
  const b = await box(loc);
  await moveTo(page, b.x + b.width * dx, b.y + b.height * dy, ms);
}

async function scrollTo(page, loc, block = 'center', wait = 900) {
  await loc.first().evaluate((el, block) => el.scrollIntoView({ behavior: 'smooth', block }), block);
  await sleep(wait);
}

// Glowing outline around an element (removed by unglow / next page).
async function glow(loc, pad = 8) {
  await loc.first().evaluate((el, pad) => {
    const r = el.getBoundingClientRect();
    const g = document.createElement('div');
    g.className = '__glow';
    Object.assign(g.style, { position: 'fixed', left: r.left - pad + 'px', top: r.top - pad + 'px', width: r.width + pad * 2 + 'px', height: r.height + pad * 2 + 'px', borderRadius: '12px', zIndex: 2147483600, pointerEvents: 'none', animation: '__glow 1.6s ease-in-out infinite' });
    document.documentElement.appendChild(g);
  }, pad);
}
const unglow = (page) => page.evaluate(() => document.querySelectorAll('.__glow').forEach((g) => g.remove()));

async function caption(page, text, sub = '') {
  await page.evaluate(({ text, sub }) => {
    const d = document.createElement('div');
    d.className = '__cap';
    d.innerHTML = `<div style="font:700 30px/1.2 'Segoe UI',sans-serif">${text}</div>${sub ? `<div style="font:400 17px/1.4 'Segoe UI',sans-serif;opacity:.75;margin-top:6px">${sub}</div>` : ''}`;
    Object.assign(d.style, { position: 'fixed', left: '50%', bottom: '48px', transform: 'translateX(-50%)', background: 'rgba(11,16,32,.92)', color: '#fff', padding: '18px 34px', borderRadius: '16px', zIndex: 2147483601, textAlign: 'center', boxShadow: '0 10px 40px rgba(0,0,0,.4)' });
    document.documentElement.appendChild(d);
  }, { text, sub });
}

async function go(page, url, waitText) {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {});
  if (waitText) await page.getByText(waitText).first().waitFor({ state: 'visible', timeout: 30000 });
  await page.addStyleTag({ content: '.banner{display:none!important}' }).catch(() => {}); // app's demo-mode banner
  await page.mouse.move(cur.x, cur.y);
  await sleep(600);
}

// ---------- screencast recorder ----------
class Recorder {
  constructor(page) { this.page = page; }
  async start(dir) {
    this.dir = dir; this.frames = []; this.t0 = Date.now() / 1000;
    mkdirSync(dir, { recursive: true });
    await this.attach();
  }
  async attach() {
    this.cdp = await this.page.context().newCDPSession(this.page);
    this.cdp.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => {
      const f = `${String(this.frames.length).padStart(5, '0')}.jpg`;
      writeFileSync(join(this.dir, f), Buffer.from(data, 'base64'));
      this.frames.push({ f, t: metadata.timestamp });
      await this.cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
    });
    await this.cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: 1920, maxHeight: 1080, everyNthFrame: 1 });
  }
  async detach() {
    await this.cdp.send('Page.stopScreencast').catch(() => {});
    await this.cdp.detach().catch(() => {});
  }
  // Re-attach after a navigation inside a scene.
  async nav(fn) { await this.detach(); await fn(); await this.attach(); }
  async stop(total) {
    await this.detach();
    const list = [];
    const fr = this.frames.filter((x) => x.t - this.t0 < total);
    fr.forEach((x, i) => {
      const start = i === 0 ? 0 : x.t - this.t0;
      const end = i + 1 < fr.length ? fr[i + 1].t - this.t0 : total;
      list.push(`file '${x.f}'`, `duration ${Math.max(0.001, end - start).toFixed(3)}`);
    });
    list.push(`file '${fr[fr.length - 1].f}'`);
    writeFileSync(join(this.dir, 'list.txt'), list.join('\n') + '\n');
    return fr.length;
  }
}

// ---------- scenes ----------
// Each scene: setup (not recorded) then act (recorded; runs while its narration plays).
const scenes = {
  '01-hook': {
    setup: async (p) => { await go(p, `${FS}/1608`, 'Winner Probability Confirmed'); await scrollTo(p, p.getByText('Winner Probability Confirmed'), 'center', 1200); },
    act: async (p) => {
      await sleep(400);
      const b = p.getByText('Winner Probability Confirmed').first();
      await pointAt(p, b, { dx: 0.3 });
      await glow(p.getByText('Winner Probability Confirmed').locator('xpath=ancestor::div[2]'));
      await sleep(2500);
      await pointAt(p, p.getByText('to all users').first(), { dx: 0.5, ms: 1000 });
      await sleep(2500);
      await caption(p, 'Flagsmith: roll it out to everyone', 'Headline Lab · Toggle Wars, Track 01');
    },
  },
  '02-test': {
    setup: async (p) => { await go(p, `${APP}/?visitor=demo_b`, 'Start free'); cur = { x: 900, y: 600 }; await p.mouse.move(cur.x, cur.y); },
    act: async (p, rec) => {
      await sleep(600);
      await pointAt(p, p.locator('h1'), { dx: 0.35, dy: 0.6 });
      await glow(p.locator('h1'), 14);
      await sleep(3600);
      await rec.nav(() => go(p, `${APP}/?visitor=demo_a`, 'Free forever'));
      await glow(p.locator('h1'), 14);
      await moveTo(p, cur.x + 140, cur.y + 10, 1200);
      await sleep(3400);
      await unglow(p);
      await pointAt(p, p.locator('#free-cta'), { dx: 0.5 });
      await glow(p.locator('#free-cta'), 6);
    },
  },
  '03-worry': {
    setup: async (p) => { await go(p, `${APP}/?visitor=demo_a`, 'Free forever'); await p.mouse.move(cur.x, cur.y); },
    act: async (p) => {
      await sleep(1600);
      await pointAt(p, p.locator('#team-cta'), { dx: 0.5, ms: 1100 });
      await sleep(1800);
      await glow(p.locator('#team-cta').locator('xpath=..'), 6);
      await sleep(2200);
      await p.mouse.down(); await sleep(90); await p.mouse.up();
      await p.locator('#team-cta').click({ position: { x: 10, y: 10 }, noWaitAfter: true }).catch(() => {});
      await sleep(900);
      await caption(p, 'Guardrail: Team-plan interest on desktop must not drop');
    },
  },
  '04-code': {
    setup: async (p) => { await go(p, `${GH}/blob/main/src/flags.js`, 'getHeadline'); await scrollTo(p, p.locator('#LC50'), 'start', 1200); },
    act: async (p) => {
      await sleep(1200);
      await pointAt(p, p.locator('#LC56'), { dx: 0.18 });
      await glow(p.locator('#LC56'), 4);
      await sleep(7000);
      await unglow(p);
      await scrollTo(p, p.locator('#LC71'), 'center', 900);
      await pointAt(p, p.locator('#LC71'), { dx: 0.12 });
      await glow(p.locator('#LC71'), 4);
      await sleep(5200);
      await unglow(p);
      await scrollTo(p, p.locator('#LC34'), 'center', 1000);
      await pointAt(p, p.locator('#LC34'), { dx: 0.12 });
      await glow(p.locator('#LC34'), 4);
    },
  },
  '05-pilot': {
    setup: async (p) => { await go(p, `${FS}/1472`, 'Chance to be best'); await scrollTo(p, p.getByText('Chance to be best').first(), 'center', 1200); },
    act: async (p) => {
      await sleep(500);
      await pointAt(p, p.getByText('Users enrolled').first(), { dx: 0.4 });
      await sleep(1200);
      const c = p.getByText('Chance to be best').first().locator('xpath=..');
      await pointAt(p, c, { dx: 0.3, dy: 0.7 });
      await glow(c, 6);
      await sleep(2500);
      await caption(p, 'Pilot: 2,006 visitors, 51 / 49', 'A coin flip. Too small to see a few-point difference.');
    },
  },
  '06-size': {
    setup: async (p) => { await go(p, GH, 'Headline Lab'); await scrollTo(p, p.getByRole('heading', { name: '2. Sample size' }), 'start', 1200); },
    act: async (p) => {
      await sleep(700);
      const t = p.getByRole('heading', { name: '2. Sample size' }).locator('xpath=following::table[1]');
      await pointAt(p, t.locator('tr').nth(1), { dx: 0.1 });
      await sleep(1500);
      await moveTo(p, cur.x, cur.y + 40, 700);
      await sleep(1200);
      const last = t.locator('tr').nth(3);
      await pointAt(p, last, { dx: 0.15 });
      await glow(last, 4);
      await sleep(3000);
      await pointAt(p, last.locator('td').nth(3), { dx: 0.3 });
    },
  },
  '07-aa': {
    setup: async (p) => { await go(p, `${FS}/1607`, '1,988'); await scrollTo(p, p.getByText('1,988').first(), 'center', 1200); },
    act: async (p, rec) => {
      await sleep(1500);
      const row1 = p.getByText('1,988').first();
      await pointAt(p, row1, { dx: 0.4 });
      await glow(p.getByText('1,988').first().locator('xpath=ancestor::tr[1]'), 4);
      await glow(p.getByText('2,012').first().locator('xpath=ancestor::tr[1]'), 4);
      await sleep(3500);
      await unglow(p);
      await scrollTo(p, p.getByText('Winner Probability Confirmed').first(), 'center', 1000);
      await pointAt(p, p.getByText('Winner Probability Confirmed').first(), { dx: 0.2 });
      await glow(p.getByText('Winner Probability Confirmed').first().locator('xpath=ancestor::div[2]'));
      await sleep(4800);
      await rec.nav(async () => { await go(p, `${FS}/1608`, 'Hypothesis'); await scrollTo(p, p.getByText('Hypothesis').first(), 'start', 600); });
      const hyp = p.getByText('PRE-REGISTERED').first();
      await pointAt(p, hyp, { dx: 0.5, ms: 1000 });
      await glow(hyp, 8);
    },
  },
  '08-results': {
    setup: async (p) => { await go(p, `${FS}/1608`, '7,516'); await scrollTo(p, p.getByText('7,516').first(), 'center', 1200); },
    act: async (p) => {
      await sleep(400);
      await pointAt(p, p.getByText('9.6%').first(), { dx: 0.5 });
      await sleep(900);
      await pointAt(p, p.getByText('13.2%').first(), { dx: 0.5, ms: 700 });
      await glow(p.getByText('7,516').first().locator('xpath=ancestor::tr[1]'), 4);
      await sleep(1400);
      await pointAt(p, p.getByText('+38.0%').last(), { dx: 0.5, ms: 700 });
      await sleep(1000);
      await unglow(p);
      await scrollTo(p, p.getByText('Winner Probability Confirmed').first(), 'center', 900);
      await pointAt(p, p.getByText('to all users').first(), { dx: 0.5 });
      await glow(p.getByText('Winner Probability Confirmed').first().locator('xpath=ancestor::div[2]'));
    },
  },
  '09-guardrail': {
    setup: async (p) => { await go(p, GH, 'Headline Lab'); await scrollTo(p, p.getByRole('heading', { name: 'What the pre-registered rule says' }), 'start', 1200); },
    act: async (p) => {
      await sleep(3500);
      const pass = p.locator('article tr:has-text("PASS")').first();
      await pointAt(p, pass, { dx: 0.1 });
      await glow(pass, 3);
      await sleep(3200);
      await unglow(p);
      const fail = p.locator('article tr:has-text("FAIL")').first();
      await pointAt(p, fail, { dx: 0.1 });
      await glow(fail, 3);
      await sleep(1200);
      await pointAt(p, fail.locator('td').nth(5), { dx: 0.4 });
    },
  },
  '10-decision': {
    setup: async (p) => { await go(p, `${FS}/1608`, 'Completed'); await p.evaluate(() => scrollTo(0, 0)); },
    act: async (p) => {
      await sleep(600);
      const badge = p.getByText('Completed', { exact: true }).first();
      await pointAt(p, badge, { dx: 0.5 });
      await glow(badge, 6);
      await sleep(2500);
      await pointAt(p, p.getByText(/ended 28 Nov/).first(), { dx: 0.6 });
      await caption(p, 'Decision: roll out control', 'Everyone sees "Start free". No redeploy.');
    },
  },
  '11-honesty': {
    setup: async (p) => { await go(p, GH, 'Headline Lab'); await scrollTo(p, p.getByRole('heading', { name: /About the traffic/ }), 'start', 1200); },
    act: async (p) => {
      await sleep(2000);
      const t = p.getByRole('heading', { name: /About the traffic/ }).locator('xpath=following::table[1]');
      await scrollTo(p, t, 'center', 900);
      await pointAt(p, t.locator('tr').nth(1), { dx: 0.1 });
      await glow(t, 6);
      await sleep(2500);
      await pointAt(p, t.locator('tr').nth(1).locator('td').nth(2), { dx: 0.4 });
      await sleep(1500);
      await pointAt(p, t.locator('tr').nth(2).locator('td').nth(4), { dx: 0.4 });
    },
  },
  '12-next': {
    setup: async (p) => { await go(p, GH, 'Headline Lab'); await scrollTo(p, p.getByRole('heading', { name: 'What we test next' }), 'center', 1200); },
    act: async (p) => {
      await sleep(500);
      const li = p.getByRole('heading', { name: 'What we test next' }).locator('xpath=following::li[1]');
      await pointAt(p, li, { dx: 0.1 });
      await glow(li, 6);
      await sleep(3800);
      await caption(p, 'github.com/sahu-SuMiT/headline-lab', 'Narration voice generated with ElevenLabs');
    },
  },
};

// ---------- main ----------
const narration = JSON.parse(readFileSync('video/narration.json', 'utf8'));
const ENCODE_ONLY = process.argv.includes('--encode'); // re-encode recorded frames, no browser
const only = process.argv.slice(2).filter((a) => !a.startsWith('--'));

const server = ENCODE_ONLY ? null : spawn(process.execPath, ['server.js'], {
  env: { ...process.env, FLAGSMITH_ENVIRONMENT_KEY: '', PORT: '3005', EVENT_LOG: join(tmpdir(), 'headline-lab-tour-events.jsonl') },
  stdio: 'ignore',
});
let ctx, page, rec;
if (!ENCODE_ONLY) {
  await sleep(1500);
  ctx = await chromium.launchPersistentContext('video/.profile', {
    channel: 'chrome', headless: true, viewport: VIEW, deviceScaleFactor: 1.5, colorScheme: 'dark',
  });
  await ctx.addInitScript(INIT);
  page = ctx.pages()[0] || (await ctx.newPage());
  rec = new Recorder(page);
}

try {
  for (const s of narration) {
    if (only.length && !only.includes(s.id)) continue;
    const total = +(dur(`video/audio/${s.id}.mp3`) + LEAD + TAIL).toFixed(2);
    const dir = resolve(`video/rec/${s.id}`);
    if (!ENCODE_ONLY) {
    rmSync(dir, { recursive: true, force: true });
    await scenes[s.id].setup(page);
    await rec.start(dir);
    const t0 = Date.now();
    await scenes[s.id].act(page, rec);
    const left = total * 1000 - (Date.now() - t0);
    if (left < 0) console.warn(`  ${s.id}: actions ran ${(-left / 1000).toFixed(1)}s past the narration`);
    await sleep(Math.max(0, left) + 150);
    const n = await rec.stop(total);
    console.log(`${s.id}: ${total}s, ${n} frames`);
    }

    // clip = screencast frames at a constant 30 fps + narration (with lead-in silence)
    execFileSync(FFMPEG, [
      '-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', join(dir, 'list.txt'), '-i', `video/audio/${s.id}.mp3`,
      '-filter_complex',
      `[0:v]fps=${FPS},scale=1920:1080:flags=lanczos,unsharp=5:5:0.5:5:5:0,fade=t=in:st=0:d=0.25,fade=t=out:st=${(total - 0.25).toFixed(2)}:d=0.25,format=yuv420p[v];` +
        `[1:a]adelay=${LEAD * 1000}|${LEAD * 1000},apad,atrim=0:${total},aresample=48000[a]`,
      '-map', '[v]', '-map', '[a]', '-t', String(total), '-c:v', 'libx264', '-preset', 'medium', '-crf', '18',
      '-c:a', 'aac', '-b:a', '192k', '-ac', '2', join(dir, 'clip.mp4'),
    ]);
  }
} finally {
  await ctx?.close();
  server?.kill();
}

// join all clips that exist, then normalise loudness
const clips = narration.map((s) => resolve(`video/rec/${s.id}/clip.mp4`)).filter(existsSync);
if (clips.length === narration.length) {
  writeFileSync('video/rec/list.txt', clips.map((c) => `file '${c.replace(/\\/g, '/')}'`).join('\n') + '\n');
  execFileSync(FFMPEG, ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', 'video/rec/list.txt', '-c:v', 'copy',
    '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', '-ar', '48000', '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', 'video/headline-lab-tour.mp4']);
  console.log(`\nvideo/headline-lab-tour.mp4: ${dur('video/headline-lab-tour.mp4').toFixed(1)}s`);
} else {
  console.log(`\n${clips.length}/${narration.length} clips recorded; run without arguments to build the full video.`);
}
