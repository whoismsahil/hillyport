#!/usr/bin/env python3
"""Edit the content below, then run:  python3 src/build.py

Writes Home, Playground and About into public/. The four case study pages there are edited by hand; this only
refreshes their top bar, footer and version numbers. Stylesheets, scripts, fonts and pictures are edited in place.
"""
import hashlib
import math
import re
import xml.etree.ElementTree as ET
from pathlib import Path

SRC = Path(__file__).resolve().parent
ROOT = SRC.parent / "public"
# changes whenever a stylesheet or script does, so browsers fetch the new one
VERSION = hashlib.sha1(b"".join(f.read_bytes() for f in sorted([*ROOT.glob("css/*.css"), *ROOT.glob("js/*.js")]))).hexdigest()[:10]
FONTS = "".join(f'<link rel="preload" href="fonts/{f}-latin.woff2" as="font" type="font/woff2" crossorigin>' for f in ("stint-ultra-condensed", "alegreya", "dm-mono")) + f'<link rel="stylesheet" href="css/fonts.css?v={VERSION}">'
ICON = "images/favicon.png?v=2"
SHARE = "https://m-sahil.vercel.app/images/share.jpg"  # link previews need a full address
# runs before anything paints: entrance animations, saved theme, and a reload starting at the top
BOOT = "\n".join((
    "<script>if(!matchMedia('(prefers-reduced-motion: reduce)').matches)document.documentElement.classList.add('arrive')</script>",
    "<script>(function(n){if(!matchMedia('(prefers-reduced-motion: reduce)').matches&&!(n.type==='back_forward'||(n.type!=='reload'&&document.referrer.indexOf(location.origin)===0)))document.documentElement.classList.add('barin')})(performance.getEntriesByType('navigation')[0]||{})</script>",
    '<script>try{if(localStorage.getItem("theme")==="dark")document.documentElement.dataset.theme="dark"}catch(e){}</script>',
    '<script>if((performance.getEntriesByType("navigation")[0]||0).type==="reload"){history.scrollRestoration="manual";if(location.hash)history.replaceState(history.state,"",location.pathname+location.search);addEventListener("load",()=>setTimeout(()=>{scrollTo({top:0,behavior:"instant"});dispatchEvent(new Event("resize"));history.scrollRestoration="auto"},30))}</script>'))

def img(i):
    ext = "webp" if i.startswith(("TKIz", "kCQi")) else "png"
    return f"images/{i}.{ext}"

RESUME = "https://drive.google.com/file/d/1SSH0gPPbsS-Fti1HHiSUk6SV417eMVhM/view?usp=sharing"
LINKEDIN = "https://www.linkedin.com/in/sahildesign"
SOCIAL = [("Twitter (X)", "https://www.x.com/whoismsahil"), ("LinkedIn", LINKEDIN),
          ("Instagram", "https://www.instagram.com/sahiluiux")]

# "opens elsewhere": drawn rather than typed, because iPhone Safari turns the arrow character into an emoji
NE = '<svg class="ne" viewBox="0 0 8 8" aria-hidden="true"><path d="M1 7 7 1M2 1h5v5"/></svg>'

def footer():
    out = lambda n, u: f'<a href="{u}" target="_blank" rel="noopener">{n}</a>'
    elsewhere = "".join(out(n, u) for n, u in SOCIAL)
    return f'''<footer class="end">
  <div class="end-bed" aria-hidden="true"></div>
  <p class="end-bye">Damn, you made it this far.<br>Leave a flower before you go.</p>
  <div class="end-mid"><a class="end-hello" href="{LINKEDIN}" target="_blank" rel="noopener" aria-label="Say hello on LinkedIn">Say hello</a></div>
  <div class="end-tools"><button type="button" data-clear hidden>Clear</button><button type="button" data-plant>Add a flower</button><span aria-live="polite"></span></div>
  <div class="end-base"><nav aria-label="Elsewhere">{elsewhere}</nav><a href="#top" data-top>Back to top ↑</a></div>
</footer>'''

# ---------- the loader's dandelion, taken apart so each seed can grow on its own ----------
def dandelion():
    src = (SRC / "dandelion.svg").read_text()
    paths = re.findall(r"<path [^>]*/>", src)
    stem, seeds = paths[0], []
    for p in paths[1:]:
        if 'd="M300 300 L' in p:
            seeds.append([])
        seeds[-1].append(p)
    heart = re.search(r"<circle [^>]*/>", src).group()
    # a fixed shuffle, so the head fills in evenly instead of sweeping round
    order = sorted(range(len(seeds)), key=lambda i: (i * 0.618034) % 1)
    body = "".join('<g class="seed">' + "".join(seeds[i]) + "</g>" for i in order)
    return f'<svg class="puff" viewBox="40 40 520 960" aria-hidden="true"><g class="stem">{stem}</g>{body}<g class="heart">{heart}</g></svg>'

# ---------- the hero's flowers, taken apart so single petals can sway ----------
def petals(n, kind, cls=None):
    ns = "http://www.w3.org/2000/svg"
    ET.register_namespace("", ns)
    for colour in ("red", "pink"):
        root = ET.fromstring((ROOT / "assets" / colour / f"{kind}.svg").read_text())
        paper, group = list(root)
        items = list(group)
        if kind == "dandelion":
            # stem, eight wedges of seeds, then the heart
            heart, seeds = items.pop(), []
            for item in items[1:]:
                start = re.match(r"M300(?:\.0)? 300(?:\.0)? L\s*([-\d.]+)[ ,]([-\d.]+)", item.get("d", ""))
                if start:
                    dx, dy = float(start[1]) - 300, float(start[2]) - 300
                    seeds.append((math.degrees(math.atan2(dy, dx)), math.hypot(dx, dy), []))
                seeds[-1][2].append(item)
            parts, base, top, centre = [], items[:1], [heart], (300, 300)
            for k in range(8):
                wedge = [s for s in seeds if int((s[0] + 180) // 45) % 8 == k]
                if wedge:
                    parts.append(([e for s in wedge for e in s[2]], k * 45 - 157.5, max(s[1] for s in wedge)))
        elif kind == "lavender":
            # stem and leaves, then the buds in six runs from the foot of the spike to its tip
            base, top, centre = items[:3], [], (300, 600)
            buds = sorted(zip(items[3::2], items[4::2]), key=lambda b: -float(b[1].get("cy")))
            size = math.ceil(len(buds) / 6)
            runs = [buds[i:i + size] for i in range(0, len(buds), size)]
            parts = [([e for bud in run for e in bud], -90, 100) for run in runs]
            # each run turns about the stretch of stem it grows from
            pivots = [(300, max(float(b[1].get("cy")) for b in run) + 24) for run in runs]
        else:
            # each petal is a gradient, sometimes the outline that clips its veins, and the shape itself
            starts = [i for i, e in enumerate(items) if e.tag == f"{{{ns}}}linearGradient"]
            step = starts[1] - starts[0]
            base, top, parts = items[:starts[0]], items[starts[-1] + step:], []
            for i in starts:
                x1, y1, x2, y2 = (float(items[i].get(a)) for a in ("x1", "y1", "x2", "y2"))
                parts.append((items[i:i + step], math.degrees(math.atan2(y2 - y1, x2 - x1)), math.hypot(x2 - x1, y2 - y1)))
                centre = (x1, y1)
        folder = ROOT / "assets" / colour / "petals"
        folder.mkdir(exist_ok=True)
        for k, layer in enumerate([base] + [p[0] for p in parts] + [top]):
            svg = ET.Element(root.tag, root.attrib)
            svg.append(paper)
            ET.SubElement(svg, f"{{{ns}}}g", {"filter": "url(#paper)"}).extend(layer)
            (folder / f"{kind}-{k}.svg").write_text(ET.tostring(svg, encoding="unicode"))
    x, y = centre[0] / 6, centre[1] / 10
    layer = lambda k, more="": f'<img data-flower="petals/{kind}-{k}" src="assets/red/petals/{kind}-{k}.svg" alt=""{more}>'
    turns = [(px / 6, py / 10) for px, py in pivots] if kind == "lavender" else [(x, y)] * len(parts)
    swaying = "".join(layer(k, f' data-a="{a:.1f}" data-r="{r:.0f}" style="transform-origin:{ox:g}% {oy:g}%"')
                      for k, ((_, a, r), (ox, oy)) in enumerate(zip(parts, turns), 1))
    return f'<span class="{cls or f"corner c{n}"}" data-bloom="{kind}" aria-hidden="true">{layer(0)}{swaying}{layer(len(parts) + 1)}<b style="left:{x:g}%;top:{y:g}%"></b></span>'

def ext(label, url, cls="u"):
    return f'<a class="{cls}" href="{url}" target="_blank" rel="noopener">{label}</a>'

def page(file, title, body, desc="Mohammad Sahil, product and visual designer.", script=""):
    cur = lambda f: ' aria-current="page"' if f == file else ""
    # only a page with the loader may hold scrolling until it has finished
    loading = '<script>if((!sessionStorage.getItem("seen")||(performance.getEntriesByType("navigation")[0]||0).type==="reload")&&!matchMedia("(prefers-reduced-motion: reduce)").matches&&!location.hash)document.documentElement.classList.add("loading")</script>' if 'class="loader' in body else ""
    (ROOT / file).write_text(f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
{BOOT}
<title>{title}</title>
<meta name="description" content="{desc}">
<meta property="og:type" content="website">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{desc}">
<meta property="og:image" content="{SHARE}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="{SHARE}">
<link rel="icon" href="{ICON}">
<link rel="apple-touch-icon" href="{ICON}">
{FONTS}
<link rel="stylesheet" href="css/system.css?v={VERSION}">
<link rel="stylesheet" href="css/style.css?v={VERSION}">
<link rel="stylesheet" href="css/footer.css?v={VERSION}">
{loading}
</head>
<body{' class="list"' if file == "index.html" else ""}>
<header class="grid mono topbar">
  <a class="who" href="index.html"><span class="first">Mohammad </span>Sahil</a>
  <span class="role mute">Product / Visual Designer</span>
  <nav aria-label="Main"><a class="home" href="index.html"{cur("index.html")}>Home</a><a href="index.html#work">Work</a><a href="playground.html"{cur("playground.html")}>Playground</a><a href="about.html"{cur("about.html")}>About</a>{ext("Resume " + NE, RESUME, "")}<button type="button" class="theme in-menu" data-theme-toggle>Dark</button></nav>
  <button type="button" class="menu" aria-expanded="false">Menu</button>
  <div class="meta"><button type="button" class="theme" data-theme-toggle>Dark</button><button id="inspectbtn" aria-pressed="false" title="Hover anything to see how it is built (I)">Inspect [I]</button><span id="clock"></span></div>
</header>
<main>
{body}
</main>
{footer()}
<script src="js/main.js?v={VERSION}"></script>
<script src="js/footer.js?v={VERSION}"></script>
{script}
</body>
</html>
''')

# ---------- 404 ----------
page("404.html", "Page not found - Mohammad Sahil", """
<section class="nf" aria-labelledby="nf-title">
  <h1 id="nf-title" class="sr">404. This page wandered off.</h1>
  <div class="big nf-big" aria-hidden="true"><span class="char">404</span></div>
  <p class="nf-line">This page wandered off.</p>
  <a class="tlink" href="index.html">Go back to home</a>
</section>
""", "This page wandered off.", script=f'<script src="js/notfound.js?v={VERSION}"></script>')

# ---------- projects ----------
PROJECTS = [
  dict(file="mobilecloud.html", name="Route 66", tag="Design direction - AI infrastructure",
       title="From Mobile Cloud to AI Infrastructure Cloud", cover="NweewBX64Ku7aAbfVHBy6cY60",
       art="images/oTEYM1I1mMqOCXJ1Q9koYvijQoY.gif"),
  # art= replaces the cover with a different picture on Home
  dict(file="logistics.html", name="Logistics Portal", tag="Product design - 500k+ users",
       title="Redesigning the logistics experience for 500k+ users", cover="08RFwbaiKzh5gmM5umZHTZomZk8"),
  dict(file="designsystem.html", name="Design system", tag="6 months",
       title="Standardising the Design System of a ~$45B company.", cover="YRHmflVQVWRL0PjqZAVYih9Y"),
  dict(file="fly-dubai.html", name="flydubai", tag="Independent UX exploration - Q4 2025",
       title="Exploring opportunities in flydubai's booking experience", cover="4QIupU19DvT1c01WSuK2PSNWgk",
       art="images/D9um2AcW1Oz7LC7CEdq56Yy7uIM.png"),
]
# vibecoded projects, shown on the Playground tab in this order
PLAY = [
  dict(url="https://that-ones-you.vercel.app/", cover="assets/that-ones-you.jpg", name="That One's You", line="Type your name and see it turn into a constellation."),
  dict(url="https://usepasteboard.vercel.app/", cover="assets/pasteboard.jpg", name="Pasteboard", line="Type a URL and get the design tokens."),
]

# ---------- home ----------
def home():
    cards, rows = "", ""
    covers = ""
    for n, x in enumerate(PROJECTS, 1):
        cards += f'<a class="card c-{x["file"][:-5]}" style="--r:1.3333" href="{x["file"]}" aria-label="View case study: {x["title"]}"><span class="info"><strong>{x["title"]}</strong><span class="mono">{x["name"]} - {x["tag"]}</span></span><span class="frame"><img src="{x.get("art") or img(x["cover"])}" alt=""><span class="view mono"><span>View case study →</span></span></span></a>'
        rows += f'<li><a href="{x["file"]}">{x["name"]} <span>({n:02})</span></a></li>'
        covers += f'<a href="{x["file"]}" tabindex="-1" aria-hidden="true"><img class="c-{x["file"][:-5]}" src="{x.get("art") or img(x["cover"])}" alt=""><span class="view mono"><span>View case study →</span></span></a>'
    shots = "".join(petals(n, k) for n, k in enumerate(("tulip", "poppy", "lily", "cosmos"), 1))
    page("index.html", "Mohammad Sahil - Product / Visual Designer", f'''
<div class="loader mono" role="status" aria-label="Loading">{dandelion()}</div>
<section class="intro" aria-label="Introduction">
  <div class="stage">
    <h1 class="sr">Mohammad Sahil. Bringing clarity and character to complicated things, boosted with AI.</h1>
    {shots}
    <div class="lines">
      <p class="line">I'm the person who notices<br>the button that's one pixel off.</p>
      <p class="line">And I also notice when the whole flow<br>is the real problem.</p>
      <p class="line">At copods I work on both,<br>and after hours I vibecode<br>in my <a class="u" href="playground.html">playground</a>.</p>
    </div>
    <div class="poster" aria-hidden="true">
      <span class="aside">bringing</span>
      <div class="big"><span class="part"><span class="clar">CLARITY</span> &amp;</span> <span class="part char">CHARACTER</span></div>
      <span class="aside">to complicated things, boosted with AI</span>
    </div>
    <span class="hint mono">Scroll ↓</span>
  </div>
</section>
<section id="work">
  <div class="bar"><h2>Selected work<sup>(0{len(PROJECTS)})</sup></h2>
    <div class="views mono"><button data-view="list" aria-pressed="true">Index</button><button data-view="reel" aria-pressed="false">Reel</button></div></div>
  <div class="reel"><div class="pin" data-count="{len(PROJECTS)}"><div class="track">{cards}</div></div></div>
  <div class="index" style="--n:{len(PROJECTS)}"><div class="ipin">
    <div class="icovers">{covers}</div>
    <ol class="ilist">{rows}</ol>
  </div></div>
</section>
<section class="statement" aria-label="What good design is, and how I work"><div class="spin">
  {petals(0, "dandelion", "bloom b1")}{petals(0, "lavender", "bloom b2")}
  <h2 class="sr">Good design isn’t just about looking good. It’s about making something feel so natural that you barely notice it.</h2>
  <div class="say" data-type aria-hidden="true">
    <p>Good design isn’t just about <br>looking good.</p>
    <p>It’s about making something feel so natural <br>that you barely notice it.</p>
  </div>
  <ol class="strack" aria-label="How I work">
    <li class="step"><button><span>01.</span><span>Understand</span></button><div class="sbody"><p>I start with the goal: who it is for, where they get stuck, and what the business needs from it.</p><p class="out">A clear problem</p></div></li>
    <li class="step"><button><span>02.</span><span>Explore &amp; challenge</span></button><div class="sbody"><p>I try several routes, question the obvious one, and drop whatever only looks clever.</p><p class="out">A direction worth building</p></div></li>
    <li class="step"><button><span>03.</span><span>Prototype &amp; test</span></button><div class="sbody"><p>I make it clickable early, often with AI, so people can react to something real.</p><p class="out">Evidence, not guesses</p></div></li>
    <li class="step"><button><span>04.</span><span>Refine &amp; ship</span></button><div class="sbody"><p>I work through the tiny details, then ship something that feels right and works even better.</p><p class="out">Something that feels natural</p></div></li>
  </ol>
  <p class="more"><a class="tlink" href="about.html">More about me →</a></p>
</div></section>''')

# ---------- playground ----------
def jpeg_size(path):
    """width and height from the file itself, so a card is the shape of its picture and nothing is cut off"""
    d, i = path.read_bytes(), 2
    while i < len(d):
        marker, length = d[i + 1], int.from_bytes(d[i + 2:i + 4], "big")
        if 0xC0 <= marker <= 0xCF and marker not in (0xC4, 0xC8, 0xCC):
            return int.from_bytes(d[i + 7:i + 9], "big"), int.from_bytes(d[i + 5:i + 7], "big")
        i += 2 + length
    raise ValueError(f"no size in {path}")

def playground():
    # where a card floats: left, top and width in vw, its tilt, and how fast it drifts as you scroll
    def at(x, y, w, tilt, speed):
        return f'style="--x:{x}vw;--y:{y}vw;--w:{w}vw;--r:{tilt}deg;--float:{5 + (x * 7 % 40) / 10}s;--wait:-{(x + y) % 7}s" data-speed="{speed}"'
    # every piece is the same size: the two projects first, then every picture in assets/reel,
    # in three even columns. Each column starts at its own height and drifts as one, so the gaps hold
    columns = ((5, 4, 0), (36.5, 15, -.05), (68, 7, .04))  # left, first top (vw), drift speed
    width, step = 27, 25
    tilts = (-1.5, 1.5, -1, 1, 1.5, -1.5)
    pieces = []
    for x in PLAY:
        pieces.append(("article", f'''<div class="screen"><img src="{x["cover"]}" alt=""></div>
  <div class="cap"><h2><a class="stretch" href="{x["url"]}" target="_blank" rel="noopener">{x["name"]}<svg class="go" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 12 12 4M5 4h7v7"/></svg></a></h2><p>{x["line"]}</p></div>'''))
    for k in range(len(list((ROOT / "assets" / "reel").glob("*.jpg")))):
        wait = "" if k < 4 else ' loading="lazy"'
        w, h = jpeg_size(ROOT / "assets" / "reel" / f"{k + 1}.jpg")
        pieces.append(("figure", f'<div class="screen" style="aspect-ratio:{w}/{h}"><img src="assets/reel/{k + 1}.jpg" alt="Visual work, screen {k + 1}" decoding="async"{wait}></div>'))
    cards, low = "", 0
    for k, (tag, inside) in enumerate(pieces):
        left, first, speed = columns[k % 3]
        top = first + (k // 3) * step
        low = max(low, top + step)
        cards += f'<{tag} class="pcard" {at(left, top, width, tilts[k % len(tilts)], speed)}><div class="float">{inside}</div></{tag}>'
    tries = "".join(f'<button type="button" data-s="{s}">{s}</button>' for s in (
        "How are you?", "I do not understand.", "You are my friend.", "This is amazing!"))
    # the work floats over the title, which stays put; each piece can also be picked up and moved
    page("playground.html", "Playground - Mohammad Sahil", f'''
<section class="pg" style="--tall:{low + 10:.0f}vw">
  <div class="pg-back"><h1 class="pg-title">Playground</h1></div>
  <p class="pg-line">Things I design and build after hours, for the fun of it. <span class="pg-hint">[ Drag them around ]</span></p>
  <div class="pgrid">{cards}</div>
</section>
<div class="rk-pin">
<section class="rocky" aria-labelledby="rocky-title">
  <h2 id="rocky-title" class="rk-a">Human to Rocky</h2>
  <p class="rk-note rk-a">I loved the book Project Hail Mary, then I loved the movie, so here we are. Type like a human, read it like Rocky, and learn his language.</p>
  <div class="rk-two rk-a">
    <div><label class="rk-lab" for="rk-in">Human</label><textarea id="rk-in" placeholder="Type something">How are you?</textarea></div>
    <div><div class="rk-lab">Rocky</div><div class="rk-out" aria-live="polite"></div></div>
  </div>
  <div class="rk-foot rk-a"><div class="rk-try">{tries}</div><span class="rk-fine">Fan made, not official</span></div>
</section>
</div>''', "Vibecoded projects and visual work by Mohammad Sahil.", script=f'<script src="js/rocky.js?v={VERSION}"></script>')

# ---------- about ----------
def about():
    def bloom(k, side):
        return f'<img class="{side}" data-flower="{k}" src="assets/red/{k}.svg" alt="">'
    services = "".join(
        f'<li>{bloom(k, "l")}<span>{name}</span>{bloom(k, "r")}</li>'
        for name, k in (("Product Design", "cosmos"), ("Visual Design", "tulip"), ("Design System", "lily"), ("Brand Strategy", "poppy"), ("AI Prototyping &amp;<br>Design to Code", "dandelion")))
    page("about.html", "About - Mohammad Sahil", f'''
<section class="ab-open">
  <div class="ab-pin">
    <h1 aria-label="I'm a little obsessive about the details, sometimes probably more than I should."><span class="ab-line">I'm a little</span> <span class="ab-giant">Obsessive</span> <span class="ab-line">about the details, sometimes<br> probably more than I should.</span></h1>
  </div>
</section>
<figure class="ab-photo"><img class="me" src="images/portrait.webp" alt="Mohammad Sahil" width="800" height="800"></figure>
<section class="ab-story">
  <h2 class="ab-head">Messy in, clear out.</h2>
  <p data-words>I enjoy taking messy ideas, complicated workflows, and half-formed problems and turning them into products that feel simple, clear, and intentional. I care deeply about UI, design systems, interaction, and the tiny details that make an experience feel just right.</p>
  <p data-words>I also love experimenting with new tools, especially AI, and finding better ways to turn an idea into something real. For me, good design isn’t just about looking good, it’s about making something feel so natural that you barely notice the design behind it.</p>
  <p data-words>Also, I am currently building a reminders app called <span class="squig wip" tabindex="0" aria-description="Give me some time bro, it’s still under work.">DoneYet?</span> and a Flashcard app called <span class="squig wip" tabindex="0" aria-description="Give me some time bro, it’s still under work.">Zubra</span>.</p>
</section>
<section class="ab-story">
  <h2 class="ab-head">Process</h2>
  <p data-words>No rigid frameworks, just a process that adapts to the problem. I start by understanding the goal, explore and challenge ideas, then prototype, test, refine, and ship something that feels right and works even better.</p>
</section>
<section class="ab-do">
  <h2>What I bring to the table.</h2>
  <ul>{services}</ul>
</section>
<section class="ab-job" aria-label="Experience">
  <p class="ab-years"><span>2022</span><i aria-hidden="true"></i><span>Now</span></p>
  <div class="ab-role">
    <h2>Visual / Product Designer<br> at copods, since October 2022.</h2>
    <p class="ab-resume">{ext("Read the full resume " + NE, RESUME, "tlink")}</p>
  </div>
</section>
<section class="ab-story ab-life" aria-labelledby="life-title">
  <h2 id="life-title" class="ab-head">Away from the screen</h2>
  <p data-words>When I'm not pushing pixels, I'm being bossed around by <span class="life-h" tabindex="0" data-img="images/life/cats.webp" data-r="-5">cats</span>. I'm completely obsessed, and yes, I will stop mid-sentence to greet one on the street, and yes, it will probably ignore me. I take <span class="life-h" tabindex="0" data-img="images/life/photos-2.webp" data-r="4">pictures</span> of everything, record <span class="life-h" tabindex="0" data-img="images/life/moments.mp4" data-r="-3">little moments</span> I don't want to forget, and <span class="life-h" tabindex="0" data-img="images/life/biking.mp4" data-r="5">ride a bike</span> until my lower back files a complaint. I also write poems, because one creative outlet was never enough. I love <span class="life-h" tabindex="0" data-img="images/life/cars.webp" data-r="4">cars</span> but I still have to learn to drive one, and I'm a sucker for <span class="wip" tabindex="0" data-tip="Still figuring out|which one is me">perfumes</span> far too much. I <span class="life-h" tabindex="0" data-img="images/life/trekking.mp4" data-r="-4">trek, hike</span> and chase anything with a bit of <span class="life-h" tabindex="0" data-img="images/life/adventure.webp" data-r="3">adventure</span> in it, and I'm learning to <span class="life-h" tabindex="0" data-img="images/life/swimming.mp4" data-r="-6">swim</span>, which so far means I've thought about it a lot, from dry land.</p>
</section>''')

# the same top bar as the rest of the site, for the case studies
CASEBAR = f'''<header class="sitebar topbar">
  <a href="index.html"><span class="first">Mohammad </span>Sahil</a>
  <span class="role">Product / Visual Designer</span>
  <nav aria-label="Main"><a class="home" href="index.html">Home</a><a href="index.html#work" aria-current="true">Work</a><a href="playground.html">Playground</a><a href="about.html">About</a>{ext("Resume " + NE, RESUME, "")}<button type="button" class="theme in-menu" data-theme-toggle>Dark</button></nav>
  <button type="button" class="menu" aria-expanded="false">Menu</button>
  <span class="tools"><button type="button" class="theme" data-theme-toggle>Dark</button><span class="time" id="clock"></span></span>
</header>'''
def cases():
    for x in PROJECTS:
        path = ROOT / x["file"]
        s = path.read_text()
        for pattern, block in ((r'<header class="sitebar topbar">.*?</header>', CASEBAR), (r'<footer class="end">.*?</footer>', footer())):
            s = re.sub(pattern, lambda _: block, s, count=1, flags=re.S)
        path.write_text(re.sub(r'((?:css|js)/[\w.-]+\.(?:css|js))\?v=\w+', rf'\1?v={VERSION}', s))
home(); playground(); about(); cases()
print("Built", len(PROJECTS) + 3, "pages")
