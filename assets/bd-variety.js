/* BoucheDoku. Load before bd-fx.js. No save or DOM access. */
(() => {
  "use strict";
  const lines = [
    "NICE!", "RIGHT ON!", "NAILED IT!", "GOOD EYE!", "SHARP!",
    "THERE IT IS!", "CLEAN MOVE!", "LOOK AT YOU!", "SPOT ON!", "BULLSEYE!",
    "ON FIRE!", "IN THE ZONE!", "YOU GOT THIS!", "ON A ROLL!", "SMOOTH!",
    "BIG BRAIN!", "TOO QUICK!", "DIALLED IN!", "OH YEAH!", "IN THE POCKET!",
    "UNSTOPPABLE!", "PURE MAGIC!", "WHAT A READ!", "ICE COLD!", "NEXT LEVEL!",
    "HOT STUFF!", "CLUTCH!", "THAT'S THE ONE!", "SHOWTIME!", "CHEF'S KISS!",
    "BOUCHE MODE!", "BOUCHE-TIFUL!", "THE BEARD KNOWS!", "FACE IT!", "BOUCHE POWER!",
    "BEARD APPROVED!", "FRESH TRIM!", "FACE FIRST!", "BOUCHE BOOM!", "OH MY BOUCHE!",
    "GRID WIZARD!", "NO SWEAT!", "RIGHT ON CUE!", "SQUARE DEAL!", "LOOKIN' GOOD!",
    "NINJA MOVE!", "PURE INSTINCT!", "KEEP COOKING!", "LIKE A PRO!", "THAT'S STYLE!",
    "BRAIN FLEX!", "HOW ABOUT THAT!", "CRUSHING IT!", "THINK FAST!"
  ];
  function bag(items) {
    let deck = [], recent = [];
    return () => {
      if (!deck.length) {
        deck = items.slice();
        for (let i = deck.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [deck[i], deck[j]] = [deck[j], deck[i]];
        }
        // Keep the last few draws out of the next cycle's opening.
        const reserved = deck.filter(x => recent.includes(x));
        deck = deck.filter(x => !recent.includes(x));
        for (const x of reserved) deck.splice(Math.floor(Math.random() * (deck.length - recent.length + 1)), 0, x);
      }
      const value = deck.pop();
      recent = recent.concat(value).slice(-Math.min(8, Math.floor(items.length / 2)));
      return value;
    };
  }
  const say = bag(lines);
  const draw = bag(['comet','fountains','halo','bubbles','quiet','crossfire','gold','confetti']);
  function combo(k, finalPlacement = false) {
    if (finalPlacement || ![2, 5, 9].includes(k)) return '';
    return say() + (k >= 5 ? ' ×' + k : '');
  }
  // Center on the visible trophy in viewport coordinates.
  function win(fx, x, y, colors, mode) {
    if (mode !== 'full') return 'quiet';
    const style = draw();
    function burst(dx,dy,shape,count,speed,dir,spread,g,palette=colors) {
      fx.burst(x+dx,y+dy,{shape,count,speed,dir,spread,g,colors:palette,life:.68,size:4});
    }
    switch (style) {
      case 'comet': burst(-48,24,'star',17,215,-.73,.36,150); break;
      case 'fountains':
        for(const s of [-1,1]) burst(s*52,24,'circle',12,190,-1.57+s*.45,.62,380);
        break;
      case 'halo': burst(0,0,'star',18,128,0,Math.PI*2,0); break;
      case 'bubbles':
        for(const s of [-1,1]) burst(s*46,14,'circle',8,90,-1.57,.65,-40,['#77e6ed','#e3fcff']);
        break;
      case 'crossfire':
        for(const s of [-1,1]) burst(s*72,22,'rect',10,210,-1.57-s*.9,.32,180);
        break;
      case 'gold': burst(0,10,'star',20,185,-1.57,2.45,320,['#fff4c4','#ffbf44']); break;
      case 'confetti': fx.rain(colors,38,['rect','circle']); break;
      case 'quiet': break;
    }
    return style;
  }
  window.BoucheVariety = Object.freeze({ combo, win });
})();
