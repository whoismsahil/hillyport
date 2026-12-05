// arriving on a page: it builds itself piece by piece instead of appearing all at once.
// Only `translate`, `scale` and `rotate` offsets are animated, then released, so scroll effects keep working
(()=>{
  const html=document.documentElement;
  if(!html.classList.contains('arrive'))return;
  const done=()=>html.classList.remove('arrive');
  // the home loader has its own entrance; a page opened part way down is left as it is
  if(html.classList.contains('loading')||location.hash||scrollY>40){done();return}
  const all=s=>[...document.querySelectorAll(s)];
  const ease='cubic-bezier(.16,1,.3,1)';
  const seen=e=>{const r=e.getBoundingClientRect();return r.width>1&&r.height>1&&r.top<innerHeight&&r.bottom>46&&r.left<innerWidth&&r.right>0};
  const play=(e,from,to,delay,duration=1100,easing=ease)=>e.animate([from,to],{delay,duration,easing,fill:'backwards'});
  try{
    // the big word: one letter after another, up from the foot of the screen
    all('.pg-title i,.ab-giant i').forEach((letter,i)=>
      play(letter,{translate:'0 100vh'},{translate:'0 0'},120+i*80,1300,'cubic-bezier(.6,0,.15,1)'));

    // playground line: word by word
    const line=document.querySelector('.pg-line');
    if(line){
      const words=[];
      [...line.childNodes].forEach(node=>{
        if(node.nodeType!==3){words.push(node);return}
        const parts=node.data.split(/(\s+)/).filter(Boolean).map(text=>{
          if(!text.trim())return document.createTextNode(text);
          const w=document.createElement('span');w.style.display='inline-block';w.textContent=text;words.push(w);return w;
        });
        node.replaceWith(...parts);
      });
      words.forEach((w,i)=>play(w,{opacity:0,translate:'0 .9em',filter:'blur(8px)'},{opacity:1,translate:'0 0',filter:'blur(0px)'},420+i*70,800));
    }

    // playground cards: dealt onto the table one at a time
    all('.pg .pcard').filter(seen)
      .sort((a,b)=>a.getBoundingClientRect().top-b.getBoundingClientRect().top)
      .forEach((card,i)=>{
        const rest=parseFloat(getComputedStyle(card).rotate)||0,side=i%2?1:-1,delay=520+i*170;
        play(card,{translate:`${side*9}vw 75vh`,rotate:`${rest+side*22}deg`,scale:.86},
          {translate:'0 0',rotate:`${rest}deg`,scale:1},delay,1200,'cubic-bezier(.2,1,.25,1)');
        play(card,{opacity:0},{opacity:1},delay,200,'linear');
      });

    // case studies: headlines are drawn up from their own baseline, then the rest follows in reading order
    const main=document.querySelector('#main');
    if(main&&document.body.classList.contains('case')){
      let found=[...main.querySelectorAll('h1,h2,h3,h4,h5,h6,p,li,img,video')].filter(seen);
      found=found.filter(e=>!found.some(other=>other!==e&&other.contains(e)));
      const at=e=>e.getBoundingClientRect();
      found.sort((a,b)=>at(a).top-at(b).top||at(a).left-at(b).left).forEach((e,i)=>{
        const delay=140+Math.min(i,14)*95;
        if(e.matches('img,video')){
          if(at(e).width<90)return play(e,{opacity:0},{opacity:1},delay,700);
          return play(e,{clipPath:'inset(100% 0 0 0)',translate:'0 48px'},{clipPath:'inset(0% 0 0 0)',translate:'0 0'},delay,1300);
        }
        const big=parseFloat(getComputedStyle(e.querySelector('span')||e).fontSize)>=40;
        if(big)play(e,{clipPath:'inset(0 -5% 100% -5%)',translate:'0 .7em'},{clipPath:'inset(-25% -5% -25% -5%)',translate:'0 0'},delay,1200);
        else play(e,{opacity:0,translate:'0 26px'},{opacity:1,translate:'0 0'},delay,900);
      });
    }
  }finally{done()}
})();

// phones: one Menu button opens the links
(() => {
  const bar = document.querySelector('.topbar'), button = bar && bar.querySelector('.menu');
  if (!button) return;
  const set = open => {
    bar.classList.toggle('open', open);
    button.setAttribute('aria-expanded', open);
    button.textContent = open ? 'Close' : 'Menu';
    document.documentElement.style.overflow = open ? 'hidden' : '';
  };
  button.addEventListener('click', () => set(!bar.classList.contains('open')));
  bar.querySelectorAll('a').forEach(a => a.addEventListener('click', () => set(false)));
  addEventListener('keydown', e => { if (e.key === 'Escape' && bar.classList.contains('open')) { set(false); button.focus(); } });
  matchMedia('(min-width: 861px)').addEventListener('change', e => { if (e.matches) set(false); });
  // coming back with the browser's back button shouldn't show it still open
  addEventListener('pageshow', () => set(false));
})();

// light / dark, remembered in this browser
(() => {
  const root = document.documentElement, buttons = document.querySelectorAll('[data-theme-toggle]');
  const label = () => buttons.forEach(b => {
    const dark = root.dataset.theme === 'dark';
    // the key hint belongs to the top bar only; the phone menu has no keyboard
    b.textContent = (dark ? 'Light' : 'Dark') + (b.classList.contains('in-menu') ? '' : ' [M]');
    b.setAttribute('aria-label', `Switch to ${dark ? 'light' : 'dark'} mode`);
  });
  // red flowers on the light page, gold ones on the dark
  const flowers = () => document.querySelectorAll('img[data-flower]').forEach(i => {
    const src = `assets/${root.dataset.theme === 'dark' ? 'pink' : 'red'}/${i.dataset.flower}.svg`;
    if (i.getAttribute('src') !== src) i.src = src;
  });
  // switching mode: the new colour spreads from the toggle in square blocks, and the words run
  // through code until the front has passed them.
  // Each letter is swapped for one of about the same width, so lines don't jump or re-wrap.
  const ALIKE = ['il', 'frt', 'acesz', 'bdghknopquvxy', 'mw', 'EFLTZ', 'ABCDGHKNOPRSUVXY', 'MW', '0123456789'];
  const swap = ch => { const set = ALIKE.find(g => g.includes(ch)); return set ? set[Math.random() * set.length | 0] : ch; };
  const SPREAD = 800, TAIL = 350;
  let timer = 0, running = [];
  const settle = () => { clearInterval(timer); running.forEach(r => r.node.data = r.word); running = []; };
  // how far the furthest corner of the screen is from where the wave starts
  const reach = (x, y) => Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));

  const encode = (x, y) => {
    settle();
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), far = reach(x, y);
    while (walk.nextNode()) {
      const node = walk.currentNode, el = node.parentElement;
      // the clock and the flower count change by themselves, so they are left alone
      if (!node.data.trim() || el.closest('script,style,svg,.sr,#clock,[aria-live]')) continue;
      if (el.checkVisibility && !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      const box = el.getBoundingClientRect();
      if (box.bottom < 0 || box.top > innerHeight || box.right < 0 || box.left > innerWidth) continue;
      const wait = Math.hypot(box.left + box.width / 2 - x, box.top + box.height / 2 - y) / far * SPREAD;
      running.push({ node, word: node.data, wait });
    }
    const start = performance.now();
    const step = () => {
      const now = performance.now() - start;
      if (now >= SPREAD + TAIL) return settle();
      running.forEach(({ node, word, wait }) => {
        const done = ((now - wait) / TAIL * 1.3 - .3) * word.length;
        node.data = [...word].map((ch, i) => i < done ? ch : swap(ch)).join('');
      });
    };
    step();
    timer = setInterval(step, 40);
  };

  // the front, as a list of clip paths: more squares each frame, with a ragged edge
  const blocks = (x, y) => {
    const size = innerWidth > 860 ? 40 : 26, far = reach(x, y), FRAMES = 30, ragged = size * 4;
    const cells = [];
    for (let row = 0; row * size < innerHeight + size; row++) {
      const line = [];
      for (let col = 0; col * size < innerWidth; col++)
        line.push(Math.hypot((col + .5) * size - x, (row + .5) * size - y) + Math.random() * ragged);
      cells.push(line);
    }
    return Array.from({ length: FRAMES + 1 }, (_, f) => {
      if (f === FRAMES) return { clipPath: `path('M0 0H${innerWidth + size}V${innerHeight + size * 2}H0Z')` };
      const front = f / FRAMES * (far + ragged);
      // Only the outer edge of the lit area is drawn. Stacking separate strips left hairlines
      // where they met; a single outline has no joins inside it.
      const lit = (col, row) => row >= 0 && row < cells.length && col >= 0 && col < cells[row].length && cells[row][col] <= front;
      const sides = new Map();
      const side = (x1, y1, x2, y2) => { const k = `${x1},${y1}`; if (!sides.has(k)) sides.set(k, []); sides.get(k).push([x2, y2]); };
      cells.forEach((line, row) => line.forEach((_, col) => {
        if (!lit(col, row)) return;
        if (!lit(col, row - 1)) side(col, row, col + 1, row);
        if (!lit(col + 1, row)) side(col + 1, row, col + 1, row + 1);
        if (!lit(col, row + 1)) side(col + 1, row + 1, col, row + 1);
        if (!lit(col - 1, row)) side(col, row + 1, col, row);
      }));
      let d = '';
      for (const [first, ends] of sides) {
        while (ends.length) {
          let [cx, cy] = first.split(',').map(Number), [nx, ny] = ends.pop();
          d += `M${cx * size} ${cy * size}`;
          while (`${nx},${ny}` !== first) {
            const [tx, ty] = sides.get(`${nx},${ny}`).pop();
            // a corner is only written where the edge turns
            if ((nx - cx) * (ty - ny) !== (ny - cy) * (tx - nx)) d += `L${nx * size} ${ny * size}`;
            [cx, cy, nx, ny] = [nx, ny, tx, ty];
          }
          d += 'Z';
        }
      }
      return { clipPath: `path('${d || 'M0 0Z'}')` };
    });
  };

  buttons.forEach(b => b.addEventListener('click', () => {
    settle();
    const change = () => {
      const dark = root.dataset.theme !== 'dark';
      if (dark) root.dataset.theme = 'dark'; else delete root.dataset.theme;
      try { localStorage.setItem('theme', dark ? 'dark' : 'light'); } catch (e) {}
      label();
      flowers();
    };
    // older browsers and reduced motion: just change
    if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return change();
    const r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    root.classList.add('theming');
    const turn = document.startViewTransition(change);
    turn.ready.then(() => {
      root.animate(blocks(x, y), { duration: SPREAD, easing: 'cubic-bezier(.4,0,.6,1)', fill: 'both', pseudoElement: '::view-transition-new(root)' });
      encode(x, y);
    }).catch(() => {});
    turn.finished.finally(() => root.classList.remove('theming'));
  }));
  // "m" does what the button does
  addEventListener('keydown', e => {
    if (e.key.toLowerCase() !== 'm' || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target.closest?.('input,textarea,select,[contenteditable]') || root.classList.contains('theming')) return;
    document.querySelector('[data-theme-toggle]:not(.in-menu)')?.click();
  });
  label();
  flowers();
})();

// plant a flower: click or tap anywhere on the footer (drag with a mouse for a trail).
// The garden is kept in this browser, so it is still there next time.
(() => {
  const end = document.querySelector('.end');
  if (!end) return;
  const bed = end.querySelector('.end-bed'), count = end.querySelector('.end-tools span');
  const KINDS = ['tulip', 'poppy', 'dandelion', 'cosmos', 'lily', 'lavender'], MAX = 100;
  let garden = [];
  try { garden = JSON.parse(localStorage.getItem('garden')) || []; } catch (e) {}
  const keep = () => {
    try { localStorage.setItem('garden', JSON.stringify(garden)); } catch (e) {}
    count.textContent = garden.length ? `You planted ${garden.length}` : '';
    count.dataset.n = garden.length ? `(${garden.length})` : '';
    end.querySelector('[data-plant]').textContent = garden.length ? 'Plant more' : 'Add a flower';
    end.querySelector('[data-clear]').hidden = !garden.length;
  };
  const draw = f => {
    const i = new Image();
    i.dataset.flower = KINDS[f.k];
    i.src = `assets/${document.documentElement.dataset.theme === 'dark' ? 'pink' : 'red'}/${KINDS[f.k]}.svg`;
    i.alt = '';
    // positions are percentages, so the garden holds its shape on any screen
    i.style.cssText = `left:${+f.x}%;top:${+f.y}%;--w:${+f.w}px;rotate:${+f.r}deg`;
    bed.append(i);
  };
  const plant = (x, y) => {
    const f = { x: +x.toFixed(1), y: +y.toFixed(1), k: Math.random() * KINDS.length | 0, w: 70 + Math.random() * 90 | 0, r: Math.random() * 40 - 20 | 0 };
    garden.push(f);
    draw(f);
    if (garden.length > MAX) { garden.shift(); bed.querySelector('img:not([data-fallen])').remove(); }
    keep();
  };
  const here = e => {
    const b = end.getBoundingClientRect();
    plant((e.clientX - b.left) / b.width * 100, (e.clientY - b.top) / b.height * 100);
  };
  // a glide drawn frame by frame, so a leftover trackpad swipe can't cut it off part way.
  // A fresh touch, click or key press hands the page back
  let gliding = 0;
  const hold = e => e.preventDefault();
  const handBack = ['pointerdown', 'touchstart', 'keydown'];
  const stop = () => {
    cancelAnimationFrame(gliding);
    gliding = 0;
    removeEventListener('wheel', hold);
    handBack.forEach(type => removeEventListener(type, stop));
  };
  const jump = top => window.scrollTo({ top, left: 0, behavior: 'instant' });
  end.querySelector('[data-top]').addEventListener('click', e => {
    e.preventDefault();
    stop();
    const from = scrollY;
    if (!from || matchMedia('(prefers-reduced-motion: reduce)').matches) return jump(0);
    // longer pages take a little longer, within reason
    const time = Math.min(1800, 700 + from * .09);
    let start = 0;
    const step = now => {
      start = start || now;
      const t = Math.min(1, (now - start) / time);
      jump(from * (1 - (t < .5 ? 4 * t * t * t : 1 - Math.pow(2 - 2 * t, 3) / 2)));
      if (t < 1) gliding = requestAnimationFrame(step);
      else stop();
    };
    addEventListener('wheel', hold, { passive: false });
    handBack.forEach(type => addEventListener(type, stop, { passive: true }));
    gliding = requestAnimationFrame(step);
  });

  garden = garden.slice(-MAX);
  garden.forEach(draw);
  keep();

  let from = null, dragged = false;
  end.addEventListener('pointerdown', e => {
    dragged = false;
    from = e.pointerType === 'mouse' && e.button === 0 && !e.target.closest('a,button') ? [e.clientX, e.clientY] : null;
  });
  end.addEventListener('pointermove', e => {
    if (!from || !(e.buttons & 1) || Math.hypot(e.clientX - from[0], e.clientY - from[1]) < 90) return;
    from = [e.clientX, e.clientY];
    dragged = true;
    here(e);
  });
  addEventListener('pointerup', () => from = null);
  // click covers taps too, and doesn't fire when a finger is only scrolling
  end.addEventListener('click', e => { if (!dragged && !e.target.closest('a,button')) here(e); });
  end.querySelector('[data-plant]').addEventListener('click', () => plant(6 + Math.random() * 88, 18 + Math.random() * 62));
  // Clear switches gravity on: each flower drops to the floor, bounces, tips over a little and fades
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const drop = i => {
    i.dataset.fallen = '';
    if (still.matches) return i.remove();
    const floor = end.getBoundingClientRect().bottom, from = i.getBoundingClientRect();
    const far = Math.max(0, floor - from.bottom + Math.random() * from.height * .3);
    const fall = Math.sqrt(2 * far / 2400) * 1000 + 120, total = fall + 1500;
    const tilt = parseFloat(i.style.rotate) || 0, lean = tilt + (Math.random() < .5 ? -1 : 1) * (20 + Math.random() * 55);
    const at = (ms, y, turn, opacity, easing) => ({ offset: ms / total, translate: `-50% calc(-30% + ${y}px)`, rotate: `${turn}deg`, opacity, easing });
    i.animate([
      at(0, 0, tilt, 1, 'cubic-bezier(.45,0,1,.6)'),
      at(fall, far, lean, 1, 'cubic-bezier(0,.5,.5,1)'),
      at(fall + 150, far - Math.min(46, far * .12), lean * 1.1, 1, 'cubic-bezier(.5,0,1,.5)'),
      at(fall + 300, far, lean * 1.15, 1, 'ease'),
      at(fall + 900, far, lean * 1.15, 1, 'ease-in'),
      at(total, far, lean * 1.15, 0)
    ], { duration: total, delay: Math.random() * 220, fill: 'forwards' }).onfinish = () => i.remove();
  };
  end.querySelector('[data-clear]').addEventListener('click', () => {
    garden = [];
    keep();
    bed.querySelectorAll('img:not([data-fallen])').forEach(drop);
    end.querySelector('[data-plant]').focus({ preventScroll: true });
  });
})();

// hovering a nav item or text button decodes its letters (part of the design system)
(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const WHICH = '.topbar > a, .topbar nav a, .topbar .theme, .topbar .menu, #inspectbtn, .tlink, .end-tools button, .end-base a, .backfloat';
  const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789*+';
  const TIME = 420;
  const running = new WeakSet();
  const decode = el => {
    // only the label face: every letter is the same width, so nothing shifts
    if (running.has(el) || el.classList.contains('decoding') || !getComputedStyle(el).fontFamily.includes('DM Mono')) return;
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), parts = [];
    let length = 0;
    while (walk.nextNode()) {
      const node = walk.currentNode;
      parts.push({ node, word: node.data, last: node.data, at: length });
      length += node.data.length;
    }
    if (!length) return;
    running.add(el);
    const named = el.hasAttribute('aria-label');
    if (!named) el.setAttribute('aria-label', el.textContent.trim());
    const start = performance.now();
    const timer = setInterval(() => {
      const shown = (performance.now() - start) / TIME * length * 1.25 - length * .25;
      let done = shown >= length;
      parts.forEach(part => {
        // someone else rewrote the words (a click changed the label): leave them be
        if (part.node.data !== part.last) { done = true; return; }
        part.last = shown >= length ? part.word
          : [...part.word].map((ch, i) => !/[a-z0-9]/i.test(ch) || part.at + i < shown ? ch : GLYPHS[Math.random() * GLYPHS.length | 0]).join('');
        part.node.data = part.last;
      });
      if (!done) return;
      clearInterval(timer);
      running.delete(el);
      if (!named) el.removeAttribute('aria-label');
    }, 30);
  };
  document.addEventListener('pointerover', e => {
    const el = e.pointerType === 'mouse' && e.target.closest?.(WHICH);
    if (el && !el.contains(e.relatedTarget)) decode(el);
  });
  document.addEventListener('focusin', e => {
    const el = e.target.closest?.(WHICH);
    if (el && el.matches(':focus-visible')) decode(el);
  });
})();

// the clock says it is the visitor's own time
(() => {
  const clock = document.querySelector('#clock');
  if (!clock) return;
  const tag = document.createElement('div');
  tag.className = 'blow-tag';
  tag.id = 'clock-tag';
  tag.setAttribute('role', 'tooltip');
  tag.textContent = 'Your local time';
  document.body.append(tag);
  clock.tabIndex = 0;
  clock.setAttribute('aria-describedby', tag.id);
  const show = () => {
    // hung under the clock, flush with its right edge
    const box = clock.getBoundingClientRect();
    tag.style.translate = `${Math.max(8, box.right - tag.offsetWidth)}px ${box.bottom + 12}px`;
    tag.classList.add('on');
  };
  const hide = () => tag.classList.remove('on');
  clock.addEventListener('pointerenter', show);
  clock.addEventListener('pointerleave', hide);
  clock.addEventListener('focus', show);
  clock.addEventListener('blur', hide);
  addEventListener('scroll', hide, { passive: true });
})();

// the whole top bar fades down into place, as one piece, on a reload or a first visit. Not between pages, where it stays put
(()=>{
  const bar=document.querySelector('body>header'),html=document.documentElement;
  // the page head decides whether this visit gets it (class "barin")
  if(!bar||!html.classList.contains('barin'))return;
  html.classList.add('barred');
  const play=wait=>bar.animate([{opacity:0,translate:'0 -100%'},{opacity:1,translate:'0 0'}],
    {duration:1100,delay:wait,easing:'cubic-bezier(.16,1,.3,1)',fill:'backwards'});
  const loader=document.querySelector('.loader');
  if(!loader||!html.classList.contains('loading')){play(120);return}
  // on Home the loading screen covers the bar: keep it blank underneath and start as the screen lifts
  const held=bar.animate([{opacity:0},{opacity:0}],{duration:1,fill:'both'});
  const seen=new MutationObserver(()=>{
    if(!loader.classList.contains('done'))return;
    seen.disconnect();play(520);held.cancel();
  });
  seen.observe(loader,{attributes:true,attributeFilter:['class']});
})();
