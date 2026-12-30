/* 첫 화면 대표 작업물 슬라이더. 배경, 주인공, 글자를 서로 다른 속도로 옮겨 깊이를 만듭니다.
   끌기 · 점 · 좌우 방향키로 넘기고, 손대기 전에는 7초마다 저절로 넘어갑니다. */
(function () {
  'use strict';
  var show = document.querySelector('.show'); if (!show) { return; }
  var all = function (s) { return Array.prototype.slice.call(show.querySelectorAll(s)); };
  var backs = all('[data-back]'), figs = all('[data-fig]'), texts = all('[data-text]'), dots = all('.show__dots button'), n = backs.length;
  var calm = matchMedia('(prefers-reduced-motion: reduce)').matches, fine = matchMedia('(hover:hover) and (pointer:fine)').matches;
  var pos = 0, to = 0, from = 0, t0 = 0, dur = 0, raf = 0, w = 1, down = null, moved = false, touched = false, over = false, mx = 0, my = 0, sx = 0, sy = 0;
  var twins = all('[data-twin]'); // 같은 주인공을 두 겹으로 나눠 그린 장(셀리맥스)은 똑같이 움직임
  // 틀 안에서 자르는 장(셀리맥스)의 긴 리본이 옆 장 위에 남지 않도록, 두 장의 경계선에서 함께 자름
  var lanes = all('.lane--in').map(function (l) { return { el: l, i: +l.querySelector('[data-twin]').getAttribute('data-twin') }; });
  // 새벽 눈밭(Healing Sound): 사람과 눈밭은 그대로 있고 올빼미만 마우스를 따라 크게 움직임. 날아가는 방향(오른쪽 위에서 왼쪽 아래)으로 들어오고 나감
  var owl = figs.map(function (f) { return f.querySelector('.owl'); });
  function near(i) { return ((i - pos + n / 2) % n + n) % n - n / 2; } // 가운데에서 떨어진 거리(-n/2 ~ n/2)
  function draw() {
    for (var i = 0; i < n; i++) {
      var d = near(i), a = Math.abs(d), on = a < 0.999;
      backs[i].style.visibility = figs[i].style.visibility = texts[i].style.visibility = on ? '' : 'hidden';
      if (!on) { continue; }
      // 오른쪽에서 들어오는 장이 위를 덮고, 나가는 장은 절반 속도로 물러남
      backs[i].style.zIndex = d > 0 ? 2 : 1;
      backs[i].style.transform = 'translate3d(' + (d > 0 ? d * w : d * w * 0.45).toFixed(1) + 'px,0,0)';
      figs[i].style.transform = owl[i] ? 'translate3d(' + (d * w * 1.25 + sx * 34).toFixed(1) + 'px,' + (-d * w * 0.3 + sy * 22).toFixed(1) + 'px,0) rotate(' + (sx * 1.5).toFixed(2) + 'deg)' : 'translate3d(' + (d * w * 1.25 + sx * 12).toFixed(1) + 'px,' + (sy * 7).toFixed(1) + 'px,0) rotate(' + (d * 5).toFixed(2) + 'deg)';
      texts[i].style.transform = 'translate3d(' + (d * w * 0.3).toFixed(1) + 'px,0,0)';
      texts[i].style.opacity = Math.max(0, 1 - a * 3.4).toFixed(3);
    }
    lanes.forEach(function (l) {
      var d = near(l.i), cut = (Math.min(1, Math.abs(d)) * 100).toFixed(3) + '%';
      l.el.style.clipPath = !d ? '' : d < 0 ? 'inset(0 ' + cut + ' 0 0 round var(--r,20px) 0 0 var(--r,20px))' : 'inset(0 0 0 ' + cut + ' round 0 var(--r,20px) var(--r,20px) 0)';
    });
    twins.forEach(function (t) { var f = figs[+t.getAttribute('data-twin')]; t.style.transform = f.style.transform; t.style.visibility = f.style.visibility; });
  }
  function mark() {
    var k = ((Math.round(to) % n) + n) % n;
    dots.forEach(function (b, i) { b.setAttribute('aria-current', i === k); });
    texts.forEach(function (t, i) { t.setAttribute('aria-hidden', i !== k); });
  }
  function tick(t) {
    raf = 0; var busy = false;
    if (dur) { var p = Math.max(0, Math.min(1, (t - t0) / dur)); pos = from + (to - from) * (1 - Math.pow(1 - p, 2.5)); if (p < 1) { busy = true; } else { dur = 0; pos = to; } }
    sx += (mx - sx) * 0.08; sy += (my - sy) * 0.08;
    if (Math.abs(mx - sx) + Math.abs(my - sy) > 0.004) { busy = true; }
    draw(); if (busy) { ask(); }
  }
  function ask() { if (!raf) { raf = requestAnimationFrame(tick); } }
  function go(k) { to = k; from = pos; t0 = performance.now(); dur = calm ? 1 : 720; /* 끝에서 오래 끌면 앞 장이 가는 선으로 남아 보임 */ mark(); ask(); }
  dots.forEach(function (b, i) { b.addEventListener('click', function () { touched = true; var d = i - ((Math.round(to) % n) + n) % n; if (d) { go(Math.round(to) + d); } }); });
  show.addEventListener('keydown', function (e) { var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); touched = true; go(Math.round(to) + d); } });
  show.addEventListener('pointerdown', function (e) { if (e.button || e.target.closest('.show__dots')) { return; } down = { x: e.clientX, y: e.clientY, p: pos, t: e.timeStamp, id: e.pointerId }; moved = false; });
  window.addEventListener('pointermove', function (e) {
    if (down && e.pointerId === down.id) {
      var dx = e.clientX - down.x;
      if (!moved && Math.abs(dx) > 6 && Math.abs(dx) > Math.abs(e.clientY - down.y)) { moved = touched = true; dur = 0; down.p = pos; down.x = e.clientX; dx = 0; show.classList.add('is-drag'); try { show.setPointerCapture(e.pointerId); } catch (x) {} }
      if (moved) { pos = down.p - Math.max(-1, Math.min(1, dx / w)); ask(); }
    } else if (fine && !calm && over) { var r = show.getBoundingClientRect(); mx = -((e.clientX - r.left) / r.width - 0.5) * 2; my = -((e.clientY - r.top) / r.height - 0.5) * 2; ask(); }
  });
  function up(e) {
    if (!down || e.pointerId !== down.id) { return; }
    var dx = e.clientX - down.x, fast = Math.abs(dx) / Math.max(1, e.timeStamp - down.t) > 0.35, base = Math.round(down.p);
    down = null; show.classList.remove('is-drag'); if (!moved) { return; }
    go(e.type !== 'pointercancel' && (Math.abs(dx) > w * 0.16 || (fast && Math.abs(dx) > 24)) ? base + (dx < 0 ? 1 : -1) : base);
  }
  window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  show.addEventListener('click', function (e) { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true);
  show.addEventListener('dragstart', function (e) { e.preventDefault(); });
  show.addEventListener('pointerenter', function () { over = true; }); show.addEventListener('pointerleave', function () { over = false; mx = my = 0; ask(); });
  function size() { w = show.clientWidth; draw(); }
  window.addEventListener('resize', size); size(); mark();
  if (!calm) { setInterval(function () { if (!touched && !over && !down && !document.hidden && !show.contains(document.activeElement) && window.pageYOffset < show.offsetHeight * 0.6) { go(Math.round(to) + 1); } }, 7000); }
})();

/* 함께한 기업 로고: 타이틀 오른쪽에서 첫 화면의 작업물처럼 비스듬히 흐르는 벽을 만듭니다(PC).
   로고는 아래의 한 줄 목록에서 가져오므로, 로고를 바꿀 때는 index.html의 목록만 고치면 됩니다. */
(function () {
  'use strict';
  var box = document.querySelector('.brands'), intro = box && box.querySelector('.brands__intro'); if (!intro) { return; }
  var logos = [].map.call(box.querySelectorAll('.brands__track li:not([aria-hidden]) img'), function (im) { return im.getAttribute('src'); });
  var wall = document.createElement('div'), inner = document.createElement('div'), COLS = 6, each = Math.floor(logos.length / 3);
  wall.className = 'brands__wall'; inner.className = 'brands__cols'; wall.setAttribute('aria-hidden', 'true');
  for (var k = 0; k < COLS; k++) {
    var col = document.createElement('div'), set = logos.slice((k % 3) * each, (k % 3 + 1) * each), cut = k > 2 ? Math.floor(each / 2) : 0; // 같은 로고가 한눈에 두 번 보이지 않게 시작을 엇갈림
    set = set.slice(cut).concat(set.slice(0, cut));
    set.concat(set).forEach(function (s) { var im = new Image(); im.alt = ''; im.width = im.height = 200; im.loading = 'lazy'; im.decoding = 'async'; im.src = s; col.appendChild(im); });
    inner.appendChild(col);
  }
  wall.appendChild(inner); intro.appendChild(wall); box.classList.add('is-wall');
  // 모바일: 로고를 절반씩 나눈 두 줄. 윗줄 14개, 아랫줄 13개 (개수가 바뀌면 css의 시간도 개수 x 2.7초로 맞춤)
  var rows = document.createElement('div'), half = Math.ceil(logos.length / 2);
  rows.className = 'brands__rows'; rows.setAttribute('aria-hidden', 'true');
  [logos.slice(0, half), logos.slice(half)].forEach(function (set) {
    var row = document.createElement('div');
    set.concat(set).forEach(function (s) { var im = new Image(); im.alt = ''; im.width = im.height = 200; im.decoding = 'async'; im.src = s; row.appendChild(im); });
    rows.appendChild(row);
  });
  box.appendChild(rows); box.classList.add('is-rows');
})();

/* 모바일 햄버거 메뉴: 항목을 누르거나 Esc를 누르거나 PC 폭으로 넓어지면 닫힘 */
(function () {
  'use strict';
  var root = document.documentElement, btn = document.querySelector('.nav__open'), menu = document.getElementById('menu'), rest = document.querySelectorAll('main,footer'); if (!btn || !menu) { return; }
  function set(on) {
    root.classList.toggle('is-menu', on); btn.setAttribute('aria-expanded', on); btn.setAttribute('aria-label', on ? '메뉴 닫기' : '메뉴 열기');
    [].forEach.call(rest, function (e) { e.inert = on; }); // 열려 있는 동안 뒤쪽 화면은 눌리지 않게 함
  }
  function open() { return root.classList.contains('is-menu'); }
  btn.addEventListener('click', function () { set(!open()); });
  document.querySelector('.nav').addEventListener('click', function (e) { if (open() && e.target.closest('a')) { set(false); } });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && open()) { set(false); btn.focus(); } });
  matchMedia('(min-width:768px)').addEventListener('change', function (e) { if (e.matches) { set(false); } });
})();
