// Draws his Figma widgets (exported by tools/figma/ser.js and packed into wdata.js by tools/figma/build.cjs).
// Every layer is a box at its Figma position and size, with its fills, radius, strokes, blur and text runs.
// Colors come from the Semantics/Color tokens, so one tree draws in every appearance:
//   light / dark  the token's Light or Dark value
//   tinted / clear  the Dark value, with his glass recipe on top (tinted or clear background, white text, gray photos)
// and in every state: content, loading (skeleton), empty and error (header plus a message), and on Android offline
// (the last stories, with when they were updated). Android widgets (os: 'android') set their messages in Roboto and
// add Retry to the error, as in his "Latest · Android" section.
(function () {
  const W = window.WDATA;
  const TINT = { tinted: [42, 85, 171, 0.85], clear: [255, 255, 255, 0.14] };
  const GLASS = {
    'text/neutral/bold/default': '#ffffff',
    'text/neutral/subtle/default': 'rgba(255,255,255,0.7)',
    'text/neutral/subtlest/default': 'rgba(255,255,255,0.7)',
    'icon/neutral/bold/default': '#ffffff',
    'icon/neutral/subtlest/default': 'rgba(255,255,255,0.7)',
    'border/neutral/bold/default': 'rgba(255,255,255,0.3)',
    'background/neutral/subtlest/default': 'rgba(255,255,255,0.16)',
  };
  const BACKS = ['background/neutral/medium/default', 'background/neutral/bold/default', 'background/always/dark'];
  const SEM = 'semantic/color/';
  const SKEL = SEM + 'background/neutral/subtlest/default';
  const BG = SEM + 'background/neutral/medium/default';
  const BOLD_ICON = SEM + 'icon/neutral/bold/default';
  const FAM = {
    'Libre Franklin': "'Libre Franklin', system-ui, sans-serif",
    'Libre Caslon Text': "'Libre Caslon Text', Georgia, serif",
    Roboto: "Roboto, system-ui, sans-serif",
    'Noto Serif': "'Noto Serif', Georgia, serif",
  };
  const DATE = /^(Today, )?(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{1,2}$/;
  const LABELS = ['Saved', 'Keep Watching', 'Top Stories', 'Latest Episodes'];
  const HEAD_SVG = /^(Mark|Lockup|Masthead|Top|Kicker|utility)$/;
  const MESSAGES = {
    articles: { empty: 'No new stories right now.', error: 'Couldn’t load stories.' },
    episodes: { empty: 'No new episodes right now.', error: 'Couldn’t load episodes.' },
    mixed: { empty: 'No new stories or episodes right now.', error: 'Couldn’t load stories and episodes.' },
    saved: { empty: 'Nothing saved yet.', error: 'Couldn’t load your saved items.' },
    opinion: { empty: 'No new opinion right now.', error: 'Couldn’t load opinion.' },
  };

  const css = `
.wr { position: relative; flex: none; isolation: isolate; text-align: left; -webkit-font-smoothing: antialiased; }
.wr .wpb { position: absolute; border-radius: 50%; background: rgba(0,0,0,.25); backdrop-filter: blur(2px); -webkit-backdrop-filter: blur(2px); box-shadow: 0 4px 250px rgba(0,0,0,.5); display: grid; place-items: center; }
.wr .wpb svg { display: block; }
.wr div, .wr i, .wr p { box-sizing: border-box; margin: 0; }
.wr .b { position: absolute; }
.wr .wl { position: absolute; inset: 0; border-radius: inherit; pointer-events: none; font-style: normal; }
.wr.glass .wi { filter: grayscale(1); }
.wr .wsv > svg { display: block; width: 100%; height: 100%; overflow: visible; }
.wr .wsc { position: absolute; inset: 0; overflow: hidden auto; scrollbar-width: none; overscroll-behavior: contain; touch-action: pan-y; }
.wr .wsc::-webkit-scrollbar { display: none; }
.wr .wsb { position: absolute; top: 0; right: 3px; width: 3px; height: 0; border-radius: 2px; opacity: 0; transition: opacity .4s .5s; pointer-events: none; font-style: normal; }
.wr .wsb.on { opacity: .5; transition: opacity .1s; }
.wr .wmsg { position: absolute; display: flex; flex-direction: column; gap: 6px; }
.wr .wmsg p:first-child { font: 600 16px/19.2px 'Libre Franklin', system-ui, sans-serif; }
.wr .wmsg p:last-child { font: 500 12px/12px 'Libre Franklin', system-ui, sans-serif; }
.wr .wmsg.and { gap: 4px; }
.wr .wmsg.and p:first-child { font: 600 16px/19.2px Roboto, system-ui, sans-serif; }
.wr .wmsg.and p:last-child { font: 500 12px/14px Roboto, system-ui, sans-serif; }
.wr .wmsg.and p.retry:last-child { align-self: flex-start; margin-top: 12px; height: 32px; padding: 8px 16px; border-radius: 16px; font: 500 14px/16px Roboto, system-ui, sans-serif; }`;
  const st = document.createElement('style');
  st.textContent = css;
  document.head.appendChild(st);

  let uid = 0;
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const glass = (look) => look === 'tinted' || look === 'clear';
  const rgba = (c) => {
    if (c[0] === '#') { const h = c.slice(1); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), 1]; }
    const m = c.match(/[\d.]+/g).map(Number);
    return [m[0], m[1], m[2], m.length > 3 ? m[3] : 1];
  };
  const tintOf = (look, a = 1) => { const t = TINT[look]; return `rgba(${t[0]},${t[1]},${t[2]},${+(t[3] * a).toFixed(3)})`; };

  function color(c, v, look) {
    if (!v) return c;
    const name = v.replace(SEM, '');
    if (glass(look)) {
      if (BACKS.includes(name)) return tintOf(look);
      if (GLASS[name]) return GLASS[name];
    }
    const t = W.tokens[name];
    if (!t) return c;
    return look === 'light' ? t.Light : t.Dark;
  }

  function linear(p, w, h, look) {
    const vx = p.p1[0] - p.p0[0], vy = p.p1[1] - p.p0[1];
    const len = Math.hypot(vx, vy) || 1;
    const th = Math.atan2(vx, -vy);
    const dx = Math.sin(th), dy = -Math.cos(th);
    const L = Math.abs(w * dx) + Math.abs(h * dy) || 1;
    const s0 = ((p.p0[0] - w / 2) * dx + (p.p0[1] - h / 2) * dy) / L + 0.5;
    const k = len / L;
    const stop = (c) => (p.fade && glass(look) ? tintOf(look, rgba(c)[3]) : c);
    return `linear-gradient(${((th * 180) / Math.PI).toFixed(2)}deg, ${p.st.map(([t, c]) => `${stop(c)} ${((s0 + t * k) * 100).toFixed(2)}%`).join(', ')})`;
  }
  function image(p, n) {
    const url = `url('${W.assets[p.h] || ''}')`;
    if (p.m === 'FIT') return `${url} center / contain no-repeat`;
    if (p.m === 'CROP' && p.tf) {
      const [[sx, , tx], [, sy, ty]] = p.tf;
      const bw = n.w / sx, bh = n.h / sy;
      return `${url} ${(-tx * bw).toFixed(2)}px ${(-ty * bh).toFixed(2)}px / ${bw.toFixed(2)}px ${bh.toFixed(2)}px no-repeat`;
    }
    return `${url} center / cover no-repeat`;
  }
  const radius = (r) => (Array.isArray(r) ? r.map((v) => v + 'px').join(' ') : r ? r + 'px' : '');

  // the look of a box: fills (as layers when there is more than one solid), radius, clip, strokes, blur
  function look(n, o) {
    let s = '', layers = '';
    if (n.op != null) s += `opacity:${n.op};`;
    const r = radius(n.r);
    if (r) s += `border-radius:${r};`;
    if (n.clip) s += 'overflow:hidden;';
    const bg = n.bg || [];
    if (bg.length === 1 && bg[0].k === 's') s += `background-color:${color(bg[0].c, bg[0].v, o.look)};`;
    else for (const p of bg) {
      if (p.k === 's') layers += `<i class="wl" style="background:${color(p.c, p.v, o.look)}"></i>`;
      else if (p.k === 'lg') layers += `<i class="wl" style="background:${linear(p, n.w, n.h, o.look)}"></i>`;
      else if (p.k === 'img') layers += `<i class="wl wi" style="background:${image(p, n)};${p.o != null ? 'opacity:' + p.o : ''}"></i>`;
    }
    const sh = [];
    for (const e of n.fx || []) {
      if (e.k === 'bb') s += `backdrop-filter:blur(${e.r / 2}px);-webkit-backdrop-filter:blur(${e.r / 2}px);`;
      else if (e.k === 'ds') sh.push(`${e.x}px ${e.y}px ${e.b}px ${e.s || 0}px ${e.c}`);
    }
    if (n.st) {
      const c = color(n.st.c, n.st.v, o.look), w = Array.isArray(n.st.w) ? Math.max(...n.st.w) : n.st.w;
      if (n.st.al === 'OUTSIDE') sh.push(`0 0 0 ${w}px ${c}`);
      else if (n.st.al === 'CENTER') { sh.push(`0 0 0 ${w / 2}px ${c}`); layers += `<i class="wl" style="box-shadow:inset 0 0 0 ${w / 2}px ${c}"></i>`; }
      else layers += `<i class="wl" style="box-shadow:inset 0 0 0 ${w}px ${c}"></i>`;
    }
    if (sh.length) s += `box-shadow:${sh.join(',')};`;
    return [s, layers];
  }

  const ALIGN = { MIN: 'flex-start', CENTER: 'center', MAX: 'flex-end', SPACE_BETWEEN: 'space-between', BASELINE: 'baseline' };
  const runCss = (r, o) => `font-family:${FAM[r.f] || `'${r.f}', system-ui, sans-serif`};font-weight:${r.w};font-size:${r.z}px;` +
    `line-height:${r.lh ? r.lh + 'px' : 'normal'};${r.ls ? `letter-spacing:${r.ls}px;` : ''}color:${color(r.c, r.v, o.look)};` +
    (r.i ? 'font-style:italic;' : '') + (r.u === 'UPPER' ? 'text-transform:uppercase;' : '');
  const textOf = (n) => n.tx.r.map((r) => r.s).join('').replace(/[\u2028\u2029]/g, '\n').replace(/\s+$/, '');

  function text(n, o, pos, flow) {
    const t = n.tx, r0 = t.r[0];
    const lines = t.tr ? t.ml || Math.max(1, Math.round(n.h / (r0.lh || r0.z * 1.2))) : 0;
    let p = runCss(r0, o) + `white-space:${t.ar === 'WIDTH_AND_HEIGHT' ? 'pre' : 'pre-wrap'};`;
    if (lines > 1) p += `display:-webkit-box;-webkit-line-clamp:${lines};-webkit-box-orient:vertical;overflow:hidden;`;
    else if (lines === 1) p += 'white-space:pre;overflow:hidden;text-overflow:ellipsis;';
    const runs = t.r.length === 1 ? esc(textOf(n))
      : t.r.map((r, i) => `<span style="${runCss(r, o)}">${esc(i === t.r.length - 1 ? r.s.replace(/\s+$/, '') : r.s)}</span>`).join('');
    const [ls] = look(n, o);
    const box = flow ? '' : `display:flex;flex-direction:column;justify-content:${t.av === 'CENTER' ? 'center' : t.av === 'BOTTOM' ? 'flex-end' : 'flex-start'};`;
    const cl = lines && t.r.length === 1 ? ` data-cl="${lines}"` : '';
    return `<div class="${flow ? '' : 'b '}wt" data-n="${esc(n.n)}" style="${pos}${box}text-align:${(t.al || 'LEFT').toLowerCase()};${ls}"><p${cl} style="${p}">${runs}</p></div>`;
  }

  // his Play button: a dark glass circle with the Tabler play icon (24 in the 38 circle, 16 in the 32 one)
  const PLAY = 'M6 4.00028V20.0003C5.99995 20.1782 6.04737 20.3529 6.13738 20.5064C6.22739 20.6599 6.35672 20.7866 6.51202 20.8734C6.66733 20.9602 6.84299 21.0041 7.02088 21.0003C7.19878 20.9966 7.37245 20.9455 7.524 20.8523L20.524 12.8523C20.6696 12.7628 20.7898 12.6375 20.8733 12.4884C20.9567 12.3392 21.0005 12.1712 21.0005 12.0003C21.0005 11.8294 20.9567 11.6613 20.8733 11.5122C20.7898 11.363 20.6696 11.2378 20.524 11.1483L7.524 3.14828C7.37245 3.05505 7.19878 3.00393 7.02088 3.00022C6.84299 2.9965 6.66733 3.04032 6.51202 3.12714C6.35672 3.21397 6.22739 3.34066 6.13738 3.49414C6.04737 3.64763 5.99995 3.82235 6 4.00028Z';
  function playButton(n, o) {
    const s = n.w >= 36 ? 24 : 16;
    const c = color('#fafafa', SEM + 'background/always/light', o.look);
    return `<div class="wpb" data-n="Play button" style="left:${n.x}px;top:${n.y}px;width:${n.w}px;height:${n.h}px"><svg width="${s}" height="${s}" viewBox="0 0 24 24"><path d="${PLAY}" fill="${c}"/></svg></div>`;
  }

  function svg(n, o, x, y) {
    if (/^Play button/.test(n.n)) return playButton(n, o);
    let s = W.svgs[n.svg] || '';
    for (const [hex, v] of n.vc || []) s = s.replace(new RegExp(`(fill|stroke)="${hex}"`, 'gi'), `$1="${color(hex, v, o.look)}"`);
    const u = 'u' + ++uid;
    s = s.replace(/id="([^"]+)"/g, `id="$1_${u}"`).replace(/url\(#([^)]+)\)/g, `url(#$1_${u})`);
    const b = n.rb ? [x + n.rb[0], y + n.rb[1], n.rb[2], n.rb[3]] : [x, y, n.w, n.h];
    const [ls] = look({ op: n.op }, o);
    return `<div class="b wsv" data-n="${esc(n.n)}" style="left:${b[0]}px;top:${b[1]}px;width:${b[2]}px;height:${b[3]}px;${ls}">${s}</div>`;
  }

  // a row of text only (kickers, duration badges) flows like Figma's auto layout, so a longer or shorter word
  // moves its neighbours instead of overlapping them
  const textRow = (n) => n.L && n.L.d === 'H' && n.k && n.k.length && n.k.every((c) => c.t === 'Tex' && c.lp !== 'A');

  function node(n, o, pw, root) {
    if (n.msg) {
      const and = o.os === 'android';
      const head = `<p style="color:${color('#fafafa', SEM + 'text/neutral/bold/default', o.look)}">${esc(n.msg)}</p>`;
      // Android: the error has nothing saved to show, so it offers Retry (a 48 dp target) instead of the hint
      const tail = and && o.state === 'error'
        ? `<p class="retry" style="background:${color('#292929', SEM + 'background/neutral/subtlest/default', o.look)};color:${color('#fafafa', SEM + 'text/neutral/bold/default', o.look)}">Retry</p>`
        : `<p style="color:${color('#dfdfdf', SEM + 'text/neutral/subtle/default', o.look)}">Tap to open Daily Wire</p>`;
      return `<div class="wmsg${and ? ' and' : ''}" style="left:${n.x}px;right:${n.x}px;bottom:${n.bottom}px">${head}${tail}</div>`;
    }
    const hug = !root && n.sh === 'h' && textRow(n);
    const right = hug && n.x + n.w / 2 > pw / 2;
    const pos = root ? `position:relative;width:${n.w}px;height:${n.h}px;`
      : `${right ? `right:${+(pw - n.x - n.w).toFixed(2)}px` : `left:${n.x}px`};top:${n.y}px;${hug ? '' : `width:${n.w}px;`}height:${n.h}px;`;
    if (n.svg) return svg(n, o, n.x, n.y);
    if (n.tx) return text(n, o, pos, false);
    let [ls, layers] = look(n, o);
    if (root && glass(o.look)) ls += 'backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);';
    let inner = '';
    if (textRow(n)) {
      const L = n.L;
      ls += `display:flex;align-items:${ALIGN[L.ca] || 'flex-start'};justify-content:${ALIGN[L.pa] || 'flex-start'};gap:${Math.max(0, L.g)}px;padding:${L.p.map((v) => v + 'px').join(' ')};`;
      inner = n.k.map((c) => {
        const auto = c.tx.ar === 'WIDTH_AND_HEIGHT';
        const fl = c.sh === 'f' ? 'flex:1 1 0;min-width:0;' : auto && !c.tx.tr ? 'flex:none;' : `flex:0 1 ${auto ? 'auto' : c.w + 'px'};min-width:0;`;
        return text(c, o, fl + `height:${c.h}px;position:relative;`, true);
      }).join('');
    } else inner = (n.rz ? (n.k || []).slice().reverse() : n.k || []).map((c) => node(c, o, n.w)).join('');
    // Android 4x4: a list that scrolls (sc = the height of what is inside), with the thin bar Android shows while it moves
    if (n.sc) inner = `<div class="wsc"><div style="height:${n.sc}px"></div>${inner}</div>` +
      `<i class="wsb" style="background:${color('#dfdfdf', SEM + 'text/neutral/subtle/default', o.look)}"></i>`;
    return `<div class="${root ? 'wr' + (glass(o.look) ? ' glass' : '') : 'b'}" data-n="${esc(n.n)}" style="${pos}${ls}">${layers}${inner}</div>`;
  }

  /* ---------- states ---------- */
  const isPlay = (n) => n.ic === 'player-play' || /^(Play button|tabler-icon-player-pla)/.test(n.n);
  const isBadge = (n) => n.n === 'Duration' || /^Badge/.test(n.cs || '');
  const kickerRow = (n) => n.L && n.L.d === 'H' && n.k && n.k.length >= 2 && n.k.every((c) => c.t === 'Tex') && n.k.some((c) => c.n === 'Dot');
  const solidBg = (n) => (n.bg || []).find((p) => p.k === 's');
  const fill = (v) => [{ k: 's', c: '#292929', v }];
  const darkOnly = (v) => v && /always\/light/.test(v);
  const markFix = (vc) => vc && vc.map(([c, v]) => [c, darkOnly(v) ? BOLD_ICON : v]);
  const bar = (x, y, w, h, v) => ({ t: 'Rec', n: 'Bar', x: +x.toFixed(2), y: +y.toFixed(2), w: Math.round(w), h, r: 4, bg: fill(v) });

  // the background a widget keeps when its photo goes away (photos and the always-dark fade take the neutral one)
  function plainBg(t) {
    const s = solidBg(t);
    if ((t.bg || []).some((p) => p.k === 'img') || !s || /always\/dark/.test(s.v || '')) return fill(BG);
    return [s];
  }

  // where the marks sit (absolute), so a placeholder line can stop short of one instead of running under it
  function marks(t) {
    const out = [];
    const rec = (n, ax, ay) => {
      if (n.svg && HEAD_SVG.test(n.n) && n.w < 60) out.push([ax, ay, n.w, n.h]);
      for (const c of n.k || []) rec(c, ax + c.x, ay + c.y);
    };
    for (const c of t.k || []) rec(c, c.x, c.y);
    return out;
  }

  function loading(t) {
    const W0 = t.w;
    const mk = marks(t);
    const rootPhoto = (t.bg || []).some((p) => p.k === 'img');
    // a photo that filled the whole widget becomes one skeleton block over the widget's own background
    t.bg = rootPhoto ? [...fill(BG), ...fill(SKEL)] : plainBg(t);
    const L = (n, ax, ay, onPhoto, pw) => {
      if (isPlay(n) || isBadge(n)) return null;
      let photo = onPhoto;
      if (n.bg && n.bg.some((p) => p.k === 'img')) { n.bg = fill(SKEL); photo = true; }
      else if (n.bg && n.bg.length && n.bg.every((p) => p.k === 'lg')) return null;
      // gradients were only there for the photo, and untokenized fills (the avatar's backing) would show through
      else if (n.bg) n.bg = n.bg.filter((p) => p.k !== 'lg' && !(p.k === 's' && !p.v));
      if (n.vc) n.vc = markFix(n.vc);
      const v = photo ? BG : SKEL;
      if (kickerRow(n)) {
        const w = Math.min(96, Math.max(48, Math.round(n.k.reduce((s, c) => s + c.w, 0) * 0.5)));
        return { t: 'Fra', n: 'Kicker (placeholder)', x: n.x, y: n.y, w: n.w, h: n.h, k: [bar(0, (n.h - 9) / 2, w, 9, v)] };
      }
      if (n.tx) {
        const s = textOf(n);
        if (LABELS.includes(s)) return n;
        if (DATE.test(s)) {
          const right = ax + n.w / 2 > W0 / 2;
          return bar(right ? n.x + n.w - 32 : n.x, n.y + (n.h - 9) / 2, 32, 9, v);
        }
        const r0 = n.tx.r[0], lh = r0.lh || r0.z * 1.2;
        const lines = Math.max(1, Math.min(n.tx.ml || 99, Math.round(n.h / lh)));
        const k = [];
        for (let i = 0; i < lines; i++) {
          const last = i === lines - 1;
          const y = i * lh + (lh - 12) / 2;
          let w = n.w * (!last ? 0.96 : lines === 1 ? 0.7 : 0.6);
          for (const [mx, my, mw, mh] of mk) {
            if (ay + y < my + mh + 6 && ay + y + 12 > my - 6 && ax + w > mx - 12) w = Math.max(24, mx - 12 - ax);
          }
          k.push(bar(0, y, w, 12, v));
        }
        return { t: 'Fra', n: n.n + ' (placeholder)', x: n.x, y: n.y, w: n.w, h: n.h, op: undefined, k };
      }
      if (n.k) n.k = n.k.map((c) => L(c, ax + c.x, ay + c.y, photo, n.w)).filter(Boolean);
      return n;
    };
    t.k = (t.k || []).map((c) => L(c, c.x, c.y, rootPhoto, t.w)).filter(Boolean);
    return t;
  }

  // empty and error: the header stays (mark, wordmark, labels such as Saved, the date) and the message sits at the
  // bottom left, as in his Final section
  function message(t, state, kind) {
    const head = [];
    const rec = (n, ax, ay) => {
      if (isPlay(n) || isBadge(n)) return;
      if (n.svg) { if (HEAD_SVG.test(n.n) && ay < 48) head.push({ ...n, x: ax, y: ay, vc: markFix(n.vc) }); return; }
      if (n.tx) {
        const s = textOf(n);
        if (ay < 48 && (DATE.test(s) || LABELS.includes(s))) head.push({ ...n, x: ax, y: ay });
        return;
      }
      for (const c of n.k || []) rec(c, ax + c.x, ay + c.y);
    };
    for (const c of t.k || []) rec(c, c.x, c.y);
    const pad = t.w > 176 && t.L && t.L.p[3] >= 16 ? t.L.p[3] : 16;
    // a label that lost what stood to its left (the show avatar) moves to the edge
    for (const h of head) if (h.tx && !head.some((g) => g !== h && g.x < h.x - 1)) h.x = pad;
    // a widget whose top is only a floating mark gets his standard header instead: mark on the left, date on the right
    if (!head.some((h) => h.tx)) {
      const mark = Object.keys(W.svgs).find((k) => k.startsWith('8f439d'));
      head.length = 0;
      head.push({ t: 'Ins', n: 'Mark', x: pad, y: 16, w: 23, h: 14, svg: mark, vc: [['#fafafa', BOLD_ICON]] });
      head.push({ t: 'Tex', n: 'Date', x: t.w - pad - 80, y: 16, w: 80, h: 14,
        tx: { r: [{ s: 'Dec 7', f: 'Libre Franklin', w: 500, z: 14, lh: 14, c: '#8f8f8f', v: SEM + 'text/neutral/subtlest/default' }], al: 'RIGHT', av: 'TOP', ar: 'HEIGHT' } });
    }
    const msg = (MESSAGES[kind] || MESSAGES.articles)[state];
    return { n: t.n, t: t.t, x: 0, y: 0, w: t.w, h: t.h, r: t.r, clip: 1, bg: plainBg(t), k: [...head, { msg, x: pad, bottom: 16 }] };
  }

  // offline (Android): the stories it already has stay, and the date says when they were updated. A widget without a
  // date puts it in place of its first kicker (the show or the byline).
  function offline(t) {
    const UPD = 'Updated 2h ago';
    let done = false;
    const rec = (n) => {
      if (done) return;
      if (n.tx && DATE.test(textOf(n))) {
        n.tx.r = [{ ...n.tx.r[0], s: UPD }];
        n.tx.ar = 'WIDTH_AND_HEIGHT';
        n.w = Math.max(n.w, 110);
        done = true;
        return;
      }
      (n.k || []).forEach(rec);
    };
    rec(t);
    if (done) return t;
    const kick = (n) => {
      if (done || !n.k) return;
      const lab = n.L && n.L.d === 'H' && n.k.find((c) => c.tx && c.n === 'Label');
      if (lab && /^(Kicker|Byline)$/.test(n.n)) {
        lab.tx.r = [{ ...lab.tx.r[0], s: UPD }];
        n.k = [lab];
        done = true;
        return;
      }
      n.k.forEach(kick);
    };
    kick(t);
    return t;
  }

  function render(id, o = {}) {
    o = { look: 'dark', state: 'content', kind: 'articles', ...o };
    let t = W.trees[id];
    if (!t) return '';
    // the Android 4x4 copies with a longer list that scrolls, whenever there are stories to show
    const sc = W.trees[id + '+scroll'];
    if (sc && o.os === 'android' && (o.state === 'content' || o.state === 'offline') && o.scroll !== false) t = sc;
    if (o.state === 'offline') t = offline(structuredClone(t));
    else if (o.state === 'loading') t = loading(structuredClone(t));
    else if (o.state === 'empty' || o.state === 'error') t = message(structuredClone(t), o.state, o.kind);
    return node(t, o, t.w, true);
  }

  // Figma cuts a truncated title mid-word ("He’s Formed A Govern…"); the browser stops at the last whole word.
  // After the widgets are on the page this trims each one to the longest start that still fits, as Figma does.
  function fit(root) {
    root.querySelectorAll('p[data-cl]').forEach((p) => {
      const full = p.dataset.full || (p.dataset.full = p.textContent);
      p.textContent = full;
      const one = p.dataset.cl === '1';
      const over = () => (one ? p.scrollWidth > p.clientWidth + 1 : p.scrollHeight > p.clientHeight + 2);
      if (!p.clientWidth || !over()) return;
      let lo = 0, hi = full.length;
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        p.textContent = full.slice(0, mid).trimEnd() + '…';
        if (over()) hi = mid - 1; else lo = mid;
      }
      p.textContent = full.slice(0, lo).trimEnd() + '…';
    });
  }

  // the scroll bar shows while a list moves and fades out after; with a mouse, dragging the list scrolls it like a finger
  // (a quick drag scrolls; holding still first still picks the widget up, as the launcher does)
  document.addEventListener('scroll', (e) => {
    const sc = e.target;
    if (!sc.classList || !sc.classList.contains('wsc')) return;
    const bar = sc.nextElementSibling, ch = sc.clientHeight, sh = sc.scrollHeight;
    if (!bar || sh <= ch) return;
    const h = Math.max(24, (ch * ch) / sh);
    bar.style.height = h + 'px';
    bar.style.top = ((sc.scrollTop / (sh - ch)) * (ch - h)).toFixed(1) + 'px';
    bar.classList.add('on');
    clearTimeout(bar._t);
    bar._t = setTimeout(() => bar.classList.remove('on'), 500);
  }, true);
  document.addEventListener('pointerdown', (e) => {
    const sc = e.target.closest && e.target.closest('.wsc');
    if (!sc || e.pointerType === 'touch') return;
    const y0 = e.clientY, s0 = sc.scrollTop;
    let on = false;
    const move = (ev) => {
      if (sc.closest('.lift')) return;
      const d = ev.clientY - y0;
      if (!on && Math.abs(d) > 6) on = true;
      if (on) sc.scrollTop = s0 - d;
    };
    const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); };
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
  });

  window.WR = { render, fit, MESSAGES };
})();
