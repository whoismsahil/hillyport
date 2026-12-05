// visitor's clock in the top bar
{
  const clock = document.querySelector('#clock');
  const tick = () => clock.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  tick();
  setInterval(tick, 1000);
}

// Type roles, as on the rest of the site: headlines in Stint Ultra Condensed, small labels in DM Mono,
// everything else stays in Alegreya. Screens drawn inside the concept mockups keep their own type.
(() => {
  const mockup = e => e.closest('[data-framer-name^="Illustrative"][data-framer-name$="comparison"], [data-framer-name^="Concept "][data-framer-name$="screen"]');
  document.querySelectorAll('#main .framer-text').forEach(e => {
    const words = e.textContent.trim();
    if (!words || e.querySelector('.framer-text:not(span, strong, em, a, br)') || mockup(e) || e.parentElement.closest('.t-head, .t-label')) return;
    const css = getComputedStyle(e);
    // other faces (Route 66's type specimens) are part of the work being shown
    if (!/^"?Alegreya/.test(css.fontFamily)) return;
    const size = parseFloat(e.style.getPropertyValue('--framer-font-size')) || parseFloat(css.fontSize);
    if (size >= 32) e.classList.add('t-head');
    else if (/^[\/<]/.test(words) || (css.textTransform === 'uppercase' && size <= 16)) e.classList.add('t-label');
    else if (size >= 12) e.classList.add('t-body');
  });
})();

// One accent only: the "/ ..." labels and every other strong colour (numbers, captions, rules, dots) take
// the site's red, or pink on a dark panel. Pictures and the drawn concept screens keep their own colours
(() => {
  const main = document.querySelector('#main');
  const mockup = '[data-framer-name^="Concept "][data-framer-name$="screen"]';
  const rgb = s => (s.match(/[\d.]+/g) || []).map(Number);
  const strong = s => {
    const [r, g, b, a = 1] = rgb(s);
    return a > .05 && Math.max(r, g, b) - Math.min(r, g, b) > 40;
  };
  const panel = e => {
    for (let box = e.parentElement; box && box !== main && box.dataset.framerName !== 'Main'; box = box.parentElement) {
      const [r, g, b, a = 1] = rgb(getComputedStyle(box).backgroundColor);
      if (r === undefined || a < .5) continue;
      return .2126 * r + .7152 * g + .0722 * b < 128 ? 'dark' : 'light';
    }
    const head = e.closest('[data-framer-name="Section"]')?.querySelector('.t-head');
    if (head) {
      const [r, g, b] = rgb(getComputedStyle(head.querySelector('span') || head).color);
      if (.2126 * r + .7152 * g + .0722 * b > 200) return 'dark';
    }
    return 'light';
  };
  const marks = [];
  main.querySelectorAll('*').forEach(e => {
    if (e.closest(mockup) || e.matches('img, video')) return;
    if (e.matches('.framer-text') && e.textContent.trim().startsWith('/') && !e.querySelector('.framer-text:not(span, strong, em, a, br)')) {
      e.classList.add('t-slash', 't-label');
      e.parentElement.style.opacity = '1';
      if (panel(e) === 'dark') e.classList.add('on-dark');
      return;
    }
    const css = getComputedStyle(e);
    if (strong(css.color) && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) marks.push([e, 'data-acc-fg']);
    if (strong(css.backgroundColor)) marks.push([e, 'data-acc-bg']);
    const edge = ['Top', 'Right', 'Bottom', 'Left'].some(k => parseFloat(css[`border${k}Width`]) > 0 && strong(css[`border${k}Color`]));
    if (edge || (e.dataset.border && strong(getComputedStyle(e, '::after').borderTopColor))) marks.push([e, 'data-acc-bd']);
  });
  marks.map(([e, name]) => [e, name, panel(e)]).forEach(([e, name, on]) => e.setAttribute(name, on));
})();

// the site's faces run wider than Framer's, so a line it fixed as "never wrap" can run out of its column
// or under the picture beside it. Big figures also sit on the same baseline as the words next to them
(() => {
  const main = document.querySelector('#main');
  const fit = () => {
    main.querySelectorAll('.framer-text.t-body, .framer-text.t-head, .framer-text.t-label').forEach(e => {
      const box = e.parentElement, column = box.closest('div:not([data-framer-component-type="RichTextContainer"])');
      if (!e.offsetWidth || !column || !getComputedStyle(e).whiteSpace.startsWith('pre')) return;
      let wrap = column;
      while (wrap !== main && getComputedStyle(wrap).display === 'contents') wrap = wrap.parentElement;
      if (e.getBoundingClientRect().right <= wrap.getBoundingClientRect().right + 1) return;
      box.style.setProperty('white-space', 'normal');
      box.style.setProperty('width', '100%');
      box.style.setProperty('max-width', '100%');
      box.querySelectorAll('.framer-text').forEach(t => t.style.setProperty('white-space', 'normal'));
    });
    main.querySelectorAll('.framer-text.t-head').forEach(e => {
      if (!/^[\d.]+\s*[kKmM]?[%+]?$/.test(e.textContent.trim())) return;
      for (let row = e.parentElement; row && row !== main; row = row.parentElement) {
        const css = getComputedStyle(row);
        if (css.display !== 'flex' || css.flexDirection !== 'row') continue;
        if (css.alignItems === 'flex-end') row.style.alignItems = 'baseline';
        break;
      }
    });
  };
  document.fonts.ready.then(fit);
  addEventListener('load', fit);
  addEventListener('resize', fit);
})();

// a few sentences are split across two paragraphs to force a line break that suited Framer's face,
// which now strands a word on its own line. Join them back up
(() => {
  document.querySelectorAll('#main p.framer-text').forEach(p => {
    if (!p.isConnected) return;
    let next = p.nextElementSibling;
    while (next && next.matches('p.framer-text') && (p.textContent.trim() === 'AED' && /^\d/.test(next.textContent.trim())
      || p.textContent.trim().length > 40 && /[a-z,]$/.test(p.textContent.trim()) && /^[a-z]/.test(next.textContent.trim()))) {
      p.querySelectorAll(':scope > br:last-child').forEach(br => br.remove());
      p.append(' ', ...next.childNodes);
      const after = next.nextElementSibling;
      next.remove();
      next = after;
    }
  });
})();

// icons carry their colours inside shared drawings, so they are swapped there
(() => {
  const mockup = '[data-framer-name^="Illustrative"][data-framer-name$="comparison"], [data-framer-name^="Concept "][data-framer-name$="screen"]';
  const uses = [...document.querySelectorAll('#main use')];
  // on a dark panel, or over a dark photo (told by its light headline)
  const onDark = e => {
    const light = c => {
      const [r, g, b] = (c.match(/[\d.]+/g) || []).map(Number);
      return .2126 * r + .7152 * g + .0722 * b;
    };
    for (let box = e.parentElement; box && box.id !== 'main' && box.dataset.framerName !== 'Main'; box = box.parentElement) {
      const c = getComputedStyle(box).backgroundColor, [, , , a = 1] = (c.match(/[\d.]+/g) || []).map(Number);
      if (a >= .5) return light(c) < 128;
    }
    const head = e.closest('[data-framer-name="Section"]')?.querySelector('.t-head');
    return !!head && light(getComputedStyle(head.querySelector('span') || head).color) > 200;
  };
  // some icons are a picture in the background: use it as a stencil for the accent instead
  document.querySelectorAll('#main [data-framer-component-type="SVG"]').forEach(box => {
    if (box.closest(mockup)) return;
    const image = box.style.backgroundImage;
    const colours = [...image.matchAll(/rgb\((\d+), *(\d+), *(\d+)\)/g)].map(m => m.slice(1).map(Number));
    if (!colours.some(c => Math.max(...c) - Math.min(...c) > 20)) return;
    box.style.maskImage = image;
    box.style.maskSize = '100% 100%';
    box.style.backgroundImage = 'none';
    box.style.backgroundColor = 'var(--case-accent)';
    box.classList.toggle('on-dark', onDark(box));
  });
  const id = u => u.getAttribute('href') || u.getAttribute('xlink:href');
  const kept = new Set(uses.filter(u => u.closest(mockup)).map(id));
  uses.forEach(u => {
    if (u.closest(mockup)) return;
    let drawing = document.querySelector(id(u));
    if (drawing && kept.has(id(u))) {
      const copyId = drawing.id + '-page';
      let copy = document.getElementById(copyId);
      if (!copy) {
        copy = drawing.cloneNode(true);
        copy.id = copyId;
        drawing.after(copy);
      }
      u.setAttribute('href', '#' + copyId);
      drawing = copy;
    }
    drawing?.querySelectorAll('[fill], [stroke]').forEach(shape => {
      ['fill', 'stroke'].forEach(kind => {
        const hex = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(shape.getAttribute(kind) || '');
        if (!hex) return;
        const [r, g, b] = hex.slice(1).map(v => parseInt(v, 16));
        if (Math.max(r, g, b) - Math.min(r, g, b) <= 20) return;
        // pale tints stay pale, in the accent's own hue
        shape.style[kind] = Math.min(r, g, b) > 180 ? 'color-mix(in srgb, var(--case-accent) 14%, transparent)' : 'var(--case-accent)';
      });
    });
    u.closest('svg').classList.toggle('on-dark', onDark(u.closest('svg')));
  });
})();

// Back stays within reach, top left, across from the section list
const backFloat = document.createElement('a');
backFloat.className = 'backfloat';
backFloat.href = 'index.html#work';
backFloat.textContent = '< Back';
document.body.append(backFloat);

// Scrollspy for the case studies. window.SPY = [[label, text the section starts with], …]
(() => {
  const nav = document.querySelector('.spy');
  const norm = s => s.replace(/\s+/g, ' ').trim().toLowerCase();
  // Framer keeps one copy of some blocks per breakpoint, so pick whichever copy is visible right now
  const find = key => [...document.querySelectorAll('#main .framer-text')]
    .find(e => e.offsetHeight && norm(e.textContent).startsWith(norm(key)));
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const items = window.SPY.map(([label, key], i) => {
    const a = document.createElement('a');
    a.href = '#s' + (i + 1);
    a.innerHTML = '<span></span><i aria-hidden="true"></i>';
    a.firstChild.textContent = label;
    a.addEventListener('click', e => {
      e.preventDefault();
      const el = find(key);
      scrollTo({ top: i && el ? el.getBoundingClientRect().top + scrollY - 64 : 0, behavior: still.matches ? 'auto' : 'smooth' });
    });
    nav.append(a);
    return { a, key, i };
  });
  // is this point over something dark: a dark panel, a photo or a film?
  const darkAt = (x, y) => {
    let e = document.elementsFromPoint(x, y).find(under => !under.closest('.spy, .sitebar, .blow-tag'));
    for (; e; e = e.parentElement) {
      if (e.matches('img, video')) return true;
      const [r, g, b, alpha = 1] = (getComputedStyle(e).backgroundColor.match(/[\d.]+/g) || []).map(Number);
      if (alpha > .5) return .2126 * r + .7152 * g + .0722 * b < 128;
    }
    return false;
  };
  // colour a name by what is under each end of it, and find where one gives way to the other
  const tone = a => {
    const box = a.firstChild.getBoundingClientRect(), y = box.top + box.height / 2;
    if (!box.width) return;
    const left = darkAt(box.left + 1, y), right = darkAt(box.right - 1, y);
    a.classList.toggle('l-dark', left);
    a.classList.toggle('r-dark', right);
    let from = box.left, to = box.right;
    if (left !== right) while (to - from > 1) {
      const middle = (from + to) / 2;
      if (darkAt(middle, y) === left) from = middle; else to = middle;
    }
    a.style.setProperty('--split', left === right ? '50%' : `${to - box.left}px`);
  };
  let queued = false;
  const update = () => {
    queued = false;
    let on = 0;
    items.forEach(({ key, i }) => {
      const el = find(key);
      items[i].a.hidden = !el;
      if (el && el.getBoundingClientRect().top < innerHeight * .4) on = i;
    });
    items.forEach(({ a, i }) => {
      a.classList.toggle('on', i === on);
      i === on ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current');
    });
    // the footer has its own links, so the list steps aside for it
    const foot = document.querySelector('.end');
    nav.style.display = foot && foot.getBoundingClientRect().top < innerHeight * .5 ? 'none' : '';
    backFloat.style.display = nav.style.display;
    items.forEach(({ a }) => tone(a));
  };
  const ask = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
  addEventListener('scroll', ask, { passive: true });
  addEventListener('resize', ask);
  addEventListener('load', update);
  nav.addEventListener('pointerenter', update);
  update();
})();

// Section spacing from the export, brought onto the scale in system.css
(() => {
  const main = document.querySelector('#main [data-framer-name="Main"]');
  if (!main) return;
  const snap = { 44: 'var(--s-7)', 90: 'var(--s-9)', 100: 'var(--s-9)' };
  const sections = e => [...e.children].flatMap(c => getComputedStyle(c).display === 'contents' ? sections(c) : [c]);
  sections(main).forEach(section => {
    const css = getComputedStyle(section);
    ['row-gap', 'padding-top', 'padding-bottom'].forEach(property => {
      const to = snap[parseFloat(css.getPropertyValue(property))];
      if (to) section.style.setProperty(property, to, 'important');
    });
  });
})();

// Dark mode for the Framer markup, whose colours are hard-coded. Read every colour once and note a dark
// stand-in: pale backgrounds turn wine, dark text turns cream. Strong colours and pictures stay as they are.
(() => {
  const main = document.querySelector('#main');
  const parse = s => { const n = s.match(/[\d.]+/g); return n && { r: +n[0], g: +n[1], b: +n[2], a: n[3] === undefined ? 1 : +n[3] }; };
  const light = c => (.2126 * c.r + .7152 * c.g + .0722 * c.b) / 255;
  const chroma = c => (Math.max(c.r, c.g, c.b) - Math.min(c.r, c.g, c.b)) / 255;
  const background = c => {
    if (!c || c.a < .05) return null;
    if (light(c) > .82) return 'page';
    if (chroma(c) < .1 && light(c) > .55) return 'page';
    if (light(c) < .2 && chroma(c) < .15) return 'deep';
    return 'keep';
  };
  // is this element sitting on a colour that stays? then its text must stay too
  const onKept = e => {
    for (; e && e !== main; e = e.parentElement) {
      const c = parse(getComputedStyle(e).backgroundColor);
      if (c && c.a > .5) return background(c) === 'keep';
    }
    return false;
  };
  // the nearest solid colour behind an element
  const behind = e => {
    for (; e && e !== main; e = e.parentElement) {
      const c = parse(getComputedStyle(e).backgroundColor);
      if (c && c.a > .5) return c;
    }
    return null;
  };
  const lifted = (e, bg) => {
    const under = behind(e.parentElement);
    return !!under && background(under) === 'deep' && light(bg) - light(under) > .02;
  };
  const marks = [];
  const mark = (e, kind, value) => marks.push([e, kind, value]);
  main.querySelectorAll('*').forEach(e => {
    if (e.tagName === 'IMG' || e.tagName === 'VIDEO') return;
    const css = getComputedStyle(e);
    const bg = parse(css.backgroundColor), kind = background(bg);
    if (kind === 'page') {
      // full-width blocks match the page, smaller boxes are lifted a little off it
      mark(e, 'bg', e.offsetWidth >= innerWidth * .9 ? `rgb(94 7 20 / ${bg.a})` : `rgb(244 231 218 / ${.08 * bg.a})`);
    } else if (kind === 'deep') {
      // a card a shade lighter than its dark panel stays a shade lighter, or it vanishes into it
      mark(e, 'bg', lifted(e, bg) ? `rgb(244 231 218 / ${.07 * bg.a})` : `rgb(54 3 11 / ${bg.a})`);
    }
    const ink = parse(css.color);
    const hasText = e.tagName === 'LI' || [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
    if (ink && hasText && !onKept(e)) {
      if (chroma(ink) < .15) {
        if (light(ink) < .25 && ink.a > .7) mark(e, 'fg', '#F4E7DA');
        else if (light(ink) < .62) mark(e, 'fg', '#DDBDB4');
      } else if (light(ink) < .55) {
        const up = v => Math.round(v + (255 - v) * .45);
        mark(e, 'fg', `rgb(${up(ink.r)} ${up(ink.g)} ${up(ink.b)})`);
      }
    }
    const edge = ['Top', 'Right', 'Bottom', 'Left'].find(k => parseFloat(css[`border${k}Width`]) > 0);
    const line = edge ? parse(css[`border${edge}Color`]) : e.dataset.border && parse(getComputedStyle(e, '::after').borderTopColor);
    if (line && line.a > .02 && chroma(line) < .15) {
      // a dark line on a dark panel can't be seen in light mode, so it stays unseen here too
      const under = light(line) < .2 && behind(e);
      mark(e, 'bd', under && background(under) === 'deep' ? 'transparent' : 'rgb(244 231 218 / .2)');
    }
  });
  // written only after everything has been read, so one swap can't change how the next is judged
  marks.forEach(([e, kind, value]) => {
    e.style.setProperty(`--d-${kind}`, value);
    e.setAttribute(`data-d${kind}`, '');
  });
})();
