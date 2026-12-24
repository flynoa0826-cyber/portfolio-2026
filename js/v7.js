/* 브랜드 로고 띠: 오른쪽에서 왼쪽으로 초당 80px 등속 이동.
   가운데는 선명하고 양끝으로 갈수록 작아지며 흐려집니다. 클릭·드래그는 받지 않습니다.
   마우스가 올라가면 흐름이 느려지고, 커서 가까운 로고가 살짝 커지며 떠오릅니다. */
(function () {
  'use strict';
  var wrap = document.querySelector('.marquee');
  if (!wrap) { return; }
  var track = wrap.querySelector('.marquee__track');
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { wrap.classList.add('is-static'); return; }
  var base = Array.prototype.slice.call(track.children);
  base.forEach(function (li) { var c = li.cloneNode(true); c.setAttribute('aria-hidden', 'true'); track.appendChild(c); });
  var items = Array.prototype.slice.call(track.children);
  var W = 0, H = 0, D = 0, step = 0, total = 0, A = 0, U = 0, half = 0, rowOff = 0;
  function measure() {
    W = wrap.clientWidth; H = wrap.clientHeight; D = items[0].offsetWidth;
    step = D * (139 / 141) * (W < 768 ? 0.99 : 1); if (W < 768) { step = 87; }
    total = step * items.length; half = W / 2; A = half / Math.sin(Math.PI / 3); U = A * Math.PI / 3; rowOff = H * 0.2;
  }
  var offset = 0, last = 0, running = false, raf = 0;
  var mx = -9999, my = -9999, hover = 0, speed = 80;
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (fine) {
    wrap.addEventListener('pointermove', function (e) { var r = wrap.getBoundingClientRect(); var z = r.width / wrap.clientWidth || 1; mx = (e.clientX - r.left) / z; my = (e.clientY - r.top) / z; hover = 1; });
    wrap.addEventListener('pointerleave', function () { hover = 0; mx = -9999; my = -9999; });
  }
  function draw() {
    for (var i = 0; i < items.length; i++) {
      var u = ((i * step - offset) % total + total) % total - total / 2;
      var au = Math.abs(u), sign = u < 0 ? -1 : 1, s, x;
      if (au < U) { s = Math.cos(au / A); x = half + sign * A * Math.sin(au / A); }
      else { s = 0.5; x = half + sign * (half + (au - U) * 0.5); }
      var el = items[i];
      if (x < -D || x > W + D) { el.style.visibility = 'hidden'; continue; }
      var y = H / 2 + (i % 2 ? rowOff : -rowOff) * s;
      var k = (1 - s) / 0.5;
      var dx = x - mx, dy = y - my, dist = Math.sqrt(dx * dx + dy * dy), R = D * 1.7;
      var f = dist < R ? (1 - dist / R) : 0; f = f * f * (3 - 2 * f);
      if (f > 0) { s = s * (1 + 0.2 * f); y -= 8 * f; x += dx / (dist || 1) * 6 * f; k = k * (1 - f); }
      el.style.visibility = 'visible';
      el.style.transform = 'translate3d(' + (x - D / 2).toFixed(1) + 'px,' + (y - D / 2).toFixed(1) + 'px,0) scale(' + s.toFixed(3) + ')';
      el.style.opacity = (1 - 0.5 * k).toFixed(2);
      el.style.filter = k > 0.12 ? 'blur(' + (k * (W < 768 ? 6 : 10)).toFixed(1) + 'px)' : 'none';
      el.style.zIndex = String(Math.round(s * 100));
      el.style.boxShadow = f > 0.02 ? '0 ' + (14 + 14 * f).toFixed(0) + 'px ' + (28 + 20 * f).toFixed(0) + 'px -12px rgba(22,28,45,' + (0.18 + 0.14 * f).toFixed(2) + '), 0 3px 8px rgba(22,28,45,.06)' : '';
    }
  }
  function frame(now) {
    if (!running) { return; }
    var dt = Math.min(64, now - last); last = now;
    speed += ((hover ? 24 : 80) - speed) * Math.min(1, dt / 300);
    offset = (offset + speed * dt / 1000) % total;
    draw(); raf = window.requestAnimationFrame(frame);
  }
  function start() { if (running) { return; } running = true; last = performance.now(); raf = window.requestAnimationFrame(frame); }
  function stop() { running = false; window.cancelAnimationFrame(raf); }
  measure(); draw();
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (en) { if (en[0].isIntersecting && !document.hidden) { start(); } else { stop(); } }, { rootMargin: '100px' }).observe(wrap);
  } else { start(); }
  document.addEventListener('visibilitychange', function () { if (document.hidden) { stop(); } });
  window.addEventListener('resize', function () { measure(); draw(); });
})();
