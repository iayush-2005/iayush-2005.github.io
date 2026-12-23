/**
 * The solar system on the home page: plain WebGL 2, no library and no image files.
 * Positions come from the orbit engine; every surface is worked out in the shader.
 * Real: directions, tilts of the orbits, speeds relative to each other. Not real: sizes and distances.
 */
import { helio3, PLANETS } from '../lib/orbits';

type V3 = [number, number, number];
const FOV = 1 / Math.tan(0.35);
const RADIUS = [0.085, 0.12, 0.125, 0.1, 0.32, 0.26, 0.2, 0.19];
const SUN = 0.38;
const squash = (p: V3): V3 => { const r = Math.hypot(...p), k = 1.05 * r ** 0.42 / r; return [p[0] * k, p[1] * k, p[2] * k]; };
export const place = (i: number, jd: number): V3 => squash(helio3(i, jd));

const QUAD = `#version 300 es
in vec2 q; uniform mat4 vp; uniform vec3 c, right, up; uniform float size; out vec2 p;
void main(){ p=q; gl_Position=vp*vec4(c+(right*q.x+up*q.y)*size,1.); }`;
const NOISE = `
float h(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float n(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f);
 return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
  mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*n(p); p=p*2.03+7.1; a*=.5; } return s; }`;
const BALL = `#version 300 es
precision highp float; in vec2 p; out vec4 o;
uniform mat4 vp; uniform vec3 c, right, up, back, light; uniform float size, spin, px, time, alpha; uniform int kind;
${NOISE}
vec3 skin(vec3 s){
 float f=fbm(s*3.+float(kind)*9.);
 if(kind==0){ float c=smoothstep(.5,.62,fbm(s*7.)); return mix(vec3(.42,.40,.42),vec3(.75,.70,.66),f)*(1.-.35*c); }
 if(kind==1){ float w=fbm(s*2.+vec3(0,0,f*2.)); return mix(vec3(.80,.55,.28),vec3(1.,.90,.68),w*1.3); }
 if(kind==2){ float land=smoothstep(.50,.54,fbm(s*2.1+3.)); float ice=smoothstep(.93,.97,abs(s.z)+.1*f);
  vec3 g=mix(vec3(.13,.42,.20),vec3(.62,.52,.32),smoothstep(.45,.65,fbm(s*4.)));
  vec3 c=mix(mix(vec3(.03,.16,.48),vec3(.05,.38,.72),f),g,land); c=mix(c,vec3(.95),ice);
  return mix(c,vec3(1.),.85*smoothstep(.52,.72,fbm(s*3.4+vec3(time*.02,0,20.)))); }
 if(kind==3){ float ice=smoothstep(.965,.99,abs(s.z)+.05*f); return mix(mix(vec3(.48,.18,.09),vec3(.93,.50,.27),f*1.25),vec3(.96),ice); }
 if(kind==4){ float b=s.z*9.+1.6*fbm(vec3(s.xy*3.,s.z*8.)); vec3 c=mix(vec3(.70,.44,.28),vec3(.97,.88,.74),.5+.5*sin(b*1.7));
  float spot=length(vec2(atan(s.y,s.x)-.6,(s.z+.36)*2.4)); return mix(vec3(.80,.27,.14),c,smoothstep(.26,.40,spot)); }
 if(kind==5) return mix(vec3(.76,.62,.38),vec3(.98,.90,.68),.5+.5*sin(s.z*17.+f*1.5));
 if(kind==6) return mix(vec3(.45,.80,.84),vec3(.74,.95,.95),.5+.4*s.z+.1*f);
 return mix(mix(vec3(.10,.22,.72),vec3(.30,.52,.98),.5+.5*sin(s.z*8.+f*3.)),vec3(1.),.6*smoothstep(.60,.72,fbm(vec3(s.xy*3.,s.z*13.))));
}
void main(){
 float d=length(p); float edge=1.-smoothstep(1.-px,1.,d); if(edge<=0.) discard;
 float z=sqrt(max(0.,1.-d*d)); vec3 w=normalize(right*p.x+up*p.y+back*z);
 // The true depth of the ball's surface, so orbits and rings pass behind and in front correctly.
 vec4 q=vp*vec4(c+w*size,1.); gl_FragDepth=clamp(q.z/q.w*.5+.5,0.,1.);
 if(kind==9){ float g=fbm(w*4.+vec3(time*.05)); float r=fbm(w*11.-vec3(time*.08));
  o=vec4(mix(vec3(1.,.55,.10),vec3(1.,.93,.55),g*.9+r*.5)*(.82+.35*z),edge); o.rgb*=edge; o*=alpha; return; }
 float k=cos(spin),s=sin(spin); vec3 t=vec3(k*w.x+s*w.y,k*w.y-s*w.x,w.z);
 float lit=smoothstep(-.12,.85,dot(w,light)); vec3 col=skin(t)*(.19+1.05*lit);
 float rim=pow(1.-z,3.); vec3 air=kind==2?vec3(.35,.65,1.):kind>=6?vec3(.45,.65,1.):vec3(.55,.6,.9);
 col+=air*rim*(.18+.6*lit)*(kind==0?.3:1.);
 o=vec4(col*edge,edge)*alpha;
}`;
const GLOW = `#version 300 es
precision highp float; in vec2 p; uniform float alpha; out vec4 o;
void main(){ float d=length(p); float g=alpha*pow(max(0.,1.-d),2.4); o=vec4(vec3(1.,.70,.26)*g,g*.75); }`;
const RING_V = `#version 300 es
in vec2 q; uniform mat4 vp; uniform vec3 c, right, up; uniform float size; out vec2 p;
void main(){ p=q*2.35; gl_Position=vp*vec4(c+(right*p.x+up*p.y)*size,1.); }`;
const RING = `#version 300 es
precision highp float; in vec2 p; uniform float alpha; out vec4 o;
void main(){ float r=length(p); float a=smoothstep(1.25,1.32,r)*(1.-smoothstep(2.22,2.3,r)); if(a<=0.) discard;
 a*=.55+.35*sin(r*34.)*sin(r*13.)+.1; a*=1.-.85*smoothstep(.05,.0,abs(r-1.97)); o=vec4(vec3(.95,.85,.66)*a,a)*.9*alpha; }`;
const LINE_V = `#version 300 es
in vec4 q; uniform mat4 vp; uniform float at; out float a;
void main(){ a=.16+.62*pow(1.-fract(at-q.w),5.); gl_Position=vp*vec4(q.xyz,1.); }`;
const LINE = `#version 300 es
precision highp float; in float a; uniform float alpha; out vec4 o; void main(){ o=vec4(.80,.86,1.,1.)*a*alpha; }`;
const STAR_V = `#version 300 es
in vec4 q; uniform mat4 vp; uniform float time, dpr; out float a;
void main(){ vec4 s=vp*vec4(q.xyz,0.); gl_Position=vec4(s.xy,s.w*.9999,s.w); a=q.w*(.75+.25*sin(time*(1.+q.w*2.)+q.x*40.)); gl_PointSize=(1.5+q.w*2.2)*dpr; }`;
const STAR = `#version 300 es
precision highp float; in float a; out vec4 o; void main(){ float d=length(gl_PointCoord-.5)*2.; o=vec4(.9,.93,1.,1.)*a*smoothstep(1.,.3,d); }`;

const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

export interface View { x: number; y: number; r: number; visible: boolean }

export class Space {
  yaw = -1.9; pitch = 0.78; tilt = 0; focus = -1; jd: number;
  /** Where the camera is turning to by itself; null once the visitor takes over. */
  turn: { yaw: number; pitch: number } | null = null;
  private gl: WebGL2RenderingContext;
  private programs: Record<string, { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> }> = {};
  private quad!: WebGLVertexArrayObject; private stars!: WebGLVertexArrayObject; private paths: WebGLVertexArrayObject[] = [];
  private target: V3 = [0, 0, 0]; private zoom = 0;
  private aspect = 1; private glow = 1; private fade = Array<number>(9).fill(1);
  private STEPS = 256; private STARS = 1600;
  views: View[] = [];

  constructor(private canvas: HTMLCanvasElement, jd: number) {
    const gl = canvas.getContext('webgl2', { antialias: true, premultipliedAlpha: true, powerPreference: 'low-power' });
    if (!gl) throw new Error('no WebGL 2');
    this.gl = gl; this.jd = jd;
    const make = (name: string, vs: string, fs: string) => {
      const p = gl.createProgram()!;
      for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
        const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(name + ': ' + gl.getShaderInfoLog(s));
        gl.attachShader(p, s);
      }
      gl.bindAttribLocation(p, 0, 'q'); gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(name + ': ' + gl.getProgramInfoLog(p));
      const u: Record<string, WebGLUniformLocation | null> = {};
      for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i)!.name; u[n] = gl.getUniformLocation(p, n); }
      this.programs[name] = { p, u };
    };
    make('ball', QUAD, BALL); make('glow', QUAD, GLOW); make('ring', RING_V, RING); make('line', LINE_V, LINE); make('star', STAR_V, STAR);
    const array = (data: number[], size: number) => {
      const vao = gl.createVertexArray()!; gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, size, gl.FLOAT, false, 0, 0);
      return vao;
    };
    this.quad = array([-1, -1, 1, -1, -1, 1, 1, 1], 2);
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    this.stars = array(Array.from({ length: this.STARS }, () => {
      const z = rnd() * 2 - 1, a = rnd() * 6.2832, s = Math.sqrt(1 - z * z); return [s * Math.cos(a), s * Math.sin(a), z, 0.35 + 0.65 * rnd() ** 3];
    }).flat(), 4);
    // Orbits: one real year of each planet, tagged with its direction from the Sun.
    const years = [0.2408, 0.6152, 1, 1.8809, 11.862, 29.457, 84.02, 164.8];
    this.paths = PLANETS.map((_, i) => array(Array.from({ length: this.STEPS + 1 }, (_, k) => {
      const q = helio3(i, 2451545 + (years[i] * 365.25 * (k % this.STEPS)) / this.STEPS);
      return [...squash(q), Math.atan2(q[1], q[0]) / 6.2832];
    }).flat(), 4));
    gl.clearColor(0, 0, 0, 0); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthFunc(gl.LEQUAL);
  }

  /** Fly to a planet and look at its sunlit side, or back out to see everything. */
  visit(i: number) {
    this.focus = i;
    const p = i < 0 ? null : place(i, this.jd);
    this.turn = p ? { yaw: Math.atan2(-p[1], -p[0]) + 0.75, pitch: 0.3 } : { yaw: this.yaw, pitch: 0.78 };
    if (!p) this.turn.yaw += 0.1;
  }

  /** stage: the free area for the system, in CSS pixels inside the canvas. ease: 1 jumps straight there. */
  draw(stage: { x: number; y: number; r: number }, dpr: number, time: number, ease: number, quiet: number[][]) {
    const { gl, canvas } = this, W = canvas.clientWidth, H = canvas.clientHeight;
    const w = Math.round(W * dpr), h = Math.round(H * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    this.aspect = W / H;
    const pos = PLANETS.map((_, i) => place(i, this.jd));

    if (this.turn) {
      const d = ((this.turn.yaw - this.yaw + Math.PI) % 6.28319 + 6.28319) % 6.28319 - Math.PI;
      this.yaw += d * ease * 0.6; this.pitch += (this.turn.pitch - this.pitch) * ease * 0.6;
      if (Math.abs(d) < 0.005) this.turn = null;
    }
    // Camera: far enough out to fit everything, or close to the chosen planet.
    const reach = this.focus < 0 ? 4.35 : RADIUS[this.focus] * (this.focus === 5 ? 3.1 : 2.1);
    const distance = (FOV * H * reach) / 2 / stage.r;
    if (!this.zoom) this.zoom = distance;
    const goal: V3 = this.focus < 0 ? [0, 0, 0] : pos[this.focus];
    this.target = this.target.map((v, k) => v + (goal[k] - v) * ease) as V3;
    this.zoom *= (distance / this.zoom) ** (ease * 0.8);
    const pitch = Math.max(-1.45, Math.min(1.5, this.pitch + this.tilt)), cp = Math.cos(pitch);
    const back: V3 = [cp * Math.cos(this.yaw), cp * Math.sin(this.yaw), Math.sin(pitch)];
    const right = unit(cross([0, 0, 1], back)), up = cross(back, right);
    const eye = this.target.map((v, k) => v + back[k] * this.zoom) as V3;
    // Move the centre of view to the centre of the stage.
    const ox = (stage.x / W) * 2 - 1, oy = 1 - (stage.y / H) * 2, near = Math.min(0.05, this.zoom * 0.1), far = 80;
    const a = FOV / this.aspect, A = (far + near) / (near - far), B = (2 * far * near) / (near - far);
    const row = (v: V3, t: number) => [v[0], v[1], v[2], t];
    const X = row(right, -dot(right, eye)), Y = row(up, -dot(up, eye)), Z = row(back, -dot(back, eye));
    const vp = new Float32Array(16);
    for (let k = 0; k < 4; k++) { vp[k * 4] = a * X[k] - ox * Z[k]; vp[k * 4 + 1] = FOV * Y[k] - oy * Z[k]; vp[k * 4 + 2] = A * Z[k] + (k === 3 ? B : 0); vp[k * 4 + 3] = -Z[k]; }

    this.views = [[0, 0, 0] as V3, ...pos].map((p, k) => {
      const m = (r: number) => vp[r] * p[0] + vp[4 + r] * p[1] + vp[8 + r] * p[2] + vp[12 + r];
      const cw = m(3), size = k ? RADIUS[k - 1] : SUN;
      return { x: ((m(0) / cw + 1) / 2) * W, y: ((1 - m(1) / cw) / 2) * H, r: (size * FOV * H) / 2 / cw, visible: cw > near };
    });

    this.glow += ((this.focus < 0 ? 1 : 0) - this.glow) * Math.min(1, ease * 1.5); // near a planet the glow would wash out the page
    // Close to one planet, others can loom behind the text. Those fade away.
    this.views.forEach((v, k) => {
      const hide = this.focus >= 0 && k !== this.focus + 1 && quiet.some((t) => v.x + v.r * 2.3 > t[0] && v.x - v.r * 2.3 < t[2] && v.y + v.r * 2.3 > t[1] && v.y - v.r * 2.3 < t[3]);
      this.fade[k] += ((hide ? 0 : 1) - this.fade[k]) * Math.min(1, ease * 2.5);
    });

    gl.viewport(0, 0, w, h); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const use = (name: string) => { const { p, u } = this.programs[name]; gl.useProgram(p); gl.uniformMatrix4fv(u.vp, false, vp); return u; };
    gl.disable(gl.DEPTH_TEST);
    let u = use('star'); gl.uniform1f(u.time, time); gl.uniform1f(u.dpr, dpr); gl.bindVertexArray(this.stars); gl.drawArrays(gl.POINTS, 0, this.STARS);
    u = use('glow'); gl.uniform1f(u.alpha, this.glow); gl.bindVertexArray(this.quad); gl.uniform3f(u.c, 0, 0, 0); gl.uniform3fv(u.right, right); gl.uniform3fv(u.up, up); gl.uniform1f(u.size, SUN * 4.4); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    gl.enable(gl.DEPTH_TEST);
    u = use('ball'); gl.uniform3fv(u.right, right); gl.uniform3fv(u.up, up); gl.uniform3fv(u.back, back); gl.uniform1f(u.time, time);
    const bodies = [{ c: [0, 0, 0] as V3, r: SUN, kind: 9, v: this.views[0], a: this.fade[0] }, ...pos.map((c, i) => ({ c, r: RADIUS[i], kind: i, v: this.views[i + 1], a: this.fade[i + 1] }))];
    for (const b of bodies) {
      if (!b.v.visible || b.a < 0.02) continue;
      gl.uniform1f(u.alpha, b.a);
      gl.uniform3fv(u.c, b.c); gl.uniform1f(u.size, b.r); gl.uniform1i(u.kind, b.kind);
      gl.uniform1f(u.px, Math.min(0.6, 1.6 / (b.v.r * dpr))); gl.uniform1f(u.spin, -time * 0.12 - b.kind);
      gl.uniform3fv(u.light, unit([-b.c[0], -b.c[1], -b.c[2]])); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    gl.depthMask(false);
    u = use('line'); gl.uniform1f(u.alpha, this.focus < 0 ? 1 : 0.6);
    pos.forEach((_, i) => { const q = helio3(i, this.jd); gl.uniform1f(u.at, Math.atan2(q[1], q[0]) / 6.2832); gl.bindVertexArray(this.paths[i]); gl.drawArrays(gl.LINE_STRIP, 0, this.STEPS + 1); });
    if (this.views[6].visible && this.fade[6] > 0.02) {
      u = use('ring'); gl.uniform1f(u.alpha, this.fade[6]); gl.bindVertexArray(this.quad); gl.uniform3fv(u.c, pos[5]); gl.uniform1f(u.size, RADIUS[5]);
      gl.uniform3f(u.right, 0.894, 0, 0.447); gl.uniform3f(u.up, 0, 1, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
  }
}
