/* احتفال ٢٠٢٧ · ألعاب نارية ذهبية أول ما حد يدخل الموقع.
   ٥ ثواني بس وبعدين الطبقة بتتشال خالص، والزرار والنقر بيعدّي عادي (pointer-events:none).
   مرة واحدة في اليوم لكل زائر، ومش بيشتغل خالص لو الزائر طالب تقليل الحركة.
   نهاية الاحتفال = نفس لحظة وقفة الثلج بالظبط، والتاريخ بيتقرا من snow.js نفسه. */
(function () {
  var KEY = 'fw84', DUR = 5000, FADE_AT = 4400;

  /* نفس لحظة وقفة الثلج: بناخدها من snow.js (window.__snow84Cutoff) ومش مكتوبة هنا تاني،
     عشان الاتنين يقفوا مع بعض ومفيش تاريخين يبعدوا عن بعض. لو الثلج مش محمّل منعملش حاجة. */
  var CUTOFF = window.__snow84Cutoff;
  if (typeof CUTOFF !== 'number' || !isFinite(CUTOFF)) return;
  if (Date.now() >= CUTOFF) return;

  try { if (matchMedia('(prefers-reduced-motion: reduce)').matches) return; } catch (e) {}

  /* مرة واحدة في اليوم (بتوقيت القاهرة) */
  var day;
  try { day = new Date().toLocaleDateString('en-CA', { timeZone: 'Africa/Cairo' }); }
  catch (e) { day = new Date().toDateString(); }
  try { if (sessionStorage.getItem(KEY) === day) return; } catch (e) { return; }
  try { sessionStorage.setItem(KEY, day); } catch (e) {}

  var CSS =
    '.ny84{position:fixed;inset:0;z-index:58;pointer-events:none;overflow:hidden;contain:strict;' +
      'opacity:1;transition:opacity .5s ease}' +
    '.ny84 *{pointer-events:none}' +
    '.ny84.out{opacity:0}' +
    '.ny84-pool{position:absolute;inset:-8%;opacity:0;transition:opacity .5s ease;' +
      'background:radial-gradient(50% 42% at 50% 45%,rgba(4,26,34,.56) 0%,rgba(4,26,34,.4) 36%,' +
      'rgba(4,26,34,.16) 60%,rgba(4,26,34,0) 78%)}' +
    '.ny84.on .ny84-pool{opacity:1}' +
    '.ny84 canvas{position:absolute;inset:0;width:100%;height:100%}' +
    '.ny84-mid{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;' +
      'justify-content:center;gap:10px;padding:0 16px;text-align:center}' +
    '.ny84-year{font-family:Cairo,Tahoma,sans-serif;font-weight:800;line-height:1;' +
      'font-size:clamp(96px,34vw,190px);letter-spacing:.01em;' +
      'background:linear-gradient(180deg,#fff4cf 0%,#ffdf8d 34%,#ffc857 62%,#e19b21 100%);' +
      '-webkit-background-clip:text;background-clip:text;color:transparent;' +
      'filter:drop-shadow(0 8px 26px rgba(255,196,70,.42)) drop-shadow(0 1px 1px rgba(255,240,200,.7));' +
      'opacity:0;transform:scale(.84);' +
      'transition:opacity .4s ease,transform .55s cubic-bezier(.2,.9,.3,1.1)}' +
    '.ny84-year.on{opacity:1;transform:scale(1)}' +
    '.ny84-msg{font-family:Cairo,Tahoma,sans-serif;font-weight:700;line-height:1.5;' +
      'font-size:clamp(15px,2.3vw,21px);color:var(--ink,#0b2a38);' +
      'background:color-mix(in srgb,var(--card,#fff) 90%,transparent);' +
      'border:1px solid rgba(255,200,87,.7);border-radius:999px;padding:9px 22px;' +
      'box-shadow:0 10px 28px rgba(4,26,34,.16);opacity:0;transform:translateY(10px);' +
      'transition:opacity .4s ease,transform .4s ease}' +
    '.ny84-msg.on{opacity:1;transform:none}' +
    '@media (prefers-reduced-motion:reduce){.ny84{display:none}}';

  var st = document.createElement('style');
  st.id = 'ny84-style';
  st.textContent = CSS;
  document.head.appendChild(st);

  var root = document.createElement('div');
  root.className = 'ny84';
  root.setAttribute('aria-hidden', 'true');
  root.innerHTML =
    '<div class="ny84-pool"></div><canvas></canvas>' +
    '<div class="ny84-mid"><div class="ny84-year">2027</div>' +
    '<div class="ny84-msg">كل سنة وأنت طيب - دفعة 84</div></div>';
  document.body.appendChild(root);

  var cv = root.querySelector('canvas'), ctx = cv.getContext('2d');
  var year = root.querySelector('.ny84-year'), msg = root.querySelector('.ny84-msg');
  var W = 0, H = 0, parts = [], flashes = [], last = 0, started = 0, raf = 0, dead = false;

  function size() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = root.clientWidth || window.innerWidth;
    H = root.clientHeight || window.innerHeight;
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  size();
  window.addEventListener('resize', size);

  var GOLD = ['#ffeec2', '#ffdf8d', '#ffc857', '#f2b13c', '#fff6dd'];

  function burst(cx, cy, t, power) {
    flashes.push({ x: cx, y: cy, t0: t, life: 380, r: 26 * power });
    var scale = Math.min(W, H) / 760 + 0.5;
    var n = Math.round(62 * power + 18);
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2;
      var sp = (0.09 + Math.random() * 0.3) * power * scale;
      parts.push({
        x: cx, y: cy, px: cx, py: cy,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 0.015 * scale,
        t0: t, life: 820 + Math.random() * 760,
        c: GOLD[(Math.random() * GOLD.length) | 0],
        w: 1.1 + Math.random() * 1.5
      });
    }
  }

  function hexA(h, a) {
    var r = parseInt(h.slice(1, 3), 16), g = parseInt(h.slice(3, 5), 16), b = parseInt(h.slice(5, 7), 16);
    return 'rgba(' + r + ',' + g + ',' + b + ',' + a.toFixed(3) + ')';
  }

  var B1 = 340, B2 = 1320, B3 = 2300, T_YEAR = 2320, T_MSG = 3120;
  var fired1 = false, fired2 = false, fired3 = false, faded = false;

  function stop() {
    if (dead) return;
    dead = true;
    cancelAnimationFrame(raf);
    window.removeEventListener('resize', size);
    if (root.parentNode) root.parentNode.removeChild(root);
    if (st.parentNode) st.parentNode.removeChild(st);
    try { delete window.__ny84; } catch (e) { window.__ny84 = null; }
  }

  function frame(now) {
    if (dead) return;
    var t = now - started;
    if (t >= DUR) { stop(); return; }

    if (!fired1 && t >= B1) { fired1 = true; burst(W * 0.29, H * 0.33, t, 1); }
    if (!fired2 && t >= B2) { fired2 = true; burst(W * 0.71, H * 0.3, t, 0.92); }
    if (!fired3 && t >= B3) { fired3 = true; burst(W * 0.5, H * 0.42, t, 1.15); }
    if (t >= T_YEAR && !year.classList.contains('on')) year.classList.add('on');
    if (t >= T_MSG && !msg.classList.contains('on')) msg.classList.add('on');
    if (t >= FADE_AT && !faded) { faded = true; root.classList.add('out'); }

    var dt = Math.min(48, last ? now - last : 16);
    last = now;

    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';

    for (var i = flashes.length - 1; i >= 0; i--) {
      var f = flashes[i], fa = t - f.t0;
      if (fa > f.life) { flashes.splice(i, 1); continue; }
      var fk = 1 - fa / f.life;
      var rr = f.r + (1 - fk) * f.r * 5;
      var g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, rr);
      g.addColorStop(0, hexA('#fff0c4', 0.55 * fk));
      g.addColorStop(0.45, hexA('#ffc857', 0.22 * fk));
      g.addColorStop(1, hexA('#ffc857', 0));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(f.x, f.y, rr, 0, Math.PI * 2); ctx.fill();
    }

    for (var j = parts.length - 1; j >= 0; j--) {
      var p = parts[j], age = t - p.t0;
      if (age > p.life) { parts.splice(j, 1); continue; }
      if (age < 0) continue;
      p.px = p.x; p.py = p.y;
      p.vy += 0.00017 * dt;
      p.vx *= 0.9985; p.vy *= 0.9985;
      p.x += p.vx * dt; p.y += p.vy * dt;
      var k = 1 - age / p.life;
      ctx.strokeStyle = hexA(p.c, Math.max(0, k) * 0.9);
      ctx.lineWidth = p.w * (0.35 + 0.65 * k);
      ctx.beginPath();
      ctx.moveTo(p.px, p.py);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }

    ctx.globalCompositeOperation = 'source-over';
    raf = requestAnimationFrame(frame);
  }

  window.__ny84 = { el: root, startsAt: 0, endsAt: DUR };

  requestAnimationFrame(function (now) {
    if (dead) return;
    started = now;
    window.__ny84.startsAt = Date.now();
    root.classList.add('on');
    raf = requestAnimationFrame(frame);
  });
  setTimeout(stop, DUR + 200);
})();
