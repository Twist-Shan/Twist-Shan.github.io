(() => {
  const get = id => document.getElementById(id);
  const root = document.documentElement;
  const theme = get('theme');
  function setTheme(dark) {
    root.dataset.theme = dark ? 'dark' : 'light';
    theme.textContent = dark ? '☾' : '☼';
    theme.setAttribute('aria-label', 'Switch to ' + (dark ? 'light' : 'dark') + ' theme');
  }
  setTheme(root.dataset.theme === 'dark');
  theme.onclick = () => {
    setTheme(root.dataset.theme !== 'dark');
    try {
      localStorage.setItem('quiet-theme', root.dataset.theme);
      localStorage.setItem('liang-theme', root.dataset.theme);
    } catch {}
  };

  const toc = document.querySelector('.preview-toc');
  const menu = toc.querySelector('button');
  const links = [...toc.querySelectorAll('a')];
  const headings = links.map(a => get(a.hash.slice(1)));
  function expand(open) {
    menu.setAttribute('aria-expanded', String(open));
    menu.lastElementChild.textContent = open ? 'Close ↑' : links.length + ' sections ↓';
  }
  expand(false);
  toc.classList.add('enhanced');
  menu.onclick = () => expand(menu.getAttribute('aria-expanded') !== 'true');
  links.forEach(a => a.addEventListener('click', () => expand(false)));
  let current;
  function highlight() {
    const bottom = window.scrollY + window.innerHeight >= root.scrollHeight - 2;
    const index = bottom ? links.length - 1 : Math.max(0, headings.filter(h => h.getBoundingClientRect().top <= 100).length - 1);
    if (current === links[index]) return;
    current?.removeAttribute('aria-current');
    current = links[index];
    current.setAttribute('aria-current', 'location');
    if (getComputedStyle(toc).position === 'fixed') {
      const gap = current.getBoundingClientRect().top - toc.getBoundingClientRect().top;
      if (gap < 0 || gap + current.offsetHeight > toc.clientHeight) toc.scrollTop += gap - 12;
    }
  }
  window.addEventListener('scroll', highlight, {passive:true});
  window.addEventListener('resize', highlight);
  highlight();

  // One 100M-token phase over 20M math and 80M web tokens.
  const slider = get('math-share');
  function drawMix() {
    const m = slider.valueAsNumber, w = 100 - m;
    const q = .2 * (m / 20) ** 2 + .8 * (w / 80) ** 2;
    get('pct').value = m + '%';
    get('math-passes').textContent = (m / 20).toFixed(2) + (m === 20 ? ' pass' : ' passes');
    get('web-passes').textContent = (w / 80).toFixed(2) + (w === 80 ? ' pass' : ' passes');
    get('math-bar').style.width = m + '%';
    get('web-bar').style.width = w + '%';
    get('position').setAttribute('cx', 28 + m * 2.12);
    get('position').setAttribute('cy', 123 - 24 * (q - 1));
    get('penalty').value = 'Σ aᵢ rᵢ² = ' + q.toFixed(2);
    slider.setAttribute('aria-valuetext', m + '% math, ' + w + '% web');
  }
  slider.disabled = get('proportional').disabled = false;
  slider.oninput = drawMix;
  get('proportional').onclick = () => {
    slider.value = 20;
    drawMix();
  };
  drawMix();

  // The table is also the accessible, script-free version of the sweep.
  const chart = get('sweep');
  const buttons = [...chart.querySelectorAll('.picker button')];
  const curves = [...chart.querySelectorAll('.bowl')];
  const table = chart.querySelector('table');
  function showSweep(index) {
    const row = table.tBodies[0].rows[index];
    const best = [...row.querySelectorAll('td[data-tokens]')].reduce((a, b) =>
      Number(a.textContent) < Number(b.textContent) ? a : b);
    buttons.forEach((button, i) => {
      button.setAttribute('aria-pressed', String(i === index));
      curves[i].classList.toggle('chosen', i === index);
    });
    get('observed').textContent = 'd = ' + table.rows[0].cells[best.cellIndex].textContent;
    get('run').textContent = best.textContent + ' · ' + (Number(best.dataset.tokens) / 1e9).toFixed(2) + 'B tokens';
    get('optimum').textContent = 'd ≈ ' + row.cells[5].textContent;
    get('minimum').textContent = 'Fitted loss ' + row.cells[6].textContent;
  }
  buttons.forEach((button,i) => {
    button.disabled = false;
    button.onclick = () => showSweep(i);
  });
  showSweep(buttons.findIndex(b => b.getAttribute('aria-pressed') === 'true'));

  // The image links still lead to the original plots without a dialog or JS.
  const viewer = get('plot-viewer');
  if (!viewer.showModal) return;
  const scroll = viewer.querySelector('.plot-scroll');
  const size = get('plot-size');
  const image = get('plot-image');
  function setFullSize(full) {
    scroll.classList.toggle('full', full);
    size.textContent = full ? 'Fit' : 'Actual size';
    size.setAttribute('aria-pressed', String(full));
    scroll.scrollTo(0, 0);
  }
  size.onclick = () => setFullSize(!scroll.classList.contains('full'));
  get('plot-close').onclick = () => viewer.close();
  viewer.onclick = event => {
    if (event.target === viewer) viewer.close();
  };
  document.querySelectorAll('figure.original').forEach(figure => {
    const link = figure.querySelector('.plot-link');
    const source = link.querySelector('img');
    const button = figure.querySelector('button');
    function openPlot() {
      get('plot-title').textContent = link.dataset.title;
      image.src = source.src;
      image.alt = source.alt;
      viewer.showModal();
      setFullSize(innerWidth < 700 || figure.classList.contains('strip-plot'));
    }
    button.hidden = false;
    button.onclick = openPlot;
    link.onclick = event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      openPlot();
    };
  });
})();
