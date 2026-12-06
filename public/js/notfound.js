// 404: the same pressed flowers that open out of CHARACTER, standing behind the 404. No scrolling involved.
(() => {
  const big = document.querySelector('.nf-big');
  if (!big) return;
  const word = big.querySelector('.char');
  const dark = document.documentElement.dataset.theme === 'dark';
  const KINDS = ['cosmos', 'poppy', 'tulip'];
  const SIZE = [1.04, .9, 1.02], LEAN = [-14, 8, 12], TILT = [[.02, -4], [-.03, 3], [.025, -2]];
  const letters = [...word.textContent].map((ch, k) => {
    const i = document.createElement('i');
    i.textContent = ch;
    i.style.setProperty('--dy', `${TILT[k][0]}em`);
    i.style.setProperty('--r', `${TILT[k][1]}deg`);
    const b = document.createElement('b'), img = document.createElement('img');
    b.className = 'sprout';
    b.setAttribute('aria-hidden', 'true');
    b.style.cssText = `--s:${SIZE[k]};--lean:${LEAN[k]}deg;--d:${k * 120}ms`;
    img.alt = '';
    img.src = `assets/${dark ? 'pink' : 'red'}/${KINDS[k]}.svg`;
    b.append(img);
    i.append(b);
    return i;
  });
  word.replaceChildren(...letters);
  // two small ones lean out of the ends, as they do on CHARACTER
  [[0, 'poppy', -58], [letters.length - 1, 'lily', 58]].forEach(([k, kind, lean], n) => {
    const b = document.createElement('b'), img = document.createElement('img');
    b.className = 'sprout low';
    b.setAttribute('aria-hidden', 'true');
    b.style.cssText = `--s:.72;--lean:${lean}deg;--d:${500 + n * 400}ms`;
    img.alt = '';
    img.src = `assets/${dark ? 'pink' : 'red'}/${kind}.svg`;
    b.append(img);
    letters[k].append(b);
  });
  requestAnimationFrame(() => requestAnimationFrame(() => big.classList.add('open')));
})();
