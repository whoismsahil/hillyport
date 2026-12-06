// Playground: Human to Rocky.
// A few rules, taken from how Rocky talks in the book and the film: no articles, no "do", the question
// word first and "question" at the end, "no" before a verb and "not" before a describing word,
// "very" said three times, "amaze" said three times, and plain "friend".
(() => {
  const WH = ['what', 'where', 'who', 'why', 'how', 'when', 'which'];
  const BE = ['am', 'are', 'is', 'was', 'were', 'be', 'been'];
  const MODAL = ['can', 'could', 'will', 'would', 'should', 'may', 'might', 'must'];
  const DET = ['the', 'a', 'an', 'my', 'your', 'his', 'her', 'our', 'their', 'this', 'that', 'these', 'those'];
  const SUBJ = ['you', 'i', 'he', 'she', 'it', 'we', 'they', 'this', 'that'];
  const DROP = ['a', 'an', 'the', 'just', 'actually', 'basically', 'literally', 'do', 'does', 'did'];
  const BOOST = ['very', 'really', 'so', 'extremely', 'super', 'quite', 'too'];
  const AMAZE = ['amazing', 'awesome', 'great', 'wonderful', 'incredible', 'fantastic', 'brilliant'];
  const DESCRIBING = new Set('good bad happy sad stupid sure ready okay ok fun enough forever that so very here there much many easy hard safe afraid true important real right wrong alone alive dead angry scared strange'.split(' '));
  const CON = {
    "i'm": ['i', 'am'], "you're": ['you', 'are'], "he's": ['he', 'is'], "she's": ['she', 'is'], "it's": ['it', 'is'],
    "we're": ['we', 'are'], "they're": ['they', 'are'], "that's": ['that', 'is'], "there's": ['there', 'is'],
    "what's": ['what', 'is'], "who's": ['who', 'is'], "where's": ['where', 'is'], "how's": ['how', 'is'],
    "let's": ['we'], "i've": ['i', 'have'], "you've": ['you', 'have'], "we've": ['we', 'have'],
    "i'll": ['i', 'will'], "you'll": ['you', 'will'], "we'll": ['we', 'will'], "it'll": ['it', 'will'],
    "don't": ['not'], "doesn't": ['not'], "didn't": ['not'], "won't": ['will', 'not'], "can't": ['can', 'not'],
    "cannot": ['can', 'not'], "isn't": ['is', 'not'], "aren't": ['are', 'not'], "wasn't": ['was', 'not'],
    "weren't": ['were', 'not'], "couldn't": ['could', 'not'], "shouldn't": ['should', 'not'], "haven't": ['have', 'not']
  };
  // he likes -> he like, she went -> she go: Rocky keeps the plain verb
  const PLAIN = {
    likes: 'like', loves: 'love', wants: 'want', knows: 'know', goes: 'go', needs: 'need', makes: 'make', sees: 'see',
    says: 'say', takes: 'take', gets: 'get', means: 'mean', thinks: 'think', works: 'work', feels: 'feel', looks: 'look',
    comes: 'come', helps: 'help', lives: 'live', hates: 'hate', has: 'have',
    went: 'go', saw: 'see', ate: 'eat', made: 'make', took: 'take', said: 'say', knew: 'know', came: 'come', got: 'get',
    had: 'have', thought: 'think', felt: 'feel', found: 'find', gave: 'give', told: 'tell', left: 'leave', lost: 'lose',
    ran: 'run', slept: 'sleep', wanted: 'want', needed: 'need', loved: 'love', liked: 'like', watched: 'watch',
    looked: 'look', helped: 'help', worked: 'work', talked: 'talk', asked: 'ask', played: 'play', learned: 'learn',
    started: 'start', lived: 'live', missed: 'miss', walked: 'walk', called: 'call', opened: 'open', finished: 'finish',
    saved: 'save', used: 'use', built: 'build', designed: 'design'
  };

  // small swaps, in the way Rocky names things
  const SWAP = { buddy: 'friend', pal: 'friend', mate: 'friend', yeah: 'yes', yep: 'yes', yup: 'yes', nope: 'no', cool: 'good', nice: 'good', fine: 'good', terrible: 'bad', awful: 'bad', horrible: 'bad', spaceship: 'ship', hi: 'hello', hey: 'hello', humans: 'human', person: 'human', people: 'human', stupid: 'stupid' };
  // feelings are said three times when they are shouted: "good good good"
  const FEEL = ['good', 'bad', 'happy', 'sad', 'glad', 'sure', 'yes'];
  const cap = s => s[0].toUpperCase() + s.slice(1);

  function sentence(raw) {
    const text = raw.trim();
    if (!text) return null;
    const q = /\?\s*$/.test(text), ex = /!\s*$/.test(text);
    const words = (text.replace(/[?!.]+\s*$/, '').match(/[\p{L}\p{N}'’-]+/gu) || []).map(w => w.replace(/’/g, "'"));
    if (!words.length) return null;
    let T = [];
    words.forEach((w, i) => {
      const c = CON[w.toLowerCase()];
      (c || [w]).forEach(t => T.push({ t, name: !c && i > 0 && t !== t.toLowerCase() && t !== t.toUpperCase() }));
    });
    const low = k => (T[k] ? T[k].t.toLowerCase() : '');
    const joined = T.map(x => x.t.toLowerCase()).join(' ');

    // whole phrases first
    if (/^(thanks|thank you|thank you very much)$/.test(joined)) return { text: 'Thank' + (ex ? '!' : '') };
    if (/^i (do )?(not )?understand$/.test(joined)) return { text: /not/.test(joined) ? 'No understand' : 'Understand' };
    if (q && /^how (are|is) you( doing)?( today)?$/.test(joined)) return { text: 'Human doing what, question' };

    const front = [];
    if (q) {
      if (WH.includes(low(0))) {
        front.push(T.shift().t.toLowerCase());
        // "where are you going" -> "where you going"; "what is your name" keeps its is
        if (BE.includes(low(0)) && SUBJ.includes(low(1)) && /ing$/.test(low(2)) && low(2).length > 4) T.shift();
      } else if (BE.includes(low(0)) || MODAL.includes(low(0))) {
        // yes or no questions come back in statement order: "are you okay" -> "you are okay"
        const span = DET.includes(low(1)) ? 2 : 1, aux = T.shift();
        const subject = T.splice(0, span);
        if (!(BE.includes(aux.t.toLowerCase()) && /ing$/.test(low(0)) && low(0).length > 4)) T.unshift(aux);
        T.unshift(...subject);
      }
    }

    const R = [];
    let skipFriend = false;
    for (let k = 0; k < T.length; k++) {
      const tok = T[k], l = tok.t.toLowerCase(), next = low(k + 1);
      if (DROP.includes(l)) continue;
      if (['have', 'has', 'had'].includes(l) && next && (/ed$/.test(next) || ['been', 'done', 'gone', 'seen', 'made', 'had'].includes(next))) continue;
      if (l === 'will' && next === 'not') continue;
      if (l === 'my' && next === 'friend') continue;
      if (l === 'fist' && next === 'bump') { R.push('fist', 'my', 'bump'); k++; continue; }
      if (BE.includes(l) && next && /ing$/.test(next) && next.length > 4 && !AMAZE.includes(next)) continue;
      if (l === 'not') { R.push(!next || DESCRIBING.has(next) ? 'not' : 'no'); continue; }
      if (BOOST.includes(l)) { if (next !== 'much') R.push('very', 'very', 'very'); continue; }
      if (AMAZE.includes(l)) { R.push('amaze', 'amaze', 'amaze'); continue; }
      let o = l;
      if (l === 'i') o = 'I';
      else if (SWAP[l]) o = SWAP[l];
      else if (PLAIN[l] && !DET.includes(k ? low(k - 1) : '') && !['his', 'her', 'my', 'your', 'our', 'their'].includes(k ? low(k - 1) : '')) o = PLAIN[l];
      else if (tok.name) o = tok.t;
      R.push(o);
    }
    // "it is good" -> "is good": Rocky leaves the "it" off
    if (!front.length && R.length > 1 && ['it', 'that'].includes(R[0].toLowerCase()) && R[1] === 'is') R.shift();
    // "this is great!" -> "this is amaze amaze amaze"; "I am happy!" -> "I am happy happy happy"
    if (ex && !q) {
      const last = R[R.length - 1];
      if (last && FEEL.includes(last) && R[R.length - 2] !== last) R.push(last, last);
    }
    const body = [...front, ...R];
    if (!body.length) return null;
    return { text: cap(body.join(' ')) + (q ? ', question' : ex ? '!' : '') };
  }

  const translate = t => (t.match(/[^.!?]+[.!?]*/g) || []).map(sentence).filter(Boolean);

  // ---------- the panels ----------
  const root = document.querySelector('.rocky');
  if (!root) return;
  const box = root.querySelector('textarea'), out = root.querySelector('.rk-out');
  const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const draw = () => {
    const lines = translate(box.value);
    out.innerHTML = lines.length ? lines.map(l => `<p>${esc(l.text)}</p>`).join('') : '<span class="rk-ph">...</span>';
  };
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches && 'IntersectionObserver' in window) {
    root.classList.add('rk-js');
    new IntersectionObserver((list, io) => {
      if (list.some(x => x.isIntersecting)) { root.classList.add('in'); io.disconnect(); }
    }, { threshold: 0.3 }).observe(root);
  }
  // the sample sentence clears the first time the field is used, so nobody has to erase it
  let sample = true;
  box.addEventListener('focus', () => { if (sample) { sample = false; box.value = ''; draw(); } });
  box.addEventListener('input', () => { sample = false; draw(); });
  root.querySelector('.rk-try').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (b) { box.value = b.dataset.s; sample = false; draw(); }
  });
  draw();
})();
