// Display only. Region IDs, saved attempts, and solutions are not changed.
(function (root) {
  'use strict';
  const swatches = ['#FFF0AE','#F1A244','#E98174','#F7BFE5','#BC9BE6','#7C9FE7',
    '#79CEF3','#B1EBD5','#62B7A0','#D5E77C','#9BBC6D','#E7D6C4'];
  const linear = x => (x /= 255) <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4;
  function rgb(hex) { return hex.slice(1).match(/../g).map(x => linear(parseInt(x,16))); }
  function lab(hex) {
    const [r,g,b] = rgb(hex),
      l = Math.cbrt(.4122214708*r + .5363325363*g + .0514459929*b),
      m = Math.cbrt(.2119034982*r + .6806995451*g + .1073969566*b),
      s = Math.cbrt(.0883024619*r + .2817188376*g + .6299787005*b);
    return [.2104542553*l + .793617785*m - .0040720468*s,
      1.9779984951*l - 2.428592205*m + .4505937099*s,
      .0259040371*l + .7827717662*m - .808675766*s];
  }
  const delta = (a,b) => Math.hypot(...a.map((x,i)=>x-b[i]));
  const colors = swatches.map(lab);
  // Red-green colour blindness (deuteranopia, Machado 2009, full severity) in linear RGB, so the
  // picker also keeps neighbours apart for players who confuse green with red/coral.
  function labDeutan(hex) {
    const [r,g,b] = rgb(hex), c = v => Math.min(1, Math.max(0, v));
    const R = c(.367322*r + .860646*g - .227968*b), G = c(.280085*r + .672501*g + .047413*b), B = c(-.01182*r + .04294*g + .968881*b);
    const l = Math.cbrt(.4122214708*R + .5363325363*G + .0514459929*B), m = Math.cbrt(.2119034982*R + .6806995451*G + .1073969566*B),
      s = Math.cbrt(.0883024619*R + .2817188376*G + .6299787005*B);
    return [.2104542553*l + .793617785*m - .0040720468*s, 1.9779984951*l - 2.428592205*m + .4505937099*s, .0259040371*l + .7827717662*m - .808675766*s];
  }
  const colorsCvd = swatches.map(labDeutan);
  // Effective distance: the smaller of normal vision and (scaled) colour-blind vision.
  const distances = colors.map((a,i)=>colors.map((b,j)=>Math.min(delta(a,b), 1.8*delta(colorsCvd[i],colorsCvd[j]))));
  const cache = new WeakMap();
  function edges(board) {
    const out = new Map(), n = board.size;
    function add(a,b){if(a===b)return; if(a>b)[a,b]=[b,a];const k=a*n+b;out.set(k,(out.get(k)||0)+1)}
    for(let y=0;y<n;y++) for(let x=0;x<n;x++) {
      const v = board.regions[y][x];
      if(x+1<n)add(v,board.regions[y][x+1]);
      if(y+1<n)add(v,board.regions[y+1][x]);
    }
    return [...out].map(([k,w])=>[Math.floor(k/n),k%n,w]);
  }
  function regionPalette(board) {
    if(cache.has(board)) return cache.get(board);
    const e = edges(board), count = board.size;
    if(count>swatches.length||count<1) return board.colors;
    let seed = 1;
    for (const v of board.regions.flat()) seed = (Math.imul(seed, 31) + v + 1) >>> 0;
    const random = n => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2**32 * n) | 0;
    let best, high=-Infinity;
    function score(p){
      let min=Infinity, weighted=0, all=0;
      for(const [a,b,w] of e){const d=distances[p[a]][p[b]];min=Math.min(min,d);weighted+=w*(Math.min(d,.24)-8*Math.max(0,.13-d));}
      for(let a=0;a<count;a++)for(let b=0;b<a;b++)all+=distances[p[a]][p[b]];
      return (Number.isFinite(min)?min*14:0)+weighted/Math.max(20,board.size**2)+all*.035;
    }
    for(let run=0;run<10;run++){
      const p=swatches.map((_,i)=>i);
      for(let i=p.length-1;i>0;i--){const j=random(i+1);[p[i],p[j]]=[p[j],p[i]]}
      let k=score(p);
      for(let pass=0;pass<3;pass++){
        let changed=false;
        for(let a=0;a<count;a++)for(let b=a+1;b<p.length;b++){
          [p[a],p[b]]=[p[b],p[a]];const q=score(p);
          if(q>k+1e-9){k=q;changed=true}else [p[a],p[b]]=[p[b],p[a]];
        }
        if(!changed)break;
      }
      if(k>high){high=k;best=p.slice(0,count).map(i=>swatches[i]);}
    }
    Object.freeze(best);cache.set(board,best);return best;
  }
  const luminance = hex => { const [r,g,b]=rgb(hex);return .2126*r+.7152*g+.0722*b; };
  const api = {regionPalette, edges, lab, delta, luminance};
  if(typeof module !== 'undefined' && module.exports) module.exports=api;
  else root.BoucheColors=api;
})(globalThis);
