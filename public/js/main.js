const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
const wide=()=>matchMedia('(min-width: 861px)').matches;

// inspect mode, from the header button or the "i" key. Hover a thing for its size, type and colour.
// Click to pin it, then hover something else to measure the distance between the two
const ibtn=$('#inspectbtn');
(()=>{
  const html=document.documentElement;
  const el=(cls,parent,tag='div')=>{const d=document.createElement(tag);d.className=cls;parent.append(d);return d};
  const ui=el('ins',document.body);ui.setAttribute('aria-hidden','true');
  const box=el('ins-box',ui),pin=el('ins-pin',ui);
  for(let i=0;i<4;i++)el('',box,'i');
  const lines=el('ins-lines',ui),size=el('ins-size',ui),card=el('ins-card',ui),hint=el('ins-hint',ui);
  let on=false,at=null,pinned=null,frameId=0,shown='';

  // headlines and paragraphs are split into letters and words; step up to the block a person would point at
  const BLOCK='h1,h2,h3,h4,p,figcaption,button,a,.big,.aside,.pg-title';
  const subject=node=>{
    const flower=node.closest('.corner,.bloom');
    if(flower)return flower;
    if(node.matches('img,video,iframe,canvas'))return node;
    const block=node.closest(BLOCK);
    if(block)return block;
    while(node.parentElement&&node.matches('i,b,br,em,sup,strong,span:not([class]),span.w,svg *')
      &&!node.parentElement.querySelector(':scope>img'))node=node.parentElement;
    return node;
  };
  const isThing=node=>node.matches('.corner,.bloom,img,video,iframe,canvas');
  const hasWords=node=>!isThing(node)&&!!node.textContent.trim()
    &&(node.matches(BLOCK)&&!node.querySelector('img,video,div,p')||[...node.childNodes].some(c=>c.nodeType===3&&c.textContent.trim()));
  // round the letters themselves, not the full-width block that holds them
  const letters=node=>{
    const walk=document.createTreeWalker(node,NodeFilter.SHOW_TEXT),range=document.createRange();
    let l=Infinity,t=Infinity,r=-Infinity,b=-Infinity;
    while(walk.nextNode()){
      if(!walk.currentNode.data.trim()||walk.currentNode.parentElement.closest('.sr'))continue;
      range.selectNodeContents(walk.currentNode);
      for(const q of range.getClientRects())if(q.width>1){l=Math.min(l,q.left);t=Math.min(t,q.top);r=Math.max(r,q.right);b=Math.max(b,q.bottom)}
    }
    return r>l?{l,t,r,b}:null;
  };
  // the part of a flower that is drawn, stem left out: the edges of its petal layers, as fractions of
  // the picture. Read once from the pictures themselves
  const drawn=new WeakMap();
  const petalsOf=node=>{
    if(drawn.has(node))return drawn.get(node);
    const layers=$$('img',node).slice(1);
    if(!layers.length||!layers.every(i=>i.complete&&i.naturalWidth))return null;
    const W=150,H=250,canvas=document.createElement('canvas');
    canvas.width=W;canvas.height=H;
    const pen=canvas.getContext('2d',{willReadFrequently:true}),points=[];
    try{
      layers.forEach(i=>pen.drawImage(i,0,0,W,H));
      const data=pen.getImageData(0,0,W,H).data;
      for(let y=0;y<H;y++){
        let first=-1,last=-1;
        for(let x=0;x<W;x++)if(data[(y*W+x)*4+3]>24){if(first<0)first=x;last=x}
        if(first>=0)points.push([first/W,y/H],[(last+1)/W,y/H]);
      }
    }catch(e){return null}
    drawn.set(node,points);
    return points;
  };
  // carry those edges onto the screen, however the flower is turned or scaled just now
  const flowerFrame=node=>{
    const points=petalsOf(node);
    if(!points||!points.length)return null;
    const marks=[[0,0],[1,0],[0,1]].map(([x,y])=>{
      const m=document.createElement('u');
      m.style.cssText=`position:absolute;left:${x*100}%;top:${y*100}%;width:0;height:0`;
      node.append(m);return m;
    });
    const [o,a,b]=marks.map(m=>m.getBoundingClientRect());
    marks.forEach(m=>m.remove());
    let l=Infinity,t=Infinity,r=-Infinity,u=-Infinity;
    for(const [x,y] of points){
      const X=o.left+x*(a.left-o.left)+y*(b.left-o.left),Y=o.top+x*(a.top-o.top)+y*(b.top-o.top);
      l=Math.min(l,X);r=Math.max(r,X);t=Math.min(t,Y);u=Math.max(u,Y);
    }
    return {x:(l+r)/2,y:(t+u)/2,w:r-l,h:u-t,turn:0};
  };
  const frame=node=>{
    const q=node.getBoundingClientRect();
    if(node.matches('.corner,.bloom')){const f=flowerFrame(node);if(f)return f}
    const words=hasWords(node)&&letters(node);
    if(words)return {x:(words.l+words.r)/2,y:(words.t+words.b)/2,w:words.r-words.l,h:words.b-words.t,turn:0};
    let turn=0,sx=1,sy=1;
    for(let n=node;n&&n!==html;n=n.parentElement){
      const css=getComputedStyle(n);
      if(css.transform!=='none'){
        const m=new DOMMatrix(css.transform);
        turn+=Math.atan2(m.b,m.a)*180/Math.PI;sx*=Math.hypot(m.a,m.b);sy*=Math.hypot(m.c,m.d);
      }
      if(css.rotate&&css.rotate!=='none')turn+=parseFloat(css.rotate)||0;
      if(css.scale&&css.scale!=='none'){const v=css.scale.split(' ').map(Number);sx*=v[0];sy*=v[1]??v[0]}
    }
    const own=node.offsetWidth&&node.offsetHeight;
    return {x:q.left+q.width/2,y:q.top+q.height/2,w:own?node.offsetWidth*sx:q.width,h:own?node.offsetHeight*sy:q.height,turn:own?turn:0};
  };
  const edges=f=>({left:f.x-f.w/2,top:f.y-f.h/2,right:f.x+f.w/2,bottom:f.y+f.h/2,width:f.w,height:f.h});
  const visible=node=>node.checkVisibility?node.checkVisibility({opacityProperty:true,visibilityProperty:true}):true;
  // faded right down counts as not there
  const faded=node=>{
    let o=1;
    for(let n=node;n&&n!==html;n=n.parentElement)o*=+getComputedStyle(n).opacity;
    return o<.15;
  };
  const solid=node=>{
    const n=getComputedStyle(node).backgroundColor.match(/[\d.]+/g);
    return !!n&&(n.length<4||+n[3]>.9);
  };
  const within=(x,y,l,t,r,b,spare)=>x>=l-spare&&x<=r+spare&&y>=t-spare&&y<=b+spare;
  // the top-most real thing under the pointer. Empty layout boxes are skipped, so nothing page-sized lights up
  const pick=(x,y)=>{
    for(const hit of document.elementsFromPoint(x,y)){
      if(hit===html||hit===document.body)continue;
      const node=subject(hit);
      if(visible(node)&&!faded(node)){
        // a flower only counts over its petals, not anywhere in its tall see-through picture
        if(node.matches('.corner,.bloom')){
          const e=edges(frame(node));
          if(within(x,y,e.left,e.top,e.right,e.bottom,0))return node;
          continue;
        }
        if(isThing(node))return node;
        if(hasWords(node)){
          const t=letters(node);
          if(t&&within(x,y,t.l,t.t,t.r,t.b,4))return node;
        }else if(node.matches('button,a:not(.stretch)'))return node;
        // a filled surface hides whatever lies under it
        if(solid(hit))return null;
      }
    }
    return null;
  };

  const kind=node=>{
    if(node.matches('.corner,.bloom,img[data-flower]'))return 'Flower';
    if(node.matches('img,canvas'))return 'Image';
    if(node.matches('video,iframe'))return 'Media';
    if(node.closest('h1,h2,h3,.big'))return 'Headline';
    if(node.closest('button'))return 'Button';
    if(node.closest('a'))return 'Link';
    if(node.matches('p,li'))return 'Text';
    return 'Label';
  };
  // a remark for whatever is under the pointer. Each thing keeps the same one, so it doesn't flicker
  const quips={
    Headline:['Subtle was not in the brief.','Yes, it is meant to be that big.','Tall, condensed, and it knows.'],
    Text:['Words. Someone might even read them.','Kerned with love and mild panic.','Read me. I took a while.'],
    Image:['Go on, zoom in. I dare you.','Not one blurry pixel. Right? Right?','A picture. Worth about a thousand px.'],
    Button:['It lives to be pressed.','Please clap. Or click.','Would you look at that affordance.'],
    Link:['Goes somewhere. Promise.','Click me after Esc, I am shy.','Blue and underlined was too easy.'],
    Label:['Tiny, mono, very pleased with itself.','All caps, indoor voice.','Small type with big opinions.'],
    Media:['It moves. Mostly.','Lights, camera, autoplay.']
  };
  // each flower has its own line
  const blooms={
    tulip:'Keeps its petals close.',poppy:'Dramatic. Always has been.',lily:'Six petals, zero chill.',
    cosmos:'Greek for order. Very tidy.',dandelion:'One breath from retirement.',lavender:'Smells great, in theory.'
  };
  const said=new WeakMap();
  let turn=0;
  const quip=node=>{
    if(kind(node)==='Flower')return blooms[node.dataset.bloom||node.dataset.flower]||'No bees were consulted.';
    if(node.closest('.ab-photo'))return 'That’s the guy. Less pixel-perfect in person.';
    if(!said.has(node)){const list=quips[kind(node)];said.set(node,list[turn++%list.length])}
    return said.get(node);
  };

  const hex=colour=>{
    const n=colour.startsWith('rgb')&&colour.match(/[\d.]+/g);
    return n?'#'+n.slice(0,3).map(v=>Math.round(v).toString(16).padStart(2,'0')).join('').toUpperCase():null;
  };
  const row=(name,value,swatch)=>{
    el('k',card,'span').textContent=name;
    const v=el('v',card,'span');
    if(swatch)el('',v,'i').style.background=swatch;
    v.append(value);
  };
  const read=node=>{
    card.replaceChildren();
    const flower=kind(node)==='Flower'&&(node.dataset.bloom||node.dataset.flower);
    el('',el('head',card),'b').textContent=flower||kind(node);
    if(flower){
      row('Style','X-ray botanical');
      row('Medium','Layered SVG');
      const ink=getComputedStyle(html).getPropertyValue('--accent').trim();
      row('Ink',ink.toUpperCase(),ink);
    }else if(hasWords(node)){
      const css=getComputedStyle(node);
      row('Font',`${css.fontFamily.split(',')[0].replace(/"/g,'')} ${Math.round(parseFloat(css.fontSize))}px`);
      const v=hex(css.color);
      if(v)row('Colour',v,css.color);
    }
    el('quip',card).textContent=quip(node);
  };

  const outline=(node,f)=>{
    node.style.translate=`${f.x-f.w/2}px ${f.y-f.h/2}px`;
    node.style.width=`${f.w}px`;node.style.height=`${f.h}px`;
    node.style.rotate=`${f.turn}deg`;
  };
  const measure=(x1,y1,x2,y2)=>{
    const flat=Math.abs(y2-y1)<.5,length=flat?Math.abs(x2-x1):Math.abs(y2-y1);
    if(length<1)return;
    const line=el(`ins-line ${flat?'x':'y'}`,lines);
    line.style.translate=`${Math.min(x1,x2)}px ${Math.min(y1,y2)}px`;
    line.style.width=`${flat?length:1}px`;line.style.height=`${flat?1:length}px`;
    const label=el('ins-px',lines);
    label.textContent=`${Math.round(length)}px`;
    label.style.translate=`calc(${(x1+x2)/2}px - 50%) calc(${(y1+y2)/2}px - 50%)`;
  };
  // from the pinned box a to the hovered box b
  const between=(a,b)=>{
    const holds=(o,i)=>o.left<=i.left&&o.right>=i.right&&o.top<=i.top&&o.bottom>=i.bottom;
    const outer=holds(a,b)?a:holds(b,a)?b:null;
    if(outer){
      const inner=outer===a?b:a,x=inner.left+inner.width/2,y=inner.top+inner.height/2;
      measure(outer.left,y,inner.left,y);measure(inner.right,y,outer.right,y);
      measure(x,outer.top,x,inner.top);measure(x,inner.bottom,x,outer.bottom);
      return;
    }
    const mid=(lo,hi,min,max)=>Math.min(max,Math.max(min,(lo+hi)/2));
    const y=mid(Math.max(a.top,b.top),Math.min(a.bottom,b.bottom),a.top,a.bottom);
    const x=mid(Math.max(a.left,b.left),Math.min(a.right,b.right),a.left,a.right);
    if(b.left>=a.right)measure(a.right,y,b.left,y);
    else if(b.right<=a.left)measure(b.right,y,a.left,y);
    if(b.top>=a.bottom)measure(x,a.bottom,x,b.top);
    else if(b.bottom<=a.top)measure(x,b.bottom,x,a.top);
  };

  // runs every frame while inspecting, because cards float and type moves without the pointer moving
  const draw=()=>{
    if(!on)return;
    frameId=requestAnimationFrame(draw);
    let held=pinned&&pinned.isConnected&&frame(pinned);
    // a pin lets go once it leaves the screen: a gap to something you can't see means nothing
    if(held){const e=edges(held);if(e.bottom<0||e.top>innerHeight){pinned=null;held=null}}
    const node=(at&&pick(at[0],at[1]))||(held?pinned:null);
    hint.textContent=held?'Pinned  ·  Hover something else to measure  ·  Esc to let go':'Hover anything  ·  Click to pin  ·  Esc to flee';
    lines.replaceChildren();
    pin.hidden=!held;
    if(held)outline(pin,held);
    ui.classList.toggle('reading',!!node);
    if(!node){shown='';return}
    const f=frame(node),r=edges(f);
    outline(box,f);
    size.textContent=`${Math.round(f.w)} × ${Math.round(f.h)}`;
    const sw=size.offsetWidth,sh=size.offsetHeight;
    const sx=Math.min(innerWidth-sw-4,Math.max(4,f.x-sw/2)),sy=r.bottom+8+sh<innerHeight?r.bottom+8:Math.max(4,r.top-sh-8);
    size.style.translate=`${sx}px ${sy}px`;
    if(held&&node!==pinned)between(edges(held),r);
    const key=`${node.tagName}${html.dataset.theme}${getComputedStyle(node).color}`;
    if(shown!==key||card.owner!==node){shown=key;card.owner=node;read(node)}
    if(at){
      const w=card.offsetWidth,h=card.offsetHeight;
      const x=Math.max(8,at[0]+20+w>innerWidth-8?at[0]-20-w:at[0]+20);
      let y=Math.max(8,at[1]+24+h>innerHeight-8?at[1]-24-h:at[1]+24);
      // never sit on the size tag
      if(x<sx+sw+6&&x+w>sx-6&&y<sy+sh+6&&y+h>sy-6)y=sy+sh+8+h<innerHeight?sy+sh+8:Math.max(8,sy-h-8);
      card.style.translate=`${x}px ${y}px`;
    }
  };
  const set=next=>{
    on=next;pinned=null;shown='';
    ibtn.setAttribute('aria-pressed',on);
    html.classList.toggle('inspecting',on);
    cancelAnimationFrame(frameId);
    if(on)frameId=requestAnimationFrame(draw);else ui.classList.remove('reading');
  };
  ibtn.addEventListener('click',()=>set(!on));
  addEventListener('keydown',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey||e.target.closest?.('input,textarea,[contenteditable]'))return;
    if(e.key.toLowerCase()==='i')set(!on);
    else if(e.key==='Escape'&&on){if(pinned)pinned=null;else set(false)}
  });
  // while inspecting, a click pins instead of following links, blowing petals or picking cards up
  addEventListener('pointerdown',e=>{if(on&&!ibtn.contains(e.target))e.stopPropagation()},true);
  addEventListener('click',e=>{
    if(!on||ibtn.contains(e.target)||!e.detail)return;
    e.preventDefault();e.stopImmediatePropagation();
    const node=pick(e.clientX,e.clientY);
    pinned=pinned===node?null:node;
    at=[e.clientX,e.clientY];
  },true);
  addEventListener('pointermove',e=>{at=[e.clientX,e.clientY]},{passive:true});
  document.addEventListener('pointerleave',()=>{at=null});
})();

// when the header changes colour its words decode, as the That One's You logo does on hover
const coded=$$('header .who, header .role, header nav a, header #inspectbtn').map(el=>{
  const walk=document.createTreeWalker(el,NodeFilter.SHOW_TEXT),parts=[];
  let at=0;
  while(walk.nextNode()){const node=walk.currentNode;parts.push({node,word:node.data,at});at+=node.data.length}
  return {el,parts,length:at,timer:0};
});
const GLYPHS='ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789*+✦·';
const DECODE_MS=420;
function decode(){
  if(calm)return;
  coded.forEach(item=>{
    const {el,parts,length}=item,start=performance.now();
    clearInterval(item.timer);
    el.classList.add('decoding');
    item.timer=setInterval(()=>{
      // every word finishes in the same short time, however long it is, resolving left to right
      const shown=(performance.now()-start)/DECODE_MS*length*1.25-length*.25,done=shown>=length;
      parts.forEach(({node,word,at})=>{
        node.data=done?word:[...word].map((ch,i)=>ch===' '||at+i<shown?ch:GLYPHS[Math.random()*GLYPHS.length|0]).join('');
      });
      if(done){clearInterval(item.timer);el.classList.remove('decoding')}
    },30);
  });
}

// visitor's clock
const clock=$('#clock');
const tick=()=>clock.textContent=new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit',second:'2-digit'});
tick();setInterval(tick,1000);

// as the loader lifts, each flower grows in from off screen along its own stem, then the words surface.
// Only `transform` is used on the flowers, so the scroll sequence keeps translate, rotate and scale
const emerge=()=>{
  const settle='cubic-bezier(.16,1,.3,1)';
  $$('.corner').forEach((flower,i)=>flower.animate(
    [{transform:`translateY(115%) rotate(${i<2?-16:16}deg) scale(.7)`},{transform:'none'}],
    {duration:1900,delay:250+[0,220,330,110][i],easing:settle,fill:'backwards'}));
  $('.line')?.animate(
    [{opacity:0,transform:'translateY(22px)',filter:'blur(10px)'},{opacity:1,transform:'none',filter:'blur(0px)'}],
    {duration:1300,delay:900,easing:settle,fill:'backwards'});
  // the headline peeking from below fades up with them. `translate` is free: the scroll moves it by `transform`
  $('.big')?.animate([{opacity:0,translate:'0 56px'},{opacity:1,translate:'0 0'}],{duration:1400,delay:1050,easing:settle,fill:'backwards'});
  $('.hint')?.animate([{opacity:0},{opacity:1}],{duration:800,delay:1900,fill:'backwards'});
};
// loading dandelion: on first arrival and on reload, not when moving between pages
const root=document.documentElement,loader=$('.loader');
if(loader&&root.classList.contains('loading')){
  const imgs=$$('.corner img'),t0=Date.now();let done=false,timer;
  // the dandelion: stem first, then its seeds open one after another until the head is full at 100
  const stem=$('.puff .stem'),heart=$('.puff .heart'),seeds=$$('.puff .seed');
  const grow=n=>{
    const up=Math.min(1,n/22),open=Math.max(0,(n-14)/86)*seeds.length;
    if(stem)stem.style.transform=`scaleY(${up})`;
    if(heart)heart.style.transform=`scale(${Math.min(1,Math.max(0,(n-12)/20))})`;
    seeds.forEach((seed,i)=>seed.classList.toggle('open',i<open));
  };
  const finish=()=>{
    if(done)return;done=true;clearInterval(timer);grow(100);
    sessionStorage.setItem('seen','1');
    // hold on the full head for a beat before lifting away
    setTimeout(()=>{loader.classList.add('done');emerge()},700);
    setTimeout(()=>root.classList.remove('loading'),1550);
  };
  grow(1);
  timer=setInterval(()=>{
    const time=Math.min(1,(Date.now()-t0)/2600);
    const ready=imgs.filter(i=>i.complete).length/(imgs.length||1);
    const n=Math.max(1,Math.round(Math.min(time,.4+ready*.6)*100));
    grow(n);
    if(n>=100||Date.now()-t0>4000)finish();
  },30);
}

// intro: one still screen while scrolling types the text, then everything else clears, the tall
// headline rises, and its letters drop to size one after another
const intro=$('.intro');
if(intro&&!calm){
  const stage=$('.stage'),lines=$$('.line'),text=$('.lines'),big=$('.big'),asides=$$('.aside'),corners=$$('.corner'),hint=$('.hint');
  const parts=$$('.part',big);
  // every letter becomes its own element, wherever it sits in the markup
  const spell=(el,make)=>{
    const walk=document.createTreeWalker(el,NodeFilter.SHOW_TEXT),nodes=[];
    while(walk.nextNode())nodes.push(walk.currentNode);
    nodes.forEach(node=>node.replaceWith(...make(node.textContent)));
  };
  parts.forEach(part=>spell(part,text=>[...text].map(ch=>{
    if(ch===' ')return document.createTextNode(' ');
    const i=document.createElement('i');i.textContent=ch;return i;
  })));
  const letters=$$('i',big);

  // CHARACTER: nothing sits quite straight, and a flower opens out of every letter
  const OFF=[[.02,-4],[-.03,3],[.025,-2],[-.02,5],[.085,10],[-.025,-5],[.03,3],[-.015,-3],[.025,4]];
  const loose=$$('.char i',big);
  // a pressed flower stands behind every letter; the two ends get one more, leaning out
  const KINDS=['cosmos','poppy','tulip','lily','cosmos','lavender','poppy','tulip','cosmos'];
  const sprout=(letter,kind,size,lean,delay,low)=>{
    const b=document.createElement('b'),img=document.createElement('img');
    b.className=low?'sprout low':'sprout';b.setAttribute('aria-hidden','true');
    b.style.cssText=`--s:${size};--lean:${lean}deg;--d:${delay}ms`;
    img.dataset.flower=kind;img.alt='';
    img.src=`assets/${document.documentElement.dataset.theme==='dark'?'pink':'red'}/${kind}.svg`;
    b.append(img);letter.append(b);
  };
  loose.forEach((letter,k)=>{
    const [dy,turn]=OFF[k%OFF.length];
    letter.style.setProperty('--dy',`${dy}em`);
    letter.style.setProperty('--r',`${turn}deg`);
    sprout(letter,KINDS[k%KINDS.length],[1.04,.86,1,.9,.94,1.06,.88,1.02,.96][k%9],[-14,8,-5,11,-9,4,-11,7,15][k%9],k*90);
  });
  if(loose.length){
    sprout(loose[0],'poppy',.72,-58,500,true);
    sprout(loose[loose.length-1],'lily',.72,58,900,true);
  }
  // the one that is furthest out owns up when you put it right
  const odd=loose[4];
  if(odd){
    const tag=document.createElement('div');
    tag.className='blow-tag';tag.setAttribute('aria-hidden','true');tag.textContent='Fixed it.';
    document.body.append(tag);
    const hide=()=>tag.classList.remove('on');
    odd.addEventListener('pointermove',e=>{
      if(e.pointerType!=='mouse'||!big.classList.contains('open'))return;
      tag.style.translate=`${e.clientX+16}px ${e.clientY+18}px`;tag.classList.add('on');
    });
    odd.addEventListener('pointerleave',hide);
    addEventListener('scroll',hide,{passive:true});
  }

  // CLARITY: guides drawn at its real cap height and baseline, with its real size in pixels
  const clar=$('.clar',big),guides=document.createElement('span');
  guides.className='measure';guides.setAttribute('aria-hidden','true');
  guides.innerHTML='<b class="top"></b><b class="foot"></b><b class="from"></b><b class="to"></b><span class="wide"></span><span class="high"></span>';
  clar.append(guides);
  const pen=document.createElement('canvas').getContext('2d');
  const measure=()=>{
    const size=parseFloat(getComputedStyle(clar).fontSize),own=$$('i',clar),last=own[own.length-1];
    pen.font=`400 ${size}px "Stint Ultra Condensed"`;
    const t=pen.measureText('H'),up=t.fontBoundingBoxAscent,down=t.fontBoundingBoxDescent;
    const foot=(size-up-down)/2+up,cap=foot-t.actualBoundingBoxAscent;
    const width=last.offsetLeft+last.offsetWidth-own[0].offsetLeft-(parseFloat(getComputedStyle(last).letterSpacing)||0);
    big.style.setProperty('--cap',`${cap}px`);
    big.style.setProperty('--foot',`${foot}px`);
    guides.style.setProperty('--wide',`${width}px`);
    $('.wide',guides).textContent=`${Math.round(width)} px`;
    $('.high',guides).textContent=`${Math.round(t.actualBoundingBoxAscent)} px`;
  };

  // every line after the first is typed; the words keep their place while hidden
  const typed=[];
  lines.slice(1).forEach(line=>{
    const walker=document.createTreeWalker(line,NodeFilter.SHOW_TEXT),nodes=[];
    while(walker.nextNode())nodes.push(walker.currentNode);
    nodes.forEach(node=>node.replaceWith(...[...node.textContent].map(ch=>{
      const s=document.createElement('span');s.textContent=ch;s.style.opacity=0;typed.push(s);return s;
    })));
  });
  const links=$$('a',text).map(a=>({a,from:typed.indexOf(a.querySelector('span'))}));
  lines.forEach(l=>l.classList.add('on'));

  const clamp=v=>Math.min(1,Math.max(0,v));
  const ease=v=>v*v*(3-2*v);
  // the last screen of the hero is spent being covered, so the sequence ends before it
  const work=$('#work');
  const target=()=>clamp((46-intro.getBoundingClientRect().top)/(intro.offsetHeight-stage.offsetHeight+parseFloat(getComputedStyle(work).marginTop)));
  // how far the work sheet has come up over the hero; the letters keep moving for all of it
  const cover=()=>clamp((innerHeight-work.getBoundingClientRect().top)/(innerHeight-46));
  let p=target(),risen=cover(),raf=0;
  // 5. letters swap typeface and case, then break out of the line
  const faces=[['"Stint Ultra Condensed",serif',400],['"Xanh Mono",monospace',400],['Alegreya,serif',900],['Alegreya,serif',700],['"DM Mono",monospace',400],['Alegreya,serif',400]];
  // a repeatable random number, so scrolling back retraces the same path
  const rand=(i,k)=>{const x=Math.sin(i*127.1+k*311.7)*43758.5453;return x-Math.floor(x)};

  // around each pressed flower: stems that curl, with leaves along them.
  // Drawn in a box 1000 units to the letter's em, half behind the letter and half across it
  const NS='http://www.w3.org/2000/svg';
  const shape=(tag,attrs,into)=>{
    const el=document.createElementNS(NS,tag);
    for(const key in attrs)el.setAttribute(key,attrs[key]);
    if(into)into.append(el);
    return el;
  };
  const along=(q,t)=>[0,1].map(i=>(1-t)**3*q[0][i]+3*(1-t)**2*t*q[1][i]+3*(1-t)*t*t*q[2][i]+t**3*q[3][i]);
  const heading=(q,t)=>{const a=along(q,Math.max(0,t-.01)),b=along(q,Math.min(1,t+.01));return Math.atan2(b[1]-a[1],b[0]-a[0])};
  const f1=n=>n.toFixed(1);
  // a thing that pops open at a point on the vine
  const bud=(svg,[x,y],angle,delay)=>{
    const at=shape('g',{transform:`translate(${f1(x)} ${f1(y)}) rotate(${f1(angle)})`},svg),grow=shape('g',{class:'grow'},at);
    grow.style.setProperty('--d',`${Math.round(delay)}ms`);
    return grow;
  };
  const leaf=(svg,point,angle,size,delay)=>{
    size*=1.22;
    const g=bud(svg,point,angle,delay),n=size/100;
    shape('path',{class:'leaf',d:`M0 0C${22*n} ${-40*n} ${70*n} ${-36*n} ${size} 0C${70*n} ${36*n} ${22*n} ${40*n} 0 0Z`},g);
    // a second, narrower layer makes the middle read denser, as it does in the pressed petals
    shape('path',{class:'leaf',d:`M0 0C${28*n} ${-19*n} ${68*n} ${-17*n} ${92*n} 0C${68*n} ${17*n} ${28*n} ${19*n} 0 0Z`},g);
    let veins=`M0 0Q${50*n} ${-4*n} ${94*n} 0`;
    [18,36,54,70].forEach(x=>[-1,1].forEach(side=>{veins+=`M${x*n} ${-1.5*n}Q${(x+10)*n} ${side*7*n} ${(x+17)*n} ${side*(x<54?19:13)*n}`}));
    shape('path',{class:'rib',d:veins},g);
  };
  // one stem, ending in a curl
  const stem=(svg,q,curl,delay)=>{
    let d=`M${q[0].map(f1)}C${q[1].map(f1)} ${q[2].map(f1)} ${q[3].map(f1)}`;
    if(curl){
      const dir=heading(q,1),r=curl.size,turn=curl.way;
      const cx=q[3][0]+Math.cos(dir+turn*Math.PI/2)*r,cy=q[3][1]+Math.sin(dir+turn*Math.PI/2)*r;
      const from=dir-turn*Math.PI/2;
      for(let i=1;i<=26;i++){
        const t=i/26,a=from+turn*t*Math.PI*1.75,rr=r*(1-t*.68);
        d+=`L${f1(cx+Math.cos(a)*rr)} ${f1(cy+Math.sin(a)*rr)}`;
      }
    }
    shape('path',{class:'stem',d,pathLength:1},svg).style.setProperty('--d',`${Math.round(delay)}ms`);
  };
  let grown='';
  const grow=()=>{
    measure();
    const size=parseFloat(getComputedStyle(clar).fontSize);
    // iPhone Safari fires "resize" each time its toolbar slides; only redraw when the letters really change
    const shape_=`${size} ${loose.map(l=>l.offsetWidth).join()}`;
    if(shape_===grown)return;
    grown=shape_;
    const cap=parseFloat(big.style.getPropertyValue('--cap'))/size*1000,foot=parseFloat(big.style.getPropertyValue('--foot'))/size*1000;
    loose.forEach((letter,k)=>{
      $$('.vine',letter).forEach(old=>old.remove());
      const back=shape('svg',{class:'vine back',viewBox:'0 0 1000 1000','aria-hidden':'true'});
      const front=shape('svg',{class:'vine',viewBox:'0 0 1000 1000','aria-hidden':'true'});
      const half=letter.offsetWidth/size*500,side=k%2?1:-1,delay=k*110,tall=foot-cap;
      const r=n=>rand(k,n+60);
      // up and over the top of the letter
      const start=[500-side*half*.55,cap+tall*(.45+r(1)*.4)];
      const tip=[500+side*(110+r(2)*150),cap-(30+r(3)*100)];
      const up=[start,[start[0]+side*(230+r(4)*90),start[1]-tall*.3],[tip[0]-side*(240+r(5)*80),tip[1]+190],tip];
      const over=k%2?back:front,under=k%2?front:back;
      stem(over,up,{size:30+r(6)*18,way:side},delay);
      [.3,.55,.8].forEach((t,i)=>{
        const way=(i%2?1:-1)*side;
        leaf(over,along(up,t),heading(up,t)*180/Math.PI+way*(48+r(7+i)*25),112+r(10+i)*70-i*14,delay+1600*t);
      });
      // a second shoot from the foot, on most letters
      if(k%3!==1){
        const low=[500+side*half*.5,foot-tall*(.08+r(15)*.2)];
        const end=[500-side*(90+r(16)*120),foot+30+r(17)*80];
        const down=[low,[low[0]-side*150,low[1]+170],[end[0]+side*170,end[1]+60],end];
        stem(under,down,{size:26+r(18)*16,way:-side},delay+300);
        [.4,.72].forEach((t,i)=>leaf(under,along(down,t),heading(down,t)*180/Math.PI+(i?1:-1)*side*60,92+r(19+i)*55,delay+300+1500*t));
      }
      letter.prepend(back);
      letter.append(front);
    });
  };

  // spread the landing columns so letters don't pile up
  const slots=letters.map((_,i)=>i).sort((a,b)=>rand(a,9)-rand(b,9));
  let spots=null;
  const settle=()=>{
    if(spots)letters.forEach(l=>{l.style.width=l.style.textAlign=l.style.fontFamily=l.style.fontWeight=l.style.textTransform='';l.dataset.face=''});
    spots=null;
  };
  const scatter=(wild,H,on)=>{
    if(!wild){settle();return}
    const W=stage.offsetWidth;
    if(!spots){
      // hold each slot at its width so changing typeface doesn't shove the others
      const widths=letters.map(l=>l.offsetWidth),box=stage.getBoundingClientRect();
      spots=letters.map(l=>{
        const parent=l.offsetParent.getBoundingClientRect();
        return [parent.left-box.left+l.offsetLeft+l.offsetWidth/2,parent.top-box.top+l.offsetTop+l.offsetHeight/2];
      });
      letters.forEach((l,i)=>{l.style.width=`${widths[i]}px`;l.style.textAlign='center'});
    }
    letters.forEach((l,i)=>{
      // each letter changes face at its own moment, at most twice, never all together
      const swaps=(wild>.05+rand(i,1)*.3?1:0)+(wild>.45+rand(i,2)*.4?1:0);
      const key=swaps?`${swaps}`:'';
      if((l.dataset.face||'')!==key){
        l.dataset.face=key;
        const face=swaps?faces[Math.floor(rand(i,swaps+20)*faces.length)]:null;
        l.style.fontFamily=face?face[0]:'';
        l.style.fontWeight=face?face[1]:'';
        l.style.textTransform=face&&rand(i,swaps+40)<.35?'lowercase':'';
      }
      const [x,y]=spots[i];
      const fly=ease(clamp((wild-.12-rand(i,6)*.18)/.7));
      const col=slots.indexOf(i);
      const tx=W*(.07+.86*(col+.5)/letters.length),ty=H*(.14+.72*rand(i,3));
      // a slow drift that grows and fades with the scroll, with no jumps
      const sway=Math.sin(Math.PI*clamp(wild*1.6))*(1-fly);
      const dx=(tx-x)*fly+Math.sin(wild*9+i*1.7)*8*sway;
      const dy=(ty-y)*fly+Math.sin(wild*11+i*2.3)*28*sway;
      const turn=(rand(i,4)-.5)*150*fly+Math.sin(wild*8+i)*10*sway;
      const size=1+(rand(i,5)*1.7-.3)*fly;
      // past the landing they float on up, each its own way, so nothing freezes under the rising sheet
      const ox=(rand(i,60)-.5)*W*.16*on,oy=-H*(.1+rand(i,61)*.34)*on;
      const spin=(rand(i,62)-.5)*130*on,grown=1+(rand(i,63)-.35)*.3*on;
      l.style.transform=`translate3d(${dx+ox}px,${dy+oy}px,0) rotate(${turn+spin}deg) scale(${size*grown})`;
    });
  };
  const PEEK=.13;
  const draw=()=>{
    const H=stage.offsetHeight;
    // m runs the sequence up to the settled headline. It then holds still, so it can be read,
    // for more than a screen of scrolling before wild takes it apart
    const m=clamp(p/.607),wild=clamp((p-.753)/.247);
    // 1. type the text
    const count=Math.round(clamp((m-.03)/.39)*typed.length);
    typed.forEach((s,i)=>s.style.opacity=i<count?1:0);
    links.forEach(({a,from})=>{
      const shown=count>from;
      a.style.borderColor=a.style.textDecorationColor=shown?'':'transparent';
      a.style.pointerEvents=shown?'':'none';
    });
    const drop=(text.offsetHeight-lines[0].offsetHeight)/2*(1-ease(clamp((m-.03)/.3)));
    text.style.transform=`translate(-50%,calc(-50% + ${drop}px))`;
    // 2. text and pictures blur away where they are
    const gone=ease(clamp((m-.46)/.09));
    corners.forEach((el,i)=>{
      const t=ease(clamp((m-.32-i*.028)/.25)),side=i<2?-1:1;
      el.style.translate=t?`${side*t*20}vw ${-t*(5+i%2*5)}vh`:'';
      el.style.scale=t?1+t*.14:'';
      el.style.rotate=t?`calc(var(--tilt) + ${side*t*18}deg)`:'';
      el.style.opacity=1-t*t*(3-2*t);
      el.style.visibility=t<1?'':'hidden';
    });
    text.style.opacity=1-gone;
    text.style.filter=gone?`blur(${gone*14}px)`:'';
    text.style.visibility=gone<1?'':'hidden';
    // 3. as the text starts to blur, the peeking headline starts rising to the middle
    const stacked=getComputedStyle(parts[0]).display==='block';
    const line=parts[0].offsetHeight,tall=Math.max(2,H*(stacked?.5:1.08)/line);
    const rise=ease(clamp((m-.46)/.22));
    big.style.opacity=1;
    // before it rises, the tops of the first word stand about an eighth of the screen high, whatever the screen
    const poster=big.parentElement;
    const capTop=H/2-poster.offsetHeight/2+big.offsetTop+line-.83*Math.max(line*2,H*.5);
    big.style.transform=`translateY(${(1-rise)*(H*(1-PEEK)-capTop)}px)`;
    // 4. each letter drops to size in turn, which makes the staircase
    const step=.17/letters.length;
    letters.forEach((l,i)=>{
      const t=ease(clamp((m-.72-i*step)/.07));
      const s=tall+(1-tall)*t;
      const dir=stacked?(parts[0].contains(l)?-1:1):0;
      l.style.letterSpacing=`${.08-.07*t}em`;
      l.dataset.base=`translateY(${dir*(s-1)*line/2}px) scaleY(${s})`;
      l.style.transform=l.dataset.base;
    });
    // the word spaces tighten along with the letters
    const q=ease(clamp((m-.72)/.24));
    big.style.letterSpacing=`${.08-.07*q}em`;
    big.style.marginRight=`${-(.08-.07*q)}em`;
    // 5. the two small lines fade up quietly; the headline has enough going on
    const a=ease(clamp((m-.91)/.085));
    asides.forEach(el=>{
      el.style.opacity=a*(1-clamp(wild*4));
      el.style.transform=a<1?`translateY(${((1-a)*22).toFixed(1)}px)`:'';
    });
    // 6. flowers open as the letters land; the guides snap in, and let go once things fly apart
    big.classList.toggle('open',m>.91);
    measure();
    big.classList.toggle('ruled',m>.95&&!wild);
    // the float starts a little before the landing so the two run into each other
    scatter(wild,H,clamp((wild-.65)/.35)*.25+risen);
    hint.style.opacity=m>.95?0:1;
  };
  // glide towards the scroll position so wheel steps don't jerk
  let last=0;
  const frame=t=>{
    raf=0;
    const dt=Math.min(64,t-(last||t-16));last=t;
    const to=target(),over=cover(),ease_=1-Math.pow(.91,dt/16);
    p+=(to-p)*ease_;risen+=(over-risen)*ease_;
    if(Math.abs(to-p)<.0005&&Math.abs(over-risen)<.0005){p=to;risen=over;last=0}else kick();
    draw();
  };
  const kick=()=>{if(!raf)raf=requestAnimationFrame(frame)};
  addEventListener('scroll',kick,{passive:true});
  // as the black sheet rises, the hero draws back
  const recede=()=>{
    const c=clamp((innerHeight-work.getBoundingClientRect().top)/(innerHeight-46));
    stage.style.transform=c?`scale(${1-.12*c})`:'';
    stage.parentElement.classList.toggle('receding',c>0);
    // the header turns black with the frame, for as long as black sits under it
    const dark=c>.02&&work.getBoundingClientRect().bottom>46;
    if(dark!==$('header').classList.contains('dark')){$('header').classList.toggle('dark',dark);decode()}
  };
  addEventListener('scroll',recede,{passive:true});addEventListener('resize',recede);recede();
  addEventListener('resize',()=>{settle();p=target();risen=cover();draw()});
  ['400 40px "Stint Ultra Condensed"','400 40px "Xanh Mono"','900 40px Alegreya','400 40px Alegreya','700 40px Alegreya','400 40px "DM Mono"'].forEach(f=>document.fonts.load(f));
  document.fonts.ready.then(draw);draw();
  // the guides and the flowers are placed from the real letter shapes, so draw again once the face is in
  document.fonts.load('400 40px "Stint Ultra Condensed"').then(()=>{grow();draw()});
  addEventListener('resize',grow);
}

// work: endless reel and scroll-driven index
const pin=$('.pin');
if(pin){
  const reel=$('.reel'),track=$('.track'),index=$('.index'),n=+pin.dataset.count;
  const originals=$$('.card',track);
  if(!calm){
    // two extra copies so the strip never runs out
    for(let k=0;k<2;k++)originals.forEach(c=>{const d=c.cloneNode(true);d.tabIndex=-1;d.setAttribute('aria-hidden','true');track.append(d)});
  }
  const cards=$$('.card',track);
  const progress=el=>{const r=el.getBoundingClientRect();return Math.min(1,Math.max(0,(98-r.top)/(r.height-(innerHeight-98))))};
  let set=0,drag=0,speed=0,pos=null,last=0,raf=0,down=null,moved=0;
  const paint=()=>{
    const x=-(((pos%set)+set)%set);
    track.style.transform=`translate3d(${x}px,0,0)`;
  };
  const frame=t=>{
    raf=0;
    const dt=Math.min(64,t-(last||t-16));last=t;
    if(down===null&&Math.abs(speed)>.1){drag+=speed*dt/16;speed*=Math.pow(.93,dt/16)}else if(down===null)speed=0;
    const target=progress(reel)*set+drag;
    pos=pos===null?target:pos+(target-pos)*(1-Math.pow(.88,dt/16));
    paint();
    if(Math.abs(target-pos)>.5||speed)kick();else last=0;
  };
  const kick=()=>{if(!raf&&!calm&&set)raf=requestAnimationFrame(frame)};
  const measure=()=>{if(calm||!cards[n])return;set=cards[n].offsetLeft-cards[0].offsetLeft;kick()};

  pin.addEventListener('pointerdown',e=>{if(calm||e.button)return;down=e.clientX;moved=0;speed=0});
  addEventListener('pointermove',e=>{
    if(down===null)return;
    const d=down-e.clientX;down=e.clientX;moved+=Math.abs(d);drag+=d;speed=d;
    if(moved>4)pin.classList.add('dragging');
    kick();
  });
  const release=()=>{if(down===null)return;down=null;pin.classList.remove('dragging');kick()};
  addEventListener('pointerup',release);addEventListener('pointercancel',release);
  pin.addEventListener('click',e=>{if(moved>8){e.preventDefault();moved=0}},true);
  pin.addEventListener('dragstart',e=>e.preventDefault());
  pin.addEventListener('wheel',e=>{if(!calm&&Math.abs(e.deltaX)>Math.abs(e.deltaY)){e.preventDefault();drag+=e.deltaX;kick()}},{passive:false});
  // keyboard focus brings a card into view
  originals.forEach(c=>c.addEventListener('focus',()=>{
    if(calm||!c.matches(':focus-visible'))return;
    pin.scrollLeft=0;speed=0;
    drag+=c.offsetLeft-24-((((pos||0)%set)+set)%set);kick();
  }));

  // index
  const links=$$('.ilist a'),covers=$$('.icovers a');
  // the chosen name decodes like the header does. Letters stay in their own case, so it keeps its shape
  const CAPS='ABCDEFGHJKLMNPQRSTUVXYZ',SMALL='abcdefghknopqrsuvxyz',DIGITS='0123456789';
  const pick=set=>set[Math.random()*set.length|0];
  const timers=new Map();
  const scramble=a=>{
    if(calm)return;
    const word=a.textContent,start=performance.now();
    clearInterval(timers.get(a));
    const step=()=>{
      const shown=(performance.now()-start)/DECODE_MS*word.length*1.25-word.length*.25;
      if(shown>=word.length){clearInterval(timers.get(a));a.classList.remove('decoding');return}
      a.dataset.code=[...word].map((ch,i)=>i<shown||!/[a-z0-9]/i.test(ch)?ch:/[0-9]/.test(ch)?pick(DIGITS):ch===ch.toUpperCase()?pick(CAPS):pick(SMALL)).join('');
      a.classList.add('decoding');
    };
    timers.set(a,setInterval(step,30));
    step();
  };
  let active=-1,hold=false,top=0;
  // the next cover wipes over the last, from below going down the list and from above going back,
  // while its picture settles from slightly larger and the old one drifts away underneath
  const turn=(next,last,dir)=>{
    const timing={duration:750,easing:'cubic-bezier(.76,0,.18,1)'};
    next.animate([{clipPath:dir>0?'inset(100% 0 0 0)':'inset(0 0 100% 0)'},{clipPath:'inset(0 0 0 0)'}],timing);
    $('img',next).animate([{translate:`0 ${dir*14}%`,scale:'1.25'},{translate:'0 0',scale:'1'}],timing);
    $('img',last).animate([{translate:'0 0'},{translate:`0 ${-dir*12}%`}],timing);
  };
  const show=i=>{
    if(i===active)return;
    const was=active;active=i;
    links.forEach((a,k)=>a.classList.toggle('on',k===i));
    covers.forEach((a,k)=>a.classList.toggle('on',k===i));
    covers[i].style.zIndex=++top;
    if(was>=0&&!calm)turn(covers[i],covers[was],Math.sign(i-was));
    scramble(links[i]);
  };
  // a fast scroll still goes through the names one by one, each staying long enough to be seen
  const DWELL=420;
  let turned=0,waiting=0;
  const follow=()=>{
    if(hold||waiting||!index.offsetHeight)return;
    const goal=Math.min(n-1,Math.floor(progress(index)*n));
    if(goal===active)return;
    const rest=turned+DWELL-performance.now();
    if(rest>0){waiting=setTimeout(()=>{waiting=0;follow()},rest);return}
    turned=performance.now();show(active+Math.sign(goal-active));follow();
  };
  links.forEach((a,i)=>{
    a.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'){hold=true;if(i===active)scramble(a);else show(i)}});
    a.addEventListener('pointerleave',()=>hold=false);
    a.addEventListener('focus',()=>show(i));
  });
  show(0);

  addEventListener('scroll',()=>{kick();follow()},{passive:true});
  addEventListener('resize',measure);addEventListener('load',measure);measure();

  $$('[data-view]').forEach(button=>button.addEventListener('click',()=>{
    document.body.classList.toggle('list',button.dataset.view==='list');
    $$('[data-view]').forEach(x=>x.setAttribute('aria-pressed',x===button));
    $('#work').scrollIntoView({behavior:'instant'});
    measure();follow();
  }));
}

// statement and process: the line types in dead centre and lifts, then scrolling moves along the steps
const st=$('[data-type]');
if(st&&!calm){
  const walk=document.createTreeWalker(st,NodeFilter.SHOW_TEXT),nodes=[];
  while(walk.nextNode())if(walk.currentNode.data.trim())nodes.push(walk.currentNode);
  const chars=nodes.flatMap(node=>{
    const spans=[...node.data].map(ch=>{const s=document.createElement('span');s.textContent=ch;s.style.opacity=0;return s});
    node.replaceWith(...spans);
    return spans;
  });
  const section=st.closest('section'),track=$('.strack',section),items=$$('.step',track),n=items.length,more=$('.more',section);
  section.classList.add('live');
  // scroll positions, counted in screen heights from where typing begins
  const START=.55,FIRST=1.9,EACH=.5;
  let on=0,up=false;
  const place=()=>{
    const pad=parseFloat(getComputedStyle($('header')).paddingLeft),wideScreen=innerWidth>860;
    const anchor=wideScreen?innerWidth/2:pad,wide=$('.sbody',track).offsetWidth+(wideScreen?96:48);
    const narrow=items.map(el=>$('button',el).offsetWidth+(wideScreen?72:32));
    items.forEach((el,i)=>{
      let x=anchor;
      if(i<on)for(let k=i;k<on;k++)x-=narrow[k];
      if(i>on){x+=wide;for(let k=on+1;k<i;k++)x+=narrow[k]}
      el.style.transform=`translateX(${x}px)`;
      el.classList.toggle('on',i===on);
    });
    more.classList.toggle('in',on===n-1);
    // on phones the row is only as tall as its longest step, so the whole group sits in the middle
    track.style.height=wideScreen?'':Math.max(...items.map(el=>el.offsetHeight))+'px';
  };
  const read=()=>{
    const u=(innerHeight*START-section.getBoundingClientRect().top)/innerHeight;
    const count=Math.round(Math.min(1,Math.max(0,u/1.3))*chars.length);
    chars.forEach((s,i)=>s.style.opacity=i<count?1:0);
    // while the steps are away the words sit in the middle of the screen. The move up is one glide
    // of its own, however fast the page is scrolled, and the steps fade in as it settles
    up=u>(up?1.38:1.45);
    const drop=up?0:st.parentElement.clientHeight/2-(st.offsetTop+st.offsetHeight/2);
    st.style.transform=`translateY(${drop}px)`;
    track.classList.toggle('wait',!up);
    goal=Math.min(n-1,Math.max(0,Math.round((u-FIRST)/EACH)));
    walk1();
  };
  let goal=0,moved=0,waiting=0;
  const DWELL=260;
  const walk1=()=>{
    if(waiting||goal===on)return;
    const rest=moved+DWELL-performance.now();
    if(rest>0){waiting=setTimeout(()=>{waiting=0;walk1()},rest);return}
    on+=Math.sign(goal-on);moved=performance.now();place();walk1();
  };
  // where the page has to be for step i to be the chosen one
  const spot=i=>section.getBoundingClientRect().top+scrollY-innerHeight*(START-FIRST-i*EACH);
  const goTo=i=>scrollTo({top:spot(i),behavior:'smooth'});
  items.forEach((el,i)=>$('button',el).addEventListener('click',()=>goTo(i)));
  let busy=0,lastTime=0,lastSize=0;
  addEventListener('wheel',e=>{
    if(e.ctrlKey||Math.abs(e.deltaY)<=Math.abs(e.deltaX))return;
    const now=performance.now(),px=e.deltaY*(e.deltaMode===1?40:1),size=Math.abs(px),dir=Math.sign(px);
    // a new push, as opposed to the fading tail of the last one
    const fresh=now-lastTime>140||size>lastSize*1.15+4||(size>=50&&size>=lastSize);
    lastTime=now;lastSize=size;
    const first=spot(0),last=spot(n-1),y=scrollY,inside=y>=first-4&&y<=last+4;
    const entering=dir>0?y<first-4&&y+px>=first:y>last+4&&y+px<=last;
    if(!inside&&!entering)return;
    if(now<busy){e.preventDefault();return}
    let next;
    if(entering)next=dir>0?0:n-1;
    else{
      if(!fresh){e.preventDefault();return}
      next=Math.round((y-first)/(innerHeight*EACH))+dir;
      // past either end the page scrolls on as usual
      if(next<0||next>n-1)return;
    }
    e.preventDefault();
    busy=now+650;
    goTo(next);
  },{passive:false});
  addEventListener('scroll',read,{passive:true});
  addEventListener('resize',()=>{place();read()});
  document.fonts.ready.then(()=>{place();read()});place();read();
  // glide only from here on, so the words don't slide into place as the page opens
  requestAnimationFrame(()=>requestAnimationFrame(()=>section.classList.add('glide')));
}

// coming to the home page from another one: no loader, but the flowers still grow in
if($('.corner')&&root.classList.contains('arrive')&&!root.classList.contains('loading')&&!location.hash&&scrollY<40)emerge();

// playground: pick the pieces up and move them; a drag never counts as a click
(()=>{
  const pieces=$$('.pg .pcard');
  if(!pieces.length)return;
  const table=$('.pg'),desk=matchMedia('(min-width: 861px)');
  let top=1;
  pieces.forEach(piece=>{
    let from=null,dragged=false,x=0,y=0,lean=0;
    const rest=parseFloat(getComputedStyle(piece).rotate)||0;
    piece.addEventListener('dragstart',e=>e.preventDefault());
    piece.addEventListener('pointerdown',e=>{
      // a finger scrolls the page; only a mouse or pen picks pieces up
      if(!desk.matches||e.button||e.pointerType==='touch')return;
      dragged=false;
      from={px:e.clientX,py:e.clientY,x,y,last:e.clientX,
        minX:x-piece.offsetLeft-piece.offsetWidth*.5,maxX:x+table.clientWidth-piece.offsetLeft-piece.offsetWidth*.5,
        minY:y-piece.offsetTop,maxY:y+table.clientHeight-piece.offsetTop-80};
      piece.style.zIndex=++top;
      // follow the pointer from the window, so a quick flick can't slip off the card
      addEventListener('pointermove',move);
      addEventListener('pointerup',drop);
      addEventListener('pointercancel',drop);
    });
    const move=e=>{
      if(!from)return;
      if(!e.buttons){drop();return}
      const dx=e.clientX-from.px,dy=e.clientY-from.py;
      if(!dragged){
        if(Math.hypot(dx,dy)<6)return;
        dragged=true;piece.classList.add('held');
      }
      x=Math.min(from.maxX,Math.max(from.minX,from.x+dx));
      y=Math.min(from.maxY,Math.max(from.minY,from.y+dy));
      // it swings a little with the direction it is carried
      lean+=((e.clientX-from.last)*.5-lean)*.2;from.last=e.clientX;
      piece.style.translate=`${x}px ${y}px`;
      if(!calm)piece.style.rotate=`${rest+Math.max(-9,Math.min(9,lean))}deg`;
    };
    const drop=()=>{
      from=null;lean=0;piece.classList.remove('held');piece.style.rotate='';
      removeEventListener('pointermove',move);
      removeEventListener('pointerup',drop);
      removeEventListener('pointercancel',drop);
    };
    piece.addEventListener('click',e=>{if(dragged){e.preventDefault();e.stopPropagation();dragged=false}},true);
  });
  desk.addEventListener('change',()=>pieces.forEach(p=>p.style.translate=p.style.zIndex=''));

  // as the page scrolls, cards swing up from below (the outer columns fan in from the sides),
  // then drift at their column's speed
  if(calm)return;
  let queued=false;
  const drift=()=>{
    queued=false;
    const edge=table.getBoundingClientRect().top;
    pieces.forEach(p=>{
      const at=edge+p.offsetTop,off=at+p.offsetHeight/2-innerHeight/2;
      // how far it still has to come: 1 as it appears at the bottom, 0 once it is half way up
      const away=Math.pow(1-Math.min(1,Math.max(0,(innerHeight-at)/(innerHeight*.5))),2);
      const wide=desk.matches;
      const side=wide?Math.round((p.offsetLeft+p.offsetWidth/2)/table.clientWidth*2-1):0;
      const x=side*away*table.clientWidth*.09,y=(wide?off*p.dataset.speed:0)+away*70;
      p.style.transform=`translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0) rotate(${(side*away*9).toFixed(2)}deg) scale(${(1-away*.22).toFixed(3)},${(1-away*.32).toFixed(3)})`;
    });
  };
  const ask=()=>{if(!queued){queued=true;requestAnimationFrame(drift)}};
  addEventListener('scroll',ask,{passive:true});
  addEventListener('resize',ask);
  drift();
})();

// playground: the navbar turns dark while Human to Rocky is under it, as it does with the work section on Home
(()=>{
  const sheet=$('.rocky'),bar=$('header');
  if(!sheet||!bar)return;
  const check=()=>{
    const r=sheet.getBoundingClientRect(),dark=r.top<=46&&r.bottom>46;
    if(dark!==bar.classList.contains('dark')){bar.classList.toggle('dark',dark);decode()}
  };
  addEventListener('scroll',check,{passive:true});addEventListener('resize',check);check();
})();

// playground: the two projects carry the same hover tag as the hero flowers
(()=>{
  const projects=$$('.pg article.pcard');
  if(!projects.length)return;
  const tag=document.createElement('div');
  tag.className='blow-tag mono';tag.setAttribute('aria-hidden','true');tag.textContent='Enlighten me';
  document.body.append(tag);
  const hide=()=>tag.classList.remove('on');
  projects.forEach(card=>{
    card.addEventListener('pointermove',e=>{
      // not for fingers, and out of the way while a card is being carried
      if(e.pointerType!=='mouse'||e.buttons){hide();return}
      tag.style.translate=`${Math.min(e.clientX+16,innerWidth-tag.offsetWidth-8)}px ${e.clientY+18}px`;
      tag.classList.add('on');
    });
    card.addEventListener('pointerdown',hide);
    card.addEventListener('pointerleave',hide);
  });
  addEventListener('scroll',hide,{passive:true});
})();

// about: the apps that aren't ready say so. Hover or focus one, or tap it on a phone
(()=>{
  const words=$$('.wip');
  if(!words.length)return;
  const tag=document.createElement('div');
  tag.className='blow-tag two mono';tag.setAttribute('aria-hidden','true');
  document.body.append(tag);
  // each word can carry its own line, written with | where it should break
  const say=word=>{
    const text=(word.dataset.tip||'Give me some time bro,|it\u2019s still under work').replace('|','\n');
    tag.textContent=text;tag.classList.toggle('two',text.includes('\n'));
  };
  let timer=0;
  const hide=()=>{clearTimeout(timer);tag.classList.remove('on')};
  const show=(x,y)=>{
    clearTimeout(timer);
    tag.style.translate=`${Math.max(8,Math.min(x,innerWidth-tag.offsetWidth-8))}px ${y}px`;
    tag.classList.add('on');
  };
  words.forEach(word=>{
    const under=()=>{say(word);const r=word.getBoundingClientRect();show(r.left,r.bottom+10)};
    word.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'){say(word);show(e.clientX+16,e.clientY+18)}});
    word.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')hide()});
    word.addEventListener('click',()=>{under();timer=setTimeout(hide,2600)});
    word.addEventListener('focus',()=>{if(word.matches(':focus-visible'))under()});
    word.addEventListener('blur',hide);
  });
  addEventListener('scroll',hide,{passive:true});
})();

// land on the right section when arriving from another page
if(location.hash)addEventListener('load',()=>document.getElementById(location.hash.slice(1))?.scrollIntoView({behavior:'instant'}));

// about: the story lights up word by word as it is scrolled through
(()=>{
  const paragraphs=$$('[data-words]');
  if(!paragraphs.length||calm)return;
  const groups=paragraphs.map(p=>{
    const words=[];
    let open=null;
    const add=piece=>{
      if(!open){open=document.createElement('span');open.className='w';words.push(open)}
      open.append(piece);
    };
    [...p.childNodes].forEach(node=>{
      if(node.nodeType!==3)return add(node);
      node.data.split(' ').forEach((text,i)=>{if(i)open=null;if(text)add(text)});
    });
    p.replaceChildren(...words.flatMap((s,i)=>i?[' ',s]:[s]));
    return {p,words};
  });
  // one reading line for the whole page: a word is lit once it has passed it, so nothing lower down
  // can light before something above. Along a line the words light from left to right
  const words=groups.flatMap(g=>g.words);
  const read=()=>{
    // near the very end the line slides to the foot of the screen, so the last words still light
    const left=document.documentElement.scrollHeight-innerHeight-scrollY;
    const line=innerHeight*.72+Math.max(0,innerHeight*.28-left);
    words.forEach(w=>{
      const r=w.getBoundingClientRect(),p=w.parentElement.getBoundingClientRect();
      // the last paragraph is read right where it sits: it is all lit by the time its title is in view
      const at=w.closest('.ab-life')?innerHeight*.93:line;
      w.classList.toggle('lit',r.top+(r.left-p.left)/p.width*r.height<at);
    });
  };
  addEventListener('scroll',read,{passive:true});
  addEventListener('resize',read);
  read();
})();

// playground: the title behind the work starts tall and, as you scroll,
// each letter shrinks in turn, like the word on the about page
(()=>{
  const word=$('.pg-title');
  if(!word||calm)return;
  const back=word.parentElement,table=$('.pg'),desk=matchMedia('(min-width: 861px)');
  word.setAttribute('aria-label',word.textContent);
  const letters=[...word.textContent].map(ch=>{const i=document.createElement('i');i.textContent=ch;i.setAttribute('aria-hidden','true');return i});
  word.replaceChildren(...letters);
  word.classList.add('live');
  const clamp=v=>Math.min(1,Math.max(0,v)),ease=v=>v*v*(3-2*v);
  let tall=1,small=1,lift=0,drop=0,p=0,raf=0,last=0;
  const measure=()=>{
    letters.forEach(l=>l.style.transform='');
    const style=getComputedStyle(word),c=document.createElement('canvas').getContext('2d');
    c.font=`400 ${style.fontSize} "Stint Ultra Condensed"`;
    const cap=c.measureText('E').actualBoundingBoxAscent||parseFloat(style.fontSize)*.68;
    // stretch around the middle of the capitals, and hold that middle at the middle of the screen
    const probe=document.createElement('b');
    probe.style.cssText='display:inline-block;width:0;height:0';
    letters[0].append(probe);
    const inLetter=probe.getBoundingClientRect().top-cap/2-letters[0].getBoundingClientRect().top;
    probe.remove();
    // read from the layout, which the letters' fly-in doesn't move
    const box=back.getBoundingClientRect();
    lift=box.height/2-(letters[0].offsetTop+inLetter);
    small=desk.matches?1:1.26;
    // it starts at the height the title has always had
    tall=desk.matches?1.9:2.4;
    // on a short, wide screen that would run into the headline: start lower, and shorter only if it must
    drop=0;
    if(desk.matches){
      const line=$('.pg-line'),roof=line.offsetTop+line.offsetHeight+24,floor=box.height-16,mid=box.height/2;
      if(mid-cap*tall/2<roof){
        tall=Math.max(small,Math.min(tall,(floor-roof)/cap));
        drop=Math.max(0,Math.min(roof+cap*tall/2,floor-cap*tall/2)-mid);
      }
    }
    letters.forEach(l=>l.style.transformOrigin=`50% ${inLetter}px`);
  };
  const draw=()=>{
    const step=.5/letters.length;
    letters.forEach((l,i)=>{
      const t=ease(clamp((p-i*step)/.5));
      // a lowered title rises back to the middle as it comes down to size
      l.style.transform=`translateY(${lift+drop*(1-t)}px) scaleY(${tall+(small-tall)*t})`;
    });
  };
  // the whole word has come down after about a screen and a half of scrolling
  const target=()=>clamp((46-table.getBoundingClientRect().top)/(innerHeight*1.5));
  const frame=t=>{
    raf=0;
    const dt=Math.min(64,t-(last||t-16));last=t;
    const to=target();
    p+=(to-p)*(1-Math.pow(.91,dt/16));
    if(Math.abs(to-p)<.0005){p=to;last=0}else kick();
    draw();
  };
  const kick=()=>{if(!raf)raf=requestAnimationFrame(frame)};
  const reset=()=>{measure();p=target();draw()};
  addEventListener('scroll',kick,{passive:true});
  addEventListener('resize',reset);
  document.fonts.load('400 40px "Stint Ultra Condensed"').then(reset);
  reset();
})();

// about: OBSESSIVE starts stretched down the screen, then each letter drops to size as you scroll
(()=>{
  const open=$('.ab-open');
  if(!open||calm)return;
  const pin=$('.ab-pin',open),word=$('.ab-giant',open),around=$$('.ab-line',open);
  const letters=[...word.textContent].map(ch=>{const i=document.createElement('i');i.textContent=ch;return i});
  word.replaceChildren(...letters);
  open.classList.add('live');
  const clamp=v=>Math.min(1,Math.max(0,v)),ease=v=>v*v*(3-2*v);
  let tall=1,lift=0,p=0,raf=0,last=0;
  // stretch around the middle of the capitals, so the tall word sits centred on the screen
  const measure=()=>{
    letters.forEach(l=>l.style.transform='');
    const style=getComputedStyle(word),c=document.createElement('canvas').getContext('2d');
    c.font=`400 ${style.fontSize} "Stint Ultra Condensed"`;
    const cap=c.measureText('E').actualBoundingBoxAscent||parseFloat(style.fontSize)*.68;
    const probe=document.createElement('b');
    probe.style.cssText='display:inline-block;width:0;height:0';
    letters[0].append(probe);
    const inLetter=probe.getBoundingClientRect().top-cap/2-letters[0].getBoundingClientRect().top;
    probe.remove();
    const box=pin.getBoundingClientRect();
    lift=box.height/2-(letters[0].offsetTop+inLetter);
    tall=Math.max(1,box.height*.88/cap);
    letters.forEach(l=>l.style.transformOrigin=`50% ${inLetter}px`);
  };
  const draw=()=>{
    const step=.5/letters.length;
    letters.forEach((l,i)=>{
      const t=ease(clamp((p-.04-i*step)/.34));
      l.style.transform=`translateY(${lift*(1-t)}px) scaleY(${tall+(1-tall)*t})`;
    });
    const a=ease(clamp((p-.84)/.12));
    around.forEach(el=>{el.style.opacity=a;el.style.transform=`translateY(${(1-a)*14}px)`});
  };
  // the letters finish a little over halfway; the rest of the scroll holds the finished line so it can be read
  const target=()=>clamp((46-open.getBoundingClientRect().top)/(open.offsetHeight-pin.offsetHeight)/.55);
  // glide towards the scroll position so wheel steps don't jerk
  const frame=t=>{
    raf=0;
    const dt=Math.min(64,t-(last||t-16));last=t;
    const to=target();
    p+=(to-p)*(1-Math.pow(.91,dt/16));
    if(Math.abs(to-p)<.0005){p=to;last=0}else kick();
    draw();
  };
  const kick=()=>{if(!raf)raf=requestAnimationFrame(frame)};
  const reset=()=>{measure();p=target();draw()};
  addEventListener('scroll',kick,{passive:true});
  addEventListener('resize',reset);
  reset();
  document.fonts.load('400 100px "Stint Ultra Condensed"').then(reset);
})();

// hero flowers: the petal under the pointer leans a little and wobbles back
(()=>{
  const flowers=$$('.corner');
  if(!flowers.length||calm||!matchMedia('(hover: hover) and (pointer: fine)').matches)return;
  const all=flowers.map(el=>({el,heart:$('b',el),petals:$$('img[data-a]',el).map(img=>({img,a:+img.dataset.a,r:+img.dataset.r,x:0,v:0,to:0}))}));
  let raf=0,last=0,from=null;
  const frame=t=>{
    raf=0;
    const dt=Math.min(.032,(t-(last||t-16))/1000);last=t;
    let busy=false;
    all.forEach(f=>f.petals.forEach(p=>{
      // a lightly damped spring, so it overshoots once or twice before resting
      p.v+=((p.to-p.x)*90-p.v*7)*dt;
      p.x+=p.v*dt;
      if(Math.abs(p.to-p.x)<.01&&Math.abs(p.v)<.05){p.x=p.to;p.v=0}else busy=true;
      p.img.style.rotate=p.x?`${p.x}deg`:'';
      p.img.style.scale=p.x?1+Math.abs(p.x)*.008:'';
    }));
    if(busy)raf=requestAnimationFrame(frame);else last=0;
  };
  const kick=()=>{if(!raf)raf=requestAnimationFrame(frame)};
  addEventListener('pointermove',e=>{
    const move=from?[e.clientX-from[0],e.clientY-from[1]]:[1,0];
    from=[e.clientX,e.clientY];
    all.forEach(f=>{
      let hit=null;
      const style=getComputedStyle(f.el);
      if(style.visibility!=='hidden'&&!f.el.dataset.blown){
        const heart=f.heart.getBoundingClientRect(),dx=e.clientX-heart.left,dy=e.clientY-heart.top;
        // screen distance and direction, translated back into the drawing's own units
        const unit=f.el.offsetWidth*(parseFloat(style.scale)||1)/600;
        const far=Math.hypot(dx,dy)/unit,angle=Math.atan2(dy,dx)*180/Math.PI-(parseFloat(style.rotate)||0);
        let best=40;
        f.petals.forEach(p=>{
          const off=Math.abs(((angle-p.a)%360+540)%360-180);
          if(far<p.r*1.08&&far>12&&off<best){best=off;hit=p}
        });
        // lean the way the pointer is brushing past
        if(hit&&!hit.to){hit.to=(dx*move[1]-dy*move[0]<0?-1:1)*2.4;kick()}
      }
      f.petals.forEach(p=>{if(p!==hit&&p.to){p.to=0;kick()}});
    });
  },{passive:true});
  document.addEventListener('pointerleave',()=>{all.forEach(f=>f.petals.forEach(p=>p.to=0));kick()});
})();

// hero flowers: click one and the wind takes its petals; two seconds later they grow back
(()=>{
  const flowers=$$('.corner');
  if(!flowers.length||calm)return;
  const all=flowers.map(el=>({el,heart:$('b',el),petals:$$('img[data-a]',el),gone:false}));
  const tag=document.createElement('div');
  tag.className='blow-tag mono';tag.setAttribute('aria-hidden','true');tag.textContent='Blow them';
  document.body.append(tag);
  // the flower whose petals are under this point, if any
  const under=(x,y,target)=>{
    if(target.closest?.('a,button,header,#work,footer,.loader')||document.documentElement.classList.contains('loading'))return null;
    let found=null,best=1.05;
    all.forEach(f=>{
      const style=getComputedStyle(f.el);
      if(f.gone||style.visibility==='hidden')return;
      const heart=f.heart.getBoundingClientRect();
      const unit=f.el.offsetWidth*(parseFloat(style.scale)||1)/600;
      const far=Math.hypot(x-heart.left,y-heart.top)/unit/Math.max(...f.petals.map(p=>+p.dataset.r));
      if(far<best){best=far;found=f}
    });
    return found;
  };
  let pointing=false;
  const show=(on,x,y)=>{
    if(on)tag.style.translate=`${x+16}px ${y+18}px`;
    tag.classList.toggle('on',on);
    if(on!==pointing){pointing=on;document.body.style.cursor=on?'pointer':''}
  };
  addEventListener('pointermove',e=>{
    if(e.pointerType!=='mouse')return;
    const f=under(e.clientX,e.clientY,e.target);
    // have its petals on their own layers before the click, so the first frame doesn't stall
    f?.petals.forEach(img=>img.style.willChange='transform,opacity');
    show(!!f,e.clientX,e.clientY);
  },{passive:true});
  addEventListener('scroll',()=>show(false),{passive:true});
  // only transform and opacity move, so the browser can run it all on the graphics card
  const blow=f=>{
    f.gone=true;f.el.dataset.blown='1';
    const heart=f.heart.getBoundingClientRect(),tilt=(parseFloat(getComputedStyle(f.el).rotate)||0)*Math.PI/180;
    // the wind carries them towards the middle of the screen, where they can be seen
    const wind=heart.left<innerWidth/2?1:-1,seeds=f.petals[0].dataset.flower.includes('dandelion');
    const homes=f.petals.map(img=>img.style.transformOrigin);
    const falls=f.petals.map((img,i)=>{
      const [cx,cy]=homes[i].split(' ').map(parseFloat);
      const a=+img.dataset.a*Math.PI/180,r=+img.dataset.r*.6;
      img.style.rotate=img.style.scale='';
      img.style.willChange='transform,opacity';
      // tumble about the petal's own middle rather than the flower's
      img.style.transformOrigin=`${cx+Math.cos(a)*r/6}% ${cy+Math.sin(a)*r/10}%`;
      const reach=innerWidth*(.16+Math.random()*.16),sink=innerHeight*(seeds?-.26:.28)*(.6+Math.random()*.7);
      const spin=(Math.random()-.5)*(seeds?70:220),flutter=(Math.random()-.5)*60;
      // one unbroken path, sampled finely: the gust builds, lifts the petal, then lets it drop
      const path=Array.from({length:41},(_,k)=>{
        const t=k/40,x=wind*reach*Math.pow(t,1.7);
        const y=sink*t*t-(seeds?0:48*Math.sin(Math.PI*t))+flutter*t*Math.sin(Math.PI*2*t);
        // the flower is tilted, so the path across the screen is turned back into its own axes
        const lx=x*Math.cos(tilt)+y*Math.sin(tilt),ly=y*Math.cos(tilt)-x*Math.sin(tilt);
        const fade=Math.max(0,(t-.45)/.55);
        return {transform:`translate3d(${lx}px,${ly}px,0) rotate(${spin*Math.pow(t,1.4)}deg) scale(${1-.18*t})`,opacity:1-fade*fade*(3-2*fade)};
      });
      return img.animate(path,{duration:1400+Math.random()*300,delay:i*35,easing:'linear',fill:'forwards'});
    });
    setTimeout(()=>{
      f.petals.forEach((img,i)=>img.style.transformOrigin=homes[i]);
      const grown=f.petals.map((img,i)=>img.animate(
        [{transform:'scale(.05)',opacity:0},{transform:'scale(1)',opacity:1}],
        {duration:800,delay:i*35,easing:'cubic-bezier(.22,1,.36,1)',fill:'backwards'}));
      falls.forEach(x=>x.cancel());
      Promise.all(grown.map(x=>x.finished)).then(()=>{
        f.petals.forEach(img=>img.style.willChange='');
        delete f.el.dataset.blown;f.gone=false;
      });
    },2000);
  };
  // a click or a tap. The listener sits on the hero itself: iPhone Safari never sends a tap on a plain
  // area as far as the window
  $('.stage').addEventListener('click',e=>{
    const f=under(e.clientX,e.clientY,e.target);
    if(f){show(false);blow(f)}
  });
})();

// the two flowers beside the statement: scrolling stirs them like a breeze, and they settle when it stops
(()=>{
  const blooms=$$('.bloom');
  if(!blooms.length||calm)return;
  const section=blooms[0].closest('section');
  const parts=blooms.flatMap(el=>{
    const spike=$('img',el).dataset.flower.includes('lavender');
    return $$('img[data-a]',el).map((img,i,all)=>({img,x:0,v:0,
      // lily petals open and close against each other; the lavender bends together, more towards its tip
      reach:spike?.5+i/all.length:(i%2?-1:1)*(.7+(i%3)*.15),
      stiff:46+(i*17)%38}));
  });
  let at=scrollY,wind=0,raf=0,last=0;
  const frame=t=>{
    raf=0;
    const dt=Math.min(.032,(t-(last||t-16))/1000);last=t;
    const speed=(scrollY-at)/Math.max(dt,.008);at=scrollY;
    wind+=(Math.max(-1,Math.min(1,speed/1400))-wind)*Math.min(1,dt*9);
    let busy=Math.abs(wind)>.005;
    parts.forEach(p=>{
      p.v+=((wind*p.reach*4-p.x)*p.stiff-p.v*6)*dt;
      p.x+=p.v*dt;
      if(Math.abs(p.x)>.01||Math.abs(p.v)>.05)busy=true;
      p.img.style.rotate=`${p.x.toFixed(3)}deg`;
    });
    if(busy)raf=requestAnimationFrame(frame);else last=0;
  };
  addEventListener('scroll',()=>{
    const box=section.getBoundingClientRect();
    if(raf||box.bottom<0||box.top>innerHeight){if(!raf)at=scrollY;return}
    raf=requestAnimationFrame(frame);
  },{passive:true});
})();

// about: lift the portrait off its black square, and give the burst behind it the page's accent
(()=>{
  const shown=$('.ab-photo .me');
  if(!shown)return;
  const photo=new Image();
  photo.crossOrigin='anonymous';
  photo.onload=()=>{
    const w=photo.naturalWidth,h=photo.naturalHeight,canvas=document.createElement('canvas');
    canvas.width=w;canvas.height=h;canvas.className='me';
    canvas.setAttribute('role','img');canvas.setAttribute('aria-label',shown.alt);
    const c=canvas.getContext('2d');
    c.drawImage(photo,0,0);
    const source=c.getImageData(0,0,w,h),d=source.data;
    // the background is what can be reached from the edges: near black, or the yellow burst.
    // The white outline round the figure stops it there.
    const outside=new Uint8Array(w*h),queue=[];
    const visit=k=>{
      if(outside[k])return;
      const r=d[k*4],g=d[k*4+1],b=d[k*4+2];
      if(Math.max(r,g,b)<75||r-b>24){outside[k]=1;queue.push(k)}
    };
    for(let x=0;x<w;x++){visit(x);visit((h-1)*w+x)}
    for(let y=0;y<h;y++){visit(y*w);visit(y*w+w-1)}
    while(queue.length){
      const k=queue.pop(),x=k%w;
      if(x)visit(k-1);if(x<w-1)visit(k+1);if(k>=w)visit(k-w);if(k<w*(h-1))visit(k+w);
    }
    const paint=()=>{
      const hex=getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
      const accent=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
      const out=new ImageData(new Uint8ClampedArray(d),w,h),o=out.data;
      for(let k=0;k<w*h;k++){
        const i=k*4;
        if(outside[k]){
          o.set(accent,i);
          o[i+3]=Math.min(255,Math.max(0,(d[i]-d[i+2]-6)*2.4));
        }else if(d[i]<215&&Math.abs(d[i]-d[i+2])<16&&(outside[k-1]||outside[k+1]||outside[k-w]||outside[k+w])){
          // soften the grey step where the outline met the black
          o[i]=o[i+1]=o[i+2]=255;
          o[i+3]=Math.max(0,(d[i]-30)*1.3);
        }
      }
      c.putImageData(out,0,0);
    };
    paint();
    new MutationObserver(paint).observe(document.documentElement,{attributeFilter:['data-theme']});
    shown.replaceWith(canvas);
  };
  photo.src=shown.src;
})();

// about: a service blooms under the pointer; on touch, whichever is crossing the middle of the screen
(()=>{
  const rows=$$('.ab-do li');
  if(!rows.length)return;
  const only=row=>rows.forEach(r=>r.classList.toggle('on',r===row));
  // scrolling picks whichever line is nearest the middle of the screen; moving the mouse over one overrides it
  const follow=()=>{
    const middle=innerHeight*.55,from=rows[0].getBoundingClientRect().top,to=rows[rows.length-1].getBoundingClientRect().bottom;
    if(from>innerHeight*.85||to<innerHeight*.2){only(null);return}
    const off=r=>{const box=r.getBoundingClientRect();return Math.abs(box.top+box.height/2-middle)};
    only(rows.reduce((best,r)=>off(r)<off(best)?r:best));
  };
  rows.forEach(r=>{
    r.addEventListener('pointermove',e=>{if(e.pointerType==='mouse')only(r)});
    r.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')follow()});
  });
  addEventListener('scroll',follow,{passive:true});
  addEventListener('resize',follow);
  follow();
})();

// about: hover (or focus, or tap) a hobby word and its picture appears next to it
(()=>{
  const words=$$('.life-h');
  if(!words.length)return;
  const card=document.createElement('div');
  card.className='life-card';card.setAttribute('aria-hidden','true');
  document.body.append(card);
  const show=w=>{
    // a picture that is not there yet shows a striped frame instead of a broken image
    // a word with several pictures (comma between them) shows the next one each time
    const list=w.dataset.img.split(',');
    w._n=((w._n??-1)+1)%list.length;
    const src=list[w._n];
    const clip=/\.(mp4|webm)$/.test(src);
    const img=clip?document.createElement('video'):new Image();
    if(clip){img.muted=true;img.loop=true;img.autoplay=true;img.playsInline=true;img.setAttribute('muted','');img.preload='auto'}
    else img.alt='';
    img.onerror=()=>card.replaceChildren(document.createElement('i'));
    img.src=src;
    card.replaceChildren(img);
    if(clip)img.play().catch(()=>{});
    card.style.setProperty('--r',`${w.dataset.r||-4}deg`);
    card.classList.add('on');
  };
  const hide=()=>card.classList.remove('on');
  const put=(x,y)=>{card.style.translate=`${Math.min(innerWidth-card.offsetWidth-12,x+18)}px ${Math.max(12,y-card.offsetHeight/2)}px`};
  words.forEach(w=>{
    w.addEventListener('pointerenter',e=>{if(e.pointerType==='touch')return;show(w);put(e.clientX,e.clientY)});
    w.addEventListener('pointermove',e=>{if(e.pointerType!=='touch')put(e.clientX,e.clientY)});
    w.addEventListener('pointerleave',hide);
    w.addEventListener('focus',()=>{if(!w.matches(':focus-visible'))return;show(w);const r=w.getBoundingClientRect();put(r.right,r.top)});
    w.addEventListener('blur',hide);
    // on a touch screen a tap shows it above the word, and a tap elsewhere puts it away
    w.addEventListener('click',()=>{
      if(!matchMedia('(hover: none)').matches)return;
      show(w);const r=w.getBoundingClientRect();put(r.left,r.top-card.offsetHeight*.9);
    });
  });
  addEventListener('scroll',hide,{passive:true});
  document.addEventListener('pointerdown',e=>{if(!e.target.closest('.life-h'))hide()});
})();
