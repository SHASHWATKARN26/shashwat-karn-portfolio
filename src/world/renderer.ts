// @ts-nocheck -- The renderer is ported as is from the original world.js and is not yet strictly
// type-checked. Everything the rest of the site touches is typed through the World interface in ./types.

/* The circuit at dusk: a WebGL2 renderer and everything standing on it, with no libraries.
   createWorld(canvas) returns the World, or null without WebGL2. Units are roughly half-metres; +y is up. */
import type { World } from './types';

const V = {
  sub: (a, b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]], add: (a, b, k = 1) => [a[0]+b[0]*k, a[1]+b[1]*k, a[2]+b[2]*k], mul: (a, k) => a.map(v => v*k),
  mix: (a, b, t) => a.map((v, i) => v + (b[i]-v)*t), cross: (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]],
  dot: (a, b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2], norm: a => { const l = Math.hypot(a[0],a[1],a[2]) || 1; return [a[0]/l,a[1]/l,a[2]/l]; }
};
const mul = (a, b) => { const o = new Float32Array(16); for (let c=0;c<4;c++) for (let r=0;r<4;r++) for (let k=0;k<4;k++) o[c*4+r] += a[k*4+r]*b[c*4+k]; return o; };
const persp = (f, asp, n, r) => { const t = 1/Math.tan(f/2), o = new Float32Array(16); o[0]=t/asp; o[5]=t; o[10]=(r+n)/(n-r); o[11]=-1; o[14]=2*r*n/(n-r); return o; };
const ortho = (s, n, r) => { const o = new Float32Array(16); o[0]=o[5]=1/s; o[10]=2/(n-r); o[14]=(r+n)/(n-r); o[15]=1; return o; };
const look = (e, c) => { const z = V.norm(V.sub(e,c)), x = V.norm(V.cross([0,1,0],z)), y = V.cross(z,x); return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-V.dot(x,e),-V.dot(y,e),-V.dot(z,e),1]); };
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), smooth = (a, b, v) => { v = clamp((v-a)/(b-a)); return v*v*(3-2*v); }, TAU = Math.PI*2;
let seed = 26; const rnd = () => (seed = (seed*16807) % 2147483647) / 2147483647;

/* ---------- materials: colour, glow, roughness, metalness, clear coat ---------- */
const MAT = []; const mat = (h, rough = .8, metal = 0, glow = 0, coat = 0) => { MAT.push({ c:[1,3,5].map(i => (parseInt(h.slice(i,i+2),16)/255)**2.2), rough, metal, glow, coat }); return MAT.length-1; };
const GRASS=mat('#5a7a35',.95), TARMAC=mat('#43454a',.55), APRON=mat('#5d6066',.62), WHITEP=mat('#e9ebee',.5), REDP=mat('#c5241c',.5), BLUEP=mat('#2256c4',.5), GRAVEL=mat('#a8957a',.95),
  BODY=mat('#0f3fd0',.28,.25,0,1), TRIM=mat('#f2f4f8',.3,0,0,1), ACC=mat('#e0281c',.3,0,0,1), CARBON=mat('#15171b',.38,.1,0,.4), RUBBER=mat('#17181a',.78), RIM=mat('#2b2e35',.32,.8), VISOR=mat('#1c2c48',.08,.6,0,1),
  CONC=mat('#8f9197',.85), STEEL=mat('#aab0ba',.35,.85), STONE=mat('#cbb692',.8), TILE=mat('#8e3426',.7), GLASS=mat('#0c1422',.08,.5,0,1), LEDW=mat('#ffeacb',.5,0,4.6), LEDR=mat('#ff2a1c',.5,0,3.2), LEDB=mat('#4f8bff',.5,0,2.6),
  BARK=mat('#4a3829',.95), LEAF=mat('#4b6a2c',.9), HILL=mat('#3f5238',1), DARK=mat('#0a0b0e',.6), LEAF2=mat('#6b7a2e',.9), SKIN=mat('#8a5a3c',.7), CLOTHB=mat('#27408f',.9), CLOTHR=mat('#a62a22',.9), CLOTHW=mat('#c9ccd2',.9), PANELB=mat('#2458e0',.22,.2,.22,1), LEDS=mat('#cfdcff',.5,0,1.7), HAIR=mat('#17120f',.8);

/* ---------- geometry ---------- */
class Geo {
  constructor() { this.d = []; this.frame(); }
  frame(o = [0,0,0], ax = [1,0,0], az = [0,0,1]) { this.o = o; this.ax = ax; this.az = az; return this; }
  p([x,y,z]) { const {o,ax,az} = this; return [o[0]+x*ax[0]+z*az[0], o[1]+y, o[2]+x*ax[2]+z*az[2]]; }
  v(p, n, m) { p = this.p(p); const {ax,az} = this; this.d.push(p[0],p[1],p[2], n[0]*ax[0]+n[2]*az[0], n[1], n[0]*ax[2]+n[2]*az[2], m); }
  tri(a,b,c,m,n) { n = n || V.norm(V.cross(V.sub(b,a),V.sub(c,a))); this.v(a,n,m); this.v(b,n,m); this.v(c,n,m); }
  quad(a,b,c,d,m,n) { this.tri(a,b,c,m,n); this.tri(a,c,d,m,n); }
  /* smooth surface from a grid function f(i,j); out(p,i,j) hints which way is outside */
  surf(nu, nv, f, m, wrap = false) {
    const P = []; for (let i=0;i<=nu;i++) { P.push([]); for (let j=0;j<=nv;j++) P[i].push(f(i,j)); }
    const N = P.map((r,i) => r.map((_,j) => { const jm = j ? j-1 : wrap ? nv-1 : 0, jp = j<nv ? j+1 : wrap ? 1 : nv; return V.norm(V.cross(V.sub(P[Math.min(nu,i+1)][j],P[Math.max(0,i-1)][j]), V.sub(P[i][jp],P[i][jm]))); }));
    for (let i=0;i<nu;i++) for (let j=0;j<nv;j++) { const mm = typeof m === 'function' ? m(i,j,P[i][j]) : m; if (mm<0) continue; const q=[[i,j],[i+1,j],[i+1,j+1],[i,j],[i+1,j+1],[i,j+1]]; for (const [a,b] of q) this.v(P[a][b],N[a][b],mm); }
  }
  box(x,y,z,sx,sy,sz,m,top = m) { const a=x-sx/2,b=x+sx/2,c=y+sy,e=z-sz/2,f=z+sz/2; this.quad([a,c,e],[b,c,e],[b,c,f],[a,c,f],top,[0,1,0]); this.quad([a,y,e],[b,y,e],[b,y,f],[a,y,f],m,[0,-1,0]);
    this.quad([a,y,f],[b,y,f],[b,c,f],[a,c,f],m,[0,0,1]); this.quad([a,y,e],[b,y,e],[b,c,e],[a,c,e],m,[0,0,-1]); this.quad([a,y,e],[a,y,f],[a,c,f],[a,c,e],m,[-1,0,0]); this.quad([b,y,e],[b,y,f],[b,c,f],[b,c,e],m,[1,0,0]); }
  lathe(o, axis, prof, n, m) { const pt = (r,h,a) => axis==='y' ? [o[0]+Math.cos(a)*r,o[1]+h,o[2]+Math.sin(a)*r] : [o[0]+Math.cos(a)*r,o[1]+Math.sin(a)*r,o[2]+h]; this.surf(prof.length-1, n, (i,j) => pt(prof[i][0],prof[i][1],j/n*TAU), typeof m === 'function' ? m : m, true); }
  tube(pts, r, m, n = 6) { const P = pts; this.surf(P.length-1, n, (i,j) => { const t=V.norm(V.sub(P[Math.min(i+1,P.length-1)],P[Math.max(i-1,0)])); let u=V.norm(V.cross(t,Math.abs(t[1])>.9?[1,0,0]:[0,1,0])), w=V.cross(t,u), a=j/n*TAU, R=Array.isArray(r)?r:[r,r]; return V.add(V.add(P[i],u,Math.cos(a)*R[0]),w,Math.sin(a)*R[1]); }, m, true); }
  /* body shell: sections of [x, bottom, top, half-width, centre-z, squareness, taper] joined smoothly */
  shell(S, m, n = 22, sub = 4) { const at = u => { const k=Math.min(S.length-2,Math.floor(u)), t=u-k, g=i=>S[clamp(i,0,S.length-1)]; return S[0].map((_,c) => { const a=g(k-1)[c],b=g(k)[c],d=g(k+1)[c],e=g(k+2)[c]; return .5*(2*b+(d-a)*t+(2*a-5*b+4*d-e)*t*t+(3*b-a-3*d+e)*t*t*t); }); };
    const nu=(S.length-1)*sub; this.surf(nu, n, (i,j) => { const [x,y0,y1,w,z,sq,tp] = at(Math.min(i/sub,S.length-1-1e-6)), a=j/n*TAU, c=Math.cos(a), s=Math.sin(a), e=2/sq, px=Math.sign(c)*Math.abs(c)**e, py=Math.sign(s)*Math.abs(s)**e, h=(py+1)/2; return [x, y0+(y1-y0)*h, z+px*w*(1-tp*h*h)]; }, m, true);
    for (const [k,q] of [[0,S[0]],[1,S[S.length-1]]]) { const [x,y0,y1,w,z,sq,tp]=q, r=[]; for (let j=0;j<n;j++) { const a=j/n*TAU,c=Math.cos(a),s=Math.sin(a),e=2/sq,h=(Math.sign(s)*Math.abs(s)**e+1)/2; r.push([x,y0+(y1-y0)*h,z+Math.sign(c)*Math.abs(c)**e*w*(1-tp*h*h)]); } const mid=[x,(y0+y1)/2,z]; const mm=typeof m==='function'?m(k?nu:0,0,mid):m; for (let j=0;j<n;j++) this.tri(mid,r[j],r[(j+1)%n],mm,[k?Math.sign(S[1][0]-S[0][0]):-Math.sign(S[1][0]-S[0][0]),0,0]); }
  }
  /* wing: aerofoil chord swept along z */
  wing(f, z0, z1, m, nz = 14, th = .13) { const C=12; this.surf(nz, C, (i,j) => { const z=z0+(z1-z0)*i/nz, {x,y,c,a}=f(z), t=j/C*TAU, u=(Math.cos(t)+1)/2, h=Math.sin(t)*th*Math.sqrt(u+.02)*(1.15-u)*1.3 - .16*u*(1-u); const X=(u-.5)*c, Y=h*c; return [x+X*Math.cos(a)+Y*Math.sin(a), y+Y*Math.cos(a)-X*Math.sin(a), z]; }, m, true); }
}

/* ---------- the track ---------- */
const CTRL = [[-70,0],[0,0],[72,0],[132,-6],[170,-42],[158,-92],[118,-112],[86,-140],[46,-134],[14,-166],[-44,-186],[-92,-166],[-92,-120],[-132,-88],[-184,-98],[-216,-58],[-190,-10],[-136,4]];
const N = 1400, HALF = 7;
const Track = (() => {
  const raw = [], n = CTRL.length;
  for (let i=0;i<n;i++) { const [a,b,c,d] = [-1,0,1,2].map(k => CTRL[(i+k+n)%n]); for (let s=0;s<120;s++) { const t=s/120,t2=t*t,t3=t2*t; raw.push([0,1].map(k => .5*(2*b[k]+(c[k]-a[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t2+(3*b[k]-a[k]-3*c[k]+d[k])*t3))); } }
  const cum=[0]; for (let i=1;i<=raw.length;i++) { const p=raw[i-1],q=raw[i%raw.length]; cum.push(cum[i-1]+Math.hypot(q[0]-p[0],q[1]-p[1])); }
  const L=cum[raw.length], pts=[]; let j=0; for (let i=0;i<N;i++) { const s=i/N*L; while (cum[j+1]<s) j++; const f=(s-cum[j])/(cum[j+1]-cum[j]), p=raw[j], q=raw[(j+1)%raw.length]; pts.push([p[0]+(q[0]-p[0])*f, p[1]+(q[1]-p[1])*f]); }
  const at=(a,i)=>a[(i%N+N)%N], blur=(a,r,times=2)=>{ for (let k=0;k<times;k++) { let s=0; for (let i=-r;i<=r;i++) s+=at(a,i); const o=[]; for (let i=0;i<N;i++) { o.push(s/(2*r+1)); s+=at(a,i+r+1)-at(a,i-r); } a=o; } return a; };
  const tan=pts.map((_,i)=>{ const a=at(pts,i-2),b=at(pts,i+2),l=Math.hypot(b[0]-a[0],b[1]-a[1]); return [(b[0]-a[0])/l,(b[1]-a[1])/l]; }), nor=tan.map(t=>[-t[1],t[0]]);
  const curv=blur(tan.map((_,i)=>{ const a=at(tan,i-4),b=at(tan,i+4); return (a[0]*b[1]-a[1]*b[0])/(8*L/N); }),14);
  let off=new Float32Array(N); const lim=HALF-3;
  for (let it=0;it<2000;it++) for (let i=0;i<N;i++) { const a=(i+N-9)%N,b=(i+9)%N, mx=(pts[a][0]+nor[a][0]*off[a]+pts[b][0]+nor[b][0]*off[b])/2-pts[i][0], mz=(pts[a][1]+nor[a][1]*off[a]+pts[b][1]+nor[b][1]*off[b])/2-pts[i][1]; off[i]=clamp(off[i]*.5+(mx*nor[i][0]+mz*nor[i][1])*.5,-lim,lim); }
  off=blur([...off],16); const line=pts.map((p,i)=>[p[0]+nor[i][0]*off[i],p[1]+nor[i][1]*off[i]]);
  const pow=blur(curv.map(c=>clamp(Math.abs(c)*26)),34), sgn=blur(curv.map(c=>Math.sign(c)),20).map(s=>s>0?-1:1), fan=pow.map(p=>smooth(.12,.62,p));
  return { pts, tan, nor, curv, line, off, L, blur, pow, sgn, fan };
})();
const wrap = i => (i%N+N)%N, START = (() => { let b=0,m=1e9; Track.pts.forEach((p,i)=>{ const d=Math.hypot(p[0]+6,p[1]); if (d<m) { m=d; b=i; } }); return b/N; })();
const onTrack = (t, side) => { const f=((t%1)+1)%1*N, i=Math.floor(f), k=f-i, g=j=>{ j=wrap(j); const p=Track.pts[j], n=Track.nor[j], o=side===undefined?Track.off[j]:side*4.2+Track.off[j]*.35; return [p[0]+n[0]*o,p[1]+n[1]*o]; }, a=g(i), b=g(i+1); return [a[0]+(b[0]-a[0])*k,0,a[1]+(b[1]-a[1])*k]; };
const lineAt = t => onTrack(t), nearest = (x,z) => { let b=0,m=1e9; Track.pts.forEach((p,i)=>{ const d=Math.hypot(p[0]-x,p[1]-z); if (d<m) { m=d; b=i; } }); return b; };
const mk = (x,z,side,dist) => { const i=nearest(x,z), p=Track.pts[i], T=Track.tan[i], n=Track.nor[i], O=[n[0]*side,0,n[1]*side], P=[p[0],0,p[1]]; return { t:((i/N-START)%1+1)%1, P, T:[T[0],0,T[1]], O, L:V.add(P,O,dist) }; };
const HOME = { P:[-6,0,0], T:[1,0,0], O:[0,0,-1], L:[0,0,-30] };
const ST = [ { t:0, ...HOME }, mk(168,-58,-1,31), mk(100,-126,-1,34), mk(-14,-180,-1,32), mk(-96,-146,-1,46), mk(-160,-90,1,42), mk(-208,-42,-1,34), mk(-112,3,-1,32), { t:1, ...HOME } ], LAST = ST.length-1;
const ORDER = [0,'real',1,2,3,4,5,6,7,'reel',LAST], STOPS = ORDER.map(k => k==='real' ? mk(56,0,-1,30) : k==='reel' ? mk(-54,0,-1,30) : ST[k]);
const place = (g, s, dx = 0, dz = 0) => g.frame(V.add(V.add(s.L, s.T, dx), s.O, dz), s.T, V.mul(s.O,-1)), local = (s, x, z) => V.add(V.add(s.L, s.T, x), s.O, -z);
const dTrack = (x,z) => { let m=1e9; for (let i=0;i<N;i+=5) m=Math.min(m,Math.hypot(Track.pts[i][0]-x,Track.pts[i][1]-z)); return m; };
const wallAt = (i, s) => HALF + (Track.sgn[wrap(i)]===s ? 7+30*Track.fan[wrap(i)] : 5);

/* ---------- ground, in painting order ---------- */
function buildGround() {
  const g = new Geo(), {pts,nor,fan,sgn,pow} = Track, up=[0,1,0], q=(a,b,c,d,m)=>g.quad([a[0],0,a[1]],[b[0],0,b[1]],[c[0],0,c[1]],[d[0],0,d[1]],m,up), e=2400;
  q([-e,-e],[e,-e],[e,e],[-e,e],GRASS);
  const o=(i,d)=>{ i=wrap(i); return [pts[i][0]+nor[i][0]*d, pts[i][1]+nor[i][1]*d]; };
  const ribbon=(d0,d1,m,step=2)=>{ for (let i=0;i<N;i+=step) { const a=d0(i),b=d1(i),c=d1(wrap(i+step)),d=d0(wrap(i+step)); if (Math.abs(a-b)+Math.abs(c-d)<.12) continue; q(o(i,a),o(i,b),o(i+step,c),o(i+step,d),typeof m==='function'?m(i):m); } };
  const F=(k)=>i=>sgn[i]*(HALF-.5+k*fan[i]);
  ribbon(F(0),F(30),GRAVEL); ribbon(F(0),F(20.5),APRON);
  for (const [a,b,c] of [[17,19,BLUEP],[12.5,15,REDP],[8.5,11,BLUEP],[2,6,REDP]]) ribbon(F(a),F(b),c);
  for (const s of [1,-1]) { ribbon(()=>s*(HALF-.2),()=>s*(HALF+1.5),APRON); ribbon(()=>s*(HALF-.4),i=>s*(HALF-.4+1.7*smooth(.22,.4,pow[i])),i=>(Math.floor(i/6)%2?REDP:WHITEP)); }
  ribbon(()=>-HALF,()=>HALF,TARMAC); for (const s of [1,-1]) ribbon(()=>s*(HALF-.7),()=>s*(HALF-.4),WHITEP);
  for (let i=0;i<9;i++) { const x=-14-i*11, z=i%2?2.9:-2.9; q([x,z-2.1],[x+.3,z-2.1],[x+.3,z+2.1],[x,z+2.1],WHITEP); for (const s of [-2.1,1.95]) q([x-2.6,z+s],[x,z+s],[x,z+s+.15],[x-2.6,z+s+.15],WHITEP); }
  for (let i=0;i<4;i++) for (let j=0;j<16;j++) { const x=24+i*.82, z=-HALF+.45+j*.82; q([x,z],[x+.82,z],[x+.82,z+.82],[x,z+.82],(i+j)%2?WHITEP:DARK); }
  for (let k=1;k<LAST;k++) { const w=[36,30,20,28,26,24,46][k-1], d=[11,12,15,21,19,12,17][k-1], s=ST[k], c=[[-w,-d],[w,-d],[w,d],[-w,d]].map(([x,z])=>{ const p=local(s,x,z); return [p[0],p[2]]; }); q(...c,APRON); }
  return g.d;
}

/* ---------- buildings and trackside ---------- */
const stands = []; // seats for the crowd
function stand(g, w, rows, m) { // local frame: seats face +z
  for (let r=0;r<rows;r++) { g.box(0,0,-r*2.1,w,1.4+r*1.25,2.1,CONC); g.box(0,1.4+r*1.25,-r*2.1-.55,w,.5,.7,m); for (let i=0;i<w/.95;i++) if (rnd()<.88) stands.push([...g.p([-w/2+.6+i*.95+rnd()*.2,1.5+r*1.25,-r*2.1+.1]),rnd()*TAU]); }
  const h=1.4+rows*1.25+7, d=rows*2.1; for (let x=-w/2+2;x<=w/2;x+=(w-4)/5) { g.tube([[x,0,-d],[x,h,-d]],.28,STEEL); g.tube([[x,h-1.6,-d],[x,h+.7,1]],.16,STEEL); g.tube([[x,h*.5,-d],[x,h+.2,-d*.45]],.14,STEEL); }
  g.surf(8,1,(i,j)=>[(j-.5)*(w+3),h+.1+Math.sin(i/8*1.4)*1.5,2.4-(d+4)*(1-i/8)*1],CLOTHW); for (let x=-w/2+4;x<w/2;x+=8) g.box(x,h-.1,1.2,3,.16,.3,LEDW); g.box(0,.2,1.6,w,1.1,.2,BLUEP);
}
const poles = [];
function buildStatic() {
  const g = new Geo(), {pts,nor,tan,pow} = Track;
  /* start gantry */
  for (const z of [-10.5,10.5]) { for (const x of [25.2,27]) g.tube([[x,0,z],[x,13.5,z]],.16,STEEL); for (let y=0;y<13;y+=1.6) g.tube([[25.2,y,z],[27,y+1.6,z]],.07,STEEL); g.box(26.1,0,z,2.8,.7,1.6,CONC); }
  g.box(26.1,12,0,1.9,2.3,22.4,CARBON); g.box(26.1,14.3,0,2.2,.16,22.8,STEEL);
  /* main stands */
  g.frame([-22,0,27],[1,0,0],[0,0,-1]); stand(g,92,9,BLUEP); g.frame([104,0,-22],[1,0,0],[0,0,1]); stand(g,44,7,REDP);
  /* barriers follow the track */
  g.frame(); for (const s of [1,-1]) { const r=[]; for (let i=0;i<=N;i+=6) { const k=wrap(i), d=s*wallAt(k,s); r.push([pts[k][0]+nor[k][0]*d,pts[k][1]+nor[k][1]*d]); }
    for (const [y0,y1,m] of [[.25,.62,STEEL],[.75,1.12,STEEL],[1.25,1.4,s>0?REDP:BLUEP]]) g.surf(r.length-1,1,(i,j)=>[r[i][0],j?y1:y0,r[i][1]],m); r.forEach((p,i)=>{ if (i%2===0) g.box(p[0],0,p[1],.14,1.3,.14,STEEL); }); }
  /* tyre stacks behind the fast corners */
  for (let i=0;i<N;i+=5) { if (pow[i]<.62) continue; const s=Track.sgn[i], d=s*(wallAt(i,s)-1.3); g.lathe([pts[i][0]+nor[i][0]*d,0,pts[i][1]+nor[i][1]*d],'y',[[.45,0],[.9,.05],[.95,.5],[.9,.95],[.95,1.45],[.88,1.9],[.45,1.92]],9,(a)=>a>3&&Math.floor(i/15)%2?WHITEP:RUBBER); }
  /* floodlights */
  for (let i=0;i<N;i+=100) { const s=Track.sgn[i], d=s*(wallAt(i,s)+5), x=pts[i][0]+nor[i][0]*d, z=pts[i][1]+nor[i][1]*d; if (dTrack(x,z)<HALF+5) continue; poles.push([x,25,z]); g.frame([x,0,z],[tan[i][0],0,tan[i][1]],[-nor[i][0]*s,0,-nor[i][1]*s]);
    g.tube([[0,0,0],[0,13,0],[0,26,0]],.32,STEEL,8); g.box(0,24.2,.5,6.4,.2,.3,STEEL); g.box(0,26,.5,6.4,.2,.3,STEEL); for (let a=0;a<2;a++) for (let b=0;b<5;b++) { g.box(-2.6+b*1.3,24.3+a*1.8,.6,1,.95,.4,DARK); g.box(-2.6+b*1.3,24.42+a*1.8,.84,.74,.7,.06,LEDW); } }
  /* corner 2 plinth, corner 3 podium */
  place(g,ST[2]); g.box(0,0,0,52,1.2,12,CONC,CARBON); g.box(0,.3,6.02,51,.18,.06,LEDW); place(g,ST[3]); g.box(0,0,0,30,1,19,CONC,CARBON); g.box(0,.3,9.52,29,.18,.06,LEDW);
  /* corner 5: courthouse */
  place(g,ST[5]); for (let i=0;i<6;i++) g.box(0,i*.5,0,38-i*1.3,.5,22-i*1.3,STONE); g.box(0,3,-2.4,28,12,11,STONE); g.box(0,3,3.2,4,7,.4,DARK); for (const x of [-9,-5.2,5.2,9]) g.box(x,5,3.15,1.7,5,.3,GLASS);
  for (let i=0;i<6;i++) { const x=-12.5+i*5; g.box(x,3,6.4,2.5,.5,2.5,STONE); g.lathe([x,3.5,6.4],'y',[[1.12,0],[1.12,.3],[.95,.5],[.92,3],[.8,10.4],[1,10.7],[1.15,11]],16,STONE); g.box(x,14.5,6.4,2.5,.5,2.5,STONE); g.box(x,3.05,8,.5,.12,.3,LEDW); }
  g.box(0,15,1,31,1.1,16.2,STONE); g.box(0,16.1,1,32,.6,17,STONE); for (const z of [9,-7]) g.tri([-15.6,16.7,z],[15.6,16.7,z],[0,22,z],STONE); g.quad([-16.2,16.6,9.6],[0,22.3,9.6],[0,22.3,-7.6],[-16.2,16.6,-7.6],TILE); g.quad([16.2,16.6,9.6],[0,22.3,9.6],[0,22.3,-7.6],[16.2,16.6,-7.6],TILE);
  g.lathe([0,18,-1],'y',[[6.2,0],[6.2,5],[6.6,5.2],[6.6,5.8],[5.8,6]],28,STONE); for (let i=0;i<12;i++) { const a=i/12*TAU; g.box(Math.cos(a)*6.2,19.4,-1+Math.sin(a)*6.2,.9,3,.9,GLASS); }
  g.lathe([0,24,-1],'y',[...Array(9)].map((_,i)=>{ const a=i/8*1.4; return [6.1*Math.cos(a),6*Math.sin(a)]; }),28,TILE); g.lathe([0,29.8,-1],'y',[[1.1,0],[1,1.4],[.2,2.2],[.06,5]],10,STONE);
  g.tube([[23,0,8],[23,8,8]],.2,STEEL);
  /* corner 6: scoreboard for the skill sheet */
  place(g,ST[6]); g.box(0,5,0,40,17,1.4,CARBON); g.box(0,4.6,0,41,.5,2,STEEL); g.box(0,22,0,41,.5,2,STEEL); for (const x of [-15,15]) { g.tube([[x,0,-.4],[x,22,-.4]],.45,STEEL,8); g.tube([[x,0,-7],[x,15,-.6]],.25,STEEL); }
  /* corner 7: pit building */
  place(g,ST[7]); g.box(0,0,-3,86,8,14,CONC); g.box(0,8,-3,86,5.6,12,GLASS); for (let x=-43;x<=43;x+=4.3) g.box(x,8,3.1,.22,5.6,.22,STEEL); g.box(0,7.6,1.6,88,.6,8,CLOTHW); g.box(0,13.6,-2.4,90,.7,17,CLOTHW); g.box(0,7.55,5.4,86,.14,.3,LEDW); g.box(0,13.5,5.6,88,.14,.25,LEDB);
  for (let i=0;i<8;i++) { const x=-36.8+i*10.5; g.box(x,.1,3.7,8.4,6.2,.7,DARK); g.box(x,5.8,4.1,8.2,.14,.2,LEDW); g.box(x,.1,4.06,8.6,.1,.3,i%2?ACC:BODY); g.box(x+5.2,0,4.1,1.6,7.2,.5,i%2?REDP:BLUEP); for (let k=0;k<3;k++) g.lathe([x-2.6+k*1.3,0,6.4],'y',[[.4,0],[.74,.08],[.74,.6],[.74,1.2],[.4,1.24]],12,RUBBER); g.box(x+2.4,0,6,1.5,1.5,1,i%2?ACC:BODY); }
  g.frame([-36,0,-19],[1,0,0],[0,0,1]); g.lathe([-128,0,2],'y',[[3.6,0],[3.2,2],[3,16],[5.4,18],[5.6,22.5],[5.2,23]],20,(i)=>i===3?GLASS:CLOTHW); g.frame();
  /* giant screen by the first corner */
  g.frame([196,0,16],[0,0,1],[-1,0,0]); g.box(0,10,0,38,45,2,CARBON); for (const x of [-14,14]) { g.tube([[x,0,-.6],[x,55,-.6]],.8,STEEL,8); g.tube([[x,0,-14],[x,40,-1]],.5,STEEL); } g.frame();
  /* hills */
  for (const [R,H,s] of [[760,58,1],[1050,120,2]]) g.surf(120,2,(i,j)=>{ const a=i/120*TAU, h=(Math.sin(a*5+s)*.3+Math.sin(a*11+s*3)*.2+Math.sin(a*23+s)*.1+.62)*H; return [Math.cos(a)*(R+j*60)-30,j===0?-2:j===1?h*.62:h,Math.sin(a)*(R+j*60)-90]; },HILL);
  return g.d;
}
function treeMesh(col, tall) { const g=new Geo(); g.tube([[0,0,0],[.1,2,0],[0,4.4,.1]],[.28,.28],BARK,5);
  const blobs=tall?[[0,4,0,1.6,2.6],[0,7,.1,1.35,2.6],[0,9.6,0,.9,2]]:[[0,5.6,0,2.7,2.2],[1.5,4.7,.8,1.8,1.5],[-1.5,4.9,-.7,1.9,1.6],[.2,4.6,-1.7,1.7,1.4],[-.4,7.2,.3,1.8,1.5]];
  for (const [x,y,z,r,h] of blobs) { const s=rnd()*9; g.surf(8,12,(i,j)=>{ const a=i/8*Math.PI, b=j/12*TAU, k=1+.17*Math.sin(b*3+s+i)+.12*Math.sin(a*5+s*2+Math.cos(b)*3); return [x+Math.sin(a)*Math.cos(b)*r*k,y-Math.cos(a)*h*k,z+Math.sin(a)*Math.sin(b)*r*k]; },col,true); } return g.d; }
function personMesh() { const g=new Geo(), S=[[.16,.11,0],[.2,.13,.25],[.19,.13,.55],[.27,.15,.86],[.25,.13,1.02],[.07,.07,1.1]]; g.surf(5,10,(i,j)=>{ const [a,b,y]=S[i],k=j/10*TAU,c=Math.cos(k),s=Math.sin(k); return [Math.sign(c)*Math.abs(c)**.8*a,y,Math.sign(s)*Math.abs(s)**.8*b]; },CLOTHB,true);
  for (const s of [1,-1]) g.tube([[s*.26,.98,0],[s*.36,.74,.05],[s*.28,.5,.22]],.06,CLOTHB,5); g.surf(6,9,(i,j)=>{ const a=i/6*Math.PI,b=j/9*TAU; return [Math.sin(a)*Math.cos(b)*.115,1.24-Math.cos(a)*.15,Math.sin(a)*Math.sin(b)*.125]; },(i,j)=>i>3||(i>1&&j>4)?HAIR:SKIN,true); return g.d; }

/* ---------- the car, twice life size ---------- */
function buildCar() {
  const g = new Geo();
  g.shell([[5.75,.34,.46,.1,0,2.4,0],[5.55,.32,.56,.2,0,2.6,0],[4.9,.34,.72,.27,0,2.8,.1],[4,.34,.9,.33,0,3,.14],[3,.32,1.06,.4,0,3,.16],[2,.28,1.2,.5,0,3,.2],[1.1,.24,1.3,.62,0,3,.24],[.3,.24,1.28,.68,0,3,.26],[-.6,.24,1.32,.68,0,3,.3],[-1.6,.24,1.34,.6,0,2.8,.36],[-2.8,.26,1.16,.42,0,2.6,.3],[-3.9,.34,.94,.24,0,2.4,.2],[-4.6,.46,.8,.13,0,2.2,0]],(i,j,p)=>p[0]>4.7?ACC:p[0]>3.7?TRIM:BODY,28);
  g.shell([[-.42,1.34,2.02,.2,0,2.6,.1],[-.7,1.2,2.08,.24,0,2.6,.2],[-1.4,1.1,2,.24,0,2.4,.3],[-2.4,1,1.68,.17,0,2.2,.3],[-3.6,.86,1.18,.09,0,2,.2]],(i)=>i<2?CARBON:BODY,20); g.surf(10,1,(i,j)=>{ const x=-1.2-i*.31; return [x,j?2.02-i*.012:1.1,0]; },TRIM);
  for (const s of [1,-1]) { g.shell([[1.05,.52,1.08,.36,s*.98,3.2,.05],[.7,.4,1.14,.5,s*1.02,3.4,.05],[-.2,.3,1.12,.54,s*1.02,3.2,.08],[-1.4,.26,1,.48,s*.95,3,.12],[-2.4,.26,.78,.36,s*.76,2.8,.12],[-3.3,.28,.56,.2,s*.5,2.4,.1]],(i,j,p)=>i<1?DARK:p[0]>-.1&&p[1]>.9?TRIM:BODY,22); g.tube([[.9,1.2,s*.55],[1,1.36,s*1.05]],.025,CARBON,4); g.shell([[.92,1.3,1.5,.17,s*1.16,2.6,0],[1.06,1.29,1.51,.18,s*1.16,2.6,0]],TRIM,10,1); }
  /* cockpit, driver, halo */
  g.surf(6,18,(i,j)=>{ const a=j/18*TAU,k=i/6; return [.12+Math.cos(a)*.86*k,1.3+.05*k-.03*k*k*(1+Math.cos(a)),Math.sin(a)*.4*k]; },DARK,true);
  g.surf(9,16,(i,j)=>{ const a=i/9*Math.PI,b=j/16*TAU; return [.02+Math.sin(a)*Math.cos(b)*.3,1.5-Math.cos(a)*.29,Math.sin(a)*Math.sin(b)*.26]; },(i,j)=>i>=4&&i<6&&(j<4||j>11)?VISOR:i>=6?TRIM:ACC,true);
  const arc=[]; for (let i=0;i<=14;i++) { const a=(i/14-.5)*Math.PI*1.08; arc.push([.16+Math.cos(a)*.95-.0,1.82-.1*(1-Math.cos(a)),Math.sin(a)*.52]); } g.tube([[-.62,1.4,-.5],...arc,[-.62,1.4,.5]],[.06,.05],CARBON,8); g.tube([[1.5,1.22,0],[1.28,1.6,0],[1.1,1.82,0]],[.045,.05],CARBON,8);
  /* floor and diffuser */
  const plan=[[2.1,.42],[1.5,1.05],[.9,1.52],[0,1.62],[-2.2,1.62],[-2.9,1.3],[-3.6,1.08],[-4.5,1]]; g.surf(plan.length-1,8,(i,j)=>[plan[i][0],.16+(i>5?(i-5)*.16:0)+Math.abs(j/4-1)**6*.09,plan[i][1]*(j/4-1)],CARBON); g.surf(plan.length-1,1,(i,j)=>[plan[i][0],.1,plan[i][1]*(j*2-1)],CARBON);
  for (const z of [-.8,-.4,0,.4,.8]) g.surf(4,1,(i,j)=>[-3.7-i*.22,j?.52:.14+i*.06,z],CARBON);
  /* front wing: four elements that droop toward the endplates */
  for (let e=0;e<4;e++) g.wing(z=>{ const k=Math.abs(z)/1.98; return { x:5.66-e*.3-k*k*.22, y:.2+e*.105+.1*(1-k)**2+(e?.05*(1-k):0), c:.42-e*.03, a:-.1-e*.13-.12*Math.sin(k*3) }; },-1.98,1.98,e===3?ACC:e===0?CARBON:e===1?TRIM:BODY,24,.09);
  for (const s of [1,-1]) { g.surf(6,2,(i,j)=>[5.95-i*.27,.12+j*.29+(j===2?i*.018:0),s*(2+.05*Math.sin(i/6*3)+j*.02)],BODY); g.surf(4,1,(i,j)=>[5.8-i*.3,.13,s*(1.85+j*.24)],CARBON); }
  /* rear wing */
  g.wing(()=>({x:-4.62,y:1.74,c:.72,a:-.12}),-1.02,1.02,CARBON,10,.1); g.wing(()=>({x:-5.05,y:1.94,c:.4,a:-.52}),-1.02,1.02,ACC,10,.1); g.wing(()=>({x:-4.72,y:.98,c:.4,a:-.35}),-.95,.95,CARBON,8,.1);
  for (const s of [1,-1]) g.surf(8,5,(i,j)=>{ const u=i/8,v=j/5,y=.72+v*1.4; return [-4.1-u*1.12-(1-v)*.12,y+(u<.3?-.12*(1-u/.3)*v:0),s*(1.04-.16*(1-v)**2)]; },(i,j)=>j>2?BODY:CARBON);
  for (const s of [.16,-.16]) g.tube([[-3.7,.95,s],[-4.05,1.6,s],[-4.35,2.02,s],[-4.62,1.86,s]],[.03,.06],CARBON,6); g.box(-4.95,.62,0,.12,.34,.22,LEDR); g.box(-5.14,.95,1.02,.05,.7,.07,LEDR); g.box(-5.14,.95,-1.02,.05,.7,.07,LEDR); g.tube([[-4.2,.86,0],[-4.85,.88,0]],.11,STEEL,10);
  /* suspension */
  for (const s of [1,-1]) for (const [x,z,b] of [[3.6,1.62,.34],[-3.6,1.5,.3]]) for (const [dx,y0,y1] of [[.55,.95,.98],[-.5,.92,.96],[.5,.42,.42],[-.55,.42,.42],[.1,.98,.4]]) g.tube([[x+dx,y0,s*b],[x+dx*.12,y1,s*z]],[.05,.022],CARBON,5);
  /* wheel, spun and steered separately; +z is outboard */
  const wheel = w => { const k=new Geo(), h=w/2; k.lathe([0,0,0],'z',[[.44,-h],[.62,-h],[.7,-h+.05],[.74,-h+.15],[.745,0],[.74,h-.15],[.7,h-.05],[.62,h],[.44,h-.01]],36,(i)=>RUBBER); for (const s of [1,-1]) k.lathe([0,0,0],'z',[[.53,s*(h+.004)],[.6,s*(h+.004)]],36,(i,j)=>j%18<13?ACC:RUBBER);
    k.lathe([0,0,0],'z',[[.45,h-.02],[.43,h-.06],[.3,h-.03],[.12,h-.08],[.1,h],[.01,h]],30,(i,j)=>i===2&&j%3===0?DARK:i>3?ACC:RIM); k.lathe([0,0,0],'z',[[.44,-h],[.01,-h+.05]],20,DARK); return k.d; };
  return [g.d, wheel(.62), wheel(.82)];
}

/* ---------- shaders ---------- */
const NM = 48, HEAD = `#version 300 es
precision highp float; precision highp int;
`, NOISE = `
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+17.1;a*=.5;}return s;}`, SKY = `
uniform vec3 uSunDir; uniform float uTime;
vec3 sky(vec3 d){float h=max(d.y,0.);float s=max(dot(d,uSunDir),0.);float w=max(dot(normalize(d.xz+1e-4),normalize(uSunDir.xz)),0.);
 vec3 hor=mix(vec3(.42,.46,.62),vec3(.86,.44,.25),w*w);vec3 mid=mix(vec3(.17,.29,.58),vec3(.52,.42,.5),w*w*.8);vec3 zen=vec3(.045,.11,.31);
 vec3 c=mix(hor,mid,smoothstep(0.,.22,h));c=mix(c,zen,smoothstep(.12,.75,h));return c+vec3(1.4,.6,.2)*(pow(s,8.)*.1+pow(s,160.)*.3);}`;
const COMMON = NOISE + SKY + `
uniform vec4 uPal[${NM}]; uniform vec4 uMat[${NM}]; uniform mat4 uSun; uniform mediump sampler2DShadow uShadow; uniform vec3 uEye; uniform vec3 uLamp[6]; uniform float uFogK;
const vec3 SUNC=vec3(4.5,2.6,1.45);
float lit(vec3 w,vec3 n){vec4 s=uSun*vec4(w+n*.14,1.);vec3 c=s.xyz*.5+.5;float v=1.;if(all(greaterThan(c,vec3(.002)))&&all(lessThan(c,vec3(.998)))){v=0.;float e=1./2048.;for(int i=0;i<9;i++){vec2 o=vec2(i%3,i/3)-1.;v+=texture(uShadow,vec3(c.xy+o*1.3*e,c.z-.0016));}v/=9.;}
 float cl=vn(w.xz*.011+vec2(uTime*.03,uTime*.01));return v*mix(1.,.45,smoothstep(.5,.72,cl));}
float D(float nh,float a){float d=nh*nh*(a*a-1.)+1.;return a*a/(3.1416*d*d);}
vec3 brdf(vec3 alb,float ro,float me,float coat,vec3 n,vec3 v,vec3 w,float sh){float a=max(ro*ro,.004);vec3 f0=mix(vec3(.04),alb,me);float nv=max(dot(n,v),.02);vec3 dif=alb*(1.-me);
 vec3 h=normalize(v+uSunDir);float nl=max(dot(n,uSunDir),0.),nh=max(dot(n,h),0.),vh=max(dot(v,h),0.);vec3 F=f0+(1.-f0)*pow(1.-vh,5.);float k=a*.5+.05;float G=1./((nv*(1.-k)+k)*(max(nl,.02)*(1.-k)+k)*4.);
 vec3 c=(dif/3.1416+F*D(nh,a)*G)*SUNC*nl*sh; if(coat>0.)c+=coat*D(nh,.012)*G*(.04+.96*pow(1.-vh,5.))*SUNC*nl*sh*.6;
 vec3 amb=mix(vec3(.10,.095,.07),mix(vec3(.30,.33,.46),vec3(.22,.30,.52),n.y*.5+.5),n.y*.5+.5);c+=dif*amb*.95;
 vec3 r=reflect(-v,n);float fr=pow(1.-nv,5.);vec3 env=mix(sky(vec3(r.x,abs(r.y)*.9+.02,r.z)),amb,clamp(ro*1.25,0.,1.));float up=smoothstep(-.35,.3,r.y);env*=mix(.38,1.,up);vec3 Fe=f0+(max(vec3(1.-ro),f0)-f0)*fr;c+=env*Fe*(1.-ro*.45);
 if(coat>0.){vec3 e2=sky(vec3(r.x,abs(r.y),r.z));e2=mix(vec3(.10,.11,.09),e2,smoothstep(-.22,.2,r.y));c+=coat*e2*(.04+.8*fr);}
 for(int i=0;i<6;i++){vec3 L=uLamp[i]-w;float d2=dot(L,L);L*=inversesqrt(d2);float l=max(dot(n,L),0.)*820./(d2+260.);vec3 hh=normalize(L+v);c+=(dif/3.1416+F*D(max(dot(n,hh),0.),max(a,.03))*.25)*vec3(1.,.93,.8)*l;}
 return c;}
vec3 haze(vec3 c,vec3 w){vec3 d=w-uEye;float z=length(d);d/=z;float f=1.-exp(-pow(z*.00105,1.45));return mix(c,sky(vec3(d.x,max(d.y,.05),d.z))*.62,f*uFogK);}`;
const VS = (kind) => HEAD + `layout(location=0) in vec3 p; layout(location=1) in vec3 n; layout(location=2) in float c;
${kind?'layout(location=3) in vec4 ip; layout(location=4) in vec4 is; layout(location=5) in float ic;':'uniform mat4 uM;'}
uniform mat4 uVP; uniform float uTime,uSway; out vec3 w; out vec3 vn_; out vec3 op; flat out int ci;
void main(){op=p;${kind?`vec3 q=p*is.xyz; float a=ip.w,s=sin(a),k=cos(a); w=vec3(q.x*k-q.z*s,q.y,q.x*s+q.z*k)+ip.xyz; if(uSway>.0){float f=uSway*q.y*q.y;w.x+=sin(uTime*1.3+ip.x*.21+q.y*.3)*f;w.z+=cos(uTime*1.05+ip.z*.17+q.y*.25)*f*.7;} vec3 m=n/max(is.xyz,vec3(.001)); vn_=vec3(m.x*k-m.z*s,m.y,m.x*s+m.z*k); int b=int(c+.5); ci=ic<-.5?b:((b==${SKIN}||b==${HAIR})?b:int(ic+.5));`:`w=(uM*vec4(p,1.)).xyz; vn_=mat3(uM)*n; ci=int(c+.5);`} gl_Position=uVP*vec4(w,1.);}`;
const FS = HEAD + COMMON + `in vec3 w; in vec3 vn_; in vec3 op; flat in int ci; out vec4 o; uniform float uGround; uniform vec3 uBodyA,uBodyB;
void main(){vec3 v=normalize(uEye-w),n=normalize(vn_),g=cross(dFdx(w),dFdy(w));if(dot(g,v)<0.)g=-g;if(dot(n,g)<0.)n=-n;vec4 P=uPal[ci],M=uMat[ci];vec3 c=P.rgb;float ro=M.x,z=length(w-uEye);
 if(ci==${BODY}&&uBodyA.r>=0.)c=uBodyA;if(ci==${ACC}&&uBodyB.r>=0.)c=uBodyB;float sh;
 if(uGround>.5){n=vec3(0,1,0);float near=1.-smoothstep(30.,130.,z),mid=1.-smoothstep(140.,420.,z);float a=vn(w.xz*.05),b=vn(w.xz*.6);
  if(ci==${GRASS}){float bl=vn(w.xz*vec2(9.,3.))*.5+vn(w.xz*vec2(4.,11.)+7.)*.5;c*=mix(vec3(.78,.82,.7),vec3(1.22,1.12,.9),a);c*=1.+(b-.5)*.35*mid+(bl-.5)*1.1*near;float mow=smoothstep(-.12,.12,sin(w.x*.16+w.z*.09));c*=mix(1.,.86+mow*.24,mid);n=normalize(vec3((bl-.5)*.7*near,1.,(b-.5)*.5*near));}
  else if(ci==${GRAVEL}){float s=vn(w.xz*8.);c*=.72+.5*b+(s-.5)*.55*near;}
  else{float s=vn(w.xz*11.)*.5+vn(w.xz*27.)*.5;c*=1.+(s-.5)*.55*near+(b-.5)*.18+(a-.5)*.2;ro=clamp(ro+(b-.5)*.22-(ci==${TARMAC}?smoothstep(.55,.8,vn(w.xz*.08+3.))*.2:0.),.24,1.);if(ci!=${TARMAC}&&ci!=${APRON})c*=.72+.36*smoothstep(.15,.5,vn(w.xz*2.1)*.6+vn(w.xz*.7)*.5);}}
 if(ci==${LEAF}||ci==${LEAF2}){float t=vn(op.xy*3.1+op.z*2.)*.6+vn(op.zy*6.3)*.4;float e=abs(dot(n,v));if(t>.32+e*1.25)discard;c*=.45+1.15*t;n=normalize(n+(vec3(t,vn(op.xz*5.),t*.6)-.4)*.7);c*=.62+.5*smoothstep(3.,9.,op.y);}
 if(ci==${HILL}){c*=.7+.6*fbm(w.xz*.02);}
 sh=lit(w,n);o=vec4(P.a>1.?P.rgb*P.a:brdf(c,ro,M.y,M.z,n,v,w,sh)+c*P.a,1.);if(ci==${LEAF}||ci==${LEAF2})o.rgb+=c*SUNC*.055*sh*pow(max(dot(-v,uSunDir),0.),3.);o.rgb=haze(o.rgb,w);}`;
const FD = HEAD + `void main(){}`;
const VQ = HEAD + `layout(location=0) in vec2 p; uniform mat4 uVP; uniform vec3 uO,uX,uY; uniform float uWave,uTime; out vec3 w; out vec2 u; void main(){u=vec2(p.x,1.-p.y);w=uO+uX*p.x+uY*p.y;if(uWave>0.){float s=sin(p.x*7.-uTime*6.5+uO.x)*p.x*uWave;w+=normalize(cross(uX,uY))*s;w.y+=sin(p.x*5.-uTime*5.)*p.x*uWave*.35;}gl_Position=uVP*vec4(w,1.);}`;
const FQ = HEAD + COMMON + `in vec3 w; in vec2 u; uniform sampler2D uT; uniform float uKind; uniform vec3 uN; uniform vec4 uCol; out vec4 o;
void main(){if(uKind>3.5){vec2 q=u*2.-1.;float a=uCol.a*pow(max(1.-length(q),0.),1.6)*1.6;o=vec4(uCol.rgb,a);return;}vec4 t=texture(uT,u);t.rgb=pow(t.rgb,vec3(2.2));vec3 v=normalize(uEye-w);
 if(uKind<.5){float wear=smoothstep(.12,.42,vn(w.xz*1.9)*.55+vn(w.xz*.5)*.6);o=vec4(haze(brdf(uCol.rgb,.7,0.,0.,vec3(0,1,0),v,w,lit(w,vec3(0,1,0))),w),t.a*uCol.a*mix(.55,1.,wear));}
 else if(uKind<1.5){if(t.a<.4)discard;vec3 n=normalize(cross(dFdx(w),dFdy(w)));if(dot(n,v)<0.)n=-n;o=vec4(haze(brdf(t.rgb*uCol.rgb,.5,0.,uCol.a,n,v,w,lit(w,n)),w),1.);}
 else{vec2 px=fract(u*uCol.xy)-.5;float near=smoothstep(.012,.004,fwidth(u.y));float led=mix(1.,smoothstep(.62,.2,length(px))*1.7,near*.0);o=vec4(haze(t.rgb*uCol.z*led,w),1.);}}`;
const FQD = HEAD + `in vec3 w; in vec2 u; uniform sampler2D uT; void main(){if(texture(uT,u).a<.4)discard;}`;
const VL = HEAD + `layout(location=0) in vec4 p; uniform mat4 uVP; uniform float uWide; out vec3 w; out vec2 k; void main(){w=vec3(p.x,0.,p.y);k=p.zw;gl_Position=uVP*vec4(w,1.);}`;
const FL = HEAD + COMMON + `in vec3 w; in vec2 k; uniform float uAt,uRub; uniform sampler2D uT; out vec4 o; void main(){float e=1.-abs(k.y);if(uRub>.5){float t=smoothstep(0.,.5,e)*(.55+.45*vn(w.xz*vec2(.7,.7)))*(1.-.5*smoothstep(.25,.0,abs(abs(k.y)-.0)));o=vec4(vec3(.012),t*.55);return;}
 if(k.x>uAt)discard;float s=texture(uT,vec2(k.x,.5)).r;vec3 c=mix(vec3(1.9,.07,.04),mix(vec3(1.5,.62,.08),vec3(1.5,1.5,1.45),smoothstep(.45,.85,s)),smoothstep(.12,.45,s));o=vec4(c,smoothstep(0.,.45,e)*.85);}`;
const VF = HEAD + `out vec2 u; void main(){u=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(u*2.-1.,0.,1.);}`;
const FSKY = HEAD + NOISE + SKY + `in vec2 u; out vec4 o; uniform vec3 uR,uU,uF; void main(){vec2 q=u*2.-1.;vec3 d=normalize(uF+uR*q.x+uU*q.y);vec3 c=sky(d);if(d.y>.01){vec2 p=d.xz/(d.y+.14);float f=fbm(p*1.15+vec2(uTime*.012,uTime*.004));float m=smoothstep(.46,.78,f)*smoothstep(.01,.16,d.y);float s=max(dot(d,uSunDir),0.);float e=fbm(p*1.15+uSunDir.xz*.16+vec2(uTime*.012,uTime*.004));vec3 cc=mix(vec3(.30,.31,.44),vec3(1.5,.78,.5)*(1.+s*1.4),clamp((f-e)*4.+.45,0.,1.));c=mix(c,cc,m*.85);}c+=vec3(4.,2.4,1.2)*smoothstep(.99955,.9998,dot(d,uSunDir));o=vec4(c,1.);}`;
const FBLUR = HEAD + `in vec2 u; out vec4 o; uniform sampler2D uT; uniform vec2 uD; uniform float uTh; void main(){if(uTh>0.){vec3 c=vec3(0.);for(int i=0;i<4;i++)c+=min(texture(uT,u+(vec2(i&1,i>>1)-.5)*uD).rgb,vec3(14.))*.25;float l=max(c.r,max(c.g,c.b));o=vec4(c*smoothstep(uTh,uTh*2.4,l),1.);return;}vec3 c=texture(uT,u).rgb*.227;float w[4]=float[](.1945,.1216,.0541,.0162);for(int i=1;i<5;i++){c+=(texture(uT,u+uD*float(i)).rgb+texture(uT,u-uD*float(i)).rgb)*w[i-1];}o=vec4(c,1.);}`;
const FOUT = HEAD + NOISE + `in vec2 u; out vec4 o; uniform sampler2D uT,uB1,uB2,uB3; uniform float uTime,uSpeed; vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
void main(){vec2 q=u-.5;vec3 c;if(uSpeed>.01){c=vec3(0.);float k=uSpeed*.045*smoothstep(.12,.6,length(q));for(int i=0;i<6;i++)c+=texture(uT,u-q*k*float(i)/5.).rgb/6.;}else c=texture(uT,u).rgb;c+=texture(uB1,u).rgb*.15+texture(uB2,u).rgb*.12+texture(uB3,u).rgb*.1;c*=1.-dot(q,q)*.6;c=aces(c*.7);c=pow(c,vec3(1./2.2));c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,.86);c=c*.93+.012;c+=(hash(gl_FragCoord.xy+fract(uTime)*61.)-.5)*.018;o=vec4(c,1.);}`;

const SPONSOR = ['React','Python','Node.js','Java','FastAPI','MongoDB','SQL','C++','Django','Express','DSA','Git'];

export function createWorld(canvas: HTMLCanvasElement): World | null {
  const gl = canvas.getContext('webgl2', { antialias:false, alpha:false, powerPreference:'high-performance' }); if (!gl) return null;
  const hdr = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float'); gl.getExtension('OES_texture_float_linear');
  const prog = (v, f, tag) => { const p=gl.createProgram(); for (const [t,s] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]) { const h=gl.createShader(t); gl.shaderSource(h,s); gl.compileShader(h); gl.attachShader(p,h); if (!gl.getShaderParameter(h,gl.COMPILE_STATUS)&&!gl.isContextLost()) throw Error(tag+': '+gl.getShaderInfoLog(h)); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p,gl.LINK_STATUS)) throw Error(tag+': '+gl.getProgramInfoLog(p)); const u={}; for (let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++) { const n=gl.getActiveUniform(p,i).name.replace('[0]',''); u[n]=gl.getUniformLocation(p,n); } return {p,u}; };
  let P; try { P={ mesh:prog(VS(0),FS,'mesh'), inst:prog(VS(1),FS,'inst'), meshD:prog(VS(0),FD,'meshD'), instD:prog(VS(1),FD,'instD'), quad:prog(VQ,FQ,'quad'), quadD:prog(VQ,FQD,'quadD'), line:prog(VL,FL,'line'), sky:prog(VF,FSKY,'sky'), blur:prog(VF,FBLUR,'blur'), out:prog(VF,FOUT,'out') }; } catch (e) { console.error(e); return null; }
  const buf=(d,usage=gl.STATIC_DRAW)=>{ const b=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,b); gl.bufferData(gl.ARRAY_BUFFER,d,usage); return b; };
  const mesh=d=>{ const vao=gl.createVertexArray(); gl.bindVertexArray(vao); buf(new Float32Array(d)); for (const [l,s,o] of [[0,3,0],[1,3,12],[2,1,24]]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l,s,gl.FLOAT,false,28,o); } return { vao, n:d.length/7 }; };
  const instances=(d,max)=>{ const m=mesh(d), I=new Float32Array(max*9), b=buf(I.byteLength,gl.DYNAMIC_DRAW); for (const [l,s,o] of [[3,4,0],[4,4,16],[5,1,32]]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l,s,gl.FLOAT,false,36,o); gl.vertexAttribDivisor(l,1); }
    return { ...m, I, k:0, put(x,y,z,a,sx,sy,sz,c=-1) { if (this.k<max) I.set([x,y,z,a,sx,sy,sz,0,c],this.k++*9); }, send() { gl.bindBuffer(gl.ARRAY_BUFFER,b); gl.bufferSubData(gl.ARRAY_BUFFER,0,I.subarray(0,this.k*9)); } }; };
  const ground=mesh(buildGround()), stat=mesh(buildStatic()), [cd,wf,wr]=buildCar(), car=mesh(cd), wheelF=mesh(wf), wheelR=mesh(wr);
  const ub=new Geo(); ub.box(0,0,0,1,1,1,0); const boxes=instances(ub.d,420), disc=new Geo(); disc.lathe([0,0,0],'z',[[.01,.12],[.42,.1],[.5,0]],20,0); const dots=instances(disc.d,130);
  const people=instances(personMesh(),1000), treesA=instances(treeMesh(LEAF),330), treesB=instances(treeMesh(LEAF2,true),120);
  { let tries=0; while ((treesA.k<330||treesB.k<120)&&tries++<9000) { const far=rnd()<.45, x=far?-700+rnd()*1340:-330+rnd()*620, z=far?-760+rnd()*1200:-330+rnd()*460; const d=dTrack(x,z); if (d<HALF+44+rnd()*24) continue; if (d<150&&ST.some((s,k)=>k&&k<LAST&&Math.hypot(s.L[0]-x,s.L[2]-z)<52)) continue; if (x>-90&&x<90&&z>-120&&z<14) continue; if (z>12&&z<62&&x>-80&&x<90) continue; if (x>90&&z>-34&&z<70) continue; if (Math.hypot(x-196,z-16)<30) continue; const s=1.25+rnd()*1.3; (rnd()<.76||treesB.k>=120?treesA:treesB).put(x,0,z,rnd()*TAU,s,s*(.85+rnd()*.35),s); } treesA.send(); treesB.send(); }
  const CL=[CLOTHB,CLOTHR,CLOTHW,CLOTHW,CARBON,CLOTHB]; stands.sort(()=>rnd()-.5); stands.splice(1000); stands.forEach(s=>{ s.c=CL[Math.floor(rnd()*6)]; s.h=1.05+rnd()*.25; });

  const qv=gl.createVertexArray(); gl.bindVertexArray(qv); { const g=[]; for (let i=0;i<14;i++) { const a=i/14,b=(i+1)/14; g.push(a,0,b,0,b,1,a,0,b,1,a,1); } buf(new Float32Array(g)); } gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  const none=gl.createVertexArray(), aniso=gl.getExtension('EXT_texture_filter_anisotropic');
  const tex=src=>{ const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR); for (const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE); if (aniso) gl.texParameterf(gl.TEXTURE_2D,aniso.TEXTURE_MAX_ANISOTROPY_EXT,8); return t; };

  /* racing line: a rubbered strip plus the visitor's own trace */
  const strip=(half)=>{ const a=[]; for (let i=0;i<=N;i++) { const j=wrap(i+Math.round(START*N)), p=Track.line[j], n=Track.nor[j]; for (const s of [-1,1]) a.push(p[0]+n[0]*s*half,p[1]+n[1]*s*half,i/N,s); } const v=gl.createVertexArray(); gl.bindVertexArray(v); buf(new Float32Array(a)); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,4,gl.FLOAT,false,0,0); return v; };
  const rubber=strip(2.3), trace=strip(.34), traceBig=strip(1.25);
  const st=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,st); gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,256,1,0,gl.RED,gl.UNSIGNED_BYTE,new Uint8Array(256).fill(90)); for (const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);

  /* shadow map and post-processing targets */
  const S=2048, sm=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,sm); gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,S,S); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE); for (const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
  const fb=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,fb); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,sm,0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
  const IF=hdr?gl.RGBA16F:gl.RGBA8, TY=hdr?gl.HALF_FLOAT:gl.UNSIGNED_BYTE; let T=null;
  const target=(w,h)=>{ const t=gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t); gl.texImage2D(gl.TEXTURE_2D,0,IF,w,h,0,gl.RGBA,TY,null); for (const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE); const f=gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER,f); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0); return {t,f,w,h}; };
  function targets(W,H) { if (T) { for (const x of T.all) { gl.deleteTexture(x.t); gl.deleteFramebuffer(x.f); } gl.deleteRenderbuffer(T.c); gl.deleteRenderbuffer(T.d); gl.deleteFramebuffer(T.ms); }
    const n=Math.min(4,gl.getInternalformatParameter(gl.RENDERBUFFER,IF,gl.SAMPLES)?.[0]||0), c=gl.createRenderbuffer(), d=gl.createRenderbuffer(), ms=gl.createFramebuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER,c); gl.renderbufferStorageMultisample(gl.RENDERBUFFER,n,IF,W,H); gl.bindRenderbuffer(gl.RENDERBUFFER,d); gl.renderbufferStorageMultisample(gl.RENDERBUFFER,n,gl.DEPTH_COMPONENT24,W,H);
    gl.bindFramebuffer(gl.FRAMEBUFFER,ms); gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.RENDERBUFFER,c); gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,d); const all=[target(W,H)]; for (const k of [4,12,36]) for (let i=0;i<2;i++) all.push(target(Math.max(2,Math.round(W/k)),Math.max(2,Math.round(H/k)))); T={W,H,c,d,ms,all}; }

  /* lettering, screens, flags */
  const quads=[]; const face='900 extra-expanded $px Anybody, "Archivo Black", sans-serif';
  const paint=(txt,W,H,{bg=null,fg='#fff',pad=0,f=face}={})=>{ const c=document.createElement('canvas'); c.width=W; c.height=H; const x=c.getContext('2d'); if (bg) { x.fillStyle=bg; x.fillRect(0,0,W,H); } x.font=f.replace('$',H); const m=x.measureText(txt), cap=m.actualBoundingBoxAscent, wd=m.actualBoundingBoxRight+m.actualBoundingBoxLeft; const sy=(H-8-2*pad)/cap, sx=pad?Math.min(sy,(W-2*pad)/wd):(W-8)/wd; x.fillStyle=fg; x.translate((W-wd*sx)/2,(H-cap*sy)/2); x.scale(sx,sy); x.fillText(txt,m.actualBoundingBoxLeft,cap); return tex(c); };
  const flat=(t,x,z,w,h)=>quads.push({t,o:[x,0,z+h],x:[w,0,0],y:[0,0,-h],kind:0,col:[.8,.82,.86,1]});
  const facing=q=>{ const n=q.n; if (V.dot(V.cross([0,1,0],n),q.x)<0) { q.o=V.add(q.o,q.x); q.x=V.mul(q.x,-1); } return q; };
  let decals=[], imgs={};
  const load=(k,src)=>{ const i=new Image(); i.onload=()=>{ imgs[k]=i; words(); api.dirty=true; }; i.src=src; };
  const screen=(k,w,h,draw)=>{ const c=document.createElement('canvas'); c.width=w; c.height=h; draw(c.getContext('2d'),w,h); return tex(c); };
  function words() {
    for (const q of [...quads,...decals]) gl.deleteTexture(q.t); quads.length=0; decals=[];
    flat(paint('SHASHWAT',2048,512),-66,-78,92,23); flat(paint('KARN',2048,512),-66,-50,92,23);
    /* skills on the hoardings, where sponsors would be */
    const B=SPONSOR.map((s,i)=>paint(s,1024,128,{bg:['#0f2f9e','#f3f5f9','#b3201a','#10131b'][i%4],fg:i%4===1?'#0f2f9e':'#fff',pad:26})); let b=0;
    const board=(o,x,n)=>quads.push(facing({t:B[b++%B.length],o,x,y:[0,1.75,0],n,kind:1,col:[1,1,1,.25],shadow:1}));
    for (let i=0;i<8;i++) { board([-66+i*14.6,.1,HALF+4.5],[14.2,0,0],[0,0,-1]); if (i<4) board([-66+i*14.6,.1,-HALF-4.5],[14.2,0,0],[0,0,1]); }
    for (let k=1;k<LAST;k++) for (let i=-1;i<2;i++) { const s=ST[k], dd=V.dot(V.sub(s.L,s.P),s.O)-HALF-4.5, p=local(s,i*15-7,dd); board([p[0],.1,p[2]],V.mul(s.T,14.2),V.mul(s.O,-1)); }
    /* flags along the main stand */
    [paint('26',256,170,{bg:'#0f3fd0',pad:30}),paint('SK',256,170,{bg:'#c5241c',pad:30}),paint('VIT',256,170,{bg:'#f3f5f9',fg:'#0f2f9e',pad:34})].forEach((t,k)=>{ for (let i=k;i<12;i+=3) quads.push({t,o:[-70+i*10,17.6,49],x:[-4.6,0,.6],y:[0,2.9,0],kind:1,n:[0,0,-1],col:[1,1,1,0],wave:.5}); quads.push({t,o:[29.6,16.4,-10.5+k*10.5],x:[1,0,-4.4],y:[0,2.8,0],kind:1,n:[-1,0,0],col:[1,1,1,0],wave:.5}); });
    /* legal corner: hello in two languages */
    { const s=ST[5], L=local(s,16,8.2); quads.push(facing({ t:screen('h',768,460,(x,w,h)=>{ x.fillStyle='#10131b'; x.fillRect(0,0,w,h); x.fillStyle='#fff'; x.textAlign='center'; x.font='800 150px Anybody, "Archivo Black", sans-serif'; x.fillText('Hello',w/2,200); x.fillStyle='#ffc27a'; x.font='700 140px "Noto Sans Devanagari","Kohinoor Devanagari",Mangal,"Nirmala UI",sans-serif'; x.fillText('नमस्ते',w/2,372); }), o:[L[0],7.2,L[2]], x:V.mul(s.T,14), y:[0,8.4,0], n:V.mul(s.O,-1), kind:2, col:[1,1,1.5,1], shadow:1 })); }
    { const s=ST[7], L=local(s,-26,4.4); quads.push(facing({ t:paint('SHASHWAT KARN',1536,128,{bg:'#0f2f9e',pad:22}), o:[L[0],8.8,L[2]], x:V.mul(s.T,52), y:[0,4,0], n:V.mul(s.O,-1), kind:2, col:[1,1,1.3,1] })); }
    /* the big screen */
    if (imgs.me) { const ax=[0,0,1], n=[-1,0,0], o=V.add([194.9,10.8,16],ax,-18.2); quads.push({ t:screen('p',820,1000,(x,w,h)=>{ const g=x.createLinearGradient(0,0,0,h); g.addColorStop(0,'#2a5be0'); g.addColorStop(1,'#0d1f5e'); x.fillStyle=g; x.fillRect(0,0,w,h); const i=imgs.me, k=w*1.02/i.width; x.drawImage(i,-w*.01,h-i.height*k*.98,i.width*k,i.height*k); }), o, x:V.mul(ax,36.4), y:[0,43.4,0], kind:2, n, col:[1,1,1.1,1] }); }
    /* car decals, in the car's own space */
    decals=[ { t:paint('26',256,160,{fg:'#0f2f9e'}), o:[4.5,.905,-.2], x:[0,0,.4], y:[-.55,.115,0] }, { t:paint('KARN',512,120), o:[-5.29,1.83,-.86], x:[0,0,1.72], y:[.19,.25,0] }, { t:paint('26',256,170), o:[-1.35,1.5,.262], x:[-1,0,-.075], y:[0,.44,-.06] }, { t:paint('26',256,170), o:[-2.35,1.5,-.187], x:[1,0,-.075], y:[0,.44,.06] }, { t:paint('SHASHWAT',768,120), o:[-1.9,.55,1.44], x:[1.9,0,.13], y:[0,.24,0] }, { t:paint('SHASHWAT',768,120), o:[0,.55,-1.57], x:[-1.9,0,.13], y:[0,.24,0] } ];
  }

  const anim={ bars:Array(15).fill(0), plates:Array(14).fill(0), gates:Array(20).fill(0), dots:Array(50).fill(0), ask:0 };
  const pal=new Float32Array(NM*4), pm=new Float32Array(NM*4); MAT.forEach((m,i)=>{ pal.set([...m.c,m.glow],i*4); pm.set([m.rough,m.metal,m.coat,0],i*4); });
  const LIV=[['#d8dade','#1c1e24'],['#c9201a','#f2f2f2'],['#0c6e5c','#c9d2d0'],['#e07a16','#16181d'],['#1a1d25','#d0a640'],['#7a1f8a','#f2f2f2'],['#2c86c9','#e23a7a']].map(p=>p.map(h=>[1,3,5].map(i=>(parseInt(h.slice(i,i+2),16)/255)**2.2)));
  const rivals=LIV.map((l,i)=>({ l, off:i/7+(i%2?-.085:.0), side:i%2?1:-1, x:i }));
  const puffs=[...Array(46)].map(()=>({ life:0 })); let puffAt=0;
  const api = { Track, ST:STOPS, N, START, dirty:true, lineAt:t=>lineAt(t+START), at:null,
    state:{ t:0, car:0, a:0, b:0, q:0, shift:[0,0], steer:0, speed:0, intro:1, lights:0, yaw:0, mouse:[0,0], time:0, go:0 },
    demo:{ bars:[...Array(15)].map((_,i)=>Math.exp(-(((i-7)/3)**2)/2)), plates:10, gates:Array(20).fill(1), ask:0, level:5, lapse:0 },
    speeds(a) { gl.bindTexture(gl.TEXTURE_2D,st); gl.pixelStorei(gl.UNPACK_ALIGNMENT,1); gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,256,1,gl.RED,gl.UNSIGNED_BYTE,a); gl.pixelStorei(gl.UNPACK_ALIGNMENT,4); },
    resize(w,h,dpr) { const W=Math.round(w*dpr), H=Math.round(h*dpr); if (canvas.width===W&&canvas.height===H&&T) return; canvas.width=W; canvas.height=H; targets(W,H); }, render };
  words(); load('me',import.meta.env.BASE_URL+'portrait.webp'); if (document.fonts) document.fonts.load('900 extra-expanded 80px Anybody','SHAWTKRN').then(()=>{ words(); api.dirty=true; }).catch(()=>{});

  function shot(i, tall, asp, tm) {
    const k=ORDER[i], a=Math.sin(tm*.13), b=Math.cos(tm*.17);
    if (k==='real') return { e:[26+a*4,tall?7:5.2+b*.6,10.4+b], c:[tall?120:104,tall?22:15,tall?8:-4+a*3], r:95, f:tall?46:44 };
    if (k==='reel') return { e:[-104+a*5,11+b,9+b*2], c:[-20,5,-1], r:95, f:46 };
    const s=ST[k];
    if (k===0) return { e:[84+a*2.5,tall?6.2:4.3+b*.7,10.2+b*1.6], c:[tall?0:-8,tall?9:6.4,tall?-3:1+a], r:95, f:tall?52:36 };
    if (k===LAST) { const w=Math.sin(tm*.12)*.42, R=tall?150:170, h=tall?440:250; return { e:[-24+Math.sin(w)*R,h,-86+Math.cos(w)*R], c:[-24,0,-88], r:290, f:42 }; }
    const back=[0,40,42,40,46,50,42,46][k], up=[0,11,13,15,24,11,9,13][k], side=[0,-20,18,-16,16,-20,17,-24][k], h=[0,8,9,10,5,11,11,6][k], f=tall?1.42:1;
    const sw=a*7; return { e:V.add(V.add(V.add(s.P,s.O,-(back*f-14)),s.T,side+sw),[0,up*f+b*1.2,0]), c:V.add(V.add(V.add(s.P,s.O,22),s.T,k===5?3:0),[0,h,0]), r:84, f:tall?46:42 };
  }

  function render(dt) {
    const s=api.state, d=api.demo, W=canvas.width, H=canvas.height, tall=W<H*.9, tm=s.time; if (!T) targets(W,H);
    const ct=s.car+START, C=lineAt(ct), D3=V.norm(V.sub(lineAt(ct+.004),lineAt(ct-.004)));
    /* camera */
    const A=shot(s.a,tall,W/H,tm), B=shot(s.b,tall,W/H,tm), q=s.q, chase=smooth(.02,.34,q)*(1-smooth(.62,.98,q)), base=q<.5?A:B;
    const S0=lineAt(s.t+START), D2=V.norm(V.sub(lineAt(s.t+START+.012),lineAt(s.t+START-.02))), sd0=Math.sin(tm*.4)*1.4, R2=[-D2[2],0,D2[0]];
    const ce=V.add(V.add(V.add(S0,D2,tall?-22:-15),[0,tall?7.5:4.6,0]),R2,sd0), cc=V.add(V.add(S0,D2,16),[0,1.2,0]);
    let e=V.mix(base.e,ce,chase), c=V.mix(base.c,cc,chase); const rad=base.r+(75-base.r)*chase;
    if (s.intro<1) { const k=smooth(0,1,s.intro); e=V.mix([e[0]-46,e[1]+38,e[2]+4],e,k); c=V.mix([-30,0,0],c,k); }
    const yaw=s.yaw+s.mouse[0]*.04; { const v=V.sub(e,c), a=Math.cos(yaw), b=Math.sin(yaw); e=[c[0]+v[0]*a-v[2]*b,Math.max(1.2,e[1]*(1+s.mouse[1]*.06)),c[2]+v[0]*b+v[2]*a]; } const shake=s.speed/342*.05*chase; e[1]+=Math.sin(tm*47)*shake; e[0]+=Math.sin(tm*39)*shake;
    const asp=W/H, fov=((base.f+(58-base.f)*chase)+s.speed*.03*chase)*Math.PI/180, wide=!tall&&chase<1?1+(clamp(1.6/asp,1,1.4)-1)*(1-chase):1, fv=2*Math.atan(Math.tan(fov/2)*wide);
    const pr=persp(fv,asp,.6,2600), sh=1-chase; pr[8]=-s.shift[0]*sh; pr[9]=-s.shift[1]*sh; const vw=look(e,c), vp=mul(pr,vw);
    const sd=V.norm([-.86,.27,-.26]); let f=V.mix(c,C,.4*chase); if (s.a===0&&chase<.5) f=[36,0,0]; const tx=rad*2/S; f=[Math.round(f[0]/tx)*tx,0,Math.round(f[2]/tx)*tx]; const sun=mul(ortho(rad,1,800),look(V.add(f,sd,400),f));
    const near=[...poles].sort((a,b)=>Math.hypot(a[0]-f[0],a[2]-f[2])-Math.hypot(b[0]-f[0],b[2]-f[2])).slice(0,6);

    /* moving pieces */
    const ease=(a,b,k=7)=>a+(b-a)*Math.min(1,dt*k), ang=k=>Math.atan2(ST[k].T[2],ST[k].T[0]); boxes.k=0; dots.k=0;
    const put=(p,y,a,sx,sy,sz,m)=>boxes.put(p[0],y,p[2],a,sx,sy,sz,m);
    for (let i=0;i<5;i++) { const z=-6.4+i*3.2; for (const x of [24.95,27.2]) { boxes.put(x,12.25,z,0,.3,1.8,2.4,DARK); for (const y of [12.45,13.25]) boxes.put(x+(x<26?-.17:.17),y,z,0,.06,.62,.9,i<Math.floor(s.lights)?LEDR:GLASS); } }
    { const a=ang(1), k=ST[1]; anim.bars.forEach((v,i)=>{ v=anim.bars[i]=ease(v,d.bars[i]); const w=v*(1+.045*Math.sin(tm*2.2+i*.8)), p=local(k,(i-7)*4.2,0), h=.8+w*20; put(p,0,a,3.4,h,5.4,PANELB); put(p,h-.5,a,3.5,.2,5.5,LEDS); put(local(k,(i-7)*4.2,2.74),.3,a,3.4,.12,.05,LEDB); }); }
    { const a=ang(2), k=ST[2]; if (d.ask) { anim.ask=1; d.ask=0; } anim.ask*=Math.exp(-dt*1.4); const A1=[12,18,8,15,25,10,18,25], B1=[18,15,25,12,6,15,25,10]; for (let i=0;i<8;i++) for (const [arr,o,m,l] of [[A1,-1.3,ACC,LEDR],[B1,1.3,BODY,LEDB]]) { const h=arr[i]*.7*(1+.03*Math.sin(tm*1.7+i+o)+anim.ask*.35*Math.sin(tm*9-i*.7)), p=local(k,(i-3.5)*6+o,0); put(p,1.2,a,2.2,h,4.4,m); put(p,1.2+h-.5,a,2.32,.22,4.52,l); } }
    { const a=ang(3), k=ST[3]; anim.plates.forEach((v,i)=>{ v=anim.plates[i]=ease(v,i<d.plates?1:0,6); if (v<.02) return; const p=local(k,Math.sin(i*2.3)*.7+(1-v)*26,Math.cos(i*1.9)*.5), y=1+i*2.05+(1-v)*5+Math.sin(tm*1.1+i*.5)*.1; put(p,y,a+Math.sin(i*1.7)*.05,21*v,1.55,12*v,[TRIM,ACC,CARBON,BODY,STEEL][i%5]); put(p,y+.12,a+Math.sin(i*1.7)*.05,21.1*v,.16,12.1*v,i%2?LEDB:LEDS); }); }
    { const a=ang(4), k=ST[4]; anim.gates.forEach((v,i)=>{ v=anim.gates[i]=ease(v,d.gates[i],5+i%4); const r=Math.floor(i/5), p=local(k,(i%5-2)*10,(1.5-r)*8.6), h=.8+v*(9+r*2.4); put(p,0,a,5.6,h,4.4,v>.5?PANELB:CARBON); for (let y=1.4;y<h-.6;y+=1.9) put(p,y,a,5.7,.16,4.5,(i*7+Math.floor(y)+Math.floor(tm*.6+i*.37))%5?LEDS:GLASS); put(p,h-.35,a,5.72,.16,4.52,v>.5?LEDB:LEDR); }); }
    { const a=ang(6), k=ST[6], flip=V.dot(V.cross([0,1,0],V.mul(k.O,-1)),k.T)<0?-1:1; const rows=[6.9,3.1,7.6,5.2,d.level]; for (let r=0;r<5;r++) for (let i=0;i<10;i++) { const j=r*10+i, on=clamp(rows[r]-i,0,1); anim.dots[j]=ease(anim.dots[j],on,4); const p=local(k,flip*(i-4.5)*3.6,.82), y=19.3-r*3.05, m=anim.dots[j]>.5?(r===4?LEDR:LEDB):CARBON, sz=2.3*(r===4?1.08+.05*Math.sin(tm*4):1); dots.put(p[0],y,p[2],a+(flip>0?0:0),sz,sz,1.4,STEEL); const p2=local(k,flip*(i-4.5)*3.6,1.0); dots.put(p2[0],y,p2[2],a,sz*.84,sz*.84,1.2,m); } }
    boxes.send(); dots.send(); people.k=0; const cheer=.35+s.speed/260+s.lights*.05; for (const p of stands) { const j=Math.max(0,Math.sin(tm*4.4+p[3]*3))*.42*cheer; people.put(p[0],p[1]+j,p[2],p[3]+Math.sin(tm+p[3])*.4,1.35,p.h*1.35,1.35,p.c); } people.send();

    /* cars */
    const SC=1.25, m4=(o,x,y,z)=>new Float32Array([...x,0,...y,0,...z,0,...o,1]), cars=[];
    const carAt=(t,side,steer,spd,l,own)=>{ const p=onTrack(t,side), D=V.norm(V.sub(onTrack(t+.003,side),onTrack(t-.003,side))), R=[-D[2],0,D[0]], bob=Math.sin(tm*41+t*90)*.008, spin=-tm*spd-s.car*(own?Track.L/.93:0); const pos=V.add(p,[0,.02+bob,0]);
      const whe=[[3.6,1.72,1],[3.6,-1.72,1],[-3.6,1.62,0],[-3.6,-1.62,0]].map(([x,z,fr])=>{ const a=fr?steer:0, fx=V.add(V.mul(D,Math.cos(a)),R,Math.sin(a)), fz=[-fx[2],0,fx[0]], cs=Math.cos(spin), sn=Math.sin(spin), k=z<0?-1:1; return { g:fr?wheelF:wheelR, m:m4(V.add(V.add(V.add(p,D,x*SC),R,z*SC),[0,.745*SC,0]),[fx[0]*cs*SC,sn*SC,fx[2]*cs*SC],[-fx[0]*sn*SC,cs*SC,-fx[2]*sn*SC],V.mul(fz,SC*k)) }; });
      cars.push({ M:m4(pos,V.mul(D,SC),[0,SC,0],V.mul(R,SC)), whe, l, p, D, R, own }); };
    carAt(ct,undefined,s.steer,8+s.speed*.05,null,1);
    for (const r of rivals) { const t=r.off+tm*(.0335+.0012*Math.sin(r.x*2.1))+.01*Math.sin(tm*.23+r.x*1.7); let dl=((t-ct)%1+1.5)%1-.5; r.side+=((Math.abs(dl)<.03?(Track.off[wrap(Math.round(t*N))]>0?-1:1):(r.x%2?1:-1))-r.side)*Math.min(1,dt*1.5); carAt(t,r.side,0,34,r.l); }
    const vis=cars.filter(k=>{ const v=V.sub(k.p,e); return Math.hypot(...v)<420; });

    const ID=m4([0,0,0],[1,0,0],[0,1,0],[0,0,1]);
    const draw=(m,i,shadow)=>{ gl.useProgram(m.p); const M=(g,x)=>{ gl.uniformMatrix4fv(m.u.uM,false,x); gl.bindVertexArray(g.vao); gl.drawArrays(gl.TRIANGLES,0,g.n); }; M(stat,ID); for (const k of vis) { if (!shadow) { gl.uniform3fv(m.u.uBodyA,k.l?k.l[0]:[-1,0,0]); gl.uniform3fv(m.u.uBodyB,k.l?k.l[1]:[-1,0,0]); } M(car,k.M); k.whe.forEach(w=>M(w.g,w.m)); }
      gl.useProgram(i.p); const Q=(g,sway=0)=>{ if (i.u.uSway) gl.uniform1f(i.u.uSway,sway); gl.bindVertexArray(g.vao); gl.drawArraysInstanced(gl.TRIANGLES,0,g.n,g.k); }; Q(boxes); Q(dots); Q(treesA,.0035); Q(treesB,.002); if (!shadow) Q(people); };
    const quad=(p,z)=>{ gl.uniform3fv(p.u.uO,z.o); gl.uniform3fv(p.u.uX,z.x); gl.uniform3fv(p.u.uY,z.y); if (p.u.uWave) gl.uniform1f(p.u.uWave,z.wave||0); gl.bindTexture(gl.TEXTURE_2D,z.t); gl.drawArrays(gl.TRIANGLES,0,84); };

    /* shadow pass */
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D,null); gl.activeTexture(gl.TEXTURE0); gl.bindFramebuffer(gl.FRAMEBUFFER,fb); gl.viewport(0,0,S,S); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND); gl.clear(gl.DEPTH_BUFFER_BIT);
    for (const p of [P.meshD,P.instD,P.quadD]) { gl.useProgram(p.p); gl.uniformMatrix4fv(p.u.uVP,false,sun); if (p.u.uTime) gl.uniform1f(p.u.uTime,tm); } draw(P.meshD,P.instD,true); gl.useProgram(P.quadD.p); gl.uniform1i(P.quadD.u.uT,0); gl.bindVertexArray(qv); for (const z of quads) if (z.shadow) quad(P.quadD,z);

    /* colour pass */
    gl.bindFramebuffer(gl.FRAMEBUFFER,T.ms); gl.viewport(0,0,W,H); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.DEPTH_TEST);
    gl.useProgram(P.sky.p); { const u=P.sky.u, th=Math.tan(fv/2), X=[vw[0],vw[4],vw[8]], Y=[vw[1],vw[5],vw[9]], Z=[-vw[2],-vw[6],-vw[10]]; gl.uniform3fv(u.uSunDir,sd); gl.uniform1f(u.uTime,tm); gl.uniform3fv(u.uR,V.mul(X,th*asp)); gl.uniform3fv(u.uU,V.mul(Y,th)); gl.uniform3fv(u.uF,V.add(V.add(Z,X,pr[8]*th*asp),Y,pr[9]*th)); gl.bindVertexArray(none); gl.drawArrays(gl.TRIANGLES,0,3); }
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D,sm); gl.activeTexture(gl.TEXTURE0); const lamps=new Float32Array(18); near.forEach((p,i)=>lamps.set(p,i*3));
    for (const p of [P.mesh,P.inst,P.quad,P.line]) { gl.useProgram(p.p); const u=p.u, F=(k,v)=>u[k]&&gl.uniform1f(u[k],v); gl.uniform4fv(u.uPal||null,pal); gl.uniform4fv(u.uMat||null,pm); if (u.uSun) gl.uniformMatrix4fv(u.uSun,false,sun); if (u.uShadow) gl.uniform1i(u.uShadow,1); gl.uniform3fv(u.uEye||null,e); gl.uniform3fv(u.uSunDir||null,sd); gl.uniform3fv(u.uLamp||null,lamps); F('uTime',tm); F('uFogK',base.r>200?.35:1); F('uGround',0); F('uSway',0); gl.uniform3fv(u.uBodyA||null,[-1,0,0]); gl.uniform3fv(u.uBodyB||null,[-1,0,0]); if (u.uT) gl.uniform1i(u.uT,0); gl.uniformMatrix4fv(u.uVP,false,vp); }
    gl.useProgram(P.mesh.p); gl.uniform1f(P.mesh.u.uGround,1); gl.uniformMatrix4fv(P.mesh.u.uM,false,ID); gl.bindVertexArray(ground.vao); gl.drawArrays(gl.TRIANGLES,0,ground.n); gl.uniform1f(P.mesh.u.uGround,0);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA); gl.useProgram(P.line.p); gl.uniform1f(P.line.u.uRub,1); gl.bindTexture(gl.TEXTURE_2D,st); gl.bindVertexArray(rubber); gl.drawArrays(gl.TRIANGLE_STRIP,0,(N+1)*2); gl.uniform1f(P.line.u.uRub,0); gl.uniform1f(P.line.u.uAt,s.t); gl.bindVertexArray(base.r>200&&chase<.5?traceBig:trace); gl.drawArrays(gl.TRIANGLE_STRIP,0,(N+1)*2);
    gl.useProgram(P.quad.p); gl.bindVertexArray(qv); const K=(k,c)=>{ gl.uniform1f(P.quad.u.uKind,k); gl.uniform4fv(P.quad.u.uCol,c); }; for (const z of quads) if (!z.kind) { K(0,z.col); quad(P.quad,z); }
    K(4,[.004,.004,.006,.85]); for (const k of vis) quad(P.quad,{ t:st, o:V.add(V.add(k.p,k.D,-8),k.R,-3.6), x:V.mul(k.D,16), y:V.mul(k.R,7.2) });
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); draw(P.mesh,P.inst,false);
    gl.useProgram(P.quad.p); gl.bindVertexArray(qv); for (const z of quads) if (z.kind) { K(z.kind,z.col); quad(P.quad,z); }
    { const k=cars[0], T3=v=>V.add(V.add(V.mul(k.D,v[0]*SC),k.R,v[2]*SC),[0,v[1]*SC,0]); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-3,-6); for (const z of decals) { K(1,[1,1,1,.8]); quad(P.quad,{ t:z.t, o:V.add(k.p,T3(z.o)), x:T3(z.x), y:T3(z.y) }); } gl.disable(gl.POLYGON_OFFSET_FILL); }

    /* tyre smoke and camera flashes */
    puffAt-=dt; if (dt<.2&&puffAt<0) { puffAt=.05; const k=s.speed>60?cars[0]:cars[1+Math.floor(Math.random()*7)], u=puffs.find(p=>p.life<=0); if (u&&k) { u.life=u.max=.7+Math.random()*.6; u.p=V.add(V.add(k.p,k.D,-4.8),k.R,(Math.random()<.5?1:-1)*1.9); u.p[1]=.4; u.v=[(Math.random()-.5)*2,1.1+Math.random(),(Math.random()-.5)*2]; } }
    gl.enable(gl.BLEND); gl.depthMask(false); const X=[vw[0],vw[4],vw[8]], Y=[vw[1],vw[5],vw[9]], spr=(p,r,c)=>{ K(4,c); quad(P.quad,{ t:st, o:V.add(V.add(p,X,-r),Y,-r), x:V.mul(X,2*r), y:V.mul(Y,2*r) }); };
    for (const u of puffs) if (u.life>0) { u.life-=dt; const a=clamp(u.life/u.max); u.p=V.add(u.p,u.v,dt); spr(u.p,.7+(1-a)*2.6,[.42,.38,.38,a*.17]); }
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE); for (let i=0;i<5;i++) { const fr=Math.floor(tm*3.1+i*.37), h=Math.abs(Math.sin(fr*127.1+i*311.7)*43758.5)%1, a=1-((tm*3.1+i*.37)%1)*5; if (a>0&&stands.length) { const p=stands[Math.floor(h*stands.length)]; spr([p[0],p[1]+1.8,p[2]],1.5,[5,5.4,6.4,a]); } } for (const p of near) if (V.dot(V.sub(p,e),V.sub(c,e))>0) spr(p,7,[.8,.66,.45,.16]);
    { const p=cars[0], on=Math.sin(tm*16)>0; if (on) spr(V.add(V.add(p.p,p.D,-6.3),[0,1,0]),1.1,[4,.25,.15,.5]); for (const k of vis) if (!k.own&&on) spr(V.add(V.add(k.p,k.D,-6.3),[0,1,0]),.9,[4,.25,.15,.5]); }
    gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);

    /* bloom and tone mapping */
    const R=T.all[0]; gl.bindFramebuffer(gl.READ_FRAMEBUFFER,T.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,R.f); gl.blitFramebuffer(0,0,W,H,0,0,W,H,gl.COLOR_BUFFER_BIT,gl.NEAREST);
    gl.bindVertexArray(none); gl.useProgram(P.blur.p); gl.uniform1i(P.blur.u.uT,0); const pass=(src,dst,dx,dy,th)=>{ gl.bindFramebuffer(gl.FRAMEBUFFER,dst.f); gl.viewport(0,0,dst.w,dst.h); gl.bindTexture(gl.TEXTURE_2D,src.t); gl.uniform2f(P.blur.u.uD,dx,dy); gl.uniform1f(P.blur.u.uTh,th); gl.drawArrays(gl.TRIANGLES,0,3); };
    const G=T.all; for (let i=0;i<3;i++) { const a=G[1+i*2], b=G[2+i*2], from=i?G[i*2-1]:R; if (i===0) pass(from,a,2/W,2/H,.95); else pass(from,a,1/a.w*.4,0,0); pass(a,b,1/a.w,0,0); pass(b,a,0,1/a.h,0); }
    gl.bindFramebuffer(gl.FRAMEBUFFER,null); gl.viewport(0,0,W,H); gl.useProgram(P.out.p); [R,G[1],G[3],G[5]].forEach((x,i)=>{ const unit=[0,2,3,4][i]; gl.activeTexture(gl.TEXTURE0+unit); gl.bindTexture(gl.TEXTURE_2D,x.t); gl.uniform1i(P.out.u[['uT','uB1','uB2','uB3'][i]],unit); }); gl.activeTexture(gl.TEXTURE0); gl.uniform1f(P.out.u.uTime,tm); gl.uniform1f(P.out.u.uSpeed,s.speed/342*chase); gl.drawArrays(gl.TRIANGLES,0,3);
    api.at=C;
  }
  return api;
};
