/* 홀로그램 배경 (WebGL). 어두운 바탕에 홀로그램 포일(청록·핑크·연보라·노랑)이 비단처럼 접혀 흐르는 형태이며,
   마우스 위치에 전구보다 조금 큰 조명이 놓여 그 주변만 밝아지고, 반사광과 색이 따라 움직입니다.
   마우스가 없을 때(모바일 등)는 조명이 천천히 스스로 움직입니다.
   히어로와 하단 연락 영역에서 같은 셰이더를 씁니다. */
(function () {
  'use strict';

  var VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  var FS = [
    'precision highp float;',
    'uniform vec2 r;uniform float t;uniform float sc;uniform vec2 m;',
    'float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453123);}',
    'float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);',
    ' return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}',
    'float sfbm(vec2 p){return noise(p)*.62+noise(p*2.03+vec2(3.1,7.7))*.28+noise(p*4.1+vec2(9.4,1.3))*.10;}',
    'float hm(vec2 p,float tt){vec2 w=vec2(sfbm(p+vec2(0.,tt)),sfbm(p+vec2(5.2,-tt)));return sfbm(p*1.1+2.4*w+vec2(tt*.5,0.));}',
    'float tri(float d){d=abs(fract(d+.5)-.5);return max(0.,1.-4.*d);}',
    'vec3 foil(float x){return vec3(.35,.92,.96)*tri(x)+vec3(1.,.40,.90)*tri(x-.25)+vec3(.72,.62,1.)*tri(x-.5)+vec3(1.,.96,.56)*tri(x-.75);}',
    'void main(){',
    ' vec2 uv=(gl_FragCoord.xy-.5*r)/r.y;',
    ' float tt=t*.05;',
    ' vec2 p=vec2(dot(uv,vec2(.8,.6))*.75,dot(uv,vec2(-.6,.8))*2.1)/sc*1.25;',
    ' float e=.012;',
    ' float h0=hm(p,tt);float hx=hm(p+vec2(e,0.),tt);float hy=hm(p+vec2(0.,e),tt);',
    ' vec2 gp=vec2(hx-h0,hy-h0)/e;',
    ' vec2 gr=vec2(gp.x*.8*.75-gp.y*.6*2.1,gp.x*.6*.75+gp.y*.8*2.1);',
    ' vec3 nn=normalize(vec3(-gr*.5,1.));',
    ' vec3 lv=vec3(m-uv,.3);float d2=dot(lv.xy,lv.xy);vec3 l=normalize(lv);',
    ' float att=exp(-d2*7.59);',
    ' vec3 hv=normalize(l+vec3(0.,0.,1.));',
    ' float dif=max(dot(nn,l),0.);',
    ' float spec=pow(max(dot(nn,hv),0.),60.);',
    ' float dg=max(dot(nn,normalize(vec3(-.35,.5,.8))),0.);',
    ' float ph=h0*1.75+dot(nn.xy,vec2(.9,.7))*.8+tt*.4+att*.1;',
    ' vec3 col=foil(ph);',
    ' col=mix(col,vec3(1.),.10);',
    ' col*=(.74+.34*dg)*(.10+1.0*att*(.55+.45*dif));',
    ' float crease=pow(1.-abs(sin(h0*10.+tt)),14.);',
    ' col+=foil(ph+.25)*crease*(.05+.30*att);',
    ' col+=vec3(1.)*pow(dg,18.)*(.02+.22*att)+vec3(1.)*spec*att*1.1;',
    ' col+=vec3(1.,.98,.94)*exp(-d2*45.6)*.04;',
    ' col+=(hash(gl_FragCoord.xy+fract(t)*91.)-.5)*.045;',
    ' gl_FragColor=vec4(clamp(col,0.,1.),1.);',
    '}'
  ].join('\n');

  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var smallScreen = window.matchMedia && window.matchMedia('(max-width: 639px)').matches;
  var finePointer = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var wideFine = window.matchMedia ? window.matchMedia('(hover: hover) and (pointer: fine) and (min-width: 1024px)') : { matches: false };

  function createHolo(wrap) {
    var canvas = wrap.querySelector('canvas');
    var seed = parseFloat(wrap.getAttribute('data-seed')) || 40;
    var gl = null;
    try {
      gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' }) ||
           canvas.getContext('experimental-webgl');
    } catch (e) { gl = null; }
    if (!gl) { wrap.classList.add('is-fallback'); return null; }

    function compile(type, src) {
      var s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { throw new Error(gl.getShaderInfoLog(s) || 'shader'); }
      return s;
    }

    var prog, uR, uT, uS, uM;
    try {
      prog = gl.createProgram();
      gl.attachShader(prog, compile(gl.VERTEX_SHADER, VS));
      gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FS));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { throw new Error(gl.getProgramInfoLog(prog) || 'link'); }
      gl.useProgram(prog);
      var buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      var loc = gl.getAttribLocation(prog, 'p');
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      uR = gl.getUniformLocation(prog, 'r');
      uT = gl.getUniformLocation(prog, 't');
      uS = gl.getUniformLocation(prog, 'sc');
      uM = gl.getUniformLocation(prog, 'm');
    } catch (e) {
      wrap.classList.add('is-fallback');
      return null;
    }

    /* 조명에서 먼 글자는 뿌옇게, 가까운 글자는 선명하게. 그림자는 조명 반대쪽으로 생깁니다 (마우스가 있는 기기에서만) */
    var blurEls = (!reduceMotion && finePointer) ? Array.prototype.slice.call(wrap.parentNode.querySelectorAll('[data-blur]')) : [];
    var state = { time: seed, last: 0, raf: 0, visible: false, mx: 0, my: 0, tx: 0, ty: 0, pointer: false };

    function resize() {
      var dpr = Math.min(window.devicePixelRatio || 1, smallScreen ? 1 : 1.5);
      var w = Math.max(1, Math.round(canvas.clientWidth * dpr));
      var h = Math.max(1, Math.round(canvas.clientHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        gl.viewport(0, 0, w, h);
      }
    }

    function draw() {
      resize();
      gl.uniform2f(uR, canvas.width, canvas.height);
      gl.uniform1f(uT, state.time);
      gl.uniform1f(uS, 1.8);
      gl.uniform2f(uM, state.mx, state.my);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    function frame(now) {
      var dt = state.last ? Math.min((now - state.last) / 1000, 0.1) : 0;
      state.last = now;
      state.time += dt;
      if (!state.pointer) {
        state.tx = 0.5 * Math.sin(state.time * 0.3);
        state.ty = 0.16 * Math.cos(state.time * 0.23);
      }
      state.mx += (state.tx - state.mx) * 0.09;
      state.my += (state.ty - state.my) * 0.09;
      if (blurEls.length && (!wideFine.matches || document.documentElement.classList.contains('no-blur'))) {
        /* 좁은 화면(모바일 배치)이거나 블러 스위치를 끈 경우에는 블러·그림자 없이 항상 선명하게 */
        for (var ci = 0; ci < blurEls.length; ci++) {
          if (blurEls[ci].__bl !== 'none') { blurEls[ci].__bl = 'none'; blurEls[ci].style.filter = 'none'; blurEls[ci].style.webkitFilter = 'none'; }
        }
      } else if (blurEls.length) {
        var crc = canvas.getBoundingClientRect();
        var lx = crc.left + crc.width / 2 + state.mx * crc.height;
        var ly = crc.top + crc.height / 2 - state.my * crc.height;
        var focused = wrap.parentNode.contains(document.activeElement);
        for (var bi = 0; bi < blurEls.length; bi++) {
          var rc = blurEls[bi].getBoundingClientRect();
          var dx = Math.max(rc.left - lx, 0, lx - rc.right);
          var dy = Math.max(rc.top - ly, 0, ly - rc.bottom);
          var d = Math.sqrt(dx * dx + dy * dy);
          var bl = focused ? 0 : Math.min(7, Math.max(0, (d - 88) / 34));
          /* 조명 반대쪽으로 드리워지는 그림자: 조명에서 멀수록 길고 부드럽게 */
          var vx = (rc.left + rc.right) / 2 - lx;
          var vy = (rc.top + rc.bottom) / 2 - ly;
          var vd = Math.sqrt(vx * vx + vy * vy) || 1;
          var len = Math.min(34, vd * 0.085);
          var sh = 'drop-shadow(' + (vx / vd * len).toFixed(1) + 'px ' + (vy / vd * len).toFixed(1) + 'px ' + (6 + len * 0.5).toFixed(1) + 'px rgba(0,0,0,0.7))';
          var val = (bl < 0.15 ? '' : 'blur(' + bl.toFixed(1) + 'px) ') + sh;
          if (blurEls[bi].__bl !== val) { blurEls[bi].__bl = val; blurEls[bi].style.filter = val; blurEls[bi].style.webkitFilter = val; }
        }
      }
      draw();
      state.raf = window.requestAnimationFrame(frame);
    }

    function start() {
      if (reduceMotion || state.raf || !state.visible || document.hidden) { return; }
      state.last = 0;
      state.raf = window.requestAnimationFrame(frame);
    }

    function stop() {
      if (state.raf) { window.cancelAnimationFrame(state.raf); state.raf = 0; }
    }

    canvas.addEventListener('webglcontextlost', function (e) {
      e.preventDefault();
      stop();
      wrap.classList.add('is-fallback');
    });

    draw();

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        state.visible = entries[0].isIntersecting;
        if (state.visible) { start(); } else { stop(); }
      }, { rootMargin: '80px' }).observe(wrap);
    } else {
      state.visible = true;
      start();
    }

    function point(clientX, clientY) {
      var rc = canvas.getBoundingClientRect();
      if (!rc.height) { return; }
      state.pointer = true;
      state.tx = Math.max(-1.2, Math.min(1.2, (clientX - rc.left - rc.width / 2) / rc.height));
      state.ty = Math.max(-0.5, Math.min(0.5, -(clientY - rc.top - rc.height / 2) / rc.height));
    }

    function rest() { state.pointer = false; }

    return { start: start, stop: stop, draw: draw, state: state, point: point, rest: rest };
  }

  var holos = [];
  var wraps = document.querySelectorAll('.holo');
  for (var i = 0; i < wraps.length; i++) {
    var h = createHolo(wraps[i]);
    if (h) { holos.push(h); }
  }

  if (!reduceMotion) {
    window.addEventListener('pointermove', function (e) {
      holos.forEach(function (h) { if (h.state.visible) { h.point(e.clientX, e.clientY); } });
    }, { passive: true });
    document.documentElement.addEventListener('pointerleave', function () {
      holos.forEach(function (h) { h.rest(); });
    });
  }

  document.addEventListener('visibilitychange', function () {
    holos.forEach(function (h) { if (document.hidden) { h.stop(); } else { h.start(); } });
  });

  var resizeTimer = 0;
  window.addEventListener('resize', function () {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(function () { holos.forEach(function (h) { h.draw(); }); }, 120);
  });

  window.__holos = holos;
})();

/* 토스트 안내: data-toast 속성이 있는 버튼을 누르면 문구를 잠깐 보여 줍니다. */
(function () {
  'use strict';
  var toast = document.getElementById('toast');
  if (!toast) { return; }
  var timer = 0;
  document.addEventListener('click', function (e) {
    var btn = e.target.closest ? e.target.closest('[data-toast]') : null;
    if (!btn) { return; }
    toast.textContent = btn.getAttribute('data-toast');
    toast.classList.add('is-show');
    window.clearTimeout(timer);
    timer = window.setTimeout(function () { toast.classList.remove('is-show'); }, 2000);
  });
})();

/* 작업물 카드 입체 반응: 마우스가 올라간 카드가 커서 쪽으로 살짝 기웁니다.

/* 숫자로 보는 경력: 마우스를 올리거나 누른 카드만 펼칩니다(한 번에 1개). */
(function () {
  'use strict';
  var cards = Array.prototype.slice.call(document.querySelectorAll('.stat'));
  if (!cards.length) { return; }
  function open(card) { cards.forEach(function (c) { c.classList.toggle('is-open', c === card); }); }
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  cards.forEach(function (c) {
    if (fine) { c.addEventListener('pointerenter', function () { open(c); }); }
    c.addEventListener('click', function () { open(c); });
    c.addEventListener('focus', function () { open(c); });
  });
})();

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

/* 스크롤 등장: 화면에 들어온 요소를 아래에서 위로 부드럽게 보여 줍니다. */
(function () {
  'use strict';
  if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) { return; }
  var els = document.querySelectorAll('.work__cap');
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); } });
  }, { rootMargin: '0px 0px -8% 0px' });
  Array.prototype.forEach.call(els, function (el) { el.classList.add('reveal'); io.observe(el); });
})();


/* 화면 단위 스크롤: 마우스 휠 한 번에 다음(이전) 화면으로 이동합니다.
   화면 한 장보다 긴 영역(AI활용 작업물)은 안에서 자유롭게 스크롤하고, 끝에 닿으면 다음 화면으로 넘어갑니다.
   마우스가 있는 PC 화면에서만 동작합니다. */
(function () {
  'use strict';
  var mq = window.matchMedia('(min-width: 768px) and (hover: hover) and (pointer: fine)');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var header = document.querySelector('.header');
  var els = Array.prototype.slice.call(document.querySelectorAll('#intro, #works, #about, #finance, #skill, .contact'));
  if (!els.length) { return; }
  var busy = false, lockUntil = 0;
  function hh() { return header ? header.offsetHeight : 0; }
  function topOf(el) { return Math.max(0, Math.round(el.getBoundingClientRect().top + window.pageYOffset - hh())); }
  function enabled() { return mq.matches && window.innerHeight >= 600; }
  function current() {
    var y = window.pageYOffset + 2, idx = 0;
    for (var i = 0; i < els.length; i++) { if (topOf(els[i]) <= y) { idx = i; } }
    return idx;
  }
  function go(to) {
    var from = window.pageYOffset, dist = to - from;
    if (Math.abs(dist) < 2) { return; }
    busy = true;
    var root = document.documentElement, prev = root.style.scrollBehavior;
    root.style.scrollBehavior = 'auto';
    if (reduce) { window.scrollTo(0, to); root.style.scrollBehavior = prev; busy = false; lockUntil = Date.now() + 200; return; }
    var t0 = performance.now(), dur = 900;
    function step(now) {
      var t = Math.min(1, (now - t0) / dur), e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      window.scrollTo(0, from + dist * e);
      if (t < 1) { window.requestAnimationFrame(step); } else { root.style.scrollBehavior = prev; busy = false; lockUntil = Date.now() + 180; }
    }
    window.requestAnimationFrame(step);
  }
  function move(dir) {
    var i = current(), el = els[i], top = topOf(el), y = window.pageYOffset;
    var avail = window.innerHeight - hh(), tall = el.offsetHeight > avail + 8, bottom = top + el.offsetHeight;
    if (dir > 0) {
      if (tall && bottom - (y + avail) > 8) { return false; }
      if (i === els.length - 1) { return false; }
      go(topOf(els[i + 1])); return true;
    }
    if (tall && y - top > 8) { if (y > bottom - avail + 8) { go(bottom - avail); return true; } return false; }
    if (y - top > 8) { go(top); return true; }
    if (i === 0) { return false; }
    var p = els[i - 1], pt = topOf(p), pTall = p.offsetHeight > avail + 8;
    go(pTall ? pt + p.offsetHeight - avail : pt); return true;
  }
  window.addEventListener('wheel', function (e) {
    if (!enabled() || e.ctrlKey) { return; }
    if (busy || Date.now() < lockUntil) { e.preventDefault(); return; }
    if (Math.abs(e.deltaY) < 4 || Math.abs(e.deltaX) > Math.abs(e.deltaY)) { return; }
    if (move(e.deltaY > 0 ? 1 : -1)) { e.preventDefault(); }
  }, { passive: false });
  window.addEventListener('keydown', function (e) {
    if (!enabled() || busy) { return; }
    var t = e.target && e.target.tagName; if (t === 'INPUT' || t === 'TEXTAREA') { return; }
    var dir = (e.key === 'PageDown' || e.key === 'ArrowDown' || (e.key === ' ' && !e.shiftKey)) ? 1 : (e.key === 'PageUp' || e.key === 'ArrowUp' || (e.key === ' ' && e.shiftKey)) ? -1 : 0;
    if (dir && move(dir)) { e.preventDefault(); }
  });
})();


/* 패럴럭스: 화면이 넘어갈 때 제목·카드·이미지가 서로 다른 속도로 움직입니다.
   각 화면에 --p(화면 위치: 0 = 정위치, -1 = 위로 지나감, 1 = 아래에서 대기),
   작업물 썸네일에 --q(화면 가운데 기준 위치)를 넣고, 실제 이동량은 CSS에서 정합니다. */
(function () {
  'use strict';
  var mq = window.matchMedia('(min-width: 768px)');
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { return; }
  var header = document.querySelector('.header');
  var screens = Array.prototype.slice.call(document.querySelectorAll('.hero, #skill, .contact, #works .head'));
  var medias = Array.prototype.slice.call(document.querySelectorAll('.work'));
  var ticking = false;
  function update() {
    ticking = false;
    if (!mq.matches) { return; }
    var hh = header ? header.offsetHeight : 0, vh = window.innerHeight, avail = vh - hh;
    for (var i = 0; i < screens.length; i++) {
      var r = screens[i].getBoundingClientRect();
      if (r.bottom < -vh || r.top > vh * 2) { continue; }
      var p = Math.max(-1.2, Math.min(1.2, (r.top - hh) / avail));
      screens[i].style.setProperty('--p', p.toFixed(4));
    }
    for (var k = 0; k < medias.length; k++) {
      var m = medias[k].getBoundingClientRect();
      if (m.bottom < -200 || m.top > vh + 200) { continue; }
      var q = Math.max(-1, Math.min(1, ((m.top + m.height / 2) - vh / 2) / vh));
      medias[k].style.setProperty('--q', q.toFixed(4));
    }
  }
  function req() { if (!ticking) { ticking = true; window.requestAnimationFrame(update); } }
  /* 첫 화면 썸네일 높이: 화면 높이에서 글 영역과 여백을 뺀 값. 썸네일은 이 높이 안에서 원본 비율로만 줄어듭니다. */
  var heroBox = document.querySelector('.hero > .container'), heroGrid = document.querySelector('.hero__grid'), heroWorks = document.querySelector('.hero__works');
  function fitHero() {
    if (!heroBox || !heroGrid || !heroWorks) { return; }
    if (!mq.matches) { heroWorks.style.removeProperty('--th'); return; }
    var cs = window.getComputedStyle(heroBox), hh = header ? header.offsetHeight : 0;
    var th = window.innerHeight - hh - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - parseFloat(cs.rowGap || 0) - heroGrid.offsetHeight;
    /* 썸네일을 한 화면 안에 넣으면 너무 작아지는 높이(430px 미만)에서는 줄이지 않고 제 크기로 둡니다. 이 fr은 안에서 스크롤됩니다. */
    heroWorks.style.setProperty('--th', (th < 430 ? 2000 : Math.floor(th)) + 'px');
  }
  fitHero();
  window.addEventListener('resize', fitHero);
  window.addEventListener('load', fitHero);
  if (document.fonts && document.fonts.ready) { document.fonts.ready.then(fitHero); }
  window.addEventListener('scroll', req, { passive: true });
  window.addEventListener('resize', req);
  document.documentElement.classList.add('has-parallax');
  update();
})();


/* 모바일 첫 화면 썸네일: 옆으로 넘길 때 아래 점 표시를 현재 카드에 맞춥니다. */
(function () {
  'use strict';
  var list = document.querySelector('.hero__works'), dots = document.querySelectorAll('.hero__dots i');
  if (!list || !dots.length) { return; }
  var t = false;
  function sync() {
    t = false;
    var first = list.children[0], step = first ? first.offsetWidth + 10 : 1;
    var max = list.scrollWidth - list.clientWidth;
    var i = max > 0 && list.scrollLeft >= max - 4 ? dots.length - 1 : Math.round(list.scrollLeft / step);
    i = Math.max(0, Math.min(dots.length - 1, i));
    for (var k = 0; k < dots.length; k++) { dots[k].classList.toggle('is-on', k === i); }
  }
  list.addEventListener('scroll', function () { if (!t) { t = true; window.requestAnimationFrame(sync); } }, { passive: true });
})();


/* 첫 화면 배경의 와이어프레임 3D 도형: 큐브, 구, UV 구, 아이코 구, 원기둥, 원뿔, 토러스.
   선으로만 그립니다. 모두 천천히 떠다니며 회전하고, 마우스가 가까이 오면 밀려나면서 더 빨리 돕니다. */
(function () {
  'use strict';
  var cv = document.querySelector('.hero__wire'), hero = document.querySelector('.hero');
  if (!cv || !hero || !cv.getContext) { return; }
  var mq = window.matchMedia('(min-width:768px) and (hover:hover) and (pointer:fine)');
  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var ctx = cv.getContext('2d'), W = 0, H = 0, dpr = 1, TAU = Math.PI * 2;

  function ring(v, n, r, y) { var s = v.length; for (var i = 0; i < n; i++) { var a = TAU * i / n; v.push([Math.cos(a) * r, y, Math.sin(a) * r]); } return s; }
  function cube() {
    var v = [], e = [], i, j;
    for (i = 0; i < 8; i++) { v.push([i & 1 ? 0.62 : -0.62, i & 2 ? 0.62 : -0.62, i & 4 ? 0.62 : -0.62]); }
    for (i = 0; i < 8; i++) { for (j = 1; j < 8; j <<= 1) { if (!(i & j)) { e.push([i, i | j]); } } }
    return { v: v, e: e };
  }
  function uvSphere(seg, rings) {
    var v = [], e = [], r, s, starts = [];
    for (r = 1; r < rings; r++) { var p = Math.PI * r / rings; starts.push(ring(v, seg, Math.sin(p), Math.cos(p))); }
    var top = v.length; v.push([0, 1, 0]); var bot = v.length; v.push([0, -1, 0]);
    for (r = 0; r < starts.length; r++) {
      for (s = 0; s < seg; s++) {
        e.push([starts[r] + s, starts[r] + (s + 1) % seg]);
        if (r < starts.length - 1) { e.push([starts[r] + s, starts[r + 1] + s]); }
      }
    }
    for (s = 0; s < seg; s++) { e.push([top, starts[0] + s]); e.push([bot, starts[starts.length - 1] + s]); }
    return { v: v, e: e };
  }
  function icoSphere() {
    var t = (1 + Math.sqrt(5)) / 2, v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]];
    var f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
    var mid = {}, e = [], seen = {}, nf = [], i;
    function norm(p) { var l = Math.sqrt(p[0] * p[0] + p[1] * p[1] + p[2] * p[2]); return [p[0] / l, p[1] / l, p[2] / l]; }
    for (i = 0; i < v.length; i++) { v[i] = norm(v[i]); }
    function m(a, b) { var k = a < b ? a + '_' + b : b + '_' + a; if (mid[k] === undefined) { mid[k] = v.length; v.push(norm([(v[a][0] + v[b][0]) / 2, (v[a][1] + v[b][1]) / 2, (v[a][2] + v[b][2]) / 2])); } return mid[k]; }
    for (i = 0; i < f.length; i++) { var a = f[i][0], b = f[i][1], c = f[i][2], ab = m(a, b), bc = m(b, c), ca = m(c, a); nf.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]); }
    function add(a, b) { var k = a < b ? a + '_' + b : b + '_' + a; if (!seen[k]) { seen[k] = 1; e.push([a, b]); } }
    for (i = 0; i < nf.length; i++) { add(nf[i][0], nf[i][1]); add(nf[i][1], nf[i][2]); add(nf[i][2], nf[i][0]); }
    return { v: v, e: e };
  }
  function cylinder(n) {
    var v = [], e = [], a = ring(v, n, 0.62, 0.8), b = ring(v, n, 0.62, -0.8), i;
    for (i = 0; i < n; i++) { e.push([a + i, a + (i + 1) % n], [b + i, b + (i + 1) % n], [a + i, b + i]); }
    return { v: v, e: e };
  }
  function cone(n) {
    var v = [], e = [], b = ring(v, n, 0.72, -0.7), i, top = v.length; v.push([0, 0.9, 0]);
    for (i = 0; i < n; i++) { e.push([b + i, b + (i + 1) % n], [b + i, top]); }
    return { v: v, e: e };
  }
  function torus(maj, min) {
    var v = [], e = [], i, j;
    for (i = 0; i < maj; i++) { var a = TAU * i / maj; for (j = 0; j < min; j++) { var b = TAU * j / min, r = 0.68 + 0.3 * Math.cos(b); v.push([Math.cos(a) * r, 0.3 * Math.sin(b), Math.sin(a) * r]); } }
    for (i = 0; i < maj; i++) { for (j = 0; j < min; j++) { var k = i * min + j; e.push([k, i * min + (j + 1) % min], [k, ((i + 1) % maj) * min + j]); } }
    return { v: v, e: e };
  }

  /* 묶음(그룹)으로 배치합니다: 3개 묶음, 2개 묶음, 혼자 있는 것 2개. 크기는 열 때마다 달라집니다.
     가장 큰 반지름은 118px을 넘지 않고, 가장 작은 것은 큰 것의 1/3 정도입니다.
     2개 이상 모인 묶음에는 큰 것 하나와 그 1/3 크기가 반드시 함께 들어가며, 같은 크기끼리 모이지 않습니다. */
  function rnd(a, b) { return a + Math.random() * (b - a); }
  var shapes = [cube(), uvSphere(16, 8), icoSphere(), uvSphere(24, 12), cylinder(20), cone(20), torus(26, 10)];
  shapes.sort(function () { return Math.random() - 0.5; });
  var plan = [
    { side: -1, u: [0.38, 0.56], y: [0.17, 0.27], n: 3 },
    { side: 1, u: [0.36, 0.58], y: [0.13, 0.23], n: 2 },
    { side: 1, u: [0.26, 0.66], y: [0.60, 0.78], n: 1 },
    { side: -1, u: [0.28, 0.66], y: [0.70, 0.84], n: 1 }
  ];
  var objs = [], si = 0, soloBig = Math.random() < 0.5;
  plan.forEach(function (g, gi) {
    var big = g.n > 1 ? rnd(92, 118) : (gi === 2) === soloBig ? rnd(84, 112) : rnd(34, 52);
    var grp = { side: g.side, u: rnd(g.u[0], g.u[1]), y: rnd(g.y[0], g.y[1]), r: big, px: rnd(11, 17), py: rnd(13, 19), ph: rnd(0, TAU), amp: rnd(14, 24) };
    var a0 = rnd(0, TAU), sizes = [big];
    if (g.n > 1) { sizes.push(big / 3 * rnd(1, 1.12)); }
    if (g.n > 2) { sizes.push(big * rnd(0.52, 0.62)); }
    sizes.forEach(function (r, k) {
      var ang = k === 0 ? 0 : k === 1 ? a0 : a0 + rnd(1.9, 3.3), dist = k === 0 ? 0 : big * 0.82 + r * 0.9 + rnd(6, 20);
      objs.push({ g: shapes[si++], d: { r: r }, grp: grp, offx: Math.cos(ang) * dist, offy: Math.sin(ang) * dist, ox: 0, oy: 0,
        ax: rnd(0, TAU), ay: rnd(0, TAU), az: rnd(0, TAU), sx: rnd(0.05, 0.12), sy: rnd(0.07, 0.15), sz: rnd(0.02, 0.04),
        wp: rnd(5, 9), wph: rnd(0, TAU), wamp: k === 0 ? 0 : rnd(4, 8), boost: 0, near: 0 });
    });
  });

  var mx = -9999, my = -9999, running = false, visible = true, last = 0, t = 0;
  function place() {
    var m = Math.max(0, (W - 1200) / 2);
    objs.forEach(function (o) {
      var g = o.grp, inset = m >= 150 ? m * g.u : (g.u - 0.62) * g.r * 1.5;
      o.bx = (g.side < 0 ? inset : W - inset) + o.offx; o.by = H * g.y + o.offy;
    });
  }
  function resize() {
    var r = hero.getBoundingClientRect(); W = Math.round(r.width); H = Math.round(r.height); dpr = Math.min(window.devicePixelRatio || 1, 2);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); place();
  }
  function draw(dt) {
    ctx.clearRect(0, 0, W, H); ctx.lineWidth = 1; ctx.lineJoin = 'round';
    for (var k = 0; k < objs.length; k++) {
      var o = objs[k], g = o.g, i;
      var G = o.grp, fx = o.bx + Math.sin(t / G.px * TAU + G.ph) * G.amp + Math.sin(t / o.wp * TAU + o.wph) * o.wamp, fy = o.by + Math.cos(t / G.py * TAU + G.ph) * G.amp * 0.8 + Math.cos(t / o.wp * TAU + o.wph) * o.wamp;
      var dx = fx + o.ox - mx, dy = fy + o.oy - my, dist = Math.sqrt(dx * dx + dy * dy), reach = o.d.r + 220, tx = 0, ty = 0, near = 0;
      if (dist < reach) { near = 1 - dist / reach; var push = near * near * 90, inv = 1 / (dist || 1); tx = dx * inv * push; ty = dy * inv * push; }
      var kf = 1 - Math.pow(0.001, dt);
      o.ox += (tx - o.ox) * kf * 0.55; o.oy += (ty - o.oy) * kf * 0.55; o.near += (near - o.near) * kf * 0.7; o.boost += (near * 1.4 - o.boost) * kf * 0.5;
      o.ax += o.sx * (1 + o.boost * 5) * dt; o.ay += o.sy * (1 + o.boost * 5) * dt; o.az += o.sz * dt;
      var ca = Math.cos(o.ax), sa = Math.sin(o.ax), cb = Math.cos(o.ay), sb = Math.sin(o.ay), cc = Math.cos(o.az), sc = Math.sin(o.az);
      var cx = fx + o.ox, cy = fy + o.oy, R = o.d.r, P = new Array(g.v.length);
      for (i = 0; i < g.v.length; i++) {
        var p = g.v[i], x = p[0], y = p[1], z = p[2];
        var y1 = y * ca - z * sa, z1 = y * sa + z * ca, x2 = x * cb + z1 * sb, z2 = -x * sb + z1 * cb, x3 = x2 * cc - y1 * sc, y3 = x2 * sc + y1 * cc;
        var s = 3.2 / (3.2 + z2);
        P[i] = [cx + x3 * R * s, cy - y3 * R * s];
      }
      ctx.strokeStyle = 'rgba(0,0,0,' + (0.15 + o.near * 0.3).toFixed(3) + ')';
      ctx.beginPath();
      for (i = 0; i < g.e.length; i++) { var a = P[g.e[i][0]], b = P[g.e[i][1]]; ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); }
      ctx.stroke();
    }
  }
  function frame(now) {
    if (!running) { return; }
    var dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; t += dt; draw(dt);
    window.requestAnimationFrame(frame);
  }
  function update() {
    var on = mq.matches && visible;
    if (on && !running) { resize(); if (still) { draw(0.016); return; } running = true; last = performance.now(); window.requestAnimationFrame(frame); }
    else if (!on) { running = false; }
  }
  window.addEventListener('mousemove', function (e) { var r = hero.getBoundingClientRect(); mx = e.clientX - r.left; my = e.clientY - r.top; }, { passive: true });
  document.addEventListener('mouseleave', function () { mx = -9999; my = -9999; });
  window.addEventListener('resize', function () { if (mq.matches) { resize(); if (still) { draw(0.016); } } });
  window.addEventListener('load', function () { if (mq.matches) { resize(); } });
  if (window.ResizeObserver) { new ResizeObserver(function () { if (mq.matches) { resize(); } }).observe(hero); }
  if (window.IntersectionObserver) { new IntersectionObserver(function (en) { visible = en[0].isIntersecting; update(); }).observe(hero); }
  if (mq.addEventListener) { mq.addEventListener('change', update); }
  update();
})();
