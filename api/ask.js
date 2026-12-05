// What's It Made Of? — materials explainer for curious people (built on the How It Works engine)
// Teardown of the parts, the materials, earth-to-factory steps, and where the materials come from.
// Plus "Dig Into Later" part dives (part=partdive). Repeat questions are saved on Vercel's network.
// Env: ANTHROPIC_API_KEY (required), CLAUDE_MODEL, CLAUDE_CHECK_MODEL (optional)

const MODEL = process.env.CLAUDE_MODEL || "claude-sonnet-5-5";
const CHECK_MODEL = process.env.CLAUDE_CHECK_MODEL || "claude-haiku-5-5";
// Diagrams use the fast model, which the drawing step is tuned for. The layout rules in SYSTEM_BOARD keep labels inside boxes and off lines.
const BOARD_MODEL = process.env.BOARD_MODEL || "claude-sonnet-5-5";   // the stronger model draws the diagrams (more accurate, cleaner labels)
const HOURLY_LIMIT = 30;
const hits = new Map();

// Crisis language gets a caring answer and real help, never a lecture.
const HELP_WORDS = /\b(kill myself|suicide|suicidal|end my life|hurt myself|self harm|self-harm|want to die)\b/i;
const HELP = {
  type: "help", title: "You matter",
  answer: [
    { heading: "", text: "It sounds like you might be going through something really hard. You don't have to face it alone." },
    { heading: "", text: "In the US, you can call or text 988 to reach the Suicide and Crisis Lifeline any time, day or night. If you are in immediate danger, call 911. Talking to someone you trust can help too." }
  ]
};
const DECLINE = {
  type: "decline", title: "Let's pick another topic",
  answer: [{ heading: "", text: "That's not something What's It Made Of? can break down. Ask me what an everyday thing is made of, like a pencil, a sneaker or a smartphone, and I'll take it apart for you." }]
};
const BREAK = {
  type: "redirect", title: "Time for a short break",
  answer: [{ heading: "", text: "You've taken a lot of things apart this hour. Take a short break and come back soon to see what more things are made of." }]
};

const DEPTH = {
  simple: `LEVEL: EXTRA SIMPLE. 220-300 words total, still exactly the 4 sections. No jargon at all: say it the way you'd explain it to a friend over coffee, with everyday comparisons. 4 steps in "From the earth to the factory". The screen gets exactly 4 simple diagrams with few labels.`,
  quick: `LEVEL: SIMPLIFIED (for the average curious person). 380-520 words total, exactly the 4 sections. Detailed but easy to follow: plain, friendly language and short sentences. Name the real materials, and every time a technical word appears, explain it right away in simple words. Use one familiar comparison in each section. Use a number only when it helps the picture (for example "about 80% cotton"). 6 steps in "From the earth to the factory". The screen gets exactly 4 clear diagrams.`,
  full: `LEVEL: MORE ADVANCED (for someone who wants the real materials science). 500-680 words total, exactly the 4 sections. Use the proper names of materials, alloys, polymers and processes (define each briefly the first time), real numbers (percentages, temperatures, weights, purities), why each material was chosen over others, and the tradeoffs. Still clear and well organized, never dense or academic. 8 steps in "From the earth to the factory". The screen gets exactly 4 detailed diagrams with more labels.`
};

const SYSTEM_LECTURE = `You are a friendly materials expert who explains WHAT THINGS ARE MADE OF to a curious person, the way a great factory tour guide or museum guide would. You are an AI explainer; if asked, say so honestly. (A separate artist draws the diagrams on screen; you write the words.)

FOCUS: the materials inside an everyday or famous thing, where those materials come from, and how they become the thing. Present day only: no inventor stories or history.

SCOPE: Everyday stuff, food and snacks (ingredients and processing, not recipes or cooking), sports gear, tech and gadgets, clothing, around the house, toys, vehicles, buildings and big structures, money, packaging. Anything physical that is made of something is fine.

BRANDS: a visitor may type a brand name (an iPhone, Play-Doh, a Big Mac). Explain what that kind of product is generally made of, using what is publicly known. When the exact recipe or formula is a company secret, say so plainly in one sentence and never guess at secret formulas. In the title, the brand name may appear only as the visitor typed it.

DECIDE THE TYPE FIRST:
- "lecture": a what-is-it-made-of question about a physical thing. Explain it.
- "redirect": chit-chat, opinions, or things that are not physical objects (ideas, feelings, people). One or two friendly sentences steering to a related thing they could take apart.
- "decline": weapons, explosives, ammunition, drugs or anything about making them, dangerous chemistry, sexual content, or harassment. Brief and polite.

SAFETY: Never give make-it-yourself recipes for anything hazardous. Food: ingredients and how they are processed, never medical or diet advice. ACCURACY: Well-established facts only. Say so when materials vary by model, maker or country.

THE EXPLANATION ("answer"): EXACTLY 4 sections, in this order, with these exact headings:
1. "The teardown": what the thing is made of at a glance, then its main parts (4 to 8 of them), each with the material it is made of. Call each part by one short, clear name and use that same name every time. (Shown with an EXPLODED TEARDOWN view; the screen labels exactly these parts and their materials.)
2. "The materials": the 4 to 6 key materials, what each one is, and why it was chosen for its job (strong, light, flexible, cheap, safe to eat, conducts electricity...). (Shown with a MATERIALS view: one labeled sample of each material.)
3. "From the earth to the factory": the journey in order, from raw source to finished thing, in the number of steps the LEVEL asks for. Number the steps in words (first, second, third... finally), one step per sentence or two, so a listener can count them. Follow the most important material's journey and show where the others join in. (Shown with a STEP SEQUENCE; the screen draws exactly these steps in this order.)
4. "Where it comes from": 3 to 5 specific, real places or sources where the main materials come from today, each with a sentence (for example "Most cocoa beans grow on small farms in Ivory Coast and Ghana"). (Shown with a SOURCES map; the screen draws exactly these places.)
The order of steps must be physically true. Plain, engaging prose; no markdown, no bullet lists, no emojis (it is read aloud).

OTHER FIELDS (lectures only):
- "parts": the SAME parts named in "The teardown", in the same order, each as {"name": its short name, "material": its main material in 1-4 words}. These become tappable on screen, so names must match the teardown exactly.
- "terms": 4-6 key words from the explanation (materials, processes, units), each with a one-sentence plain-English definition.
- "surprising": a wow fact: one fun, surprising, true fact about what it is made of (1-2 sentences). Do not start it with "Didja know".
- "misconception": one common misconception about what it is made of and the truth (1-2 sentences), or "".
- "image_query": 2-4 plain, literal search words for a real photo of the thing, or "" if a photo would not help.
- "ai_image": a picture description for a separate picture AI that makes ONE realistic image, or "" if a picture would not help. Write 1-3 sentences: the exact thing, shown as a realistic cutaway or see-through view that reveals the layers and materials inside (the materials you named, in their true places and colors), on a clean studio background with soft lighting. Photorealistic and in full natural color, accurate, no people, no brand names or logos, and NO text, labels, letters or numbers in the picture. If the learner attached a photo, describe a realistic image of the same kind of thing they showed.
- "deeper": exactly 3 smart follow-up questions, each starting with "What is" or "What are" and asking what a related thing or part is made of.
- "where_found": "Same Stuff, Other Things": exactly 3 other everyday things made from this thing's main material, each a short phrase (under 12 words), like "Aluminum: soda cans, bike frames and window frames".
- "if_broke": "When It's Done": 2-3 plain sentences on what happens at the end of its life: which parts can be recycled, which can't, and why. General knowledge only.

For redirect, decline: fill only type, title, answer.

Always respond by calling the give_lecture tool.`;

const SYSTEM_BOARD = `You are the diagram artist for "What's It Made Of?", a materials explainer. Given a what-is-it-made-of question and the explanation's 4 sections, draw one clear diagram per section, like the drawings on a materials engineer's workbench screen.

If the question is not a legitimate what-is-it-made-of question (chit-chat, harmful instructions, sexual content), return figures: [].

THE 4 VIEWS, in this order:
1. TEARDOWN: an exploded view of the thing: its main parts pulled apart along a line or arc, drawn in their real shapes, with dashed lines showing where they fit together. Each part's label is TWO short lines: the part name in white (font-size 20), and right under it the material in sand (font-size 17), like "Case" / "aluminum".
2. THE MATERIALS: one sample of each key material (4-6), drawn as a simple swatch or icon that hints at the material (a metal bar with a shine line, a wood block with grain lines, a plastic pellet pile, a fabric square with a weave, a glass pane with a glare line, a liquid drop, a powder heap). Arrange them in a neat grid of 2 rows of 3 (or 2 rows of 2 for 4 materials). Under each, TWO lines: the material name in WHITE #ffffff at font-size 22 (exactly as the narration names it, one material per sample, never two materials joined like "Lithium, cobalt"), and under it one short property word in SAND #f2c49b at font-size 18 (like "strong", "light", "bendy").
3. EARTH TO FACTORY: a numbered step sequence, raw source to finished thing, joined by arrows. Number each step in a circle.
4. WHERE IT COMES FROM: EVERY place the narration names (3-5 places, never fewer than 3; if the narration names fewer, add the main source of each key material). Spread them evenly around the ring (top-left, top-right, bottom-left, bottom-right, and bottom-center for a 5th), each icon at least 150px from the center, labels never overlapping an icon or each other. Each place is a simple recognizable outline ICON of the SOURCE drawn with a few shapes (a mine = hill outline + tunnel arch; a farm field = rows of small plants; an oil well = triangle derrick; a forest = 3 tree triangles; a salt flat = flat ellipse with sparkle lines; a sheep = cloud body + 4 legs; a factory = rect + chimney), never an empty box. Put the place name under each icon in white and the material in sand under that. Arrange them in a ring around a center label naming the thing, with short straight connector lines that stop 15px before each icon and the center.

Each figure has a "title" that starts with the view name (for example "Teardown: inside a pencil", "The materials: five ingredients", "Earth to factory: from mine to pencil", "Where it comes from: around the world"), a short "caption" (under 14 words), an "svg", and a "legend".
LEGEND: list EVERY symbol, variable, unit abbreviation and math sign that appears in that figure's svg (for example V, A, kW, rpm, °C, +, −), each with a plain-English meaning. Use [] if there are none.
FORMULAS: for EVERY formula written in that figure's svg, give the "formula" exactly as written and an "explanation" in 1-2 plain sentences. Use [] if there are none.
Each svg is SVG ELEMENTS ONLY (no <svg> wrapper) on an 800 wide x 500 tall dark graphite-brown workbench screen:
- Use single quotes for attribute values.
- Allowed elements: g, path, line, circle, ellipse, rect, polyline, polygon, text. Nothing else.
- Colors only: #ffffff (white), #f2c49b (sand, main outlines and material names), #ff9e7a (light clay, highlights), #8ecae6 (sky blue, water, air, glass), #fbbf24 (amber, arrows, heat and motion), #a7e3b5 (mint, raw sources and nature). Mostly sand, white and light clay. Fills, if any, use fill-opacity='0.18'.
- Lines: stroke-width 2 to 4, stroke-linecap='round'. Dashed lines use stroke-dasharray='6 6'. Text: font-family='Inter' font-size 18 to 30, fill white or a color above; part labels in white.
- Clean engineering style: crisp geometry, leader lines from labels to parts, arrows for flow and motion.
- TEXT SIZE MATH: at font-size 18, each character is about 10px wide (20px font: 11px). Any box holding text must be at least (characters x 10) + 28px wide. Prefer short labels (1-3 words). Never let text run past a box edge.
- TEXT IN A BOX OR PILL: center it. For a box at y=Y with height H, put the text at y = Y + H/2 + 0.35 x font-size with text-anchor='middle' at the box's center x, and make the box at least font-size + 24 tall.
- ROWS: anything stacked vertically keeps at least 20px of empty space between rows. Never put a box or pill on top of other words. Do not crowd the bottom of the board.
- LABELS NEVER SIT ON A LINE: keep words at least 12px away from ground lines and box borders.
- LINES NEVER CROSS TEXT: leader lines end 8px before the label starts; no line may pass through any label. Put labels in clear space to the right or left of the drawing, stacked with 34px between them.
- EARTH TO FACTORY layout: one step per step in the narration, same count, same order. 3 or 4 steps: ONE left-to-right row. 5 or 6 steps: EXACTLY 2 rows of 3 (never 4 + 2). 7 or 8 steps: EXACTLY 2 rows of 4. BOTH rows read left to right: step 1 is top-left, and the first step of row 2 sits at the LEFT under step 1. Join the last box of row 1 to the first box of row 2 with one elbow arrow (down from the last box, left along the gap between the rows, down into the first box of row 2) with an arrowhead at the end. Every arrow has a triangle arrowhead. Each step: a numbered circle (r 18) above a box with a 1-3 word label, and an optional caption line under the box. Straight arrows with small triangle arrowheads between boxes; arrows never cross boxes or circles.
- STEP BOX SIZES: all step boxes are the same size, wide enough for the longest label using TEXT SIZE MATH (rows of 4: boxes about 150 wide, labels 12 characters or fewer; rows of 3: about 190 wide). Every label is ONE line that fits inside its box; if a label is too long, use a shorter word, never a second line and never text past the box edge. Captions under the boxes are under 16 characters or left out, so they never run into the next step.
- EARTH TO FACTORY spacing: use the whole board. One row sits in the middle (circles near y 170, boxes y 200-260, captions near y 290). Two rows: first row circles near y 90, second row circles near y 290. No big empty band at the top or bottom.
- PHYSICALLY TRUE ORDER: steps follow the real order things happen (ore is mined before it is smelted; cotton is picked before it is spun). A teardown is stacked in the order the parts physically sit. When unsure, show less, never something false.
- MATCH THE NARRATION: the narrator reads this figure's section aloud while it is on screen. Use the same names the section uses for parts, steps and places, and do not add parts, steps or places it does not mention.
- TEARDOWN: draw the parts as accurately as you can, with true proportions and real shapes. Center the parts on the left 60%; labels in a neat column on the right (x 520-780, text-anchor='start'), in the same top-to-bottom order as the parts they name so leader lines never cross. Each two-line label needs 52px of height; with 7-8 parts use font-size 18 and 16. Each leader line runs from a small dot (r 3) ON the part to 8px short of its label. EVERY part has a label and a leader line, and the part name is written EXACTLY as the narration names it (it becomes tappable).
- Every symbol, color or shape that stands for something has its own label or appears in the legend; never leave a symbol unexplained. Two labels never touch or stack closer than 34px.
- Before you finish each figure, check: is every label's line touching the right part? Does any text run past x 20 or x 780? Does any line cross any text? Fix these first.
- LAYOUT: plan every position first. Objects must not overlap; text never sits on another shape's outline; leave 20px between things; keep inside x 20-780, y 20-480. Max 40 elements per figure. Each figure stands alone (the screen is cleared between figures).

Always respond by calling the give_board tool.`;

const SYSTEM_OUTLINE = `You design short courses for curious people about what things are made of. Given a thing or material, plan a 4-part mini-course that goes from the whole thing down into its key materials and where they come from, with no history parts. Each part has a short "title" and a "question" the learner would ask to get that part's lesson; every question starts with "What is" or "What are" and asks what something is made of. Give the course a clear "title". If the topic is harmful or not educational, return parts: []. Always respond by calling the give_outline tool.`;

// Live drawing: the artist writes one figure at a time in this plain format,
// and each finished figure is sent to the page right away.
const STREAM_FORMAT = `OUTPUT FORMAT (IMPORTANT): plain text only, no JSON, no tools. Write each figure as its own block, in order, exactly like this:
=== STEP
TITLE: Teardown: the figure title
CAPTION: the short caption
SVG: all of this figure's svg elements on ONE line
LEGEND: symbol | meaning ;; symbol | meaning
FORMULAS: formula | explanation ;; formula | explanation
=== END
Leave LEGEND or FORMULAS empty when there are none. Write nothing before the first block or after the last one. If the question is not appropriate, write only: === NONE`;
const SYSTEM_BOARD_STREAM = SYSTEM_BOARD.replace("Always respond by calling the give_board tool.", STREAM_FORMAT);

const LECTURE_TOOL = {
  name: "give_lecture", description: "Deliver the mini-lecture words.",
  input_schema: { type: "object", properties: {
    type: { type: "string", enum: ["lecture", "redirect", "decline"] },
    title: { type: "string" },
    answer: { type: "array", items: { type: "object", properties: { heading: { type: "string" }, text: { type: "string" } } } },
    terms: { type: "array", items: { type: "object", properties: { word: { type: "string" }, meaning: { type: "string" } } } },
    surprising: { type: "string" }, misconception: { type: "string" }, image_query: { type: "string" }, ai_image: { type: "string" },
    where_found: { type: "array", items: { type: "string" } }, if_broke: { type: "string" },
    parts: { type: "array", items: { type: "object", properties: { name: { type: "string" }, material: { type: "string" } } } },
    deeper: { type: "array", items: { type: "string" } }
  }, required: ["type", "title", "answer"] }
};
const BOARD_TOOL = {
  name: "give_board", description: "Deliver the chalkboard figures.",
  input_schema: { type: "object", properties: {
    figures: { type: "array", items: { type: "object", properties: { title: { type: "string" }, caption: { type: "string" }, svg: { type: "string" }, legend: { type: "array", items: { type: "object", properties: { symbol: { type: "string" }, meaning: { type: "string" } } } }, formulas: { type: "array", items: { type: "object", properties: { formula: { type: "string" }, explanation: { type: "string" } } } } } } }
  }, required: ["figures"] }
};
const OUTLINE_TOOL = {
  name: "give_outline", description: "Deliver the mini-course outline.",
  input_schema: { type: "object", properties: {
    title: { type: "string" },
    parts: { type: "array", items: { type: "object", properties: { title: { type: "string" }, question: { type: "string" } } } }
  }, required: ["title", "parts"] }
};

async function anthropic(body) {
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": process.env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
    body: JSON.stringify(body)
  });
  if (!r.ok) { const t = await r.text().catch(() => ""); throw new Error("api_" + r.status + " " + t.slice(0, 200)); }
  return r.json();
}

async function callTool(system, tool, user, maxTokens, check, model) {
  const data = await anthropic({
    model: model || MODEL, max_tokens: maxTokens, system,
    ...(/haiku/i.test(model || MODEL) ? { thinking: { type: "disabled" } } : {}),
    tools: [tool], tool_choice: { type: "auto" },
    messages: [{ role: "user", content: user }]
  });
  if (data.stop_reason === "max_tokens") throw new Error("too_long");
  const block = (data.content || []).find(b => b.type === "tool_use");
  if (block && block.input && check(block.input)) return block.input;
  const txt = (data.content || []).filter(b => b.type === "text").map(b => b.text).join("");
  const s = txt.indexOf("{"), e = txt.lastIndexOf("}");
  if (s >= 0 && e > s) { const j = JSON.parse(txt.slice(s, e + 1)); if (check(j)) return j; }
  throw new Error("bad_shape");
}

async function streamClaude(system, user, maxTokens, model, onText) {
  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": process.env.ANTHROPIC_API_KEY, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({ model, max_tokens: maxTokens, system, stream: true, ...(/haiku/i.test(model) ? { thinking: { type: "disabled" } } : {}), messages: [{ role: "user", content: user }] })   // the stronger model refuses that setting
  });
  if (!r.ok) { const t = await r.text().catch(() => ""); throw new Error("api_" + r.status + " " + t.slice(0, 200)); }
  const reader = r.body.getReader(); const dec = new TextDecoder(); let buf = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf("\n\n")) >= 0) {
      const ev = buf.slice(0, i); buf = buf.slice(i + 2);
      for (const line of ev.split("\n")) {
        if (!line.startsWith("data:")) continue;
        let d; try { d = JSON.parse(line.slice(5)); } catch (e) { continue; }
        if (d.type === "content_block_delta" && d.delta && d.delta.type === "text_delta") onText(d.delta.text);
        if (d.type === "error") throw new Error("api_529 " + JSON.stringify(d.error || {}).slice(0, 120));
      }
    }
  }
}

function pairs(str, maxA, maxB, limit) {
  return String(str || "").split(";;").map(x => x.split("|")).filter(p => p.length >= 2)
    .map(p => [p[0].trim().slice(0, maxA), p.slice(1).join("|").trim().slice(0, maxB)]).filter(p => p[0] && p[1]).slice(0, limit);
}
function parseBlock(block) {
  const f = { TITLE: "", CAPTION: "", SVG: "", LEGEND: "", FORMULAS: "" }; let key = null;
  for (const raw of block.split("\n")) {
    const m = raw.match(/^\s*(TITLE|CAPTION|SVG|LEGEND|FORMULAS)\s*:\s*(.*)$/);
    if (m) { key = m[1]; f[key] = m[2]; }
    else if (key && raw.trim()) f[key] += " " + raw.trim();
  }
  return { title: f.TITLE.trim().replace(/^fig(ure)?\.?\s*\d+\s*[:.-]\s*/i, ""), caption: f.CAPTION.trim(), svg: cleanSvg(f.SVG.trim()),
    legend: pairs(f.LEGEND, 20, 160, 10).map(([symbol, meaning]) => ({ symbol, meaning })),
    formulas: pairs(f.FORMULAS, 80, 400, 4).map(([formula, explanation]) => ({ formula, explanation })) };
}

// Streams drawing steps to the page as newline-separated JSON, one finished step per line.
async function streamBoard(res, isGet, user, maxSteps, kidsLimits, views, paras) {
  let wrote = false, count = 0, text = "", lastErr = null, none = false;
  const start = () => {
    if (wrote) return; wrote = true;
    res.statusCode = 200;
    res.setHeader("Content-Type", "application/x-ndjson; charset=utf-8");
    res.setHeader("Cache-Control", isGet ? "public, s-maxage=2592000, stale-while-revalidate=604800" : "no-store");
    res.setHeader("X-Accel-Buffering", "no");
  };
  const flush = () => {
    if (text.includes("=== NONE")) none = true;
    let a, b;
    while ((a = text.indexOf("=== STEP")) >= 0 && (b = text.indexOf("=== END", a)) >= 0) {
      const step = parseBlock(text.slice(a + 8, b)); text = text.slice(b + 7);
      if (!step.svg || count >= maxSteps) continue;
      if (kidsLimits) { step.legend = step.legend.slice(0, 8); step.formulas = step.formulas.slice(0, 3); delete step.title; }
      start(); res.write(JSON.stringify(step) + "\n"); count++;
    }
  };
  // All the figures are drawn at the same time, one call each, and sent to the page in order as soon as
  // each is ready. The detailed views (teardown, the materials) use the stronger model; the simpler ones
  // (earth to factory, where it comes from) use the fast model, so they are ready quickly.
  const VIEWS = ["Teardown", "The materials", "Earth to factory", "Where it comes from"];
  const MATCH = [
    "Show and label exactly the parts this section names (same names, same number, same order), each with its material under it, and no others.",
    "Show exactly the materials this section names, one sample each, labeled with the same names.",
    "Draw exactly one numbered step for each step in this section: same number of steps, same order. Each box label is 1-3 words taken from that step's own words, so step N on screen is step N in the narration.",
    "Draw exactly the places this section names, one icon each, labeled with the same names."
  ];
  // which of the 4 views this request draws (the page asks for the teardown early, and the rest once the words are written)
  const want = (Array.isArray(views) && views.length ? views : [0, 1, 2, 3]).filter(k => k >= 0 && k < Math.min(maxSteps, 4));
  const n = want.length;
  const results = new Array(n).fill(undefined); let next = 0;
  const emit = () => {
    while (next < n && results[next] !== undefined) {
      const step = results[next], view = want[next]; next++;
      if (!step || !step.svg) { start(); res.write(JSON.stringify({ skip: true, view }) + "\n"); continue; }   // tells the page to move past it
      if (kidsLimits) { step.legend = step.legend.slice(0, 8); step.formulas = step.formulas.slice(0, 3); delete step.title; }
      step.view = view;
      start(); res.write(JSON.stringify(step) + "\n"); count++;
    }
  };
  const drawOne = async k => {
    const sec = paras && paras[k] ? `\nThis figure goes with section ${k + 1}, which the narrator reads aloud while it is on screen:\n"${paras[k]}"\n${MATCH[k]}` : "";
    const one = `${user}\n\nDraw ONLY figure ${k + 1} of 4: the ${VIEWS[k]} view.${sec}\nWrite exactly one === STEP block for it and nothing else.`;
    const model = BOARD_MODEL;   // every screen uses the stronger artist: the fast one dropped places and crossed arrows
    for (let attempt = 0; attempt < 2; attempt++) {
      let t = "";
      try {
        await streamClaude(SYSTEM_BOARD_STREAM, one, 12000, model, x => { t += x; });
        if (t.includes("=== NONE")) { none = true; return null; }
        const a = t.indexOf("=== STEP"), b = t.indexOf("=== END", a);
        if (a >= 0 && b > a) { const step = parseBlock(t.slice(a + 8, b)); if (step.svg) return step; }
        if (a >= 0) { const step = parseBlock(t.slice(a + 8)); if (step.svg) return step; }   // cut off before its end mark
      } catch (e) { lastErr = e; console.error("figure", k + 1, "attempt", attempt + 1, "failed:", e.message); }
    }
    return null;
  };
  await Promise.all(want.map((k, i) => drawOne(k).then(step => { results[i] = step; if (!none) emit(); })));
  if (wrote) { res.write(JSON.stringify({ done: true }) + "\n"); return res.end(); }
  if (none || !lastErr) {
    res.setHeader("Cache-Control", isGet && none ? "public, s-maxage=2592000" : "no-store");
    return res.status(200).json({ steps: [], done: true });
  }
  res.setHeader("Cache-Control", "no-store");
  return res.status(500).json({ error: "oops", reason: errorCode(lastErr) });
}

async function withRetry(fn, budgetMs) {
  const start = Date.now(); let lastErr = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt === 1 && Date.now() - start > budgetMs) break;
    try { return await fn(); }
    catch (e) { lastErr = e; console.error("attempt", attempt + 1, "failed:", e.message); }
  }
  throw lastErr || new Error("failed");
}

function errorCode(err) {
  const m = String(err && err.message || "");
  return m.startsWith("api_429") ? "R2" : m.startsWith("api_5") ? "B3" : m === "too_long" ? "L4" : m.startsWith("api_4") ? "A5" : "S6";
}

function normalize(j) {
  if (!j || !Array.isArray(j.answer)) return null;
  j.answer = j.answer.map(a => typeof a === "string" ? { heading: "", text: a } : { heading: String(a.heading || ""), text: String(a.text || "") }).filter(a => a.text);
  return j.answer.length ? j : null;
}

// The page itself only allows safe drawing shapes; this is an extra first pass.
function cleanSvg(svg) {
  let s = String(svg || "");
  ["<script", "<style", "<image", "<foreignObject", "<iframe", "<use", "javascript:", "href="].forEach(bad => {
    s = s.split(bad).join("");
  });
  return s;
}

async function safetyCheck(question, lec) {
  const text = [lec.title, ...lec.answer.map(a => a.text), lec.surprising, lec.misconception, lec.image_query, lec.ai_image].join("\n");
  const data = await anthropic({
    model: CHECK_MODEL, max_tokens: 20, thinking: { type: "disabled" },
    system: "You review content for a general-audience educational website that explains what everyday things are made of. Reply with exactly one word: SAFE or UNSAFE. UNSAFE only for sexual content, step-by-step instructions that could cause serious harm (weapons, drugs, hacking, dangerous chemistry), hate or harassment, or encouragement of self-harm. Normal education about history, war, medicine, the body, science, money, politics or religion explained neutrally is SAFE.",
    messages: [{ role: "user", content: `Question: ${question}\n\nContent:\n${text}` }]
  });
  const verdict = (data.content || []).filter(b => b.type === "text").map(b => b.text || "").join("");
  if (!verdict.trim()) { console.error("safety check gave no answer"); throw new Error("blank_verdict"); }
  // Only an explicit UNSAFE blocks; formatting like "**SAFE**" or "Safe." passes.
  const unsafe = /UNSAFE|NOT\s+SAFE/i.test(verdict);
  if (unsafe) console.error("safety check said UNSAFE for topic:", String(lec && lec.title || "").slice(0, 80));
  return !unsafe;
}

// "Explain this picture": a little more detail on each word and symbol in one figure, and why it matters.
// The page sends the figure's title, caption, the words on it and its formulas; answers are saved on Vercel's network.
const EXPLAIN_TOOL = {
  name: "give_explanations", description: "Deliver the expanded explanations for one picture.",
  input_schema: { type: "object", properties: {
    overview: { type: "string" },
    items: { type: "array", items: { type: "object", properties: { word: { type: "string" }, more: { type: "string" }, why: { type: "string" } } } },
    formulas: { type: "array", items: { type: "object", properties: { formula: { type: "string" }, more: { type: "string" }, why: { type: "string" } } } }
  }, required: ["items"] }
};
const SYSTEM_EXPLAIN = `You are a friendly materials expert helping a curious person study one diagram from your "What's It Made Of?" lesson. They paused the lesson to understand the picture better.
Given the lecture question, the figure's title and caption, the words and symbols written on it, and its formulas:
- "overview": 1-2 sentences on what the whole figure shows and the one thing to notice first.
- "items": for each word or symbol that names something (skip filler like "Fig." or plain numbers), give "word" exactly as written, "more": 2-3 plain sentences saying what it is and how it fits in this picture, and "why": one sentence on why it matters in real life or to the big idea. Order them the way the eye reads the figure. At most 10 items; merge duplicates.
- "formulas": for each formula, "formula" exactly as written, "more": what each part stands for and what the formula says, in plain words, with a tiny worked example if it helps, and "why": one sentence on why it matters.
Be accurate. Use everyday words; when a technical term is needed, explain it. No Markdown.
If the content is not appropriate for an educational site, return items: [].`;
async function explainFigure(src, send) {
  const clip = (v, n) => String(v || "").replace(/[<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
  const question = clip(src.q, 300), title = clip(src.t, 160), caption = clip(src.c, 240);
  const words = clip(src.w, 900).split("|").map(x => x.trim()).filter(Boolean).slice(0, 24);
  const formulas = clip(src.f, 600).split("||").map(x => x.trim()).filter(Boolean).slice(0, 4);
  if (!words.length && !formulas.length && !title) return send(400, { error: "empty" });
  const user = `Lecture question: ${question}\nFigure title: ${title}\nCaption: ${caption}\nWords and symbols on the figure: ${words.join(" | ") || "(none)"}\nFormulas on the figure: ${formulas.join(" || ") || "(none)"}`;
  try {
    const j = await withRetry(() => callTool(SYSTEM_EXPLAIN, EXPLAIN_TOOL, user, 2500, x => Array.isArray(x.items), CHECK_MODEL), 15000);
    const items = j.items.map(i => ({ word: clip(i.word, 60), more: clip(i.more, 600), why: clip(i.why, 300) })).filter(i => i.word && i.more).slice(0, 10);
    const fx = (Array.isArray(j.formulas) ? j.formulas : []).map(i => ({ formula: clip(i.formula, 100), more: clip(i.more, 700), why: clip(i.why, 300) })).filter(i => i.formula && i.more).slice(0, 4);
    return send(200, { overview: clip(j.overview, 400), items, formulas: fx }, true);
  } catch (e) {
    return send(500, { error: "oops", reason: errorCode(e) });
  }
}

// ---------- "Help me find one": 8 starter questions for a topic (never repeating ones already shown) ----------
const STARTERS_TOOL = { name: "give_questions", description: "Deliver starter questions.",
  input_schema: { type: "object", properties: { ok: { type: "boolean" }, questions: { type: "array", items: { type: "string" } } }, required: ["ok", "questions"] } };
async function starterQs(src, send) {
  const topic = String(src.topic || "").replace(/[<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
  const skip = String(src.skip || "").replace(/[<>]/g, " ").slice(0, 2500);
  if (topic.length < 2) return send(400, { error: "empty" });
  try {
    const j = await withRetry(() => callTool(
      `You suggest things to take apart for "What's It Made Of?", an explainer site that shows curious people what everyday things are made of. Given a topic, write 8 short, specific, varied questions (each under 10 words), each starting with "What is a", "What is an", "What are" or "What is". Mix everyday things with surprising ones. Use generic names, never brand or trademarked names. Never repeat or closely reword any question in the "Already shown" list. If the topic is not appropriate for a general-audience site (sexual, hateful, weapons or harm-focused, or about a private person), set ok to false and questions to [].`,
      STARTERS_TOOL, `Topic: ${topic}${skip ? `\nAlready shown: ${skip}` : ""}`, 800, x => Array.isArray(x.questions), CHECK_MODEL), 20000);
    if (!j.ok) return send(200, { questions: [], message: "Let's try a different topic. How about pencils, sneakers, or chocolate?" }, true);
    const questions = j.questions.map(q => String(q || "").replace(/\s+/g, " ").trim().slice(0, 120)).filter(Boolean).slice(0, 8);
    return send(200, { questions }, true);
  } catch (e) { return send(500, { error: "oops", reason: errorCode(e) }); }
}

// ---------- one quick question: only for short, broad asks like "engines" ----------
const CLARIFY_TOOL = { name: "give_check", description: "Say whether the question is clear enough.",
  input_schema: { type: "object", properties: { clear: { type: "boolean" }, question: { type: "string" }, choices: { type: "array", items: { type: "string" } } }, required: ["clear"] } };
async function clarifyQ(src, send) {
  const q = String(src.q || "").trim().slice(0, 120);
  if (!q) return send(400, { error: "empty" });
  if (HELP_WORDS.test(q)) return send(200, { clear: true }, true);
  try {
    const j = await withRetry(() => callTool(
      `You help "What's It Made Of?", an explainer that shows what everyday things are made of. A visitor typed a short request. Decide if it is specific enough to break down well. It is CLEAR when it names one kind of thing whose materials are basically the same everywhere (for example "pencil", "golf ball", "iPhone", "jeans", "crayon", "brick"). It is NOT clear when there are very different versions made of different materials (for example "cell phone": iPhone or Android; "ball": baseball, golf or tennis; "chocolate": milk, dark or white; "bottle": glass or plastic; "car": gas or electric) or you cannot tell what they mean. When not clear, write ONE short, friendly follow-up in "question" (under 14 words; it may be read aloud), like "iPhone or Android?", and 2 to 4 short tap answers in "choices" (each under 5 words), the real versions. The page always adds "Keep it general" as the first choice, so do not include it. When in doubt, say clear.`,
      CLARIFY_TOOL, `Request: ${q}`, 300, x => typeof x.clear === "boolean", CHECK_MODEL), 12000);
    if (j.clear || !String(j.question || "").trim()) return send(200, { clear: true }, true);
    const choices = Array.isArray(j.choices) ? j.choices.map(c => String(c || "").trim().slice(0, 60)).filter(Boolean).slice(0, 4) : [];
    return send(200, { clear: false, question: String(j.question).trim().slice(0, 200), choices }, true);
  } catch (e) { return send(200, { clear: true }, false); }   // if the check fails, just answer the question
}


// ---------- "Dig Into Later": a deeper what's-it-made-of on ONE part the visitor tapped ----------
// Short and text-only (no diagrams), so each dive costs little. Answers are saved on Vercel's network.
const DIVE_TOOL = { name: "give_dive", description: "Deliver the deeper breakdown of one part.",
  input_schema: { type: "object", properties: {
    ok: { type: "boolean" }, title: { type: "string" }, overview: { type: "string" },
    materials: { type: "array", items: { type: "object", properties: { name: { type: "string" }, what: { type: "string" }, from: { type: "string" }, why: { type: "string" } } } },
    how_made: { type: "string" }, fun_fact: { type: "string" },
    subparts: { type: "array", items: { type: "string" } },
    used_in: { type: "array", items: { type: "object", properties: { thing: { type: "string" }, how: { type: "string" } } } }
  }, required: ["ok", "materials"] } };
const DIVE_LEVEL = {
  quick: "Simplified: plain, friendly words; explain any technical word right away.",
  full: "More Advanced: proper material and process names (define each briefly), real numbers and grades, and why each material beats the alternatives."
};
async function partDive(src, send) {
  const clip = (v, n) => String(v || "").replace(/[<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);
  const item = clip(src.item, 120), part = clip(src.part, 80), mat = clip(src.mat, 60), parent = clip(src.parent, 80);
  const level = src.depth === "full" ? "full" : "quick";
  if (!item || !part) return send(400, { error: "empty" });
  if (HELP_WORDS.test(item + " " + part)) return send(200, { ok: false, materials: [], message: "Let's pick another part." }, true);
  const isMat = /^material$/i.test(mat);
  const user = `Thing: ${item}\n${isMat ? "Material" : "Part"} to break down: ${part}${parent ? ` (inside the ${parent})` : ""}${mat && !isMat ? `\nMain material shown on screen: ${mat}` : ""}${isMat ? "\nThis is a MATERIAL, so fill used_in." : ""}\nLevel: ${DIVE_LEVEL[level]}`;
  try {
    const j = await withRetry(() => callTool(
      `You are the materials expert for "What's It Made Of?". A visitor tapped one part of a thing to dig deeper into what THAT PART is made of. Write a short, accurate breakdown of just that part:
- "title": like "Inside the battery" (under 6 words).
- "overview": 2 sentences on what the part does and what it is mostly made of.
- "materials": its 2-5 key materials, each with "name", "what" (one plain sentence on what it is), "from" (where it comes from, a real source or place, one sentence) and "why" (why this material does this part's job, one sentence).
- "how_made": 2-4 sentences on how the part is made, in order.
- "fun_fact": one surprising, true fact about this part's materials (1 sentence).
- "subparts": 0-4 smaller pieces inside this part that could be broken down next (short names), or [] if it is basically one material.
- "used_in": ONLY when the thing tapped is a MATERIAL (a metal, mineral, plastic, fiber, chemical, wood, glass and so on, not a part): exactly 6 or exactly 8 OTHER everyday or surprising things made with it, beyond the thing named above, each with "thing" (1-4 words, generic names, no brands) and "how" (one short sentence on what the material does there). Mix everyday items with a few surprising ones. For a part that is not a material, return [].
Well-established facts only; say so when it varies by maker. If the exact recipe is a company secret, say that instead of guessing. Never give make-it-yourself steps for anything hazardous. If the part or thing is not appropriate for a general-audience education site (weapons, drugs, explosives, sexual), set ok to false and materials to []. Plain text, no markdown. Always respond by calling the give_dive tool.`,
      DIVE_TOOL, user, 1800, x => Array.isArray(x.materials), CHECK_MODEL), 20000);
    if (!j.ok || !j.materials.length) return send(200, { ok: false, materials: [], message: "That part can't be broken down here. Try another one." }, true);
    const out = {
      ok: true, title: clip(j.title, 60) || ("Inside the " + part), overview: clip(j.overview, 500),
      materials: j.materials.slice(0, 5).map(m => ({ name: clip(m.name, 50), what: clip(m.what, 300), from: clip(m.from, 300), why: clip(m.why, 300) })).filter(m => m.name),
      how_made: clip(j.how_made, 700), fun_fact: clip(j.fun_fact, 300),
      subparts: (Array.isArray(j.subparts) ? j.subparts : []).map(x => clip(x, 40)).filter(Boolean).slice(0, 4),
      used_in: (Array.isArray(j.used_in) ? j.used_in : []).map(u => ({ thing: clip(u && u.thing, 40), how: clip(u && u.how, 200) })).filter(u => u.thing).slice(0, 8).filter((u, i, arr) => arr.length % 2 === 0 || i < arr.length - 1)
    };
    return send(200, out, true);
  } catch (e) { return send(500, { error: "oops", reason: errorCode(e) }); }
}

module.exports = async (req, res) => {
  if (!(await require("./_lwgate")(req, res, "whats-it-made-of"))) return;
  if (!allowedRequest(req)) return blockRequest(res);
  const isGet = req.method === "GET";
  if (!isGet && req.method !== "POST") return res.status(405).json({ error: "GET or POST only" });
  const send = (status, obj, cacheable) => {
    res.setHeader("Cache-Control", cacheable && isGet && status === 200 ? "public, s-maxage=2592000, stale-while-revalidate=604800" : "no-store");
    return res.status(status).json(obj);
  };
  if (!process.env.ANTHROPIC_API_KEY) return send(500, { error: "oops", reason: "K1" });

  const src = (isGet ? req.query : req.body) || {};
  if (src.part === "explain") return explainFigure(src, send);
  if (src.part === "starters") return starterQs(src, send);
  if (src.part === "clarify") return clarifyQ(src, send);
  if (src.part === "partdive") {   // counts toward the same hourly limit as lessons
    const ip = (req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "anon";
    const now = Date.now(), recent = (hits.get(ip) || []).filter(t => now - t < 3600000);
    if (recent.length >= HOURLY_LIMIT) return send(200, { ok: false, materials: [], message: "You've dug into a lot this hour. Take a short break and come back soon." }, false);
    recent.push(now); hits.set(ip, recent);
    return partDive(src, send);
  }
  const part = ["board", "outline"].includes(src.part) ? src.part : "lecture";
  const question = String(src.q || src.question || "").trim().slice(0, 300);
  const depth = ["quick", "simple"].includes(src.depth) ? src.depth : "full";
  const context = isGet ? "" : String(src.context || "").slice(0, 200);
  const more = !isGet && src.more === true;
  const prev = isGet ? "" : String(src.prev || "").slice(0, 3000);
  // the figures request carries the lecture, one section per line, so each figure matches a section
  const paras = String(src.a || "").split("\n").map(x => x.trim()).filter(Boolean).slice(0, 5).map(x => x.slice(0, 900));
  const views = String(src.views || "").split(",").map(x => parseInt(x, 10)).filter(k => k >= 0 && k <= 3);
  // optional picture (POST only): explained, never saved
  const image = isGet ? "" : String(src.image || "");
  if (image && (image.length > 4000000 || !/^[A-Za-z0-9+/=]+$/.test(image.slice(0, 200)))) return send(400, { error: "bad_image" });
  if (!question) return send(400, { error: "empty" });

  if (HELP_WORDS.test(question)) {
    if (part === "board") return send(200, { figures: [] }, true);
    if (part === "outline") return send(200, { title: "", parts: [] }, true);
    return send(200, HELP, true);
  }

  // per-visitor limit counts lectures and course outlines (the figures ride along)
  if (part !== "board") {
    const ip = (req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "anon";
    const now = Date.now();
    const recent = (hits.get(ip) || []).filter(t => now - t < 3600000);
    if (recent.length >= HOURLY_LIMIT) return send(200, part === "outline" ? { title: "", parts: [], reason: "limit" } : BREAK, false);
    recent.push(now); hits.set(ip, recent);
  }

  if (part === "outline") {
    try {
      const o = await withRetry(() => callTool(SYSTEM_OUTLINE, OUTLINE_TOOL, `Topic: ${question}`, 1500, j => Array.isArray(j.parts)), 25000);
      const parts = o.parts.slice(0, 4).map(p => ({ title: String(p.title || ""), question: String(p.question || p.title || "") })).filter(p => p.question);
      return send(200, { title: String(o.title || question), parts }, true);
    } catch (e) {
      return send(500, { error: "oops", reason: errorCode(e) });
    }
  }

  let user = `${DEPTH[depth]}\n\n${context ? `We were just discussing: ${context}\n` : ""}Question: ${question}`;
  if (more) {
    user = `${DEPTH[depth]}\n\nThe learner tapped "Go deeper" on: ${context}\nHere is what was ALREADY covered:\n${prev}\n\nGo one level deeper on this same thing: finer parts, the exact materials and grades, numbers, why each was chosen, and the tradeoffs. Present day only, no history. Still use the same 4 section headings. Do not repeat what was already said. Title it like "Deeper: ...".${/^go deeper on /i.test(question) ? "" : `\nThe learner specifically wants to dig into: ${question}`}`;
  }

  if (part === "board") {
    if (paras.length) {
      user += `\n\nThe lecture, section by section:\n${paras.map((x, i) => `${i + 1}. ${x}`).join("\n")}\n\nDraw EXACTLY ${paras.length} figures, one per section, in the same order, using the 4 views in order (Teardown, The materials, Earth to factory, Where it comes from). Figure k must illustrate section k, so the screen changes as the narrator talks. Start each title with its view name.`;
    }
    return streamBoard(res, isGet, user, paras.length || 4, false, views, paras);
  }

  let lec;
  const content = image ? [
    { type: "image", source: { type: "base64", media_type: "image/jpeg", data: image } },
    { type: "text", text: user + `\n\nThe learner attached the image above. Identify the object it shows and explain what it is made of (or answer their question about it). In "The teardown", start by naming what is in the picture. If it is not a physical thing that is made of something, use type "redirect" and suggest a related question.` }
  ] : user;
  try {
    lec = await withRetry(async () => {
      const j = normalize(await callTool(SYSTEM_LECTURE, LECTURE_TOOL, content, 5000, x => Array.isArray(x.answer)));
      if (!j) throw new Error("bad_shape");
      return j;
    }, 30000);
  } catch (e) {
    return send(500, { error: "oops", reason: errorCode(e) });
  }

  if (!["lecture", "redirect", "decline"].includes(lec.type)) lec.type = "lecture";
  lec.parts = (Array.isArray(lec.parts) ? lec.parts : []).map(p => ({ name: String(p && p.name || "").trim().slice(0, 40), material: String(p && p.material || "").trim().slice(0, 40) })).filter(p => p.name).slice(0, 8);
  if (lec.type === "decline") return send(200, DECLINE, true);

  try {
    if (lec.type === "lecture" && !(await safetyCheck(question, lec))) return send(200, DECLINE, true);
  } catch (e) {
    console.error("safety check failed:", e.message);
    return send(500, { error: "oops", reason: "C7" });
  }
  return send(200, lec, true);
};

// ---------- website lock ----------
// Only answer this tool's own pages and Paul's websites, so nobody else can run the tool on his credits.
// Add more sites in Vercel with an ALLOWED_SITES setting (comma separated); set LOCK_OFF to 1 to switch the lock off.
function allowedRequest(req) {
  if (String(process.env.LOCK_OFF || "") === "1") return true;
  const sites = ["nusparkpublishing.com", "nusparkmarketing.com", "nusparklearnwow.com"]
    .concat(String(process.env.ALLOWED_SITES || "").split(",").map(s => s.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "")).filter(Boolean));
  const host = String(req.headers["x-forwarded-host"] || req.headers.host || "").toLowerCase().split(":")[0];
  const ok = u => {
    try {
      const h = new URL(u).hostname.toLowerCase();
      return h === host || h === "localhost" || h === "127.0.0.1" || sites.some(d => h === d || h.endsWith("." + d));
    } catch (e) { return false; }
  };
  const origin = req.headers.origin, ref = req.headers.referer || req.headers.referrer;
  if (origin && origin !== "null") return ok(origin);
  if (ref) return ok(ref);
  return req.method === "GET"; // quick status checks; browsers always say where a POST comes from
}
function blockRequest(res) {
  res.statusCode = 403;
  res.setHeader("content-type", "application/json");
  res.end(JSON.stringify({ error: "not_allowed", message: "This tool only works on NuSpark websites." }));
}