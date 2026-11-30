/* 홀로그램 물결 배경 (WebGL). 히어로와 하단 연락 카드에서 같은 셰이더를 씁니다. */
(function () {
  'use strict';

  var VS = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
  var FS = [
    'precision highp float;',
    'uniform vec2 r;uniform float t;uniform float sc;',
    'float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453123);}',
    'float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);',
    ' return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}',
    'float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*noise(p);p=p*2.02+vec2(1.7,9.2);a*=.5;}return s;}',
    'void main(){',
    ' vec2 uv=(gl_FragCoord.xy-.5*r)/r.y;',
    ' vec2 p=uv/sc;',
    ' float tt=t*.05;',
    ' vec2 q=vec2(fbm(p*1.1+vec2(0.,tt)),fbm(p*1.1+vec2(5.2,-tt)));',
    ' vec2 w=vec2(fbm(p*1.3+3.*q+vec2(1.7,9.2)+tt*.7),fbm(p*1.3+3.*q+vec2(8.3,2.8)-tt*.5));',
    ' float f=fbm(p*1.05+3.4*w);',
    ' float band=smoothstep(.34,.62,f)*smoothstep(.95,.6,f);',
    ' float edge=pow(clamp(1.-abs(f-.52)*5.5,0.,1.),3.);',
    ' float v=band*.42+edge*.5+pow(f,4.)*.6;',
    ' v*=smoothstep(1.45,.15,length(uv*vec2(.62,1.)));',
    ' v=pow(clamp(v,0.,1.),1.25);',
    ' float ph=f*2.2+w.x*.8+uv.x*.3+uv.y*.15+tt*.9;',
    ' vec3 pal=.5+.5*cos(6.2831*(ph+vec3(0.,.33,.67)));',
    ' vec3 pastel=mix(vec3(1.),pal,.42);',
    ' gl_FragColor=vec4(clamp(pastel*v*1.4,0.,1.),1.);',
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

    var prog, uR, uT, uS;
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
    } catch (e) {
      wrap.classList.add('is-fallback');
      return null;
    }

    var state = { time: seed, last: 0, raf: 0, visible: false };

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
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }

    function frame(now) {
      var dt = state.last ? Math.min((now - state.last) / 1000, 0.1) : 0;
      state.last = now;
      state.time += dt;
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

    return { start: start, stop: stop, draw: draw, state: state };
  }

  var holos = [];
  var wraps = document.querySelectorAll('.holo');
  for (var i = 0; i < wraps.length; i++) {
    var h = createHolo(wraps[i]);
    if (h) { holos.push(h); }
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
