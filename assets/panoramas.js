// Two city plates. Their 1122 × 1402 print coordinates are shared by the
// two exposures and the animation. No audio, remote scripts or video decoding.
(() => {
  const W = 1122, H = 1402, TAU = Math.PI * 2;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = value => Math.min(1, Math.max(0, value));
  const fade = (start, end, t) => {
    const v = clamp((t - start) / (end - start));
    return v * v * (3 - 2 * v);
  };
  const pulse = (t, start, peak, end) => fade(start,peak,t) * (1-fade(peak,end,t));
  const random = initial => () => ((initial = Math.imul(initial,1664525)+1013904223 >>> 0) / 4294967296);
  const rand = random(1028);
  const motes = Array.from({length:240}, () => [rand(),rand(),rand(),rand()]);
  const plates = {
    nolan: {image:'nolan-vespers', name:'诺岚帝国', duration:10.5},
    astree: {image:'astree-nocturne', name:'神圣阿斯特蕾王国', duration:12}
  };

  function wash(c, fill, opacity) {
    if (opacity <= 0) return;
    c.globalAlpha = clamp(opacity);
    c.fillStyle = fill;
    c.fillRect(0,0,W,H);
    c.globalAlpha = 1;
  }
  function gradient(c, end, stops) {
    const g = c.createLinearGradient(0,0,0,end);
    for (const [at,color] of stops) g.addColorStop(at,color);
    return g;
  }
  // Prepaint the halos and irregular tufts of steam once, off screen.
  const brushes = new Map();
  function brush(rgb, vapor=false) {
    if (brushes.has(rgb)) return brushes.get(rgb);
    const stamp = document.createElement('canvas');
    stamp.width = stamp.height = 112;
    const ctx = stamp.getContext('2d');
    const r = random(98);
    for (let i=0; i < (vapor ? 74 : 1); i++) {
      const angle=r()*TAU, offset = vapor ? r()*37 : 0;
      const x=56+Math.cos(angle)*offset, y=56+Math.sin(angle)*offset;
      const size = vapor ? 8+r()*16 : 56;
      const g=ctx.createRadialGradient(x,y,0,x,y,size);
      const intensity = vapor ? .18*(1-offset/56) : 1;
      g.addColorStop(0,'rgba('+rgb+','+intensity+')');
      g.addColorStop(vapor ? .55 : .17,'rgba('+rgb+','+(intensity*.56)+')');
      g.addColorStop(1,'rgba('+rgb+',0)');
      ctx.fillStyle=g;
      ctx.fillRect(x-size,y-size,2*size,2*size);
    }
    brushes.set(rgb,stamp);
    return stamp;
  }
  function glow(c,x,y,d,a,rgb='255,164,54') {
    if (a < .01) return;
    c.globalAlpha=clamp(a);
    c.drawImage(brush(rgb),x-d/2,y-d/2,d,d);
    c.globalAlpha=1;
  }
  function spark(c,x,y,r,a,color='#ffedab') {
    if (a < .01) return;
    c.globalAlpha=clamp(a);
    c.fillStyle=color;
    c.beginPath();
    for (let i=0;i<16;i++) {
      const angle=i*TAU/16, d=r*(i%2?.13:i%4?.44:1);
      c.lineTo(x+Math.cos(angle)*d,y+Math.sin(angle)*d);
    }
    c.closePath();
    c.fill();
    c.globalAlpha=1;
  }
  function tuft(c,t,x,y,speed,lift,span,opacity,colour) {
    const ink = brush(colour,true);
    for (let i=0;i<20;i++) {
      const [f,u,v,k] = motes[i];
      const age=(i/20+t*(.18+f*.045))%1;
      const d=span*(.3+1.7*age)*(.8+.5*u);
      c.save();
      c.translate(x+speed*age+Math.sin(age*9+v*TAU)*d*.12, y-lift*age**.77 + d*(k-.5)*.26);
      c.rotate(age*2+TAU*v);
      c.globalAlpha=opacity*(1-age)**1.45*fade(0,.09,age);
      c.drawImage(ink,-d*.5,-d*.5,d,d);
      c.restore();
    }
  }
  // The station clock, bridge, riverbank factories and boulevard retain
  // their positions. Smoke follows the different winds in the two valleys.
  const route = [[991,984],[948,907],[884,875],[811,814],[765,783],[739,738],[677,705],[623,672],[568,645],[537,611],[503,546],[533,525],[555,504],[578,474],[604,466],[628,443],[658,431],[684,405],[717,395],[748,377],[776,358],[803,337],[826,316],[868,278],[904,264]];
  function industrial(c,t) {
    const ember=fade(.1,1.65,t);
    const dusk=fade(.5,4.75,t);
    const breath=Math.sin(t*2.8);
    wash(c,'#f19943',.11*pulse(t,0,1.1,4.8));
    c.globalCompositeOperation='lighter';
    glow(c,146,115,564,ember*(.16+.04*breath),'251,94,22');
    glow(c,299,832,336,pulse(t,.7,3.3,9)*.28);
    for (let i=0;i<motes.length;i++) {
      const [a,b,d,p]=motes[i];
      const y=215+a*209;
      const x=511-(y-215)*2.33+(d-.5)*(y-170)*.59 + Math.sin(t*1.5+p*45)*4;
      // The piers and the hulls occlude the sunset on the river.
      if ((y>284 && y<306) || (y>330 && y<357 && x>142) || (y>370 && x<135)) continue;
      c.fillStyle='#ffad56';
      c.globalAlpha=ember*(.5+.5*Math.sin(t*(1+4*b)+p*TAU))*d*.67;
      c.fillRect(x,y,1+d*14,1.25+b);
    }
    c.globalAlpha=1;
    route.forEach(([x,y],i)=>{
      const dt=t-(1.2+i*.274);
      const power=fade(0,.23,dt)*(.44+pulse(dt,0,.35,1.22)*.56);
      glow(c,x,y,i<9?52:36,power*.74);
      spark(c,x,y,i<10?8:6,power);
    });
    glow(c,891,274,204,pulse(t,7.2,8.27,10.7)*.33);
    spark(c,910,152,21,pulse(t,8.1,8.72,10.3)*.91);
    // A tram crosses the square and follows the diagonal towards the dome.
    const rail=fade(2.23,9.45,t);
    const distance=1-rail*.54;
    const cx=531+171*rail, cy=556-rail*123;
    c.save();
    c.translate(cx,cy);
    c.rotate(-.62);
    c.scale(distance,distance);
    c.globalAlpha=ember;
    c.fillStyle='#f0a53a';
    for (let i=0; i<8; i++) c.fillRect(-i*5,-4,3.6,4);
    glow(c,3,0,44,.68*ember);
    spark(c,3,0,7.5,.94*ember);
    c.restore();
    // A lamp and its reflection follow the converging rails into the shed.
    const train=1-(1-clamp((t-.6)/7.5))**1.45;
    const tx=923-train*662, ty=1218-train*323;
    const power=ember*(1-fade(.95,1,train));
    if (power>0) {
      c.save();
      c.translate(tx,ty);
      c.rotate(.454);
      const size=1.45-train*.95;
      c.scale(size,size);
      for (let i=1;i<23;i++) {
        if (tx+i*10*size>963) break;
        c.globalAlpha=power*.84;
        c.fillStyle=i%6===0?'#b55a26':'#ffba5c';
        c.fillRect(i*10,-1,6,4);
      }
      glow(c,0,0,104,.93*power,'255,197,112');
      glow(c,0,0,22,power,'255,243,202');
      glow(c,-29,11,62,.32*power);
      c.restore();
    }
    c.globalCompositeOperation='source-over';
    // Puffs slow and spread as they rise from the stack.
    if (power>0) tuft(c,t*2.7,tx+6,ty-8,94,-2+84*(1-train*.47),51,power*.53,'244,218,187');
    tuft(c,t,443,974,-129,112,66,ember*.7,'220,195,164');
    tuft(c,t,417,1180,-257,147,124,ember*.56,'163,136,118');
    tuft(c,t,276,1159,-255,154,151,ember*.72,'57,46,46');
    for (const [x,y] of [[20,247],[54,266],[96,158],[147,161],[238,174]]) {
      tuft(c,t,x,y,150,102,48,ember*.55,'57,46,46');
    }
    c.globalCompositeOperation='lighter';
    for (const [x,y] of [[39,312],[83,1206],[400,1102],[308,841],[565,905]]) {
      glow(c,x,y,138,dusk*(.16+.052*Math.sin(t*4+x)+.032*Math.cos(t*11+y)),'253,99,20');
    }
    for (let i=0;i<54;i++) {
      const [a,b,d,p]=motes[i];
      const f=(t*(.13+b*.1)+p)%1;
      const x=20+a*490-f*106+Math.sin(t*1.8+p*30)*f*27, y=1240-f*(138+203*d);
      glow(c,x,y,2+8*b,ember*Math.sin(f*Math.PI)*.68);
    }
    c.globalCompositeOperation='source-over';
  }
  // Astrée | The orchestra gathers, candles remain during the silence,
  // then the four stars from the royal flag are traced across the sky.
  const sky = new Path2D('M0 0H1122V217L1104 224L1092 200L1073 230L1057 156L1045 196L1034 165L1026 196L1012 116L996 36L977 117L963 183L951 159L945 201L933 177L918 223L892 232L873 199L862 225L787 219L550 242L292 225L185 225L137 213L83 226L0 228Z');
  const stars = [[432,42],[356,116],[508,116],[432,191]];
  function fountain(c,t,amount) {
    c.fillStyle='#fef8ff';
    for (let i=0;i<145;i++) {
      const [a,b,d,p]=motes[i];
      const age=(p+t*(.75+a*.1))%1;
      const height=(i%3 ? 36:88) * (1+amount*.35) * (.86+.26*a);
      const x=523+(i%3?1:.13)*(i%2?1:-1)*(14+24*age+14*b);
      const y=846-4*height*age*(1-age)+d*5-3;
      c.globalAlpha=Math.sin(Math.PI*age)*(.45+.48*b);
      c.fillRect(x,y,1.3+d,1+3*Math.abs(1-2*age));
    }
    c.globalAlpha=1;
    glow(c,522,807,143,.1+amount*.4,'151,202,255');
  }
  function starfall(c,t) {
    const dusk=pulse(t,.02,1.28,3.3);
    const silence=pulse(t,3.38,4.56,6.27);
    const finale=fade(5,7.35,t);
    const evening=fade(0,2.2,t);
    const full=fade(1.2,3.42,t);
    c.globalCompositeOperation='multiply';
    wash(c,'#ffaf78',dusk*.51);
    c.globalCompositeOperation='source-over';
    c.save();
    c.clip(sky);
    wash(c,gradient(c,236,[[0,'#40335d'],[.55,'#ba7578'],[1,'#ffcb85']]),dusk*.69);
    wash(c,gradient(c,247,[[0,'#131532'],[.62,'#30254b'],[1,'#a96460']]),(1-finale)*full*.92);
    c.restore();
    wash(c,'#0f1029',silence*.79);
    c.globalCompositeOperation='lighter';
    glow(c,637,238,740,.18*dusk,'255,132,47');
    glow(c,606,601,279,.31*full*(1-silence*.94),'255,139,51');
    // Candlelight follows the concentric rows on the square.
    for (let row=0; row<5; row++) {
      for (let j=0;j<40;j++) {
        const theta=-.24+j*.091;
        const [jitter,offset,light]=motes[j+row*40];
        const x=601+(139+row*26)*Math.cos(theta)+7*(jitter-.5);
        const y=607+(48+row*16)*Math.sin(theta)+8*(offset-.5);
        const warm=fade(1.07+row*.23+j*.017,1.4+row*.23+j*.017,t);
        const a=warm*(.59+.56*light)*(.71+.18*Math.sin(j*5+t*3)+.08*Math.sin(t*12+j+row*25));
        glow(c,x,y,12+5*light,a*(.44+.37*silence),'255,171,63');
        c.fillStyle='#ffdc96';
        c.globalAlpha=a;
        c.fillRect(x-1,y-1,2,3);
      }
    }
    c.globalAlpha=1;
    const lit=full*(1-silence*.97);
    for(const [x,y] of [[975,281],[273,415],[838,292],[472,505],[777,494],[962,318],[219,427]]) {
      glow(c,x,y,132,(.12+.07*Math.sin(t*2+x))*lit,'255,187,94');
    }
    fountain(c,t,finale);
    // A pair of spiralling currents, projected at different depths,
    // start over the orchestra and open out towards the spire and the statue.
    if (t>4.8) {
      for(let i=0;i<motes.length;i++) {
        const [a,b,d,p]=motes[i];
        const q=clamp((t-4.8-p*2.68)/(3.2+1.23*b));
        const direction=i%2===0 ? 1 : -1;
        const phase=q*7+direction*1.8+a;
        const radius=Math.sin(q*Math.PI)*(82+220*b);
        const z=Math.cos(phase)*radius;
        const perspective=1200/(1200+z);
        const x=561+(35-q*(380-a*735)+Math.sin(phase)*radius)*perspective;
        const y=625-q*(474+142*d)+(a-.5)*63*perspective;
        const alpha=Math.sin(q*Math.PI);
        if (alpha<.01) continue;
        glow(c,x,y,(5+d*15)*perspective,alpha*.78,i%4 ? '255,216,132':'209,215,255');
        if (i%7===0) spark(c,x,y,7*perspective,alpha*.8);
      }
    }
    if (finale>0) {
      for (let i=0;i<160;i++) {
        const [a,b,d,p]=motes[i];
        const x=26+a*886, y=10+b*186;
        const alpha=finale*(.5+.5*Math.sin(t*(1+p*3)+40*a))**3;
        glow(c,x,y,4+24*d,alpha*.49,'164,196,255');
        if (i%4===0) spark(c,x,y,2+8*d,alpha*.88,'#fff9ed');
      }
      stars.forEach(([x,y],i)=>{
        const dt=t-6.48-i*.46;
        const time=fade(0,.46,dt);
        const a=time*(.83+.15*Math.cos(3*dt));
        glow(c,x,y,102,a*.45,'255,221,145');
        spark(c,x,y,14+22*pulse(dt,0,.33,1.29),a);
      });
    }
    for (const [x,y,delay] of [[167,692,5.1],[994,62,8.15]]) {
      const amount=fade(delay,delay+.45,t);
      const ex=pulse(t,delay,delay+.73,delay+2.85);
      glow(c,x,y,130+ex*100,amount*.34+ex*.36,'255,210,116');
      spark(c,x,y,20+ex*41,amount*.85,'#fff5ce');
    }
    c.globalCompositeOperation='source-over';
    // Nearby wind-borne petals fall with gravity and tumble in depth.
    for (let i=0;i<24;i++) {
      const [a,b,d,p]=motes[i];
      const f=(p+t*(.052+.055*b))%1;
      const x=32+810*a+f*315+27*Math.sin(f*13+d*5);
      const y=208+f*1127+Math.sin(f*19)*23;
      const w=2+5*b;
      c.save();
      c.translate(x,y);
      c.rotate((a+t)*2.3+d*TAU);
      c.scale(w,w*(.12+.54*Math.abs(Math.cos(f*18+d*12))));
      c.globalAlpha=evening*Math.sin(f*Math.PI)*(.68-silence*.6);
      c.fillStyle=i%3 ? '#f7dfff':'#fff1ea';
      c.beginPath(); c.moveTo(-1,0);
      c.bezierCurveTo(-.5,-1.2,1.3,-1,1,0);
      c.quadraticCurveTo(.4,1.4,-1,0); c.fill();
      c.restore();
    }
  }
  let active;
  const scenes = new Map();
  function install(panel) {
    const place = panel.dataset.scene;
    const scope = plates[place];
    const city = panel.querySelector('.city');
    const day = city.querySelector('img');
    const control = panel.querySelector('.realm') || panel;
    const painting = document.createElement('canvas');
    painting.setAttribute('aria-hidden','true');
    const c = painting.getContext('2d', {alpha:false});
    if (!c) return;
    const title = scope.name + ' · ' + panel.dataset.film;
    const button = document.createElement('button');
    button.type='button';
    button.className='preview';
    button.innerHTML='<span class="film-glyph" aria-hidden="true"></span><svg aria-hidden="true" viewBox="0 0 44 44"><circle cx="22" cy="22" r="21" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1"/></svg><span aria-hidden="true" class="film-name"></span>';
    const ring=button.querySelector('circle');
    const label=button.querySelector('.film-name');
    panel.append(button);

    const night = new Image();
    let state='idle', source='', elapsed=0, tick=0, away=0, generation=0, intent=0;
    function change(next) {
      state=next;
      button.classList.remove('failed');
      button.setAttribute('aria-busy', String(next==='loading'));
      const action = {idle:'播放',loading:'取消',playing:'暂停',paused:'继续',end:'重播'}[state];
      panel.classList.toggle('running',next==='playing');
      panel.classList.toggle('is-lit',next==='playing'||next==='paused'||next==='end');
      button.setAttribute('aria-label',action+' '+title);
      label.textContent=action+' · '+panel.dataset.film;
    }
    change('idle');
    function draw(t) {
      c.drawImage(day,0,0,W,H);
      const factory = place==='nolan';
      c.globalAlpha=factory ? fade(0,3.9,t) : fade(.43,3.25,t);
      c.drawImage(night,0,0,W,H);
      c.globalAlpha=1;
      if (factory) industrial(c,t); else starfall(c,t);
      ring.setAttribute('stroke-dashoffset',String(1-t/scope.duration));
    }
    function reset() {
      clearTimeout(intent);
      cancelAnimationFrame(tick);
      generation++;
      change('idle');
      elapsed=0;
      source='';
      ring.setAttribute('stroke-dashoffset','1');
      if (active===api) active=null;
      clearTimeout(away);
      if (!painting.isConnected) return;
      away=setTimeout(()=> {
        painting.remove();
        painting.width=painting.height=0;
      },750);
    }
    function pause() {
      if (state==='loading') return reset();
      cancelAnimationFrame(tick);
      source='manual';
      change('paused');
    }
    function animate() {
      change('playing');
      const start=performance.now()-elapsed*1000;
      let last=0;
      function frame(now) {
        if (now-last>=31) {
          elapsed=Math.min(scope.duration,Math.max(elapsed,(now-start)/1000));
          draw(elapsed);
          last=now;
        }
        if (elapsed>=scope.duration) change('end');
        else tick=requestAnimationFrame(frame);
      }
      tick=requestAnimationFrame(frame);
    }
    async function start(reason) {
      clearTimeout(away);
      clearTimeout(intent);
      if (active && active!==api) active.reset();
      active=api;
      source=reason;
      if (state==='paused') return animate();
      elapsed=0;
      const id=++generation;
      change('loading');
      try {
        day.loading='eager';
        if (!night.hasAttribute('src')) night.src='assets/atelier/'+scope.image+'.webp';
        await Promise.all([day.decode(),night.decode()]);
      } catch {
        if (id!==generation) return;
        reset();
        night.removeAttribute('src');
        button.setAttribute('aria-label', '载入失败，重试 '+title);
        label.textContent='重新载入';
        button.classList.add('failed');
        return;
      }
      if (id!==generation) return;
      painting.width=Math.min(W,Math.max(600,Math.round(city.clientWidth*devicePixelRatio)));
      painting.height=Math.round(painting.width*H/W);
      c.setTransform(painting.width/W,0,0,painting.height/H,0,0);
      city.append(painting);
      draw(0);
      animate();
    }
    function suggest(reason) {
      if (reduced.matches || navigator.connection?.saveData || state!=='idle') return;
      clearTimeout(intent);
      intent=setTimeout(()=>start(reason),160);
    }
    const api={reset};
    scenes.set(panel,api);
    control.addEventListener('pointerenter',event=>{
      if (event.pointerType==='mouse' || event.pointerType==='pen') suggest('hover');
    });
    panel.addEventListener('pointerleave',event=>{
      clearTimeout(intent);
      if (source==='hover' && event.pointerType!=='touch') reset();
    });
    control.addEventListener('focus',()=>{
      if (control.matches(':focus-visible')) suggest('keyboard');
    });
    panel.addEventListener('focusout',event=>{
      if (!panel.contains(event.relatedTarget)) {
        clearTimeout(intent);
        if (source==='keyboard') reset();
      }
    });
    button.addEventListener('click',()=>{
      clearTimeout(intent);
      if (state==='playing'||state==='loading') pause();
      else start('manual');
    });
  }
  document.querySelectorAll('[data-scene]').forEach(install);
  if ('IntersectionObserver' in window) {
    const observer=new IntersectionObserver(entries=>{
      for (const e of entries) if (!e.isIntersecting) scenes.get(e.target).reset();
    });
    scenes.forEach((_,panel)=>observer.observe(panel));
  }
  const stop=()=>scenes.forEach(scene=>scene.reset());
  window.addEventListener('pagehide',stop);
  document.addEventListener('visibilitychange',()=> {if (document.hidden) stop()});
  document.addEventListener('keydown',event=>{if (event.key==='Escape') stop()});
  reduced.addEventListener('change',stop);
})();
