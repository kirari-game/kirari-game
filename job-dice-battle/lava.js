// 流れるマグマ。ドット絵に合わせて粗いマス目で計算し、6色だけで塗る。
// 黒い岩の皮が流れにのって割れ、すき間から光がもれる。WebGLが使えないときは、CSSのしま模様のままになる。
//   Lava(入れ物の要素, 1ドットの大きさ) → 入れ物のいちばん奥に canvas を足して動かす。入れ物が消えると止まる
const Lava = (el, dot = 4) => {
  const cv = document.createElement('canvas'), g = cv.getContext('webgl', { antialias: false, alpha: false }); if (!g) return;
  const V = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}', F = `precision highp float;uniform vec2 r;uniform float t,h;
float H(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float N(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(H(i),H(i+vec2(1,0)),f.x),mix(H(i+vec2(0,1)),H(i+vec2(1,1)),f.x),f.y);}
float B(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*N(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.5;}return s;}
vec2 O(vec2 c){float a=H(c)*6.28+t*.35;return .5+.34*vec2(cos(a),sin(a));}
void main(){vec2 u=(gl_FragCoord.xy-.5*r)/34.;u.y*=1.25;vec2 w=u+vec2(t*.10,-t*.045);
vec2 q=vec2(B(w*.7+t*.07),B(w*.7+9.2-t*.05));vec2 k=w+1.5*q;
vec2 c=floor(k),f=fract(k);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=vec2(float(x),float(y)),d=o+O(c+o)-f;float l=dot(d,d);if(l<a){b=a;a=l;}else if(l<b)b=l;}
float e=sqrt(b)-sqrt(a);float heat=B(k*.55+vec2(-t*.12,t*.08));heat+=.16*sin(t*.8+heat*9.);
float crust=smoothstep(.04,.30,e)*smoothstep(.86-h*.12,.52-h*.12,heat);float v=(1.-crust)*(.34+.62*heat)+crust*(.05+.24*N(k*4.));
float bub=0.;vec2 z=floor(u*.5+.5);float s=H(z+floor(t*.5+H(z)*4.)),ag=fract(t*.5+H(z)*4.);if(s>.8){vec2 d=u-(z*2.+(H(z+3.)-.5));float R=.12+.5*ag;float l=length(d);bub=smoothstep(.13,.0,abs(l-R))*(1.-ag)*1.1+step(l,.16*(1.-ag*2.))*.6;}
v+=bub*.55;v+=(mod(gl_FragCoord.x+gl_FragCoord.y,2.)-.5)*.03;
vec3 o=vec3(.22,.06,.10);if(v>.17)o=vec3(.42,.09,.09);if(v>.33)o=vec3(.72,.16,.08);if(v>.52)o=vec3(.91,.31,.09);if(v>.72)o=vec3(1.,.55,.12);if(v>.92)o=vec3(1.,.82,.26);if(v>1.10)o=vec3(1.,.96,.68);
gl_FragColor=vec4(o,1.);}`;
  const sh = (k, s) => { const x = g.createShader(k); g.shaderSource(x, s); g.compileShader(x); if (!g.getShaderParameter(x, g.COMPILE_STATUS)) throw Error(g.getShaderInfoLog(x)); g.attachShader(P, x) }, P = g.createProgram();
  try { sh(g.VERTEX_SHADER, V); sh(g.FRAGMENT_SHADER, F); g.linkProgram(P); g.useProgram(P) } catch (e) { console.warn('マグマ', e); return }
  g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.enableVertexAttribArray(0); g.bindAttribLocation(P, 0, 'p'); g.vertexAttribPointer(g.getAttribLocation(P, 'p'), 2, g.FLOAT, false, 0, 0);
  const U = n => g.getUniformLocation(P, n), ur = U('r'), ut = U('t'), uh = U('h'); cv.className = 'lava'; el.prepend(cv);
  // 火の粉
  const em = document.createElement('div'); em.className = 'embers'; em.innerHTML = Array.from({ length: 16 }, (_, i) => `<i style="left:${(i * 37 + 5) % 100}%;animation-delay:${-(i * 1.37 % 5)}s;animation-duration:${3.4 + i % 5 * .7}s;--x:${(i % 2 ? 1 : -1) * (14 + i * 3)}px;--s:${3 + i % 3 * 2}px"></i>`).join(''); cv.after(em);
  let last = 0; const still = matchMedia('(prefers-reduced-motion:reduce)').matches, t0 = Math.random() * 50; Lava.heat = 0; let heat = 0;
  const draw = now => {
    if (!cv.isConnected) { g.getExtension('WEBGL_lose_context')?.loseContext(); return } requestAnimationFrame(draw); if (now - last < 60 || still && last || document.hidden) return; last = now; // 1秒に約16コマ。ドット絵らしく、電池にもやさしい
    const w = Math.max(1, Math.round(el.clientWidth / dot)), h = Math.max(1, Math.round(el.clientHeight / dot)); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; g.viewport(0, 0, w, h) } heat += (Lava.heat - heat) * .05;
    g.uniform2f(ur, w, h); g.uniform1f(ut, t0 + now / 1000 * (1 + heat * .5)); g.uniform1f(uh, heat); g.drawArrays(g.TRIANGLES, 0, 3);
  }; requestAnimationFrame(draw);
};
