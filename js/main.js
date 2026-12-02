/* PC 빌보드: Spline 3D 장면 — 화면 폭 1024px 이상이면 불러옴(좁은 화면은 홀로그램 빌보드 유지).
   처음에 좁았다가 넓어지면 그때 불러옵니다. */
(function () {
  'use strict';
  var SCENE = 'https://my.spline.design/untitled-i3WXhXbt92JsIwcAPvdUHDK6/';
  var hero = document.querySelector('.hero');
  if (!hero || !window.matchMedia) { return; }
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { return; }
  var mq = window.matchMedia('(min-width: 1024px)');
  var mounted = false;
  function mount() {
    if (mounted || !mq.matches) { return; }
    mounted = true;
    Array.prototype.forEach.call(hero.querySelectorAll('[data-blur]'), function (n) {
      n.removeAttribute('data-blur'); n.style.filter = 'none'; n.style.webkitFilter = 'none';
    });
    var box = document.createElement('div');
    box.className = 'hero__spline';
    var f = document.createElement('iframe');
    f.src = SCENE; f.title = 'UX UI AFFORDANCE — Where Vision Meets Creation'; f.setAttribute('frameborder', '0'); f.setAttribute('allow', 'fullscreen');
    box.appendChild(f);
    hero.insertBefore(box, hero.firstChild);
    document.documentElement.classList.add('spline-on');
  }
  mount();
  if (!mounted) {
    if (mq.addEventListener) { mq.addEventListener('change', mount); } else if (mq.addListener) { mq.addListener(mount); }
  }
})();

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
   마우스가 있는 기기에서만 동작합니다. */
(function () {
  'use strict';
  var fine = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!fine || reduce) { return; }
  var cards = document.querySelectorAll('.work');
  Array.prototype.forEach.call(cards, function (card) {
    function reset() {
      card.classList.remove('is-tilting');
      ['--rx', '--ry'].forEach(function (k) { card.style.removeProperty(k); });
    }
    card.addEventListener('pointermove', function (e) {
      if (e.pointerType && e.pointerType !== 'mouse') { return; }
      var rc = card.getBoundingClientRect();
      if (!rc.width || !rc.height) { return; }
      var x = (e.clientX - rc.left) / rc.width - 0.5;
      var y = (e.clientY - rc.top) / rc.height - 0.5;
      var k = Math.min(1, 560 / rc.width);
      card.classList.add('is-tilting');
      card.style.setProperty('--ry', (x * 4.5 * k).toFixed(2) + 'deg');
      card.style.setProperty('--rx', (-y * 3.5 * k).toFixed(2) + 'deg');
    });
    card.addEventListener('pointerleave', reset);
    card.addEventListener('pointercancel', reset);
  });
})();

/* 작업물 미리보기: 카드에 마우스를 올리면 썸네일 자리에 프로젝트 전체 화면 캡처가 나타나
   위에서 아래로 천천히 흘러갑니다. 이미지는 처음 올렸을 때 불러옵니다. 마우스가 있는 기기에서만 동작합니다. */
(function () {
  'use strict';
  var fine = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!fine || reduce) { return; }
  var SPEED = 100;
  Array.prototype.forEach.call(document.querySelectorAll('.work'), function (card) {
    var thumb = card.querySelector('.work__thumb');
    var img = card.querySelector('.work__preview');
    if (!thumb || !img) { return; }
    var over = false;
    var resetTimer = 0;

    function play() {
      if (!over || !img.naturalHeight) { return; }
      window.clearTimeout(resetTimer);
      var dist = Math.max(0, img.offsetHeight - thumb.clientHeight);
      img.style.transition = 'opacity 0.35s ease';
      img.style.transform = 'translateY(0)';
      img.classList.add('is-on');
      void img.offsetHeight;
      img.style.transition = 'opacity 0.35s ease, transform ' + (dist / SPEED).toFixed(2) + 's linear 0.25s';
      img.style.transform = 'translateY(' + (-dist) + 'px)';
    }

    function stop() {
      over = false;
      img.classList.remove('is-on');
      window.clearTimeout(resetTimer);
      resetTimer = window.setTimeout(function () {
        img.style.transition = 'opacity 0.35s ease';
        img.style.transform = 'translateY(0)';
      }, 380);
    }

    card.addEventListener('pointerenter', function (e) {
      if (e.pointerType && e.pointerType !== 'mouse') { return; }
      over = true;
      if (!img.getAttribute('src')) {
        img.addEventListener('load', play, { once: true });
        img.setAttribute('src', img.getAttribute('data-src'));
      } else if (img.complete) {
        play();
      }
    });
    card.addEventListener('pointerleave', stop);
    card.addEventListener('pointercancel', stop);
  });
})();

/* 스크롤 초점 연출: 가운데 섹션의 제목·카드·표가 화면에 들어올 때 뿌옇다가 초점이 맞듯 선명해집니다.
   화면 밖으로 완전히 나가면 다시 뿌옇게 돌아가서, 위로 올라올 때도 같은 연출이 반복됩니다.
   (커서 블러는 상단·하단에만 있습니다.) */
(function () {
  'use strict';
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce || !('IntersectionObserver' in window)) { return; }
  var SELECTOR = '.section .tag, .section__title, .section__desc, .stat, .work, .career__row, .now__title, .now__desc, .tool, .meta, .duty, .story, .skill';
  var all = Array.prototype.slice.call(document.querySelectorAll(SELECTOR));
  if (!all.length) { return; }

  all.forEach(function (el) {
    var idx = Array.prototype.indexOf.call(el.parentNode.children, el);
    el.style.setProperty('--reveal-delay', ((idx % 4) * 90) + 'ms');
    el.classList.add('reveal');
  });

  /* 들어올 때: 요소가 화면 안쪽으로 조금 들어오면 선명하게 */
  var enter = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('is-in'); } });
  }, { rootMargin: '-6% 0px -10% 0px', threshold: 0.12 });

  /* 나갈 때: 화면 밖으로 완전히 나가면 다시 뿌옇게 */
  var leave = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) { if (!en.isIntersecting) { en.target.classList.remove('is-in'); } });
  }, { threshold: 0 });

  all.forEach(function (el) { enter.observe(el); leave.observe(el); });
})();

/* 블러 효과 스위치: 상단 메뉴의 스위치로 블러 연출(상단·하단 커서 블러와 그림자, 스크롤 초점 연출)을 켜고 끕니다.
   선택은 이 브라우저에 기억됩니다. */
(function () {
  'use strict';
  var btns = Array.prototype.slice.call(document.querySelectorAll('.blur-toggle'));
  if (!btns.length) { return; }
  var KEY = 'portfolio-blur';
  var state = true;
  function apply(on) {
    state = on;
    document.documentElement.classList.toggle('no-blur', !on);
    btns.forEach(function (b) { b.setAttribute('aria-checked', on ? 'true' : 'false'); });
  }
  var saved = null;
  try { saved = window.localStorage.getItem(KEY); } catch (e) { saved = null; }
  apply(saved !== 'off');
  btns.forEach(function (b) {
    b.addEventListener('click', function () {
      apply(!state);
      try { window.localStorage.setItem(KEY, state ? 'on' : 'off'); } catch (e) { /* 저장이 막힌 환경에서는 이번 방문에만 적용 */ }
    });
  });
})();

/* 작업물 카드 테두리 조명: 커서 위치를 각 카드 좌표로 전달 */
(function () {
  var cards = Array.prototype.slice.call(document.querySelectorAll('.work'));
  if (!cards.length || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) { return; }
  var px = 0, py = 0, queued = false;
  function apply() {
    queued = false;
    cards.forEach(function (c) {
      var r = c.getBoundingClientRect();
      if (r.bottom < -400 || r.top > window.innerHeight + 400) { return; }
      c.style.setProperty('--lx', (px - r.left).toFixed(0) + 'px');
      c.style.setProperty('--ly', (py - r.top).toFixed(0) + 'px');
    });
  }
  function clear() { cards.forEach(function (c) { c.style.removeProperty('--lx'); c.style.removeProperty('--ly'); }); }
  window.addEventListener('pointermove', function (e) {
    if (e.pointerType && e.pointerType !== 'mouse') { return; }
    px = e.clientX; py = e.clientY;
    if (!queued) { queued = true; requestAnimationFrame(apply); }
  }, { passive: true });
  window.addEventListener('scroll', function () { if (!queued && (px || py)) { queued = true; requestAnimationFrame(apply); } }, { passive: true });
  document.documentElement.addEventListener('pointerleave', clear);
})();

/* ── 돋보기 렌즈 (테스트): AI 작업물 영역에서 커서를 따라다니며 확대·굴절 ── */
(function () {
  'use strict';
  var section = document.getElementById('works');
  var toggles = Array.prototype.slice.call(document.querySelectorAll('.lens-toggle'));
  if (!section || !window.matchMedia) { return; }
  var mq = window.matchMedia('(hover: hover) and (pointer: fine) and (min-width: 1024px)');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var KEY = 'portfolio-lens', ZOOM = 2, SIZES = [260, 340, 420, 500, 580];
  var sizeIdx = 2, enabled = true, built = false;
  try { enabled = window.localStorage.getItem(KEY) !== 'off'; } catch (e) {}
  var lens, stage, world, sizeBox, D = SIZES[sizeIdx], S = 0;
  var tx = 0, ty = 0, x = 0, y = 0, inside = false, raf = 0, have = false;

  function setToggles() {
    toggles.forEach(function (b) { b.setAttribute('aria-checked', enabled ? 'true' : 'false'); });
    document.documentElement.classList.toggle('lens-on', enabled);
  }

  /* 굴절 지도: 가장자리로 갈수록 바깥쪽 화면을 끌어와 구슬처럼 휘어 보이게 함 */
  function buildMap() {
    D = SIZES[sizeIdx]; S = Math.round(D * 1.5);
    lens.style.setProperty('--lens-d', D + 'px');
    stage.style.width = S + 'px'; stage.style.height = S + 'px';
    stage.style.marginLeft = (-S / 2) + 'px'; stage.style.marginTop = (-S / 2) + 'px';
    var N = 256, cv = document.createElement('canvas'); cv.width = N; cv.height = N;
    var ctx = cv.getContext('2d'), img = ctx.createImageData(N, N), d = img.data, R = (D / 2) / S * N;
    for (var py = 0; py < N; py++) {
      for (var px = 0; px < N; px++) {
        var dx = px + 0.5 - N / 2, dy = py + 0.5 - N / 2, r = Math.sqrt(dx * dx + dy * dy), k = Math.min(1, r / R);
        var a = Math.pow(k, 2.4), ux = r ? dx / r : 0, uy = r ? dy / r : 0, i = (py * N + px) * 4;
        d[i] = Math.round(128 + 127 * a * ux); d[i + 1] = Math.round(128 + 127 * a * uy); d[i + 2] = 128; d[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    var svg = document.getElementById('lens-svg');
    if (!svg) {
      svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.id = 'lens-svg'; svg.setAttribute('width', '0'); svg.setAttribute('height', '0'); svg.setAttribute('aria-hidden', 'true');
      svg.style.position = 'absolute';
      document.body.appendChild(svg);
    }
    svg.innerHTML = '<filter id="lens-warp" x="0" y="0" width="100%" height="100%" filterUnits="objectBoundingBox" primitiveUnits="userSpaceOnUse" color-interpolation-filters="sRGB">' +
      '<feImage href="' + cv.toDataURL() + '" x="0" y="0" width="' + S + '" height="' + S + '" preserveAspectRatio="none" result="map"/>' +
      '<feDisplacementMap in="SourceGraphic" in2="map" scale="' + Math.round(D * 0.48) + '" xChannelSelector="R" yChannelSelector="G"/></filter>';
    stage.style.filter = 'url(#lens-warp)';
  }

  function build() {
    if (built) { return; }
    built = true;
    lens = document.createElement('div'); lens.className = 'lens'; lens.setAttribute('aria-hidden', 'true');
    stage = document.createElement('div'); stage.className = 'lens__stage';
    world = document.createElement('div'); world.className = 'lens__world';
    var copy = section.cloneNode(true);
    copy.removeAttribute('id');
    Array.prototype.forEach.call(copy.querySelectorAll('[id]'), function (n) { n.removeAttribute('id'); });
    Array.prototype.forEach.call(copy.querySelectorAll('.reveal'), function (n) { n.classList.remove('reveal'); n.classList.remove('is-in'); n.style.removeProperty('--reveal-delay'); });
    Array.prototype.forEach.call(copy.querySelectorAll('.work, .work__inner'), function (n) { n.removeAttribute('style'); n.classList.remove('is-tilting'); });
    Array.prototype.forEach.call(copy.querySelectorAll('.work__preview'), function (n) { n.parentNode.removeChild(n); });
    Array.prototype.forEach.call(copy.querySelectorAll('a, button'), function (n) { n.setAttribute('tabindex', '-1'); });
    world.appendChild(copy); stage.appendChild(world);
    var clip = document.createElement('div'); clip.className = 'lens__clip'; clip.appendChild(stage); lens.appendChild(clip);
    var glass = document.createElement('div'); glass.className = 'lens__glass'; lens.appendChild(glass);
    document.body.appendChild(lens);
    sizeBox = document.createElement('div'); sizeBox.className = 'lens-size';
    sizeBox.innerHTML = '<button type="button" data-d="1" aria-label="렌즈 크게">+</button><button type="button" data-d="-1" aria-label="렌즈 작게">−</button><span>bigger / smaller lens</span>';
    sizeBox.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) { return; }
      sizeIdx = Math.max(0, Math.min(SIZES.length - 1, sizeIdx + Number(b.getAttribute('data-d'))));
      buildMap(); render();
    });
    document.body.appendChild(sizeBox);
    buildMap();
  }

  function render() {
    var rc = section.getBoundingClientRect();
    world.style.width = rc.width + 'px';
    lens.style.transform = 'translate3d(' + (x - D / 2).toFixed(1) + 'px,' + (y - D / 2).toFixed(1) + 'px,0)';
    world.style.transform = 'translate(' + (S / 2 - (x - rc.left) * ZOOM).toFixed(1) + 'px,' + (S / 2 - (y - rc.top) * ZOOM).toFixed(1) + 'px) scale(' + ZOOM + ')';
  }

  function check() {
    var rc = section.getBoundingClientRect();
    var on = enabled && mq.matches && have && tx >= rc.left && tx <= rc.right && ty >= rc.top && ty <= rc.bottom;
    if (on && !built) { build(); x = tx; y = ty; }
    if (!built) { return; }
    if (on && !inside) { x = tx; y = ty; }
    inside = on;
    lens.classList.toggle('is-on', on);
    sizeBox.classList.toggle('is-on', on);
    if (on && !raf) { raf = window.requestAnimationFrame(tick); }
  }

  function tick() {
    raf = 0;
    if (!inside) { return; }
    var e = reduce ? 1 : 0.22;
    x += (tx - x) * e; y += (ty - y) * e;
    render();
    raf = window.requestAnimationFrame(tick);
  }

  window.addEventListener('pointermove', function (e) {
    if (e.pointerType && e.pointerType !== 'mouse') { return; }
    tx = e.clientX; ty = e.clientY; have = true; check();
  }, { passive: true });
  window.addEventListener('scroll', check, { passive: true });
  window.addEventListener('resize', check);
  document.documentElement.addEventListener('pointerleave', function () { have = false; check(); });
  toggles.forEach(function (b) {
    b.addEventListener('click', function () {
      enabled = !enabled;
      try { window.localStorage.setItem(KEY, enabled ? 'on' : 'off'); } catch (e) {}
      setToggles(); check();
    });
  });
  setToggles();
  window.__lens = { check: check };
})();
