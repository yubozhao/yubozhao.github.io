var ML = ['yubz86', 'gmail.com'].join('@');
// Shared content for the plain-HTML iterations.
window.BO = {
  sub: 'https://bozhao.substack.com',
  essays: [
    ['Polio, Bloatware, and Vibe Coding, Nineteen Months Later', 'Nov 2026'],
    ['The Session Is the Unit of Work', 'Oct 2026'],
    ['The Forward-Deployed Engineer Was a Patch', 'Oct 2026'],
    ['A Self-Portrait That Goes to Work', 'Oct 2026'],
    ['The Case for Building Less', 'Oct 2026'],
    ['Who killed Davey Moore?', 'Mar 2026'],
    ['Fahrenheit 451', 'Nov 2025'],
    ['Misunderstood and Misaligned', 'Oct 2025'],
    ['Sticky Notes and the Future of Prompt', 'May 2025'],
    ['Polio, Bloatware, and Vibe Coding', 'Mar 2025'],
    ['In Defense of Good Taste', 'Mar 2025'],
    ['The Human-ness of AI', 'Jan 2025'],
    ['Teaching AI to Think Like Engineers', 'Oct 2024'],
    ['All Roads Lead to Rome', 'Sep 2024'],
    ['B2B pricing in the brave new world', 'May 2024']
  ],
  work: [
    ['Isoform', 'Founder, CEO. Now.', 'https://isoform.ai'],
    ['Doomscroll', 'Indie iPhone app', 'https://usedoomscroll.com'],
    ['BentoML', 'Co-founder, about 7 years', 'https://github.com/bentoml/BentoML'],
    ['Super Evil Megacorp', 'Senior engineer', 'https://www.linkedin.com/in/bozhaoyu/'],
    ['Axiom', 'Social search on your phone', 'https://www.linkedin.com/in/bozhaoyu/'],
    ['Stadium app', 'First of its kind on iPhone', 'https://www.linkedin.com/in/bozhaoyu/']
  ],
  links: [
    ['Mail', ML, 'mailto:' + ML],
    ['X', '@bozhao', 'https://x.com/bozhao'],
    ['Threads', '@bozhaoy', 'https://www.threads.net/@bozhaoy'],
    ['GitHub', 'yubozhao', 'https://github.com/yubozhao'],
    ['LinkedIn', 'bozhaoyu', 'https://www.linkedin.com/in/bozhaoyu/']
  ],
  sf: function (opts) { return new Date().toLocaleTimeString('en-US', Object.assign({ timeZone: 'America/Los_Angeles', hour: 'numeric', minute: '2-digit' }, opts || {})); },
  sfHours: function () { var p = new Date().toLocaleTimeString('en-GB', { timeZone: 'America/Los_Angeles', hour: '2-digit', minute: '2-digit' }).split(':'); return +p[0] + (+p[1]) / 60; },
  sfDate: function () { return new Date().toLocaleDateString('en-US', { timeZone: 'America/Los_Angeles', weekday: 'long', month: 'long', day: 'numeric' }); },
  el: function (tag, attrs, kids) {
    var e = document.createElement(tag);
    for (var k in (attrs || {})) { if (k === 'text') e.textContent = attrs[k]; else if (k === 'style') e.style.cssText = attrs[k]; else e.setAttribute(k, attrs[k]); }
    if (tag === 'a' && /^(https?:|mailto:)/.test((attrs || {}).href || '')) { e.target = '_blank'; e.rel = 'noopener'; }
    (kids || []).forEach(function (c) { e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }
};
document.addEventListener('DOMContentLoaded', function () {
  Array.prototype.forEach.call(document.querySelectorAll('a[href^="http"],a[href^="mailto:"]'), function (a) { a.target = '_blank'; a.rel = 'noopener'; });
});
BO.blocks = function (i) {
  return [
    { t: 'Now', intro: 'I’m the founder and CEO of Isoform, a proactive personal AI. It works ahead. It lives on your computer. It is open source.', rows: [['isoform.ai', 'Site', 'https://isoform.ai'], ['yubozhao/isoform', 'Source', 'https://github.com/yubozhao/isoform']] },
    { t: 'Work', intro: 'Engineer for about 20 years. Born in Beijing, grew up in Louisiana, based in San Francisco. I race J/105s on the Bay.', rows: BO.work.map(function (w) { return [w[0], w[1], w[2]]; }) },
    { t: 'Writing', intro: 'Think in Public, on Substack.', rows: BO.essays.map(function (e) { return [e[0], e[1], BO.sub]; }) },
    { t: 'Contact', intro: 'Email is the fastest way to reach me.', rows: BO.links.map(function (l) { return [l[1], l[0], l[2]]; }) }
  ][i];
};
// ---- Content v2: one source for every new design. Edit here, every page updates. ----
BO.name = 'Bo Yu';
BO.line = 'Founder and CEO of Isoform, a proactive personal AI that works ahead of you and lives on your computer.';
BO.bio = 'Engineer for 20 years. Born in Beijing, grew up in Louisiana, based in San Francisco. Before Isoform I co-founded BentoML and ran it for seven years. I race J/105s on the Bay.';
BO.stats = [
  ['8×', 'faster delivery. Isoform shipped 12-week integration projects in about 7 business days for PE-backed companies.'],
  ['½', 'the engineering headcount those teams needed, or less.'],
  ['Top 3', 'Product of the Day on Product Hunt at Isoform’s pre-launch, with no marketing.'],
  ['1,000s', 'of organizations served AI models with BentoML, the open-source framework I co-founded.'],
  ['4×', 'active members in BentoML’s MLOps community in one year.'],
  ['70%+', 'engagement on the first iPhone app for fans inside a stadium.']
];
BO.workx = [
  ['Isoform', 'Founder, CEO \u00b7 now', 'A proactive personal AI. Open source. Before the product, Isoform delivered bespoke software 8\u00d7 faster for mid-market companies.', 'https://isoform.ai'],
  ['Doomscroll', 'Indie \u00b7 now', 'An iPhone app I build on my own.', 'https://usedoomscroll.com'],
  ['BentoML', 'Co-founder \u00b7 7 years', 'Open-source model serving used by thousands of organizations. Samsung Next portfolio. Acquired by Modular in 2026.', 'https://github.com/bentoml/BentoML'],
  ['Stadium app', 'First company', 'The first iPhone app for fans inside a sports stadium. 70%+ engagement.', 'https://www.linkedin.com/in/bozhaoyu/']
];
// Renders the standard content blocks into root. Pages style the classes.
BO.render = function (root, which) {
  var el = BO.el;
  (which || ['stats', 'work', 'writing', 'contact']).forEach(function (k) {
    var s = el('section', { 'class': 'b b-' + k, id: k });
    if (k === 'stats') BO.stats.forEach(function (x) { s.appendChild(el('div', { 'class': 'stat' }, [el('b', { text: x[0] }), el('span', { text: x[1] })])); });
    if (k === 'work') { s.appendChild(el('h2', { text: 'Work' })); BO.workx.forEach(function (w) { s.appendChild(el('a', { 'class': 'job', href: w[3] }, [el('b', { text: w[0] }), el('i', { text: w[1] }), el('span', { text: w[2] })])); }); }
    if (k === 'writing') { s.appendChild(el('h2', { text: 'Writing' })); BO.essays.forEach(function (e) { s.appendChild(el('a', { 'class': 'essay', href: BO.sub }, [el('b', { text: e[0] }), el('i', { text: e[1] })])); }); s.appendChild(el('a', { 'class': 'more', href: BO.sub, text: 'Think in Public on Substack' })); }
    if (k === 'contact') { s.appendChild(el('h2', { text: 'Contact' })); s.appendChild(el('a', { 'class': 'mail', href: 'mailto:' + ML, text: ML })); var r = el('div', { 'class': 'links' }); BO.links.slice(1).forEach(function (l) { r.appendChild(el('a', { href: l[2], text: l[0] })); }); s.appendChild(r); }
    root.appendChild(s);
  });
};
