const $ = id => document.getElementById(id);
const root = document.documentElement;
function theme(dark) {
  root.dataset.theme = dark ? "dark" : "light";
  $("theme").textContent = dark ? "☾" : "☼";
  $("theme").setAttribute("aria-label", "Switch to " + (dark ? "light" : "dark") + " theme");
}
theme(root.dataset.theme === "dark");
$("theme").onclick = () => {
  theme(root.dataset.theme !== "dark");
  try {localStorage.setItem("quiet-theme", root.dataset.theme); localStorage.setItem("liang-theme", root.dataset.theme)} catch {}
};

function mix() {
  const pre = $("pre-share").valueAsNumber, mid = $("mid-share").valueAsNumber;
  $("pre-pct").textContent = pre + "%";
  $("mid-pct").textContent = mid + "%";
  const a = 8 * pre, b = 2 * mid, math = a + b, web = 1000 - math;
  const passes = (tokens, pool) => (tokens / pool).toFixed(2) + "×";
  $("mix-count").textContent = a+"M + "+b+"M = "+math+"M math tokens";
  const scale = Math.max(80, math);
  for (const [id, value] of Object.entries({a, b, c:64, d:16})) {
    $(id).style.width = (100 * value / scale) + "%";
  }
  $("mix-status").textContent = "Math " + math + "M (" + passes(math,20) +
    ")  ·  Web " + web + "M (" + passes(web,1000) + ")";
}
for (const id of ["pre-share","mid-share"]) $(id).oninput = mix;
$("mix-reset").onclick = () => {
  for (const id of ["pre-share","mid-share"]) $(id).value = $(id).defaultValue;
  mix();
};
mix();

for (const button of document.querySelectorAll('.pt-source button')) {
  button.onclick = async () => {
    const code = button.closest('.pt-source').querySelector('code');
    try {
      await navigator.clipboard.writeText(code.textContent);
      button.textContent = "Copied";
    } catch {
      const sel = window.getSelection();
      sel.selectAllChildren(code);
      button.textContent = document.execCommand('copy') ? "Copied" : "Selected";
    }
    setTimeout(()=>{button.textContent = "Copy code"}, 1800);
  };
}

const links = [...document.querySelectorAll(".preview-toc a")];
const contents = document.querySelector(".preview-toc");
const menu = contents.querySelector(".toc-toggle");
contents.classList.add('enhanced');
function openMenu(open) {
  menu.setAttribute('aria-expanded',String(open));
  menu.lastElementChild.textContent = open ? 'Close ↑' : links.length+' sections ↓';
}
menu.onclick=()=>openMenu(menu.getAttribute('aria-expanded')!=='true');
openMenu(false);
links.forEach(link=>link.addEventListener('click',()=>openMenu(false)));
const headings = links.map(link => $(link.hash.slice(1)));
let current;
function highlight() {
  const index = headings.filter(el => el.getBoundingClientRect().top < 100).length - 1;
  const link = links[index];
  if (link === current) return;
  if (current) current.removeAttribute("aria-current");
  if (link) {
    link.setAttribute("aria-current","location");
    if (getComputedStyle(contents).position === 'fixed') {
      const gap = link.getBoundingClientRect().top - contents.getBoundingClientRect().top;
      if (gap < 0 || gap + link.offsetHeight > contents.clientHeight) contents.scrollTop += gap - 12;
    }
  }
  current = link;
}
window.addEventListener("scroll",highlight,{passive:true});
highlight();

;(() => {
  const cover = document.querySelector('#nano-flow');
  const buttons = [...cover.querySelectorAll('button[data-stream]')];
  function select(i) {
    const chosen=buttons[+i];
    cover.querySelectorAll('[data-stream]').forEach(el=>{
      const on = +el.dataset.stream === +i;
      el.toggleAttribute('data-active', on);
      if (el.tagName==='BUTTON') el.setAttribute('aria-pressed',String(on));
    });
    const result=cover.querySelector('.pt-result');
    result.style.borderColor = 'var(--pt-s'+i+')';
    if(result.innerHTML !== chosen.dataset.summary) result.innerHTML = chosen.dataset.summary;
  }
  cover.querySelectorAll('[data-stream]').forEach(el=>{
    el.addEventListener('click',()=>select(el.dataset.stream));
  });
  buttons.forEach((b,i)=>b.addEventListener('keydown',e=>{
    if (e.key==='ArrowDown'||e.key==='ArrowUp') {
      e.preventDefault();
      const j=(i+(e.key==='ArrowDown'?1:5))%6;
      buttons[j].focus();select(j);
    }
  }));
  select(2);
  const families=[...document.querySelectorAll('#dolmino details')];
  const expand=document.querySelector('#dm-all');
  function sync() {
    expand.textContent=families.every(el=>el.open) ? 'Collapse all' : 'Expand all';
  }
  expand.hidden=false;
  expand.onclick=()=>{
    const open=families.some(el=>!el.open);
    families.forEach(el=>el.open=open);
    sync();
  };
  families.forEach(el=>el.addEventListener('toggle',sync));
  const loss=document.querySelector('#loss-lab'), share=loss.querySelector('#loss-share'),
    math=loss.querySelector('#loss-math');
  function refresh() {
    const p=share.valueAsNumber/100, m=math.valueAsNumber;
    share.previousElementSibling.textContent=share.value+'%';
    math.previousElementSibling.textContent=m.toFixed(1);
    const rows=loss.querySelectorAll('.pt-lossrows>div');
    [p,0.05].forEach((q,i)=>{
      const r=rows[i+1], bars=r.querySelectorAll('i'), left=(1-q)*2, right=q*m;
      bars[0].style.width=100*left/6+'%';
      bars[1].style.width=100*right/6+'%';
      r.lastElementChild.textContent=(left+right).toFixed(2);
    });
    loss.querySelector('#loss-expression').textContent=
      (1-p).toFixed(2)+' × 2.0 + '+p.toFixed(2)+' × '+m.toFixed(1)+' = '+(2*(1-p)+m*p).toFixed(2);
  }
  for(const el of [share, math]) el.addEventListener('input',refresh);
  loss.querySelector('#loss-reset').onclick=()=>{share.value=20;math.value=4;refresh()};
  refresh();
})();

;(() => {
  const root = document.getElementById('overlap-lab');
  if (!root || root.hasAttribute('data-ready')) return;
  const find = selector => root.querySelector(selector);
  const original = find('#ol-original'), candidate = find('#ol-candidate');
  const words = original.textContent.trim().split(' ');
  const cases = [...root.querySelectorAll('.ol-cases button')];
  const explanations = [
    'All six windows match. One paragraph is enough to flag the entire document.',
    'Only the first three windows contain word 3. Exactly half still match, enough to flag the document.',
    'Word 8 lies in every window. The question still asks for the same line, but no window matches.'
  ];
  const width = 13;
  const starts = words.slice(width - 1).map((_, i) => i);
  const phrase = (text, i) => text.slice(i, i + width).join(' ');
  const protectedPhrases = new Set(starts.map(i => phrase(words, i)));
  let selected = 3;
  let example = 1;
  const buttons = starts.map(i => {
    const button = document.createElement('button');
    button.type = 'button';
    button.append(String(i + 1), document.createElement('i'));
    button.addEventListener('click', () => inspect(i));
    button.addEventListener('keydown', event => {
      const next = {ArrowLeft:i-1, ArrowRight:i+1, Home:0, End:starts.length-1}[event.key];
      if (!Number.isInteger(next) || !buttons[next]) return;
      event.preventDefault();
      buttons[next].focus();
      inspect(next);
    });
    find('.ol-windows').append(button);
    return button;
  });
  function highlight(node, text, changed) {
    const mark = document.createElement('mark');
    node.replaceChildren();
    text.forEach((word, i) => {
      const inside = i >= selected && i < selected + width;
      if (i) (inside && i !== selected ? mark : node).append(' ');
      if (i === selected) node.append(mark);
      const target = inside ? mark : node;
      if (i === changed) {
        const diff = document.createElement('b');
        diff.textContent = word;
        target.append(diff);
      } else target.append(word);
    });
  }
  function inspect(index) {
    selected = index;
    const {word, edit} = cases[example].dataset;
    const changed = word ? Number(word) - 1 : -1;
    const text = words.map((w,i) => i === changed ? edit : w);
    highlight(original, words, changed);
    highlight(candidate, text, changed);
    const hits = starts.map(i => protectedPhrases.has(phrase(text,i)));
    const count = hits.filter(Boolean).length;
    const describe = i => 'Words ' + (i+1) + '–' + (i+width) + (hits[i] ? ' match.' : ' differ.');
    buttons.forEach((button,i) => {
      button.toggleAttribute('data-match', hits[i]);
      button.setAttribute('aria-pressed', String(i === selected));
      button.setAttribute('aria-label', 'Window ' + (i+1) + '. ' + describe(i));
      button.lastElementChild.textContent = hits[i] ? '✓' : '×';
    });
    find('#ol-where').textContent = describe(selected);
    const result = count * 2 >= starts.length ? 'Flagged' : 'Below threshold';
    find('#ol-count').textContent = count + ' of ' + starts.length + ' match · ' + result;
    find('#ol-reason').textContent = explanations[example];
  }
  cases.forEach((button,i) => button.addEventListener('click', () => {
    example = i;
    cases.forEach((b,j) => b.setAttribute('aria-pressed', String(i === j)));
    inspect(selected);
  }));
  inspect(selected);
  root.dataset.ready = 'true';
})();

;(() => {
  const root = document.getElementById('packing-lab');
  if (!root) return;
  const get = id => root.querySelector('#' + id);
  const buttons = Array.from(root.querySelectorAll('button[data-pos]'));
  const strip = Array.from(root.querySelectorAll('.pk-token'));
  const tokens = strip.map(node => node.lastChild.textContent);
  const rows = Array.from(get('pack-rows').rows);
  const isolate = get('isolate'), mask = get('mask');
  function draw(position) {
    let count = 0;
    const first = i => isolate.checked && i >= 3 ? 3 : 0;
    rows.forEach((row, i) => {
      const visible = [];
      for (let j = 0; j < rows.length; j++) {
        const state = j > i ? 'future' : j < first(i) ? 'blocked' : 'visible';
        const cell = row.cells[j + 1];
        cell.dataset.state = state;
        cell.setAttribute('aria-label', state);
        if (state === 'visible') visible.push(j);
      }
      row.dataset.visible = visible.join(', ');
      row.classList.toggle('pk-selected', i === position);
      const score = !(i === 2 && mask.checked);
      const result = row.lastElementChild;
      result.classList.toggle('pk-skip', !score);
      result.textContent = score ? 'Yes' : 'No';
      count += Number(score);
    });
    strip.forEach((token,i) => {
      token.toggleAttribute('data-visible', i >= first(position) && i <= position);
      token.toggleAttribute('data-next', i === position + 1);
      if (i < buttons.length) token.setAttribute('aria-pressed', String(i === position));
    });
    get('pack-status').textContent = count + ' of 5 targets contribute to the loss.';
    get('pk-position').textContent = 'Position ' + position + ' · Document ' + (position < 3 ? 'A' : 'B');
    get('pk-input').textContent = tokens[position];
    get('pk-target').textContent = tokens[position+1];
    get('pk-context').textContent = tokens.slice(first(position), position + 1).join(' ');
    const skip = position === 2 && mask.checked;
    get('pk-verdict').classList.toggle('pk-skip', skip);
    get('pk-verdict').textContent = skip ? 'Excluded from loss' : 'Included in loss';
    const explanations = [
      'Snow can see itself. The word it predicts is still hidden.',
      'The end marker is the last token of A. Predicting it stays within the document.',
      skip ? 'The target starts B. Skipping this prediction leaves the visible context unchanged.'
           : 'The target starts B. This row scores the first word of B using the end of A.',
      isolate.checked ? 'The first word of B can see itself. Attention stops at the document boundary.'
                      : 'Birds can use all of A, including its end marker, when predicting fly.',
      isolate.checked ? 'Both words of B are visible when predicting its end marker.'
                      : 'All five input tokens are visible when predicting the final end marker.'
    ];
    get('pk-explain').textContent = explanations[position];
  }
  buttons.forEach((button,i) => {
    button.disabled = false;
    button.addEventListener('click', () => draw(i));
    button.addEventListener('keydown', e => {
      const move = {ArrowLeft:i-1,ArrowRight:i+1,Home:0,End:buttons.length-1};
      if (!(e.key in move) || e.altKey || e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      const next = Math.max(0, Math.min(buttons.length-1, move[e.key]));
      buttons[next].focus();
      draw(next);
    });
  });
  rows.forEach((row,i) => row.addEventListener('click', () => draw(i)));
  isolate.disabled = mask.disabled = false;
  isolate.addEventListener('change', () => draw(3));
  mask.addEventListener('change', () => draw(2));
  root.dataset.ready = 'true';
  draw(3);
})();

;(() => {
  const lab=document.querySelector('#scaling-lab');
  const get=id=>lab.querySelector('#iso-'+id);
  const sweeps=JSON.parse(get('active').dataset.sweeps);
  const buttons=[...lab.querySelectorAll('[data-budget]')];
  const plot=get('plot'), pick=get('pick'), zoom=get('zoom');
  const values=lab.querySelectorAll('.iso-values>div');
  const tokens=t=>Number((t/(t>=1e12 ? 1e12 : 1e9)).toPrecision(3))+(t>=1e12?'T':'B');
  const loss=n=>n.toFixed(4);
  const ns='http://www.w3.org/2000/svg';
  let index=7;
  function mark(parent,kind,cls,attrs) {
    const obj=document.createElementNS(ns,kind);
    obj.setAttribute('class',cls);
    for (const [k,v] of Object.entries(attrs)) obj.setAttribute(k,v);
    parent.append(obj);
    return obj;
  }
  function label(cls,text,attrs) {
    const el=document.createElement('span');
    el.className=cls;el.textContent=text;
    Object.assign(el.style,attrs);plot.append(el);
  }
  function draw() {
    const s=sweeps[index], selected=pick.valueAsNumber-1, row=s.rows[selected];
    const focus=zoom.checked;
    const pts=[...s.rows,s.fit];
    let lo=9, hi=12.12, bottom=.68, top=.95;
    let yticks=[.70,.75,.80,.85,.90,.95], xticks=[1e9,1e10,1e11,1e12];
    if(focus) {
      const x=pts.map(p=>Math.log10(p[0])), y=pts.map(p=>p[1]);
      const min=Math.min(...x), max=Math.max(...x), pad=(max-min)*.06;
      lo=min-pad;hi=max+pad;
      xticks=[10**min,10**((min+max)/2),10**max];
      const a=Math.min(...y), b=Math.max(...y), span=b-a;
      bottom=a-span*.13;top=b+span*.1;
      yticks=Array.from({length:5},(_,i)=>a+span*i/4);
    }
    const X=t=>100*(Math.log10(t)-lo)/(hi-lo)+'%';
    const Y=l=>100*(top-l)/(top-bottom)+'%';
    plot.replaceChildren();
    const svg=mark(plot,'svg','iso-svg',{'aria-hidden':'true'});
    const line=(parent,cls,x1,y1,x2,y2)=>mark(parent,'line',cls,{x1,y1,x2,y2});
    yticks.forEach(y=>{
      line(svg,'iso-grid','0%',Y(y),'100%',Y(y));
      label('iso-y-tick',y.toFixed(focus ? 4:2),{top:Y(y)});
    });
    xticks.forEach(t=>{
      line(svg,'iso-grid',X(t),'0%',X(t),'100%');
      label('iso-x-tick',tokens(t),{left:X(t)});
    });
    function series(group,active) {
      const g=mark(svg,'g',active?'iso-series':'iso-inactive',{});
      group.rows.forEach(([t,l],j)=>{
        if(!j)return;
        const prev=group.rows[j-1];
        line(g,'iso-path',X(prev[0]),Y(prev[1]),X(t),Y(l));
      });
      group.rows.forEach(([t,l],j)=>{
        const best=active && j===group.best;
        const dot=mark(g,'circle',best?'iso-run iso-min':'iso-run',{cx:X(t),cy:Y(l),r:best?5:active?3.6:2.7});
        if(active) {
          dot.addEventListener('click',()=>{pick.value=j+1;draw()});
          mark(dot,'title','',{}).textContent=tokens(t)+' tokens · '+loss(l)+' loss';
        }
      });
    }
    if(!focus) sweeps.forEach((g,i)=>{if(i!==index)series(g,false)});
    const [x,y]=[X(row[0]),Y(row[1])];
    line(svg,'iso-guide',x,y,x,'100%');
    line(svg,'iso-guide',x,y,'0%',y);
    series(s,true);
    mark(svg,'circle','iso-ring',{cx:x,cy:y,r:8.5});
    label('iso-fit','',{left:X(s.fit[0]),top:Y(s.fit[1])});
    get('rank').textContent='Run '+(selected+1)+' of '+s.rows.length;
    pick.setAttribute('aria-valuetext',tokens(row[0])+' tokens, loss '+loss(row[1]));
    [row,s.rows[s.best],s.fit].forEach(([t,l],i)=>{
      values[i].querySelector('b').textContent=tokens(t);
      values[i].querySelector('small').textContent='Loss '+loss(l);
    });
    plot.setAttribute('aria-label',s.label+' FLOPs. Lowest observed validation loss '+
      loss(s.rows[s.best][1])+' at '+tokens(s.rows[s.best][0])+' tokens. Fitted minimum at '+tokens(s.fit[0])+' tokens.');
  }
  function change(i) {
    index=i;
    buttons.forEach((b,k)=>b.setAttribute('aria-pressed',String(k===i)));
    pick.max=sweeps[i].rows.length;
    pick.value=Math.max(1,sweeps[i].best);
    draw();
  }
  buttons.forEach((b,i)=>{
    b.addEventListener('click',()=>change(i));
    b.addEventListener('keydown',e=>{
      if(e.key!=='ArrowLeft' && e.key!=='ArrowRight')return;
      e.preventDefault();
      const j=Math.max(0,Math.min(buttons.length-1,i+(e.key==='ArrowLeft'?-1:1)));
      buttons[j].focus();change(j);
    });
  });
  pick.addEventListener('input',draw);
  zoom.addEventListener('change',draw);
  get('best').onclick=()=>{pick.value=sweeps[index].best+1;draw()};
  change(index);
  get('active').hidden=false;

  const growth=document.querySelector('#forecast-lab');
  const box=growth.querySelector('#growth-plot');
  const slope=growth.querySelector('#growth-slope');
  const graph=mark(box,'svg','growth-svg',{'aria-hidden':'true'});
  const gx=c=>100*(Math.log10(c)-18.45)/(25.95-18.45)+'%';
  const gy=t=>100*(13.75-Math.log10(t))/(13.75-9.3)+'%';
  function annotation(cls,text,attrs) {
    const el=document.createElement('span');
    el.className=cls;el.textContent=text;Object.assign(el.style,attrs);
    box.append(el);
  }
  [19,21,23,25].forEach((k,i)=>{
    const x=gx(10**k);
    mark(graph,'line','growth-grid',{x1:x,x2:x,y1:0,y2:'100%'});
    annotation('growth-x',['10¹⁹','10²¹','10²³','10²⁵'][i],{left:x});
  });
  [1e10,1e11,1e12,1e13].forEach(t=>{
    const y=gy(t);
    mark(graph,'line','growth-grid',{x1:0,x2:'100%',y1:y,y2:y});
    annotation('growth-y',tokens(t),{top:y});
  });
  sweeps.forEach(s=>annotation('growth-origin','',{left:gx(s.flops),top:gy(s.fit[0])}));
  const origin=sweeps[sweeps.length-1], goal=3.8e25;
  const projection=mark(graph,'line','growth-line',{x1:gx(origin.flops),x2:gx(goal),y1:gy(origin.fit[0])});
  const endpoint=mark(graph,'circle','growth-dot',{cx:gx(goal),r:4.5});
  annotation('growth-report','',{left:gx(goal),top:gy(16.55e12)});
  function project() {
    const exponent=slope.valueAsNumber/100;
    const result=origin.fit[0]*(goal/origin.flops)**exponent;
    const trillions=(result/1e12).toFixed(1)+'T';
    growth.querySelector('output').textContent=exponent.toFixed(2);
    slope.setAttribute('aria-valuetext',exponent.toFixed(2));
    projection.setAttribute('y2',gy(result));
    endpoint.setAttribute('cy',gy(result));
    box.setAttribute('aria-label','Ten fitted minima from Llama 3. At an exponent of '+exponent.toFixed(2)+
      ', extending the last point gives '+trillions+' tokens. Meta projected 16.55T.');
    const resultBox=growth.querySelector('#growth-result');
    resultBox.querySelector('sup').textContent=exponent.toFixed(2);
    resultBox.querySelector('b').textContent=trillions;
  }
  slope.oninput=project;
  growth.querySelector('#growth-reset').onclick=()=>{slope.value=50;project()};
  project();
  growth.querySelector('#growth-active').hidden=false;
})();

;(() => {
  const figure = document.getElementById("marin-branches");
  if (!figure) return;
  const nodes = Array.from(figure.querySelectorAll("button[data-mb]"));
  const detail = figure.querySelector("#mb-detail");
  const display = selected => {
    for (const node of nodes) {
      const current = selected === node;
      node.setAttribute("aria-pressed", String(current));
      detail.querySelector("#mb-" + node.dataset.mb).hidden = !current;
    }
    const arm = selected.closest(".mb-arm");
    detail.style.borderLeftColor = !arm ? "var(--ink)" :
      arm.matches(":first-child") ? "var(--pt-warm,var(--muted))" : "var(--accent)";
  };
  for (const node of nodes) {
    node.disabled = false;
    node.setAttribute("aria-controls", "mb-detail");
    node.addEventListener("click", () => display(node));
  }
  display(nodes[0]);
  figure.querySelector(".mb-hint").hidden = false;
})();
