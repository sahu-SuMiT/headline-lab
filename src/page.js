// Server-rendered pricing page. Only the hero headline changes between variants;
// everything else is identical so the experiment measures one thing.
const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function renderPricingPage({ headline, variant, demoMode }) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Taskloop · Pricing</title>
  <link rel="stylesheet" href="/styles.css" />
</head>
<body>
  ${demoMode ? '<div class="banner">Demo mode: no Flagsmith key set, using a local 50/50 split.</div>' : ''}
  <header class="nav">
    <span class="logo">◎ Taskloop</span>
    <nav><a href="#">Product</a><a href="#">Customers</a><a href="#" class="active">Pricing</a></nav>
  </header>

  <main>
    <section class="hero">
      <h1 data-variant="${esc(variant)}">${esc(headline)}</h1>
      <p class="sub">Shared task boards, recurring checklists and a calendar your whole team actually uses.</p>
    </section>

    <section class="plans">
      <article class="plan featured">
        <h2>Free</h2>
        <p class="price">$0<span>/month</span></p>
        <ul><li>Up to 5 teammates</li><li>Unlimited boards</li><li>Recurring checklists</li></ul>
        <button id="free-cta" class="cta">Get started free</button>
      </article>
      <article class="plan">
        <h2>Team</h2>
        <p class="price">$8<span>/user/month</span></p>
        <ul><li>Unlimited teammates</li><li>Calendar sync</li><li>Priority support</li></ul>
        <button id="team-cta" class="cta secondary">Coming soon · Notify me</button>
      </article>
    </section>

    <p id="thanks" class="thanks" hidden>🎉 You're in! (This is a demo, so no account was created.)</p>
    <p id="team-thanks" class="thanks" hidden>👍 Thanks, we'll let you know when Team launches. (Demo: nothing was saved.)</p>
  </main>

  <script src="/app.js"></script>
</body>
</html>`;
}
