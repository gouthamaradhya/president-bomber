/**
 * Generates the player rules briefing deck (docs/King-and-Assassin-Rules.pptx).
 *
 *   npm run make:ppt
 *   npm run make:ppt -- --rounds=4 --minutes=8 --url=king.vercel.app
 *
 * Keep the numbers below in sync with the host dashboard settings so the deck
 * and the in-app rules tell players the same story.
 */
import PptxGenJS from "pptxgenjs";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";

/* --------------------------------- config -------------------------------- */

const args = Object.fromEntries(
  process.argv
    .slice(2)
    .filter((a) => a.startsWith("--"))
    .map((a) => {
      const [k, v = "true"] = a.replace(/^--/, "").split("=");
      return [k, v];
    }),
);

const num = (key, fallback) =>
  args[key] != null && Number.isFinite(Number(args[key]))
    ? Number(args[key])
    : fallback;

const CFG = {
  rounds: num("rounds", 3),
  minutes: num("minutes", 10),
  bodyguardsPerTeam: num("bodyguards", 1),
  bodyguardAttaches: num("attaches", 1),
  analystReveals: num("reveals", 3),
  disruptorRounds: num("disrupts", 1),
  url: args.url ?? "the link your host shares",
  out: resolve(args.out ?? "docs/King-and-Assassin-Rules.pptx"),
};

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/* ---------------------------------- theme -------------------------------- */

const BG = "0B1020";
const SURFACE = "141A2E";
const SURFACE2 = "1C2440";
const BORDER = "2A3358";
const TEXT = "E8ECF8";
const MUTED = "94A0C4";
const RED = "E23B4E";
const BLUE = "3B76E2";
const ACCENT = "F5C451";

const FONT = "Segoe UI";
const W = 13.333;

const pptx = new PptxGenJS();
pptx.layout = "LAYOUT_WIDE";
pptx.author = "Goutham";
pptx.company = "Nokia";
pptx.title = "King & Assassin — Rules";
pptx.subject = "Player rules briefing";

const SHAPE = pptx.ShapeType;

/** New slide with the dark theme, an accent kicker and a title. */
function newSlide(kicker, title, notes) {
  const slide = pptx.addSlide();
  slide.background = { color: BG };
  if (kicker) {
    slide.addText(kicker.toUpperCase(), {
      x: 0.6,
      y: 0.32,
      w: 12.1,
      h: 0.3,
      fontFace: FONT,
      fontSize: 12,
      bold: true,
      color: ACCENT,
      charSpacing: 3,
    });
  }
  if (title) {
    slide.addText(title, {
      x: 0.6,
      y: 0.62,
      w: 12.1,
      h: 0.75,
      fontFace: FONT,
      fontSize: 30,
      bold: true,
      color: TEXT,
    });
  }
  if (notes) slide.addNotes(notes);
  return slide;
}

/** Rounded panel used as the background for grouped content. */
function panel(slide, { x, y, w, h, fill = SURFACE, line = BORDER }) {
  slide.addShape(SHAPE.roundRect, {
    x,
    y,
    w,
    h,
    rectRadius: 0.1,
    fill: { color: fill },
    line: { color: line, width: 1 },
  });
}

/** Small pill label, e.g. BLUE / RED / a number. */
function pill(slide, { x, y, w, text, fill, color = "FFFFFF", h = 0.32 }) {
  slide.addShape(SHAPE.roundRect, {
    x,
    y,
    w,
    h,
    rectRadius: 0.16,
    fill: { color: fill },
    line: { color: fill, width: 1 },
  });
  slide.addText(text, {
    x,
    y,
    w,
    h,
    fontFace: FONT,
    fontSize: 11,
    bold: true,
    color,
    align: "center",
    valign: "middle",
  });
}

function body(slide, text, opts = {}) {
  slide.addText(text, {
    fontFace: FONT,
    fontSize: 14,
    color: MUTED,
    lineSpacingMultiple: 1.25,
    valign: "top",
    ...opts,
  });
}

/** Footnote strip along the bottom of a slide. */
function footnote(slide, text) {
  slide.addText(text, {
    x: 0.6,
    y: 6.62,
    w: 12.1,
    h: 0.45,
    fontFace: FONT,
    fontSize: 12,
    italic: true,
    color: MUTED,
  });
}

/* --------------------------------- slide 1 ------------------------------- */
{
  const slide = pptx.addSlide();
  slide.background = { color: BG };

  slide.addShape(SHAPE.rect, {
    x: 0,
    y: 0,
    w: W,
    h: 0.12,
    fill: { color: ACCENT },
    line: { color: ACCENT, width: 0 },
  });

  slide.addText(
    [
      { text: "KING", options: { color: BLUE } },
      { text: "  &  ", options: { color: MUTED } },
      { text: "ASSASSIN", options: { color: RED } },
    ],
    {
      x: 0.8,
      y: 2.1,
      w: 11.7,
      h: 1.5,
      fontFace: FONT,
      fontSize: 60,
      bold: true,
      align: "center",
    },
  );

  slide.addText("Two teams. Two rooms. One secret role each.", {
    x: 0.8,
    y: 3.6,
    w: 11.7,
    h: 0.5,
    fontFace: FONT,
    fontSize: 20,
    color: TEXT,
    align: "center",
  });

  slide.addText("A live game of hidden roles, bluffing and room swaps", {
    x: 0.8,
    y: 4.1,
    w: 11.7,
    h: 0.4,
    fontFace: FONT,
    fontSize: 14,
    color: MUTED,
    align: "center",
  });

  slide.addText(
    `${plural(CFG.rounds, "round", "rounds")}  ·  ${CFG.minutes} minutes each  ·  play on your phone`,
    {
      x: 0.8,
      y: 5.3,
      w: 11.7,
      h: 0.4,
      fontFace: FONT,
      fontSize: 14,
      bold: true,
      color: ACCENT,
      align: "center",
    },
  );

  slide.addNotes(
    "Welcome everyone. This is a 15-minute briefing, then we play. " +
      "Key message up front: you all get a secret team colour and a secret role on your phone, and you are allowed to lie about both.",
  );
}

/* --------------------------------- slide 2 ------------------------------- */
{
  const slide = newSlide(
    "The setup",
    "Two teams, two rooms, nobody knows who's who",
    "Stress the last line: your room is a mix of both teams. The person next to you is just as likely to be an enemy as a team mate.",
  );

  const cards = [
    {
      tag: "BLUE TEAM",
      fill: BLUE,
      lines:
        "Protects the King.\n\nWants the King to end up far away from the Assassin — or shielded by a Bodyguard.",
    },
    {
      tag: "RED TEAM",
      fill: RED,
      lines:
        "Hunts the King.\n\nWants the Assassin to end up in the same room as the King, with no Bodyguard in the way.",
    },
    {
      tag: "EVERYONE",
      fill: ACCENT,
      color: "000000",
      lines:
        "Gets a secret team colour and a secret role on their phone.\n\nYou may lie about both, all game.",
    },
  ];

  cards.forEach((c, i) => {
    const x = 0.6 + i * 4.1;
    panel(slide, { x, y: 1.75, w: 3.8, h: 3.5 });
    pill(slide, {
      x: x + 0.3,
      y: 2.05,
      w: 1.75,
      text: c.tag,
      fill: c.fill,
      color: c.color ?? "FFFFFF",
    });
    body(slide, c.lines, {
      x: x + 0.3,
      y: 2.6,
      w: 3.2,
      h: 2.4,
      fontSize: 13,
    });
  });

  footnote(
    slide,
    "Both rooms are a mix of Blue and Red. Your room is not your team — and your team mates will not be announced.",
  );
}

/* --------------------------------- slide 3 ------------------------------- */
{
  const slide = newSlide(
    "Your phone",
    "Everything you need is on one screen",
    "Ask everyone to open the app now and register. Point out the Reveal button and warn them about shoulder-surfing.",
  );

  const rows = [
    ["Room number", "Top-left. Where you are right now. It changes when the host moves you."],
    ["Timer", "Top-centre. Time left in the current round."],
    [
      "My Card tab",
      "Tap Reveal, then tap the card to flip between your team colour and your role. Tap Hide when you're done.",
    ],
    [
      "Ability tab",
      "Your power, who you can target, and how many uses you have left this round.",
    ],
    ["The ? button", "These rules, any time, without losing your place."],
  ];

  rows.forEach(([label, text], i) => {
    const y = 1.7 + i * 0.95;
    panel(slide, { x: 0.6, y, w: 12.1, h: 0.8, fill: SURFACE2 });
    slide.addText(label, {
      x: 0.9,
      y,
      w: 2.6,
      h: 0.8,
      fontFace: FONT,
      fontSize: 14,
      bold: true,
      color: ACCENT,
      valign: "middle",
    });
    body(slide, text, {
      x: 3.6,
      y,
      w: 8.8,
      h: 0.8,
      fontSize: 13,
      valign: "middle",
    });
  });

  footnote(
    slide,
    "Your card is yours alone. Never hand your phone over, and never leave the card revealed on the table.",
  );
}

/* --------------------------------- slide 4 ------------------------------- */
{
  const slide = newSlide(
    "The VIPs",
    "One King, one Assassin — they decide the game",
    "Everyone else exists to find, protect, confuse or relocate these two.",
  );

  panel(slide, { x: 0.6, y: 1.75, w: 5.9, h: 3.6, line: BLUE });
  pill(slide, { x: 0.95, y: 2.05, w: 1.15, text: "BLUE", fill: BLUE });
  slide.addText("THE KING", {
    x: 0.95,
    y: 2.55,
    w: 5.2,
    h: 0.5,
    fontFace: FONT,
    fontSize: 26,
    bold: true,
    color: TEXT,
  });
  body(
    slide,
    "Blue's VIP. You do not have a power — you have a target on your back.\n\nYou survive by ending the game away from the Assassin, or in the same room while your Bodyguard is on you and the Assassin has none.\n\nNobody knows it's you. Keep it that way.",
    { x: 0.95, y: 3.1, w: 5.2, h: 2.1, fontSize: 13 },
  );

  panel(slide, { x: 6.8, y: 1.75, w: 5.9, h: 3.6, line: RED });
  pill(slide, { x: 7.15, y: 2.05, w: 1.15, text: "RED", fill: RED });
  slide.addText("THE ASSASSIN", {
    x: 7.15,
    y: 2.55,
    w: 5.2,
    h: 0.5,
    fontFace: FONT,
    fontSize: 26,
    bold: true,
    color: TEXT,
  });
  body(
    slide,
    "Red's VIP. Your job is to be in the right room at the final whistle.\n\nYou win by ending the game in the same room as the King — unless the King is guarded and you are not.\n\nGetting yourself moved into the King's room is the whole game.",
    { x: 7.15, y: 3.1, w: 5.2, h: 2.1, fontSize: 13 },
  );

  footnote(
    slide,
    "Only these two matter at the end. Everyone else is there to find them, shield them, lie about them or move them.",
  );
}

/* --------------------------------- slide 5 ------------------------------- */
{
  const slide = newSlide(
    "The flow",
    "Each round: talk, use powers, then swap people",
    `We play ${CFG.rounds} rounds. After the last one, every role is revealed and we announce the winner.`,
  );

  const steps = [
    [
      "Round starts",
      `The timer runs for ${CFG.minutes} minutes. Powers switch on.`,
    ],
    [
      "Talk in your room",
      "Ask questions, claim a colour, bluff, build trust, form pacts. Use your ability while you can.",
    ],
    [
      "Round ends",
      "Each room has a leader (one Blue, one Red). They nominate who should be swapped to the other room.",
    ],
    [
      "The host swaps people",
      "Only the host moves anyone. Watch your phone — your room number tells you where to walk.",
    ],
  ];

  steps.forEach(([label, text], i) => {
    const y = 1.8 + i * 1.15;
    panel(slide, { x: 0.6, y, w: 12.1, h: 0.95, fill: SURFACE2 });
    slide.addShape(SHAPE.ellipse, {
      x: 0.85,
      y: y + 0.2,
      w: 0.55,
      h: 0.55,
      fill: { color: ACCENT },
      line: { color: ACCENT, width: 1 },
    });
    slide.addText(String(i + 1), {
      x: 0.85,
      y: y + 0.2,
      w: 0.55,
      h: 0.55,
      fontFace: FONT,
      fontSize: 16,
      bold: true,
      color: "000000",
      align: "center",
      valign: "middle",
    });
    slide.addText(label, {
      x: 1.65,
      y: y + 0.05,
      w: 3.4,
      h: 0.85,
      fontFace: FONT,
      fontSize: 15,
      bold: true,
      color: TEXT,
      valign: "middle",
    });
    body(slide, text, {
      x: 5.1,
      y: y + 0.05,
      w: 7.3,
      h: 0.85,
      fontSize: 13,
      valign: "middle",
    });
  });

  footnote(
    slide,
    `Repeat for ${plural(CFG.rounds, "round", "rounds")}. Leaders only advise — the host is the only one who can actually move a player.`,
  );
}

/* --------------------------------- slide 6 ------------------------------- */
{
  const slide = newSlide(
    "Roles & powers",
    "Besides the two VIPs",
    "Read each row out loud. Emphasise that powers only work during a live round and only inside your own room.",
  );

  const head = (t) => ({
    text: t,
    options: { bold: true, color: "000000", fill: { color: ACCENT }, fontSize: 13 },
  });
  const cell = (t, opts = {}) => ({
    text: t,
    options: { color: TEXT, fontSize: 12.5, ...opts },
  });

  const rows = [
    [head("Role"), head("What it does"), head("Limit")],
    [
      cell("Bodyguard", { bold: true, color: ACCENT }),
      cell(
        "Protect one player in your room. You automatically follow them when they change rooms. Some people you simply cannot protect.",
      ),
      cell(
        `${plural(CFG.bodyguardsPerTeam, "per team", "per team")} · ${plural(CFG.bodyguardAttaches, "attach", "attaches")} per round`,
      ),
    ],
    [
      cell("Analyst", { bold: true, color: ACCENT }),
      cell(
        "Pick a player in your room and see their true team colour. The only hard evidence in the game.",
      ),
      cell(`${plural(CFG.analystReveals, "reveal", "reveals")} per round`),
    ],
    [
      cell("Spy", { bold: true, color: ACCENT }),
      cell(
        "Choose which colour Analysts see when they check you. Their 'proof' becomes your lie.",
      ),
      cell("Change it any time in a round"),
    ],
    [
      cell("Disruptor", { bold: true, color: ACCENT }),
      cell(
        "Shut down every ability in your room for the rest of the round — including your own team's.",
      ),
      cell(`${plural(CFG.disruptorRounds, "round", "rounds")} per game`),
    ],
    [
      cell("No special role", { bold: true, color: MUTED }),
      cell(
        "No power — and no way for anyone to tell you apart from a VIP. You can be a room leader.",
      ),
      cell("—", { color: MUTED }),
    ],
  ];

  slide.addTable(rows, {
    x: 0.6,
    y: 1.7,
    w: 12.1,
    colW: [2.3, 6.9, 2.9],
    border: { type: "solid", color: BORDER, pt: 1 },
    fill: { color: SURFACE },
    fontFace: FONT,
    valign: "middle",
    rowH: 0.75,
    margin: 0.12,
  });

  footnote(
    slide,
    "Powers work only while a round is live, and only on players in your own room.",
  );
}

/* --------------------------------- slide 7 ------------------------------- */
{
  const slide = newSlide(
    "The result",
    "Who wins — checked when the last round ends",
    "This is the slide that matters. With one Bodyguard per team there are exactly four outcomes. Blue needs the rooms split, or the King guarded while the Assassin is not.",
  );

  const outcomes = [
    [
      BLUE,
      "BLUE",
      "King and Assassin in different rooms",
      "The Assassin never gets near the King.",
    ],
    [
      BLUE,
      "BLUE",
      "Same room · King guarded · Assassin not",
      "The King's Bodyguard blocks the hit.",
    ],
    [
      RED,
      "RED",
      "Same room · both guarded",
      "The two Bodyguards take each other out, and the Assassin gets through.",
    ],
    [
      RED,
      "RED",
      "Same room · King unguarded",
      "Nothing stands in the way.",
    ],
  ];

  outcomes.forEach(([color, tag, headline, sub], i) => {
    const y = 1.75 + i * 1.15;
    panel(slide, { x: 0.6, y, w: 12.1, h: 0.98, fill: SURFACE2, line: color });
    pill(slide, { x: 0.9, y: y + 0.33, w: 1.15, text: tag, fill: color });
    slide.addText(headline, {
      x: 2.35,
      y: y + 0.08,
      w: 5.5,
      h: 0.45,
      fontFace: FONT,
      fontSize: 15,
      bold: true,
      color: TEXT,
    });
    body(slide, sub, {
      x: 2.35,
      y: y + 0.5,
      w: 9.9,
      h: 0.4,
      fontSize: 12.5,
    });
  });

  footnote(
    slide,
    `${CFG.bodyguardsPerTeam === 1 ? "One Bodyguard per team, so these are the only four outcomes. " : ""}A Bodyguard counts only if they end up in the same room as the person they protect.`,
  );
}

/* --------------------------------- slide 8 ------------------------------- */
{
  const slide = newSlide(
    "Strategy",
    "What each side is trying to do",
    "Keep this light — just enough that nobody sits there confused about what to do with their round.",
  );

  panel(slide, { x: 0.6, y: 1.75, w: 5.9, h: 4.2, line: BLUE });
  pill(slide, { x: 0.95, y: 2.05, w: 1.15, text: "BLUE", fill: BLUE });
  body(
    slide,
    "Find your King quietly — never say it out loud in a mixed room.\n\nSplit them up: use your room leader to send the King (or the suspected Assassin) to the other room.\n\nGet your Bodyguard onto the King, and try to make Red's Bodyguard waste their protection on the wrong person.\n\nAnalysts: verify quietly, then tell only who you trust.",
    { x: 0.95, y: 2.6, w: 5.2, h: 3.1, fontSize: 13 },
  );

  panel(slide, { x: 6.8, y: 1.75, w: 5.9, h: 4.2, line: RED });
  pill(slide, { x: 7.15, y: 2.05, w: 1.15, text: "RED", fill: RED });
  body(
    slide,
    "Keep the Assassin and the King in the same room — or get your Assassin moved to wherever the King is.\n\nCancel the shield: put your Bodyguard on the Assassin, so Blue's Bodyguard is neutralised.\n\nPose as Blue. Volunteer to be swapped. Look boring.\n\nA tie goes to Red, so 'both guarded' is a win for you.",
    { x: 7.15, y: 2.6, w: 5.2, h: 3.1, fontSize: 13 },
  );

  footnote(
    slide,
    "Talking is the whole game. Nothing stops you claiming to be any colour or any role.",
  );
}

/* --------------------------------- slide 9 ------------------------------- */
{
  const slide = newSlide(
    "House rules",
    "Good to know before we start",
    "Cover the secrecy point firmly, and remind them that only the host moves people.",
  );

  const notes = [
    "Your card is secret. Don't show your screen, and reveal it only when nobody is peeking.",
    "Lying is allowed and expected — about your colour and your role.",
    "An Analyst's reveal is the only hard proof in the game, and a Spy can fake even that.",
    "If a Disruptor hits your room, nobody there can use any power until the round ends.",
    "Powers only reach players in your own room, and only while the timer is running.",
    "Room leaders advise. Only the host actually moves anyone between rooms.",
    "Stay in your assigned room until the host moves you.",
  ];

  notes.forEach((t, i) => {
    const y = 1.7 + i * 0.68;
    slide.addShape(SHAPE.roundRect, {
      x: 0.62,
      y: y + 0.18,
      w: 0.16,
      h: 0.16,
      rectRadius: 0.08,
      fill: { color: ACCENT },
      line: { color: ACCENT, width: 1 },
    });
    body(slide, t, { x: 1.0, y, w: 11.6, h: 0.55, fontSize: 14 });
  });

  footnote(slide, "Questions? Ask the host before the first round starts.");
}

/* -------------------------------- slide 10 ------------------------------- */
{
  const slide = pptx.addSlide();
  slide.background = { color: BG };

  slide.addText("Let's play", {
    x: 0.8,
    y: 1.6,
    w: 11.7,
    h: 1,
    fontFace: FONT,
    fontSize: 46,
    bold: true,
    color: TEXT,
    align: "center",
  });

  panel(slide, { x: 3.1, y: 2.9, w: 7.1, h: 2.1, line: ACCENT });
  slide.addText("Open the app and register", {
    x: 3.3,
    y: 3.1,
    w: 6.7,
    h: 0.45,
    fontFace: FONT,
    fontSize: 18,
    bold: true,
    color: ACCENT,
    align: "center",
  });
  slide.addText(CFG.url, {
    x: 3.3,
    y: 3.6,
    w: 6.7,
    h: 0.5,
    fontFace: FONT,
    fontSize: 20,
    bold: true,
    color: TEXT,
    align: "center",
  });
  body(slide, "Use your @nokia.com email, your first name and last name.", {
    x: 3.3,
    y: 4.15,
    w: 6.7,
    h: 0.5,
    fontSize: 13,
    align: "center",
  });

  body(
    slide,
    "Then wait on the lobby screen. When the host deals the roles, your card appears — reveal it privately.",
    { x: 2.1, y: 5.3, w: 9.1, h: 0.6, fontSize: 14, align: "center" },
  );

  slide.addText("Trust nobody. Good luck.", {
    x: 0.8,
    y: 6.1,
    w: 11.7,
    h: 0.4,
    fontFace: FONT,
    fontSize: 14,
    italic: true,
    color: MUTED,
    align: "center",
  });

  slide.addNotes(
    "Share the URL, wait for everyone to register, then hit Start game on the dashboard.",
  );
}

/* --------------------------------- write --------------------------------- */

mkdirSync(dirname(CFG.out), { recursive: true });
await pptx.writeFile({ fileName: CFG.out });
console.log(`Wrote ${CFG.out}`);
console.log(
  `Config: ${CFG.rounds} rounds x ${CFG.minutes} min · ` +
    `${CFG.bodyguardsPerTeam} bodyguard(s)/team · ${CFG.bodyguardAttaches} attach(es)/round · ` +
    `${CFG.analystReveals} reveal(s)/round · ${CFG.disruptorRounds} disrupt(s)/game`,
);
