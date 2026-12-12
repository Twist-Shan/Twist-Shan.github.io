if (window.katex) {
  document.querySelectorAll('[data-tex]').forEach(el=>{
    katex.render(el.textContent,el,{displayMode:el.dataset.tex==='block',throwOnError:true,strict:'error',trust:false});
    el.removeAttribute('data-tex');
  });
}

(() => {
  const byKey = key => document.getElementById('lab-' + key);
  const result = (root, name) => root.querySelector('[data-r="' + name + '"]');
  const write = (root, name, text) => { result(root, name).textContent = text; };
  const fmt = (x, n=2) => (Math.abs(x) < .5 * 10 ** -n ? 0 : x).toFixed(n).replace('-', '−');
  const slider = (root, name, n=2) => {
    const input = root.querySelector('#fd-' + name);
    const val = Number(input.value);
    root.querySelector('[data-val="' + name + '"]').value = fmt(val, n);
    return val;
  };
  function wire(root, update) {
    const buttons = root.querySelectorAll('[data-choice]');
    let useB = false;
    buttons.forEach(b => b.addEventListener('click', () => {
      useB = b.dataset.choice === 'b';
      buttons.forEach(c => c.setAttribute('aria-pressed', String(c === b)));
      update(useB);
    }));
    root.querySelectorAll('input').forEach(i => i.addEventListener('input', () => update(useB)));
    update(false);
    return () => update(useB);
  }
  const pair = byKey('pair');
  if (pair) wire(pair, swap => {
    const lines = pair.querySelectorAll('.fd-links line');
    lines[0].setAttribute('y2', swap ? '75' : '25');
    lines[1].setAttribute('y2', swap ? '25' : '75');
    write(pair, 'mse', swap ? '16' : '0');
  });

  const ar = byKey('ar');
  if (ar) {
    const buttons = ar.querySelectorAll('[data-pixel]');
    let center = 12;
    const render = wire(ar, hidden => {
      const names = [];
      buttons.forEach((btn, i) => {
        const y = Math.floor(i / 5), x = i % 5;
        const row = y - Math.floor(center / 5), col = x - center % 5;
        const far = Math.abs(row) > 1 || Math.abs(col) > 1;
        const allowed = !far && (i < center || (hidden && i === center));
        if (allowed) names.push(i + 1);
        btn.dataset.state = i === center ? 'current' : far ? 'far' : allowed ? 'yes' : 'no';
        btn.setAttribute('aria-pressed', String(i === center));
        btn.setAttribute('aria-label', 'Row ' + (y+1) + ', column ' + (x+1) +
          (i === center ? ', selected center' : '') + (far ? ', outside the kernel' : allowed ? ', allowed' : ', blocked'));
      });
      ar.querySelector('[data-cell="4"]').textContent = hidden ? '1' : '0';
      const end = names.length < 2 ? names.join('') : names.slice(0, -1).join(', ') + ' and ' + names.at(-1);
      const read = !names.length ? 'has no earlier inputs.' :
        'can read ' + (hidden ? 'hidden ' : '') + (names.length === 1 ? 'site ' : 'sites ') + end + '.';
      write(ar, 'mask', 'At site ' + (center + 1) + ', mask ' + (hidden ? 'B ' : 'A ') + read);
    });
    buttons.forEach((b,i) => b.addEventListener('click', () => { center = i; render(); }));
  }

  const vae = byKey('vae');
  if (vae) wire(vae, prior => {
    const eps = slider(vae, 'eps', 1), z = prior ? eps : 1 + .5 * eps;
    write(vae, 'route', prior ? 'Sample prior' : 'Encode x');
    write(vae, 'dist', prior ? 'μ = 0, σ = 1' : 'μ = 1, σ = 0.5');
    write(vae, 'equation', prior ? 'z = ε' : 'z = 1 + 0.5ε');
    write(vae, 'decode', prior ? 'Draw a new x' : 'Score x');
    write(vae, 'z', 'z = ' + fmt(z));
    result(vae, 'pointer').setAttribute('transform', 'translate(' + (200+60*z) + ',0)');
    result(vae, 'encoder').setAttribute('opacity', prior ? '.4' : '1');
    result(vae, 'prior').setAttribute('opacity', prior ? '1' : '.48');
    write(vae, 'vae', 'Draw ε = ' + fmt(eps,1) + ' gives code ' + fmt(z) +
      (prior ? ' from the prior.' : ' from the encoder.'));
  });

  const cp = byKey('coupling');
  if (cp) wire(cp, () => {
    const a = slider(cp, 'a'), b = slider(cp, 'b'), s = 2 ** a, w = s*b + a;
    cp.querySelectorAll('[data-grid]').forEach(svg => {
      const warp = svg.dataset.grid === 'warp';
      const xy = (x,y) => [136+96*x, 112-15*(warp ? 2**x*y+x : y)];
      let points = [];
      for (const t of [-1,1]) {
        for (let i = -4; i <= 4; i++) points.push(xy(a-.025*i*t, b+.45*t).join(','));
      }
      svg.querySelector('polygon').setAttribute('points', points.join(' '));
      const dot = svg.querySelector('circle'), pos = xy(a,b);
      dot.setAttribute('cx', pos[0]);
      dot.setAttribute('cy', pos[1]);
      write(cp, svg.dataset.grid, '(' + fmt(a) + ', ' + fmt(warp?w:b) + ')');
    });
    write(cp, 'det', fmt(s, 3));
    write(cp, 'logdet', fmt(-Math.log(s),3));
    write(cp, 'inverse', fmt((w-a)/s));
  });

  const gan = byKey('gan');
  if (gan) wire(gan, gen => {
    const d = slider(gan, 'prob');
    result(gan, 'gn').classList.toggle('fd-focus', gen);
    result(gan, 'dn').classList.toggle('fd-focus', !gen);
    write(gan, 'gmode', gen ? 'Update weights' : 'Fixed');
    write(gan, 'fmode', gen ? 'Keep gradient' : 'Detached');
    write(gan, 'dmode', gen ? 'Fixed' : 'Update weights');
    write(gan, 'gan', gen ? 'The loss gradient passes through the classifier and the image to the generator.' :
      'Real and fake images train the classifier. The generator receives no gradient.');
    write(gan, 'min', fmt(-d));
    write(gan, 'ns', fmt(d-1));
    result(gan, 'minbar').style.width = (d*100) + '%';
    result(gan, 'nsbar').style.width = ((1-d)*100) + '%';
  });
})();


(() => {
  'use strict';
  function rng(seed) {
    let n = seed >>> 0;
    return function () {
      n = (n + 0x6D2B79F5) >>> 0;
      let t = Math.imul(n ^ (n >>> 15), n | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return (((t ^ (t >>> 14)) >>> 0) + 0.5) / 4294967296;
    };
  }
  function gaussian(random) {
    return Math.sqrt(-2 * Math.log(random())) * Math.cos(2 * Math.PI * random());
  }

  function landscape(ctx) {
    const r = rng(107);
    function polygon(points, color) {
      ctx.beginPath();
      points.forEach(([x,y],i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
      ctx.closePath(); ctx.fillStyle = color; ctx.fill();
    }
    function pine(x,y,size,color) {
      ctx.fillStyle = color;
      ctx.fillRect(x-size/45,y-size,size/22,size);
      for (let j=0; j<5; j++) {
        const w = size*(0.058+j*0.026);
        const tip = y-size*(1-j*0.135);
        polygon([[x,tip],[x-w,tip+size*.29],[x,tip+size*.24],[x+w,tip+size*.29]],color);
      }
    }
    const sky = ctx.createLinearGradient(0,0,0,115);
    sky.addColorStop(0,'#94b8b3'); sky.addColorStop(.52,'#f9dda9'); sky.addColorStop(1,'#ed9c73');
    ctx.fillStyle = sky; ctx.fillRect(0,0,240,180);
    ctx.beginPath(); ctx.arc(163,52,26,0,2*Math.PI); ctx.fillStyle='#fffae3'; ctx.fill();
    for (let i=0; i<12; i++) {
      ctx.fillStyle = 'rgba(255,250,226,.38)';
      ctx.fillRect(240*r()-20,33+42*r(),55*r()+12,0.55+r());
    }
    polygon([[0,77],[22,57],[42,70],[77,35],[92,52],[99,50],[121,73],[133,69],
             [160,84],[191,63],[202,69],[225,50],[240,61],[240,130],[0,130]],'#798e8a');
    polygon([[77,35],[99,70],[105,81],[84,62],[77,73],[56,88],[68,60]],'#597d7c');
    polygon([[77,35],[92,52],[84,49],[84,55],[75,45],[69,56],[68,50],[55,58]],'#f4e5cf');
    polygon([[225,50],[209,70],[220,60],[224,63],[226,56],[237,59]],'#f4e5cf');
    polygon([[0,70],[36,85],[73,76],[106,87],[135,92],[153,98],[191,81],[218,78],
             [240,72],[240,133],[0,133]],'#477475');
    polygon([[0,84],[49,95],[80,104],[126,109],[203,98],[240,91],[240,128],[0,128]],'#2e595b');
    for (let i=0; i<170; i++) {
      const x=r()*240;
      pine(x,111-Math.abs(126-x)*.13+4*r(),r()*11+2,'#2e595b');
    }
    const lake = ctx.createLinearGradient(0,110,0,180);
    lake.addColorStop(0,'#f4d4a4'); lake.addColorStop(.45,'#81aaa0'); lake.addColorStop(1,'#346970');
    ctx.fillStyle=lake; ctx.fillRect(0,110,240,70);
    for (let i=0; i<110; i++) {
      const y=111+63*r();
      ctx.fillStyle=i%2?'rgba(253,246,203,.68)':'rgba(255,226,149,.55)';
      ctx.fillRect(158+(r()-.5)*(.65*(y-110)+6),y,2+r()*11,0.35+r());
    }
    for (let i=0; i<100; i++) {
      ctx.fillStyle=i%3?'rgba(32,83,78,.16)':'rgba(255,244,207,.45)';
      ctx.fillRect(r()*240,110+70*r(),6+r()*33,.45+r()*.5);
    }
    polygon([[240,113],[188,124],[193,127],[173,131],[240,133]],'#244f4f');
    for (let i=0;i<23;i++) {
      const x=190+r()*52;
      pine(x,129-r()*5,8+r()*(x-181)*.55,'#244f4f');
    }
    polygon([[0,127],[48,140],[72,151],[108,159],[96,164],[132,170],[180,180],[0,180]],'#163e41');
    for(let i=0;i<33;i++) {
      const x=r()*94;
      pine(x,136+x*.31,12+r()*(89-x)*.8,'#163e41');
    }
    ctx.strokeStyle='#345254'; ctx.lineWidth=1.2;
    for (const [x,y,w] of [[113,37,5],[124,33,4],[119,43,3]]) {
      ctx.beginPath(); ctx.moveTo(x-w,y-2); ctx.quadraticCurveTo(x-1,y-2,x,y+1);
      ctx.quadraticCurveTo(x+1,y-2,x+w,y-2); ctx.stroke();
    }
  }

  function noiseLab(root) {
    const get = selector => root.querySelector(selector);
    const [clean,mixed,target] = ['clean','mixed','target'].map(
      k => get('.dpl-'+k+' canvas').getContext('2d'));
    landscape(clean);
    const {width:w,height:h} = clean.canvas;
    const pixels = clean.getImageData(0,0,w,h).data;
    const mu = [0,0,0], sd = [0,0,0];
    for (let i=0; i<pixels.length; i+=4) {
      for(let c=0;c<3;c++) {
        mu[c] += pixels[i+c]; sd[c] += pixels[i+c]**2;
      }
    }
    for(let c=0;c<3;c++) {
      mu[c] /= w*h; sd[c] = Math.sqrt(sd[c]/(w*h)-mu[c]**2);
    }
    const normal = new Float32Array(pixels.length), rand = rng(137);
    const noisy = mixed.createImageData(w,h), z = target.createImageData(w,h);
    for(let i=0;i<pixels.length;i+=4) {
      for(let c=0;c<3;c++) {
        normal[i+c] = gaussian(rand);
        z.data[i+c] = mu[c] + sd[c]*normal[i+c];
      }
      noisy.data[i+3] = z.data[i+3] = 255;
    }
    target.putImageData(z,0,0);
    const power = [1], slider = get('#dpl-k');
    let half = 0;
    for(let k=1;k<=1000;k++) {
      const beta = 0.0001 + 0.0199*(k-1)/999;
      power[k] = power[k-1]*(1-beta);
      if(Math.abs(power[k]-.5)<Math.abs(power[half]-.5)) half=k;
    }
    function update() {
      const k = +slider.value, a2=power[k], a=Math.sqrt(a2), b=Math.sqrt(1-a2);
      for(let i=0;i<pixels.length;i+=4) {
        for(let c=0;c<3;c++) {
          noisy.data[i+c] = mu[c] + a*(pixels[i+c]-mu[c]) + b*sd[c]*normal[i+c];
        }
      }
      mixed.putImageData(noisy,0,0);
      get('#dpl-snr').textContent = 'SNR '+(k ? (10*Math.log10(a2/(1-a2))).toFixed(2) : '∞')+' dB';
      get('#dpl-k-value').value = k+' / 1000';
      get('#dpl-a').textContent = a.toFixed(3)+' × X';
      get('#dpl-b').textContent = b.toFixed(3)+' × Z';
      get('.dpl-meter div').style.width = (a2*100)+'%';
      get('#dpl-signal').textContent = 'Signal '+(100*a2).toFixed(2)+'%';
      get('#dpl-noise').textContent = 'Noise '+(100*(1-a2)).toFixed(2)+'%';
      mixed.canvas.setAttribute('aria-label','Step '+k+'. Input is '+a.toFixed(3)+' times the image plus '+b.toFixed(3)+' times the noise.');
    }
    slider.addEventListener('input',update);
    get('#dpl-half').addEventListener('click',()=>{ slider.value=half; update(); });
    get('.dpl-live').hidden=false;
    update();
  }

  function sdeLab(root) {
    const get = selector => root.querySelector(selector);
    const steps=100, count=2048, bins=40, c=Math.exp(-2/steps);
    const grid=Array.from({length:steps+1},(_,i)=>{
      const a=Math.exp(-2*(1-i/steps)), v=1-.75*a*a;
      return {m:2*a, v, sd:Math.sqrt(v)};
    });
    // The normal CDF approximation has maximum absolute error below 8e-8.
    const pdf = z => Math.exp(-.5*z*z)/Math.sqrt(2*Math.PI);
    function phi(z) {
      const t=1/(1+.2316419*Math.abs(z));
      const tail=pdf(z)*t*(.319381530+t*(-.356563782+t*(1.781477937+t*(-1.821255978+t*1.330274429))));
      return z < 0 ? tail : 1-tail;
    }
    const distribution = (x,{m,sd}) => .5*(phi((x-m)/sd)+phi((x+m)/sd));
    const density = (x,{m,sd}) => .5*(pdf((x-m)/sd)+pdf((x+m)/sd))/sd;
    function quantile(p,d) {
      let lo=-8,hi=8;
      for(let n=0;n<30;n++) {
        const mid=(lo+hi)/2;
        if(distribution(mid,d)<p) lo=mid;
        else hi=mid;
      }
      return (lo+hi)/2;
    }
    function reverse(p,random) {
      const path=[quantile(p,grid[0])];
      for(let i=0;i<steps;i++) {
        const s=grid[i], r=grid[i+1], y=path[i];
        const sign=random() < 1/(1+Math.exp(-2*s.m*y/s.v)) ? 1 : -1;
        const mean=sign*r.m+c*r.v/s.v*(y-sign*s.m);
        path.push(mean+Math.sqrt((1-c*c)*r.v/s.v)*gaussian(random));
      }
      return path;
    }
    const empirical = grid.map(()=>new Uint16Array(bins));
    const random=rng(593);
    for(let j=0;j<count;j++) {
      const path=reverse((j+.5)/count,random);
      for(let i=0;i<=steps;i++) {
        const bin=Math.floor((path[i]+4)*5);
        if(bin>=0&&bin<bins) empirical[i][bin]++;
      }
    }
    const ps=[.025,.09,.16,.23,.30,.37,.44,.56,.63,.70,.77,.84,.91,.975];
    const ode = p=>grid.map(d=>quantile(p,d));
    const smooth=ps.map(ode), rough=ps.map(p=>reverse(p,random));
    const fixed=ode(.68);
    let draw=0, sampled=reverse(.68,rng(87));
    const X=i=>27+302*i/steps;
    const Y=y=>81-y*17.5;
    const line=(x1,y1,x2,y2,col,width=1,dash='')=>'<path d="M'+x1+' '+y1+'L'+x2+' '+y2+
      '" fill="none" stroke="'+col+'" stroke-width="'+width+'" stroke-dasharray="'+dash+'"/>';
    const label=(x,y,txt,anchor='middle',size=12)=>'<text x="'+x+'" y="'+y+'" font-size="'+size+
      '" text-anchor="'+anchor+'" fill="var(--muted)">'+txt+'</text>';
    function plotPath(values,color,w,opacity) {
      const coords=values.map((v,i)=>X(i).toFixed(2)+','+Y(v).toFixed(2)).join(' ');
      return '<polyline points="'+coords+'" stroke="'+color+'" stroke-width="'+w+
        '" fill="none" stroke-linecap="round" stroke-linejoin="round" opacity="'+opacity+'"/>';
    }
    function plot(which,paths,chosen,color) {
      const panel=get('.dpl-'+which+' svg');
      let svg='';
      for(let tick=-4;tick<=4;tick+=2) {
        svg+=line(27,Y(tick),329,Y(tick),'var(--line)')+label(20,Y(tick)+4,tick,'end',13);
      }
      svg+=label(27,175,'0  ·  Noise','start',13)+label(178,175,'t')+label(329,175,'Data  ·  1','end',13);
      paths.forEach(path=>{svg+=plotPath(path,color,1.05,.22);});
      svg+=plotPath(chosen,color,2.35,1);
      svg+='<g class="dpl-marker"></g>';
      panel.innerHTML=svg;
    }
    function mark(which,values,i,color) {
      const x=X(i), y=Y(values[i]);
      get('.dpl-'+which+' .dpl-marker').innerHTML=line(x,7,x,155,'var(--muted)',1.1,'3 3')+
        '<circle cx="'+x+'" cy="'+y+'" r="4.6" fill="'+color+'" stroke="var(--card)" stroke-width="1.6"/>';
      get('.dpl-'+which+' .dpl-num').textContent='y = '+values[i].toFixed(2);
    }
    const hist=get('.dpl-hist'), slider=get('#dpl-time');
    function histogram(i) {
      const d=grid[i], width=Math.max(228,hist.clientWidth||340), height=156;
      hist.setAttribute('viewBox','0 0 '+width+' '+height);
      const left=30, span=width-left-11, bw=span/bins, base=130;
      const x=v=>left+span*(v+4)/8, y=v=>base-250*v;
      let content='', stairs='', curve='';
      for(const tick of [0,.2,.4]) {
        content+=line(left,y(tick),width-11,y(tick),'var(--line)')+label(left-6,y(tick)+4,tick,'end');
      }
      for(let k=-4;k<=4;k+=2) content+=label(x(k),base+18,k);
      const rank=v=>Math.round(count*distribution(v,d));
      for(let b=0;b<bins;b++) {
        const l=left+b*bw, top=y(empirical[i][b]/(count*.2));
        content+='<rect x="'+l+'" y="'+top+'" width="'+Math.max(bw-.7,1)+'" height="'+(base-top)+
          '" fill="var(--warm)" fill-opacity=".55"/>';
        const exactCount=rank((b+1)/5-4)-rank(b/5-4);
        stairs+=(b?'L':'M')+l+' '+y(exactCount/(count*.2))+'h'+bw;
      }
      for(let j=0;j<=240;j++) {
        const v=j/30-4;
        curve+=(j?'L':'M')+x(v).toFixed(2)+' '+y(density(v,d)).toFixed(2);
      }
      hist.innerHTML=content+'<path d="'+stairs+'" stroke="var(--accent)" stroke-width="1.6" fill="none"/>'+
        '<path d="'+curve+'" stroke="var(--ink)" stroke-width="1.6" stroke-dasharray="5 3" fill="none"/>';
      get('#dpl-dist').textContent='Component means ±'+d.m.toFixed(3)+' · Within-component standard deviation '+d.sd.toFixed(3);
    }
    function update() {
      const i=+slider.value;
      get('#dpl-clock').value='t = '+(i/steps).toFixed(2);
      slider.setAttribute('aria-valuetext',(i/steps).toFixed(2));
      mark('ode',fixed,i,'var(--accent)');
      mark('sde',sampled,i,'var(--warm)');
      histogram(i);
    }
    get('.dpl-live').hidden=false;
    plot('ode',smooth,fixed,'var(--accent)');
    plot('sde',rough,sampled,'var(--warm)');
    slider.addEventListener('input',update);
    get('#dpl-new').addEventListener('click',()=>{
      sampled=reverse(.68,rng(87+(++draw)));
      plot('sde',rough,sampled,'var(--warm)');
      update();
    });
    update();
    if(typeof ResizeObserver!=='undefined') {
      let width=0;
      const watcher=new ResizeObserver(entries=>{
        const next=Math.round(entries[0].contentRect.width);
        if(width!==next) {width=next; histogram(+slider.value);}
      });
      watcher.observe(get('.dpl'));
    } else window.addEventListener('resize',update);
  }
  function start() {
    const noise=document.getElementById('lab-noise'), sde=document.getElementById('lab-sde');
    if(noise) noiseLab(noise);
    if(sde) sdeLab(sde);
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',start,{once:true});
  else start();
})();



(() => {
  const fmt = (x, digits = 2) =>
    (Math.abs(x) < .5 * 10 ** -digits ? 0 : x).toFixed(digits).replace('-', '−');
  const pair = p => '(' + p.map(x => fmt(x)).join(', ') + ')';
  const write = (root, key, value) => {
    root.querySelector('[data-fr="' + key + '"]').textContent = value;
  };
  function read(input, digits) {
    const x = Number(input.value);
    input.parentElement.querySelector('output').value = fmt(x, digits);
    return x;
  }
  function pressed(buttons, selected) {
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(i === selected)));
  }

  function drift(root) {
    const input = root.querySelector('#fr-tau');
    const points = [...root.querySelectorAll('[data-gen]')];
    const generated = points.map(b => b.dataset.gen.split(',').map(Number));
    const real = [...root.querySelectorAll('[data-real]')].map(c => c.dataset.real.split(',').map(Number));
    const origin = points.findIndex(b => b.getAttribute('aria-pressed') === 'true');
    let index = origin;
    const lines = root.querySelector('.fr-lines');
    const xy = ([x, y]) => [350 + x * 100, 175 - y * 100];
    const attrs = (node, values) => {
      for (const [key, val] of Object.entries(values)) node.setAttribute(key, val);
    };
    function draw() {
      const g = generated[index];
      const tau = read(input, 2);
      const [x1,y1] = xy(g);
      lines.replaceChildren();
      pressed(points, index);
      function center(neighbors, color) {
        const weights = neighbors.map(p => Math.exp(-Math.hypot(p[0]-g[0], p[1]-g[1]) / tau));
        const total = weights.reduce((a, b) => a + b, 0);
        const c = [0, 0];
        neighbors.forEach((p,i) => {
          const w = weights[i] / total;
          c[0] += w * p[0];
          c[1] += w * p[1];
          const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
          const [x2,y2] = xy(p);
          attrs(line, {x1,y1,x2,y2, stroke: color,
            opacity: Math.sqrt(w), 'stroke-width': 1.6 + 5*w});
          lines.appendChild(line);
        });
        return c;
      }
      const mp = center(real, 'var(--blue)');
      const mq = center(generated.filter((_, i) => i !== index), 'var(--warm)');
      const v = [mp[0] - mq[0], mp[1] - mq[1]];
      const [px,py] = xy(mp), [qx,qy] = xy(mq);
      attrs(root.querySelector('.fr-mp'), {cx:px, cy:py});
      attrs(root.querySelector('.fr-mq'), {x:qx-10, y:qy-10});
      const tip = Math.min(18, 65 * Math.hypot(...v));
      attrs(root.querySelector('#fr-drift-tip'), {markerWidth:tip, markerHeight:tip});
      attrs(root.querySelector('.fr-vector'), {x1:qx,y1:qy,x2:px,y2:py});
      write(root, 'point', 'Point ' + (index + 1));
      write(root, 'pos', pair(g));
      write(root, 'mp', pair(mp));
      write(root, 'mq', pair(mq));
      write(root, 'v', pair(v));
    }
    input.addEventListener('input', draw);
    points.forEach((b, i) => b.addEventListener('click', () => {index = i; draw();}));
    root.querySelector('.fr-reset').addEventListener('click', () => {
      index = origin; input.value = input.defaultValue; draw();
    });
    draw();
  }

  function transport(root) {
    const box = root.querySelector('.fr');
    const epsilon = root.querySelector('#fr-epsilon'), eta = root.querySelector('#fr-eta');
    const selectors = [...root.querySelectorAll('button[data-index]')];
    const objectives = [...root.querySelectorAll('button[data-objective]')];
    let index = 0, selected = 0;
    function draw() {
      const e = read(epsilon, 4), step = read(eta, 2);
      box.dataset.index = String(index);
      pressed(selectors, index);
      pressed(objectives, selected);
      // By symmetry the row normalization already meets both column constraints.
      // Half-squared distance to ±a gives a cost gap of 2a for g = ±1.
      function plan(key, a) {
        const ratio = Math.exp(-2 * a / e);
        const diag = .5 / (1 + ratio), off = diag * ratio;
        const masses = [[diag, off], [off, diag]];
        masses.forEach((row, i) => row.forEach((x, j) => {
          const el = root.querySelector('[data-cell="' + key + i + j + '"]');
          el.textContent = fmt(x, 4);
          el.style.setProperty('--fr-fill', (100*x) + '%');
        }));
        const [p0,p1] = masses[index].map(x => 2*x);
        const mean = a * (p1 - p0);
        const label = (key === 'p' ? 'm⁺' : 'm⁻');
        write(root, key, label + ' ≈ ' + fmt(p0,3) + ' × (−' + a + ') + ' +
          fmt(p1,3) + ' × ' + a + ' ≈ ' + fmt(mean,3));
        return mean;
      }
      const mp = plan('p', 2), mq = plan('q', 1);
      const v = mp - mq, sym = index === 0 ? 'V₁' : 'V₂';
      write(root, 'difference', sym + ' ≈ ' + fmt(mp,3) + ' − (' + fmt(mq,3) + ') ≈ ' + fmt(v,3));
      const gradients = [v/2, step*v];
      [...root.querySelectorAll('[data-loss-row]')].forEach((row,i) => {
        const x = gradients[i], arrow = row.querySelector('.fr-arrow');
        row.dataset.chosen = String(i === selected);
        row.querySelector('b').textContent = fmt(x,3);
        arrow.dataset.sign = x < 0 ? 'left' : 'right';
        arrow.style.width = (40 * Math.abs(x)) + '%';
      });
      const formula = selected === 0 ? 'Priming · ' + sym + ' / 2' : 'W-Flow · η ' + sym;
      write(root, 'active', formula + ' ≈ ' + fmt(gradients[selected], 3));
      write(root, 'ratio', 'W-Flow scales the Priming gradient by 2η = ' + fmt(2*step) + '.');
    }
    [epsilon,eta].forEach(el => el.addEventListener('input', draw));
    selectors.forEach((b,i) => b.addEventListener('click', () => {index=i; draw();}));
    objectives.forEach((b,i) => b.addEventListener('click', () => {selected=i; draw();}));
    root.querySelector('.fr-reset').addEventListener('click', () => {
      index = selected = 0;
      epsilon.value = epsilon.defaultValue;
      eta.value = eta.defaultValue;
      draw();
    });
    draw();
  }
  function start() {
    const d = document.getElementById('lab-drift');
    const t = document.getElementById('lab-transport');
    if (d) drift(d);
    if (t) transport(t);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, {once:true});
  else start();
})();

(()=>{
'use strict';
const A='var(--accent)',B='var(--blue)',O='var(--warm)',L='var(--line)',M='var(--muted)',I='var(--ink)';
const sq=x=>x*x, fix=(x,n=2)=>(Math.abs(x)<.5*10**-n?0:x).toFixed(n).replace('-','−');
function phi(x){
 const a=1/(1+.2316419*Math.abs(x));
 const v=.3989422804014327*Math.exp(-x*x*.5)*a*(.319381530+a*(-.356563782+a*(1.781477937+a*(-1.821255978+a*1.330274429))));
 return x===0?.5:x<0?v:1-v;
}
const q=t=>sq(1-t)+sq(t/2);
function quant(p,t=0){
 let low=-7,high=7,s=Math.sqrt(q(t));
 for(let j=0;j<38;j++){
  let m=(low+high)/2,F=(phi((m-2*t)/s)+phi((m+2*t)/s))/2;
  if(F<p)low=m;else high=m;
 }
 return (low+high)/2;
}
const v=(x,t)=>((1.25*t-1)*x+2*(1-t)*Math.tanh(2*t*x/q(t)))/q(t);
const range=n=>Array.from({length:n},(_,i)=>i);
const line=(a,b,c,d,k=L,w=1,dash='')=>'<line x1="'+a+'" y1="'+b+'" x2="'+c+'" y2="'+d+'" stroke="'+k+'" stroke-width="'+w+'" stroke-dasharray="'+dash+'"/>';
const dot=(x,y,c,r=3)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>';
const text=(x,y,s,c=M,pos='middle',size=12)=>'<text x="'+x+'" y="'+y+'" text-anchor="'+pos+'" fill="'+c+'" font-size="'+size+'">'+s+'</text>';
const path=(xy,c,w,opacity=1,dash='')=>'<polyline points="'+xy.map(([x,y])=>x.toFixed(2)+','+y.toFixed(2)).join(' ')+'" fill="none" stroke="'+c+'" stroke-width="'+w+'" opacity="'+opacity+'" stroke-linejoin="round" stroke-linecap="round" stroke-dasharray="'+dash+'"/>';
function arrow(a,b,c,d,k){
 const theta=Math.atan2(d-b,c-a),len=Math.hypot(c-a,d-b),s=Math.min(8,len*.46);
 if(len<2)return dot(a,b,k,3);
 const tip=t=>[c-s*Math.cos(t),d-s*Math.sin(t)];
 return line(a,b,c,d,k,2.4)+path([tip(theta-.54),[c,d],tip(theta+.54)],k,2.4)+dot(a,b,k,2.4);
}
function fieldLab(W,x,t){
 const H=285,l=14,r=W-14,scale=(r-l)/7.4,X=u=>W/2+scale*u;
 const s=q(t),p=.5*(1+Math.tanh(2*t*x/s));
 const u=sign=>((1.25*t-1)*x+2*(1-t)*sign)/s;
 const vs=[u(-1),u(1),v(x,t)],scores=['Left · '+fix(100*(1-p),1)+'%','Right · '+fix(100*p,1)+'%','Average'];
 let o='';
 for(const sign of [-1,1]){
  const pts=range(181).map(i=>{let a=i/25-3.6;return[X(a),88-67*Math.exp(-sq(a-sign*2*t)/(2*s))]});
  o+=path(pts,sign===1?O:B,2,.94,sign===1?'':'5 3');
 }
 o+=line(l,88,r,88)+line(X(x),8,X(x),H-6,M,1,'3 4');
 for(const a of [-3,-2,-1,0,1,2,3])o+=text(X(a),104,a);
 const unit=Math.min(...vs.map(h=>(h<0?X(x)-l:r-X(x))/Math.max(Math.abs(h),.01)),W/8);
 vs.forEach((val,i)=>{
   const k=[B,O,A][i],y=128+i*54;
   o+=text(l,y,scores[i],k,'start')+text(r,y,'v = '+fix(val),I,'end');
   o+=line(l,y+17,r,y+17)+arrow(X(x),y+17,X(x)+unit*val,y+17,k);
 });
 return [H,o,'Posterior mean velocity  '+fix(vs[2],3)];
}
function render(id,W,n,{x,t,r,w}){
 const compact=W<510;
 if(id==='field')return fieldLab(W,x,t);
 if(id==='weight'){
  let o='',vals=[1,sq(t/(1-t)),1/sq(1-t)],a=compact?62:96,b=W-78;
  vals.forEach((val,j)=>{
   const y=22+39*j;
   o+=text(0,y+4,['Image','Noise','Velocity'][j],I,'start')+line(a,y,b,y,L,10)+line(a,y,a+(b-a)*val/vals[2],y,[B,O,A][j],10)+text(W-1,y+4,fix(val),I,'end');
  });
  return [122,o,'Velocity loss = '+fix(vals[2])+' × clean-image loss'];
 }
 if(id==='guidance'){
   const H=217,xx=x=>29+(W-72)*x/4,yy=y=>186-y*36;
   const o=line(xx(0),186,W-5,186)+line(xx(0),10,xx(0),200)+line(xx(1),yy(.4),xx(4),yy(4),M,1.5,'3 3')+
    arrow(xx(0),yy(0),xx(1),yy(.4),B)+text(xx(1),yy(.4)+27,'Null',B)+
    arrow(xx(0),yy(0),xx(2),yy(1.6),O)+text(xx(2)+9,yy(1.6)+18,'Class',O)+
    arrow(xx(0),yy(0),xx(1+w),yy(.4+1.2*w),A)+text(xx(1+w),yy(.4+1.2*w)-14,'Guided',A);
   return [H,o,'(1, 0.4) + '+fix(w)+' × (1, 1.2) = ('+fix(1+w)+', '+fix(.4+1.2*w)+')'];
 }
 if(id==='chord'){
  let a=34,b=W-18,X=t=>a+(b-a)*t,Y=x=>234-x*85,y=quant(phi(1),r);
  let o='';
  for(let i=0;i<=2;i++)o+=line(a,Y(i),b,Y(i))+text(a-10,Y(i)+4,i,M,'end');
  for(let t of [0,.25,.5,.75,1])o+=text(X(t),254,t);
  o+=line(a,17,a,234)+line(a,Y(1),b,Y(0),B,2,'4 4')+text(a,14,'Position',I,'start');
  o+=path(range(151).map(i=>[X(i/150),Y(quant(phi(1),i/150))]),A,2.5);
  o+=line(X(r),Y(y),X(r),234,M,1,'2 4')+line(a,Y(1),X(r),Y(y),O,2.3)+dot(a,Y(1),A,4)+dot(X(r),Y(y),O,4.5);
  o+=text(W/2,275,'Generation time',M);
  return [282,o,'Initial velocity  −1.000   ·   Average velocity  '+fix((y-1)/r,3)+'   ·   Arrival  '+fix(y,3)];
 }
 const cover=id==='cover',H=compact?254:302;
 const a=compact?43:Math.min(116,W*.16),b=W-a,Y=x=>H*.49-x*(H-59)/7.2,X=t=>a+(b-a)*t;
 let o='';
 for(const i of [-2,0,2])o+=line(a,Y(i),b,Y(i))+text(0,Y(i)+4,i,M,'start');
 for(const m of [-1,1]){
   const origin=m<0?a:b,amp=m<0?a-18:a-6,c=m<0?B:O;
   const coords=range(181).map(i=>{
    const u=i/25-3.6,d=m<0?Math.exp(-sq(u)/2):Math.exp(-2*sq(u-2))+Math.exp(-2*sq(u+2));
    return[origin+m*amp*d,Y(u)];
   });
   o+='<polygon points="'+[[origin,Y(-3.6)],...coords,[origin,Y(3.6)]].map(d=>d.join(',')).join(' ')+'" fill="'+c+'" opacity=".12"/>';
   o+=path(coords,c,1.8)+line(origin,Y(-3.6),origin,Y(3.6));
 }
 o+=text(a,15,'Noise',B)+text(b,15,'Target',O);
 let highlight;
 const count=cover?36:9;
 for(let i=0;i<count+(cover?1:0);i++){
   const focus=i===count,p=focus?phi(1):(i+.5)/count,z=focus?1:quant(p),end=quant(p,1);
   let points=[[a,Y(z)]],u=z;
   if(cover){
     if(n===0){u=end;points.push([b,Y(u)])}
     for(let j=0;j<n;j++){u+=v(u,j/n)/n;points.push([X((j+1)/n),Y(u)])}
   }else if(n===0){
     for(let j=0;j<count;j++)o+=path([[a,Y(z)],[b,Y(quant((j+.5)/count,1))]],M,1,.28);
     o+=dot(a,Y(z),B,2.6)+dot(b,Y(end),O,2.6);continue;
   }else if(n===1)points=range(121).map(j=>[X(j/120),Y(quant(p,j/120))]);
   else points.push([b,Y(end)]);
   if(focus){
     highlight=u;
     o+=path(range(121).map(j=>[X(j/120),Y(quant(p,j/120))]),A,1.8,.77,'3 5');
   }
   o+=path(points,focus?A:cover?B:i<4?B:i===4?M:A,focus?3:cover?1.1:1.6,focus?1:cover?.32:.79);
   o+=dot(a,Y(z),focus?A:B,focus?4:2)+dot(b,points.at(-1)[1],focus?A:O,focus?4:2);
   if(focus&&n>1)for(const pt of points.slice(1,-1))o+=dot(...pt,A,n>5?2.1:3.4);
 }
 o+=text(a,H-5,'t = 0')+text(b,H-5,'t = 1');
 if(!compact)o+=text(W/2,H-5,cover&&!n?'Endpoint pairs':!cover&&n===2?'Rank pairs':'Generation time →');
 return [H,o,cover?'Input  1.000   →   Output  '+fix(highlight,3)+'    ·    Rank match  2.238':
 ['81 equally weighted pairs','9 trajectories, each preserving rank','9 straight segments, each preserving rank'][n]];
}
for(const fig of document.querySelectorAll('.gm-explore')){
 const view=fig.querySelector('.gm-view'),result=fig.querySelector('.gm-value'),id=fig.id.slice(4);
 let lastWidth=0;
 function paint(){
  const W=Math.max(208,Math.floor(view.getBoundingClientRect().width));lastWidth=W;
  const args={};
  for(const inp of fig.querySelectorAll('input')){
   args[inp.dataset.var]=inp.value/100;
   inp.parentNode.querySelector('output').textContent=fix(inp.value/100);
  }
  const n=Number(fig.querySelector('[aria-pressed=true]')?.dataset.choice||0);
  const [H,svg,label]=render(id,W,n,args);
  view.innerHTML='<svg viewBox="0 0 '+W+' '+H+'" aria-label="'+fig.querySelector('strong').textContent+'. '+label+'" role="img">'+svg+'</svg>';
  result.textContent=label;
 }
 fig.addEventListener('input',paint);
 fig.querySelectorAll('button').forEach(btn=>btn.addEventListener('click',()=>{
   fig.querySelectorAll('button').forEach(el=>el.setAttribute('aria-pressed',String(el===btn)));paint();
 }));
 paint();
 new ResizeObserver(()=>{if(Math.floor(view.getBoundingClientRect().width)!==lastWidth)paint()}).observe(view);
}
})();

(()=>{
 const doc=document.documentElement,theme=document.getElementById('theme');
 const set=dark=>{
  doc.dataset.theme=dark?'dark':'light';
  theme.textContent=dark?'☼':'☾';
  theme.setAttribute('aria-label','Switch to '+(dark?'light':'dark')+' theme');
 };
 set(doc.dataset.theme==='dark');
 theme.addEventListener('click',()=>{
  set(doc.dataset.theme!=='dark');
  try{localStorage.setItem('quiet-theme',doc.dataset.theme);localStorage.setItem('liang-theme',doc.dataset.theme)}catch(e){}
 });
 const progress=document.getElementById('reading'),nav=document.querySelector('.preview-toc'), links=[...nav.querySelectorAll('a')];
 const sections=links.map(a=>document.querySelector(a.hash));let last=-2,pending=false;
 function update(){
  pending=false;
  const total=Math.max(doc.scrollHeight-innerHeight,1);
  progress.style.transform='scaleX('+Math.min(1,scrollY/total)+')';
  let i=sections.findLastIndex(s=>s.getBoundingClientRect().top<=Math.min(170,innerHeight/4));
  if(scrollY>=total-2)i=sections.length-1;
  if(i===last)return;
  if(links[last])links[last].removeAttribute('aria-current');
  last=i;
  if(i<0)return;
  const a=links[i];a.setAttribute('aria-current','location');
  if(innerWidth>1390 && (a.offsetTop<nav.scrollTop||a.offsetTop+a.offsetHeight>nav.scrollTop+nav.clientHeight))nav.scrollTop=a.offsetTop-nav.clientHeight/3;
 }
 function schedule(){if(!pending){pending=true;requestAnimationFrame(update)}}
 addEventListener('scroll',schedule,{passive:true});addEventListener('resize',schedule);addEventListener('load',schedule);schedule();

 function layoutMath(){
   const equations=[...document.querySelectorAll('.equation')];
   equations.forEach(e=>e.classList.remove('long-math'));
   const wide=equations.filter(e=>e.scrollWidth>e.clientWidth+2);
   wide.forEach(e=>e.classList.add('long-math'));
   equations.forEach(e=>{
    const scroll=wide.includes(e);e.tabIndex=scroll?0:-1;
    e.setAttribute('aria-label',scroll?'Equation, scroll horizontally':'Displayed equation');
   });
 }
 document.fonts.ready.then(layoutMath);
 let waiter;
 window.addEventListener('resize',()=>{clearTimeout(waiter);waiter=setTimeout(layoutMath,110)});
 const dialog=document.getElementById('zoom'),pic=dialog.querySelector('img');
 for(const f of document.querySelectorAll('.gm-plate')){
   const show=e=>{
     e.preventDefault();const src=f.querySelector('img');
     pic.src=src.src;pic.alt=src.alt;
     pic.style.width=Math.max(610,Math.min(src.naturalWidth*1.65,1420))+'px';
     dialog.showModal();pic.parentElement.scrollTo(0,0);
   };
   f.querySelector('.enlarge').addEventListener('click',show);
   f.querySelector('a.paper-image').addEventListener('click',show);
 }
 dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
})();
