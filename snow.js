/* ثلج خفيف أول ٧ ثواني من دخول الموقع — مرة واحدة في الجلسة.
   ندفة سداسية حقيقية (SVG واحدة مشتركة)، والحركة transform بس، والطبقة pointer-events:none. */
(function () {
  var KEY = 'snow84', DUR = 7000, FADE = 500, N = 20;

  /* نهاية الثلج: أول ما الساعة تدخل 00:00 القاهرة يوم ٦ يناير 2027
     (= 2027-01-05T22:00:00Z، يعني آخر لحظة في يوم ٥ يناير) الثلج بيقف لوحده،
     ومش بيرجع تاني بعد كده. */
  var CUTOFF = Date.UTC(2027, 0, 5, 22, 0, 0);
  /* نفس اللحظة دي بتقراها كمان طبقة احتفال ٢٠٢٧ (fireworks.js) من هنا،
     عشان الثلج والاحتفال يقفوا مع بعض ومفيش تاريخين يبعدوا عن بعض. */
  window.__snow84Cutoff = CUTOFF;
  if (Date.now() >= CUTOFF) return;

  try { if (sessionStorage.getItem(KEY)) return; } catch (e) { return; }
  try { if (matchMedia('(prefers-reduced-motion: reduce)').matches) return; } catch (e) {}

  var FLAKE = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cdefs%3E%3Cg id='a'%3E%3Cpath d='M12 2.3V21.7'/%3E%3Cpath d='M12 5.2 9.5 2.9M12 5.2 14.5 2.9'/%3E%3Cpath d='M12 8.2 9.5 5.9M12 8.2 14.5 5.9'/%3E%3C/g%3E%3Cg id='f'%3E%3Cuse href='%23a'/%3E%3Cuse href='%23a' transform='rotate(60 12 12)'/%3E%3Cuse href='%23a' transform='rotate(120 12 12)'/%3E%3Cuse href='%23a' transform='rotate(180 12 12)'/%3E%3Cuse href='%23a' transform='rotate(240 12 12)'/%3E%3Cuse href='%23a' transform='rotate(300 12 12)'/%3E%3C/g%3E%3Cfilter id='b' x='-50%25' y='-50%25' width='200%25' height='200%25'%3E%3CfeGaussianBlur stdDeviation='1.05'/%3E%3C/filter%3E%3C/defs%3E%3Cg stroke-linecap='round' fill='none'%3E%3Cuse href='%23f' stroke='%2304202c' stroke-opacity='.62' stroke-width='4.4' filter='url(%23b)'/%3E%3Cuse href='%23f' stroke='%23ffffff' stroke-width='2.2'/%3E%3C/g%3E%3C/svg%3E";

  var CSS =
    '.snow84{position:fixed;inset:0;z-index:55;pointer-events:none;overflow:hidden;contain:strict;' +
      'opacity:0;transition:opacity .5s linear}' +
    '.snow84 i{position:absolute;top:-9vh;display:block;' +
      'background:url("' + FLAKE + '") center/100% 100% no-repeat;' +
      'will-change:transform;animation-name:snow84f;animation-timing-function:linear;' +
      'animation-iteration-count:infinite}' +
    '@keyframes snow84f{' +
      '0%{transform:translate3d(0,0,0) rotate(0deg)}' +
      '50%{transform:translate3d(calc(var(--dx,0px) * .5 + var(--sw,0px)),58vh,0) rotate(calc(var(--rot,180deg) * .5))}' +
      '100%{transform:translate3d(var(--dx,0px),122vh,0) rotate(var(--rot,180deg))}}' +
    '@media (prefers-reduced-motion:reduce){.snow84{display:none}}';

  var st = document.createElement('style');
  st.id = 'snow84-style';
  st.textContent = CSS;
  document.head.appendChild(st);

  var wrap = document.createElement('div');
  wrap.className = 'snow84';
  wrap.setAttribute('aria-hidden', 'true');
  var frag = document.createDocumentFragment();
  for (var i = 0; i < N; i++) {
    var f = document.createElement('i');
    /* ٣ ندف كبيرة للعمق، والباقي ١٢-١٩ بكسل */
    var big = i < 3;
    var size = big ? (20 + Math.random() * 5) : (11 + Math.random() * 7);
    var dur = (big ? 11000 : 9000) + Math.random() * 5000;
    var left = (Math.random() * 96).toFixed(2);
    var o = big ? (0.45 + Math.random() * 0.2) : (0.7 + Math.random() * 0.28);
    var dx = ((Math.random() * 2 - 1) * 16).toFixed(0);
    var sw = ((Math.random() * 2 - 1) * 14).toFixed(0);
    var rot = ((Math.random() < 0.5 ? -1 : 1) * (90 + Math.random() * 300)).toFixed(0);
    f.style.cssText = 'left:' + left + '%;width:' + size.toFixed(1) + 'px;height:' + size.toFixed(1) +
      'px;opacity:' + o.toFixed(2) + ';--dx:' + dx + 'px;--sw:' + sw + 'px;--rot:' + rot + 'deg;' +
      'animation-duration:' + dur.toFixed(0) + 'ms;animation-delay:-' + (Math.random() * dur).toFixed(0) + 'ms';
    frag.appendChild(f);
  }
  wrap.appendChild(frag);
  document.body.appendChild(wrap);
  try { sessionStorage.setItem(KEY, '1'); } catch (e) {}

  /* الخمس ثواني بتبدأ لما أول كارت قسم يظهر على الشاشة (أو ٤ ثواني كحد أقصى)،
     عشان الثلج كله يبان على المحتوى مش على شاشة فاضية */
  var started = false;
  function begin() {
    if (started) return;
    started = true;
    requestAnimationFrame(function () { wrap.style.opacity = '1'; });
    setTimeout(function () { wrap.style.opacity = '0'; }, DUR);
    setTimeout(function () {
      if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
      if (st.parentNode) st.parentNode.removeChild(st);
    }, DUR + FADE + 60);
    window.__snow84 = { el: wrap, startsAt: Date.now(), endsAt: DUR + FADE };
  }
  var app = document.getElementById('app');
  var shown = function () { return !!(app && app.querySelector('.sec')); };
  if (shown()) begin();
  else {
    var mo = null;
    if (app && window.MutationObserver) {
      mo = new MutationObserver(function () { if (shown()) { mo.disconnect(); begin(); } });
      mo.observe(app, { childList: true, subtree: true });
    }
    setTimeout(begin, 4000);
  }
})();
