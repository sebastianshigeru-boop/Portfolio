// Shared page behaviour for the Resume and Automation Tools pages:
// numbered step tabs with Back / Next footers, pickers that switch a
// carousel's set of slides, and the contact menu.
(function () {
  // ------------------------------------------------------------ steps --
  function initSteps(nav) {
    const steps = [...nav.querySelectorAll('.step')];
    const panels = steps.map((s) => document.getElementById('panel-' + s.dataset.panel));
    const bar = document.querySelector(nav.dataset.progress || '.progress span');
    const seen = new Set();
    nav.style.setProperty('--n', steps.length);

    // footer with Back / where-am-I / Next on every panel
    panels.forEach((panel, i) => {
      const foot = document.createElement('div');
      foot.className = 'panel-foot';
      const prev = steps[i - 1], next = steps[i + 1];
      const label = (s) => s.querySelector('b').textContent;
      foot.innerHTML =
        (prev ? `<button class="btn3d white" data-go="${i - 1}" data-say="Back to ${label(prev)}"><span class="arr">←</span>Back: ${label(prev)}</button>` : '<span class="spacer"></span>') +
        `<div class="where">Step ${i + 1} of ${steps.length}<i>${steps.map(() => '<span></span>').join('')}</i></div>` +
        (next ? `<button class="btn3d" data-go="${i + 1}" data-buddy="thumb" data-say="Next up: ${label(next)}!">Next: ${label(next)}<span class="arr">→</span></button>`
              : `<button class="btn3d blue" data-go="0" data-buddy="cheer" data-say="You saw everything. Thanks!">Back to start<span class="arr">↺</span></button>`);
      panel.appendChild(foot);
    });

    function show(i, scroll) {
      seen.add(i);
      steps.forEach((s, j) => {
        s.classList.toggle('active', j === i);
        s.setAttribute('aria-selected', j === i ? 'true' : 'false');
        s.classList.toggle('done', seen.has(j) && j !== i);
        s.classList.toggle('next-up', j === i + 1);
      });
      panels.forEach((p, j) => p.classList.toggle('active', j === i));
      document.querySelectorAll('.panel-foot .where i').forEach((dots) => {
        [...dots.children].forEach((d, j) => { d.className = j === i ? 'on' : seen.has(j) ? 'seen' : ''; });
      });
      if (bar) bar.style.width = ((seen.size) / steps.length) * 100 + '%';
      if (scroll) {
        const top = nav.getBoundingClientRect().top;
        if (top < 0 || top > innerHeight * 0.5) nav.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      document.dispatchEvent(new CustomEvent('stepchange', { detail: { index: i, id: steps[i].dataset.panel } }));
    }

    steps.forEach((s, i) => {
      s.setAttribute('role', 'tab');
      s.addEventListener('click', () => show(i, false));
    });
    document.addEventListener('click', (e) => {
      const b = e.target.closest('[data-go]');
      if (b && nav.parentNode.contains(b)) show(+b.dataset.go, true);
    });
    const start = Math.max(0, steps.findIndex((s) => s.dataset.panel === location.hash.slice(1)));
    show(start, false);
    return { show, steps };
  }

  // --------------------------------------------- picker + carousel --
  function initCarousel(car, picker) {
    const title = car.querySelector('.car-title');
    const count = car.querySelector('.car-count');
    const dots = car.querySelector('.car-dots');
    let set = car.querySelector('.car-set.active') || car.querySelector('.car-set');
    let idx = 0;

    function show(i, dir) {
      const slides = set.querySelectorAll('.slide');
      idx = (i + slides.length) % slides.length;
      slides.forEach((el, j) => {
        el.classList.toggle('active', j === idx);
        el.classList.toggle('back', dir < 0);
      });
      count.innerHTML = `Example <b>${idx + 1}</b> of ${slides.length}`;
      dots.innerHTML = [...slides].map((el, j) =>
        `<button class="${j === idx ? 'on' : ''}" aria-label="Example ${j + 1}" data-dot="${j}" data-say="${(el.querySelector('h4,h5') || {}).textContent || 'This one'}"></button>`).join('');
    }
    function pick(btn) {
      if (!btn) return;
      picker.querySelectorAll('.pick').forEach((p) => {
        p.classList.toggle('active', p === btn);
        p.setAttribute('aria-pressed', p === btn ? 'true' : 'false');
      });
      car.querySelectorAll('.car-set').forEach((s) => s.classList.remove('active'));
      set = document.getElementById('set-' + btn.dataset.set);
      set.classList.add('active');
      title.textContent = set.dataset.title;
      show(0, 1);
    }

    car.querySelectorAll('.car-arrow.next').forEach((b) => b.addEventListener('click', () => show(idx + 1, 1)));
    car.querySelectorAll('.car-arrow.prev').forEach((b) => b.addEventListener('click', () => show(idx - 1, -1)));
    dots.addEventListener('click', (e) => { const d = e.target.closest('[data-dot]'); if (d) show(+d.dataset.dot, +d.dataset.dot >= idx ? 1 : -1); });
    if (picker) picker.querySelectorAll('.pick').forEach((p) => p.addEventListener('click', () => {
      pick(p);
      // on small screens bring the examples into view
      const r = car.getBoundingClientRect();
      if (r.top > innerHeight * 0.75) car.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }));

    // keyboard arrows while the carousel is in view, and swipe on touch
    document.addEventListener('keydown', (e) => {
      if (!car.offsetParent || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
      const r = car.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) return;
      if (e.key === 'ArrowRight') { show(idx + 1, 1); window.buddy && window.buddy.pointAt(car.querySelector('.car-arrow.next'), 'Next example!'); }
      if (e.key === 'ArrowLeft') { show(idx - 1, -1); window.buddy && window.buddy.pointAt(car.querySelector('.car-arrow.prev'), 'Going back!'); }
    });
    let sx = null;
    car.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; }, { passive: true });
    car.addEventListener('touchend', (e) => {
      if (sx === null) return;
      const dx = e.changedTouches[0].clientX - sx; sx = null;
      if (Math.abs(dx) > 50) show(idx + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
    });

    if (picker) pick(picker.querySelector('.pick.active') || picker.querySelector('.pick'));
    else show(0, 1);
    return { show, pick, get index() { return idx; } };
  }

  // ---------------------------------------------------- contact menu --
  function initContactMenu() {
    const m = document.querySelector('.contact-menu'); if (!m) return;
    const slug = location.pathname.split('/').pop().replace(/\.html$/, '').replace(/^index$/, '');
    const page = (/^https?:$/.test(location.protocol) ? location.origin : 'https://sebastianhiga.com') + '/' + slug;
    const msg = 'Hello, I come from ' + page + '. My name is ';
    const mailMsg = 'Hello, I come from ' + page + '.\nMy name is ';
    m.querySelectorAll('[data-contact]').forEach((a) => {
      const t = a.dataset.contact;
      if (t === 'sms') a.href = 'sms:+12369784744?&body=' + encodeURIComponent(msg);
      if (t === 'mail') a.href = 'mailto:sebastian.shigeru@gmail.com?subject=Hello&body=' + encodeURIComponent(mailMsg);
    });
    document.addEventListener('click', (e) => { if (m.open && !m.contains(e.target)) m.open = false; });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') m.open = false; });
  }

  window.PageUI = { initSteps, initCarousel, initContactMenu };
})();
