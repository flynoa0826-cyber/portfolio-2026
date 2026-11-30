/* 홀로그램 배경 (WebGL). 파스텔 무지개 위에 세로 유리결을 얹고, 마우스 위치에 따라
   좌우로 기울고 위아래로 원근이 생깁니다. 히어로와 하단 연락 영역에서 같은 셰이더를 씁니다. */
(function () {
  'use strict';

  var VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  var FS = [
    'precision highp float;',
    'uniform vec2 r;uniform float t;uniform float sc;uniform vec2 m;uniform float n;',
    'float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453123);}',
    'float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);',
    ' return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}',
    'float sfbm(vec2 p){return noise(p)*.62+noise(p*2.03+vec2(3.1,7.7))*.28+noise(p*4.1+vec2(9.4,1.3))*.10;}',
    'void main(){',
    ' vec2 uv=(gl_FragCoord.xy-.5*r)/r.y;',
    ' float tt=t*.05;',
    ' vec2 md=uv-m;float mph=exp(-dot(md,md)*2.6)*.5+m.x*.3+m.y*.18;',
    ' float tilt=clamp(m.x*.45,-.4,.4);',
    ' float pk=clamp(m.y*1.5,-.75,.75);',
    ' float pf=1./(1.-pk*uv.y);',
    ' float sx=((uv.x-tilt*uv.y)*pf*r.y/r.x+.5)*n;',
    ' float fx=fract(sx);',
    ' float xi=(floor(sx)+fx*.3)/n;',
    ' vec2 pos=vec2((xi-.5)*r.x/r.y,uv.y);',
    ' vec2 pp=pos/sc*1.9;',
    ' float g=sfbm(pp+vec2(tt*.6,-tt*.4));',
    ' float g2=sfbm(pp*.7+vec2(4.,tt*.5));',
    ' float ph=g*2.3+g2*1.1+pos.x*.2+pos.y*.3+tt*.4+mph;',
    ' vec3 pal=.5+.5*cos(6.2831*(ph+vec3(0.,.33,.67)));',
    ' float sh=1.-.11*smoothstep(.5,1.,fx)+.05*(1.-smoothstep(0.,.25,fx));',
    ' gl_FragColor=vec4(clamp(mix(vec3(1.),pal,.42)*sh*(1.-.22*pk*uv.y),0.,1.),1.);',
    '}'
  ].join('\n');

  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var smallScreen = window.matchMedia && window.matchMedia('(max-width: 639px)').matches;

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

    var prog, uR, uT, uS, uM, uN;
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
      uN = gl.getUniformLocation(prog, 'n');
    } catch (e) {
      wrap.classList.add('is-fallback');
      return null;
    }

    var state = { time: seed, last: 0, raf: 0, visible: false, mx: 0, my: 0, tx: 0, ty: 0 };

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
      gl.uniform1f(uN, Math.max(12, Math.round(canvas.clientWidth / 34)));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    function frame(now) {
      var dt = state.last ? Math.min((now - state.last) / 1000, 0.1) : 0;
      state.last = now;
      state.time += dt;
      state.mx += (state.tx - state.mx) * 0.06;
      state.my += (state.ty - state.my) * 0.06;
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
      state.tx = Math.max(-1.2, Math.min(1.2, (clientX - rc.left - rc.width / 2) / rc.height));
      state.ty = Math.max(-0.5, Math.min(0.5, -(clientY - rc.top - rc.height / 2) / rc.height));
    }

    function rest() { state.tx = 0; state.ty = 0; }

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
