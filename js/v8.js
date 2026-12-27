/* V8 스크롤 움직임. 스크롤 위치에 맞춰 요소가 제자리로 올라옵니다.
   data-rise="px": 아래에서 시작하는 거리 (카드·목록은 낱개가 아니라 묶음에 붙여야 간격이 유지됨)
   data-solid: 투명도는 바꾸지 않음 / data-drift="시작,끝": 화면을 지나는 동안 이동
   '동작 줄이기' 설정이면 모두 멈춘 상태로 보여 줍니다. */
(function () {
  'use strict';
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { return; }
  document.documentElement.classList.add('motion');
  var $ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
  var rises = $('[data-rise]').map(function (el) { return { el: el, d: +el.dataset.rise, solid: 'solid' in el.dataset }; });
  var drifts = $('[data-drift]').map(function (el) { var v = el.dataset.drift.split(','); return { el: el, a: +v[0], b: +v[1] }; });
  var hero = document.querySelector('.hero__card'), wall = document.querySelector('[data-hero="wall"]'), copy = document.querySelector('[data-hero="content"]');
  var works = document.querySelector('.works'), mids = $('.work--c2'), sides = $('.work--c1,.work--c3');
  var closing = document.querySelector('.closing'), pa = document.querySelector('.closing__a'), pb = document.querySelector('.closing__b');
  var mark = document.querySelector('[data-wordmark]'), foot = document.querySelector('.contact');
  var vh = 0, max = 0, pc = true, m = {}, ticking = false;
  function top(el) { var y = 0; while (el) { y += el.offsetTop; el = el.offsetParent; } return y; }
  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function measure() {
    vh = window.innerHeight; pc = window.innerWidth >= 768; max = document.documentElement.scrollHeight - vh;
    rises.forEach(function (r) { r.t = top(r.el); r.end = Math.min(r.t - vh * (pc ? 0.62 : 0.82), max); r.start = Math.min(r.t - vh * 1.02, r.end - 1); r.far = pc ? r.d : Math.min(48, r.d * 0.4); });
    drifts.forEach(function (r) { var p = r.el.parentNode; r.t = top(p); r.h = p.offsetHeight; r.k = p.offsetWidth / 1200; });
    m.hero = hero.offsetHeight; m.wt = top(works); m.wh = works.offsetHeight; m.ct = top(closing); m.ch = closing.offsetHeight; m.ft = top(foot);
    if (!pc) { mids.concat(sides).forEach(function (c) { c.style.removeProperty('--wy'); }); }
    draw();
  }
  function draw() {
    ticking = false;
    var y = Math.max(0, window.pageYOffset);
    if (y < m.hero + 200) {
      wall.style.setProperty('--hy', (y * 0.42).toFixed(1) + 'px');
      copy.style.setProperty('--hy', Math.round(y * -0.14) + 'px');
    }
    rises.forEach(function (r) {
      var p = r.start < 0 ? 1 : clamp((y - r.start) / (r.end - r.start));
      var v = r.far * (1 - p);
      if (v === r.v) { return; } r.v = v;
      r.el.style.transform = v ? 'translate3d(0,' + v.toFixed(1) + 'px,0)' : '';
      if (!r.solid) { r.el.style.opacity = p < 1 ? Math.min(1, p * 1.3).toFixed(3) : ''; }
    });
    drifts.forEach(function (r) {
      var p = clamp((y + vh - r.t) / (vh + r.h));
      r.el.style.transform = 'translate3d(0,' + ((r.a + (r.b * (pc ? 1 : 0.35) - r.a) * p) * r.k).toFixed(1) + 'px,0)';
    });
    if (pc && y + vh > m.wt - 200 && y < m.wt + m.wh + 200) {
      // 스크롤하면 가운데 열은 위로, 양쪽 열은 아래로. 양쪽은 제목이 화면을 벗어날 때부터 움직여 제목 아래 여백을 지킴
      var k = Math.min(1, works.offsetWidth / 1200), end = m.wt + m.wh - vh, s0 = m.wt - 120;
      var up = Math.round(300 * (1 - clamp((y + vh - m.wt) / Math.max(1, m.wh))) * k) + 'px';
      var down = Math.round(240 * clamp((y - s0) / Math.max(1, end - s0)) * k) + 'px';
      mids.forEach(function (c) { c.style.setProperty('--wy', up); });
      sides.forEach(function (c) { c.style.setProperty('--wy', down); });
    }
    var cp = clamp((y + vh - m.ct) / (vh + m.ch)), s = pc ? 1 : 0.3;
    pa.style.transform = 'translate3d(0,' + ((220 - 400 * cp) * s).toFixed(1) + 'px,0) rotate(' + (cp * 90).toFixed(1) + 'deg)';
    pb.style.transform = 'translate3d(0,' + ((-260 + 460 * cp) * s).toFixed(1) + 'px,0) rotate(' + (cp * -90).toFixed(1) + 'deg)';
    var fp = clamp((y + vh - m.ft) / Math.max(1, max + vh - m.ft));
    mark.style.transform = 'translate3d(0,' + ((1 - fp) * (pc ? 300 : 60)).toFixed(1) + 'px,0)';
  }
  function ask() { if (!ticking) { ticking = true; window.requestAnimationFrame(draw); } }
  measure();
  window.addEventListener('scroll', ask, { passive: true });
  window.addEventListener('resize', measure);
  window.addEventListener('load', measure);
  if (document.fonts && document.fonts.ready) { document.fonts.ready.then(measure); }
})();
