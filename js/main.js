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

    /* 조명에서 먼 글자는 뿌옇게, 가까운 글자는 선명하게 (마우스가 있는 기기에서만) */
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
      if (blurEls.length) {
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
          var val = bl < 0.15 ? 'none' : 'blur(' + bl.toFixed(1) + 'px)';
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

/* 전체 블러 연출: 가운데 섹션의 제목·카드·표가 평소에는 뿌옇고, 커서 가까이 있는 것만 선명해집니다.
   상단·하단과 같은 수치를 씁니다. 마우스가 있는 기기에서만 동작하고, 키보드 포커스가 들어간 요소는 항상 선명합니다. */
(function () {
  'use strict';
  var fine = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!fine || reduce || !('IntersectionObserver' in window)) { return; }
  var SELECTOR = '.section .tag, .section__title, .section__desc, .stat, .work, .career__row, .now__title, .now__desc, .tool, .meta, .duty, .story, .skill, .footer__inner p';
  var all = Array.prototype.slice.call(document.querySelectorAll(SELECTOR));
  if (!all.length) { return; }
  var FAR = -99999;
  var cur = { x: FAR, y: FAR, tx: FAR, ty: FAR, on: false };
  var visible = [];
  var raf = 0;

  all.forEach(function (el) { el.style.willChange = 'filter'; el.style.filter = 'blur(7px)'; el.__bl = 'blur(7.0px)'; });

  function frame() {
    raf = 0;
    if (cur.on) {
      if (cur.x === FAR) { cur.x = cur.tx; cur.y = cur.ty; }
      cur.x += (cur.tx - cur.x) * 0.18;
      cur.y += (cur.ty - cur.y) * 0.18;
    }
    var active = document.activeElement;
    for (var i = 0; i < visible.length; i++) {
      var el = visible[i];
      var bl = 7;
      if (active && active !== document.body && el.contains(active)) {
        bl = 0;
      } else if (cur.on) {
        var rc = el.getBoundingClientRect();
        var dx = Math.max(rc.left - cur.x, 0, cur.x - rc.right);
        var dy = Math.max(rc.top - cur.y, 0, cur.y - rc.bottom);
        bl = Math.min(7, Math.max(0, (Math.sqrt(dx * dx + dy * dy) - 88) / 34));
      }
      var val = bl < 0.15 ? 'none' : 'blur(' + bl.toFixed(1) + 'px)';
      if (el.__bl !== val) { el.__bl = val; el.style.filter = val; el.style.webkitFilter = val; }
    }
    if (visible.length && !document.hidden) { raf = window.requestAnimationFrame(frame); }
  }
  function kick() { if (!raf && visible.length && !document.hidden) { raf = window.requestAnimationFrame(frame); } }

  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      var idx = visible.indexOf(en.target);
      if (en.isIntersecting && idx < 0) { visible.push(en.target); }
      if (!en.isIntersecting && idx >= 0) {
        visible.splice(idx, 1);
        if (en.target.__bl !== 'blur(7.0px)') { en.target.__bl = 'blur(7.0px)'; en.target.style.filter = 'blur(7px)'; }
      }
    });
    kick();
  }, { rootMargin: '120px' });
  all.forEach(function (el) { io.observe(el); });

  window.addEventListener('pointermove', function (e) {
    if (e.pointerType && e.pointerType !== 'mouse') { return; }
    cur.tx = e.clientX; cur.ty = e.clientY; cur.on = true;
    kick();
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', function () { cur.on = false; cur.x = FAR; kick(); });
  document.addEventListener('visibilitychange', kick);
  document.addEventListener('focusin', kick);
})();
