/* 홀로그램 배경 (WebGL). 뾰족하게 깎인 다이아몬드 면(불규칙 커팅) 너머로 파스텔 홀로그램 색이 굴절되어 비치는 형태이며,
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
    'vec2 hash2(vec2 p){return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453);}',
    'void main(){',
    ' vec2 uv=(gl_FragCoord.xy-.5*r)/r.y;',
    ' float tt=t*.05;',
    ' vec2 p=uv*vec2(6.4,5.2)+vec2(tt*.25,0.);',
    ' vec2 ip=floor(p);vec2 fp=fract(p);',
    ' float f1=9.;float f2=9.;vec2 cid=ip;',
    ' for(int y=-1;y<=1;y++){for(int x=-1;x<=1;x++){',
    '  vec2 g=vec2(float(x),float(y));vec2 o=hash2(ip+g);o=.5+.42*sin(t*.1+6.2831*o);',
    '  vec2 d=g+o-fp;float dd=dot(d,d);',
    '  if(dd<f1){f2=f1;f1=dd;cid=ip+g;}else if(dd<f2){f2=dd;}',
    ' }}',
    ' float line=1.-smoothstep(0.,.045,sqrt(f2)-sqrt(f1));',
    ' vec2 hn=hash2(cid+7.3);',
    ' vec2 tv=(hn-.5)*1.5+.22*vec2(sin(t*.2+hn.x*6.2831),cos(t*.17+hn.y*6.2831));',
    ' vec3 nn=normalize(vec3(tv,1.));',
    ' vec3 lv=vec3(m-uv,.26);float d2=dot(lv.xy,lv.xy);vec3 l=normalize(lv);',
    ' float att=exp(-d2*4.86);',
    ' vec3 hv=normalize(l+vec3(0.,0.,1.));',
    ' float dif=max(dot(nn,l),0.);',
    ' float spec=pow(max(dot(nn,hv),0.),70.);',
    ' float dg=max(dot(nn,normalize(vec3(-.4,.5,.75))),0.);',
    ' float slope=1.-nn.z;',
    ' vec2 q=uv+nn.xy*.55;',
    ' float ph=sfbm(q*1.1+vec2(tt*.7,-tt*.4))*1.9+q.x*.3+q.y*.2+tt*.35;',
    ' float ds=.04+slope*.7+att*.05;',
    ' vec3 holo=vec3(.5+.5*cos(6.2831*(ph-ds*.5)),.5+.5*cos(6.2831*(ph+.33)),.5+.5*cos(6.2831*(ph+ds*.5+.67)));',
    ' holo=mix(vec3(1.),holo,.27);',
    ' vec3 col=holo*(.80+.24*dg)*(.95+.14*att*dif);',
    ' col+=vec3(1.)*line*.14+vec3(1.)*spec*att*1.1+vec3(1.)*pow(dg,40.)*.22;',
    ' col+=vec3(1.,.98,.94)*exp(-d2*29.2)*.03;',
    ' col+=(hash(gl_FragCoord.xy+fract(t)*91.)-.5)*.045;',
    ' gl_FragColor=vec4(clamp(col,0.,1.),1.);',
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

/* 작업물 카드 입체 반응: 마우스가 올라간 카드가 커서 쪽으로 기울고, 썸네일이 살짝 따라 움직이며,
   커서 위치에 빛이 비칩니다. 마우스가 있는 기기에서만 동작합니다. */
(function () {
  'use strict';
  var fine = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!fine || reduce) { return; }
  var cards = document.querySelectorAll('.work');
  Array.prototype.forEach.call(cards, function (card) {
    function reset() {
      card.classList.remove('is-tilting');
      ['--rx', '--ry', '--px', '--py', '--ps', '--gx', '--gy'].forEach(function (k) { card.style.removeProperty(k); });
    }
    card.addEventListener('pointermove', function (e) {
      if (e.pointerType && e.pointerType !== 'mouse') { return; }
      var rc = card.getBoundingClientRect();
      if (!rc.width || !rc.height) { return; }
      var x = (e.clientX - rc.left) / rc.width - 0.5;
      var y = (e.clientY - rc.top) / rc.height - 0.5;
      var k = Math.min(1, 560 / rc.width);
      card.classList.add('is-tilting');
      card.style.setProperty('--ry', (x * 9 * k).toFixed(2) + 'deg');
      card.style.setProperty('--rx', (-y * 7 * k).toFixed(2) + 'deg');
      card.style.setProperty('--px', (-x * 14).toFixed(1) + 'px');
      card.style.setProperty('--py', (-y * 10).toFixed(1) + 'px');
      card.style.setProperty('--ps', '1.05');
      card.style.setProperty('--gx', ((x + 0.5) * 100).toFixed(1) + '%');
      card.style.setProperty('--gy', ((y + 0.5) * 100).toFixed(1) + '%');
    });
    card.addEventListener('pointerleave', reset);
    card.addEventListener('pointercancel', reset);
  });
})();
