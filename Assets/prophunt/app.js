/* PropHunt - the depot board.
 *
 * Two rules shape the whole file.
 *
 * 1. COUNTDOWNS ARE DERIVED, NEVER SYNCED. The snapshot carries absolute host-time deadlines plus the host's own
 *    clock; the page notes how far that is from its own clock once and subtracts from then on. A counted-down
 *    number sent over the wire would be wrong by the transport delay and by however much two Windows machines
 *    disagree, which is routinely several seconds.
 *
 * 2. THE ONE-SECOND TICK MUST NOT REBUILD THE PAGE. Writing textContent marks the document dirty and the host
 *    rebuilds the whole thing at roughly half a millisecond per box - a hitch every second, worst exactly when a
 *    twenty-player roster is on screen and the player most needs a smooth frame. Only `transform`, `background*`,
 *    `border-color`, `border-radius` and `box-shadow` repaint without a rebuild. So nothing that moves once a
 *    second writes text: the clock slides reels of pre-rendered glyphs with `transform`, and every continuous
 *    countdown is a gauge of fixed cells recoloured by `background`. Numbers that change on an EVENT stay text,
 *    because an event rebuilds the page anyway.
 */

const $ = (id) => document.getElementById(id);

/** querySelectorAll hands back a host collection; copy it into a real array before iterating or spreading it. */
function all(selector) {
  const found = document.querySelectorAll(selector);
  const list = [];
  for (let i = 0; i < found.length; i++) list.push(found[i]);
  return list;
}

/* ------------------------------------------------------------------------------------ seven segment ---- */

/* The game ships a real seven-segment typeface - Sideload exposes it as `font-family: game-segment`
 * (Sideload/Paint/TextSupport.cs) - so the clock is set in it rather than drawn out of rectangles.
 *
 * The catch is that changing a digit means changing text, and any text write rebuilds every box on the page.
 * So nothing here writes text after construction: each digit is a reel of the eleven glyphs it can show, clipped
 * to one cell, and the digit changes by sliding the reel with `transform` - the one property that both repaints
 * without a rebuild AND carries its children with it. A tenth of a second of travel turns that into the roll a
 * split-flap or an odometer has, which is the motion this instrument has in life anyway.
 *
 * Behind each reel sits a static "8" in near-black: the segments a real display leaves faintly visible. It never
 * changes, so it costs nothing. */

const REEL = ['-', '0', '1', '2', '3', '4', '5', '6', '7', '8', '9'];

/* The reel travels exactly one cell per glyph, so this MUST equal .cell's height in app.css - the digit box is
 * taller by its two 1px borders, and stepping by the box instead leaves a sliver of the next glyph showing.
 * The cell also has to clear the glyph's whole line box, or the digit is clipped top and bottom. */
const CELL_H = 60;

class SevenSegment {
  #reels = [];

  /** Builds `count` digit reels with a colon before the last two, once. Nothing here runs again. */
  constructor(host, count) {
    host.replaceChildren();

    for (let i = 0; i < count; i++) {
      if (i === count - 2) host.appendChild(this.#colon());
      host.appendChild(this.#digit());
    }
  }

  #digit() {
    const box = document.createElement('div');
    box.className = 'digit';

    // The unlit segments, as a real display shows them. Static, so it is drawn once and never touched again.
    const ghost = document.createElement('div');
    ghost.className = 'digit-ghost';
    const ghostFace = document.createElement('div');
    ghostFace.className = 'glyph';
    ghostFace.textContent = '8';
    ghost.appendChild(ghostFace);
    box.appendChild(ghost);

    const reel = document.createElement('div');
    reel.className = 'reel';
    for (const glyph of REEL) {
      // The glyph goes in a CHILD, never in the cell itself. A box carrying direct text IS the text leaf and
      // takes its height from what TMP measures for that character - so a reel of cells-with-text ends up with
      // eleven slightly different heights, and stepping by a fixed amount drifts a little further with every
      // digit. Only "0" looked right, because it is the first stop and had not accumulated any error yet.
      const cell = document.createElement('div');
      cell.className = 'cell';

      const face = document.createElement('div');
      face.className = 'glyph';
      face.textContent = glyph;

      cell.appendChild(face);
      reel.appendChild(cell);
    }

    box.appendChild(reel);
    this.#reels.push(reel);
    return box;
  }

  #colon() {
    const box = document.createElement('div');
    box.className = 'colon';
    const face = document.createElement('div');
    face.className = 'glyph';
    face.textContent = ':';
    box.appendChild(face);
    return box;
  }

  /** `text` is one character per digit. Only transforms move, so this never rebuilds the page. */
  show(text) {
    for (let i = 0; i < this.#reels.length; i++) {
      let at = REEL.indexOf(text[i]);
      if (at < 0) at = 0;                                  // anything unexpected shows a dash
      this.#reels[i].style.transform = 'translateY(-' + (at * CELL_H) + 'px)';
    }
  }
}

/* ------------------------------------------------------------------------------------------- gauge ---- */

/** A depleting bar drawn as fixed segments, so filling it is a repaint rather than a relayout. */
class Gauge {
  #cells = [];

  constructor(host, count) {
    host.replaceChildren();
    for (let i = 0; i < count; i++) {
      const cell = document.createElement('div');
      cell.className = 'gcell';
      host.appendChild(cell);
      this.#cells.push(cell);
    }
  }

  set(fraction, colour) {
    const lit = Math.round(Math.max(0, Math.min(1, fraction)) * this.#cells.length);
    for (let i = 0; i < this.#cells.length; i++) this.#cells[i].style.background = i < lit ? colour : '#20272A';
  }
}

/* -------------------------------------------------------------------------------------------- text ---- */

/* One word per concept, and the game's own word wherever it has one.
 *
 * A MATCH is made of ROUNDS; a round runs through PHASES. Players are HUNTERS and HIDERS; a hider who is found is
 * CAUGHT, never "eliminated". What a hider wears is a PROP, never a "disguise". Those are the words the mod's
 * README, its console and its keybind overlay already use, so the app does not teach a second vocabulary.
 *
 * An earlier pass had these read CREW / UNACCOUNTED / RECOVERED, which is how a depot would file them and is the
 * fiction this app is dressed in. It was wrong on the label that carries the most: mid-round, "am I hunting or am
 * I hiding" has to answer itself in a glance, and it may not be answered in a costume. The world lives in the
 * palette, the stamps and the gauges - never in a word the player has to translate. */

/* The texts are written out as t() calls inside functions so they follow a language switch and so every English
 * source text is a literal the key extraction can read. */
function phaseLabel(phase) {
  switch (phase) {
    case 'Lobby': return t('LOBBY');
    case 'Hiding': return t('HIDING');
    case 'Hunting': return t('HUNTING');
    case 'RoundEnd': return t('ROUND OVER');
    case 'Safehouse': return t('BETWEEN ROUNDS');
    case 'MatchEnd': return t('MATCH OVER');
    default: return null;
  }
}

function roleStamp(role) {
  switch (role) {
    case 'Hunter': return t('HUNTER');
    case 'Hider': return t('HIDER');
    case 'Caught': return t('CAUGHT');
    case 'Spectator': return t('SPECTATING');
    case 'Unassigned': return t('NO ROLE YET');
    default: return null;
  }
}

function categoryShort(cat) {
  switch (cat) {
    case 'Round': return t('Round');
    case 'Roles & Combat': return t('Roles');
    case 'Props': return t('Props');
    case 'World': return t('World');
    default: return cat;
  }
}

function mmss(total) {
  const s = Math.max(0, Math.floor(total));
  const m = Math.floor(s / 60);
  if (m > 99) return '99:59';
  return String(m).padStart(2, '0') + String(s % 60).padStart(2, '0');
}

/** Players in the lobby, counting the reader. The host reports 0 when the Steam lobby does not answer (a
 *  singleplayer save has none), and the person reading the phone is in it either way. */
function lobbyCount(s) { return Math.max(1, s.lobby | 0); }

/* An <img> is sized by CSS alone - the layout runs without Unity and cannot read a PNG's intrinsic size, and
 * the HTML width/height ATTRIBUTES are not CSS. Set them as style or the box is nothing and nothing paints. */
function icon(name, size) {
  const img = document.createElement('img');
  img.setAttribute('src', 'icons/' + name + '.png');
  img.style.width = size + 'px';
  img.style.height = size + 'px';
  return img;
}

function picture(key, size, className) {
  const img = document.createElement('img');
  img.setAttribute('src', 's1://' + key);
  img.style.width = size + 'px';
  img.style.height = size + 'px';
  if (className) img.className = className;
  return img;
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = String(text);
  return node;
}

/* An icon needs the label in a sibling; without one the text goes straight on the button and the whole control
 * is a single box. A render rebuilds every box at well over a millisecond each, so on a pane full of chips and
 * rows that second box per button is real time - and it buys nothing. */
function button(className, label, iconName, onClick) {
  const b = el('div', className);

  if (iconName) {
    b.appendChild(icon(iconName, 15));
    b.appendChild(el('div', null, label));
  } else {
    b.textContent = label;
  }

  if (onClick) b.addEventListener('click', onClick);
  return b;
}

/* --------------------------------------------------------------------------------------------- app ---- */

class App {
  #snap = null;
  #takenAt = 0;        // local ms when #snap was read, so the clock can run on between snapshots
  #pane = s1.storage.get('pane', 'board');
  /* Opens on one category, not on all of them. Every row is about a dozen boxes and a render rebuilds each one,
   * so "All" was 378 boxes and 554ms of frozen frame every time the pane opened - measured, not guessed. The
   * category chips exist to make thirty-one rules navigable; making them the default is what they were for. */
  #category = s1.storage.get('rules.category', 'Round');
  #editing = null;     // key of the rule whose value is being typed
  #confirm = null;     // the question on the top layer, if one is open - see #ask
  #clock = null;
  #gauge = null;
  #whistle = null;
  #renderQueued = false;
  #tallyRound = -1;    // the round #tallyTotal was counted in
  #tallyTotal = 0;     // hiders this round started with - see #renderRail
  #spanKey = '';       // phase and round the gauge's full length was taken in
  #spanMax = 0;        // the longest countdown seen in that phase, which is the gauge's full length between rounds

  start() {
    this.#clock = new SevenSegment($('clock'), 4);
    this.#gauge = new Gauge($('gauge'), 28);

    for (const tab of all('.tab')) {
      tab.addEventListener('click', () => {
        this.#pane = tab.getAttribute('data-pane');
        this.#editing = null;
        s1.storage.set('pane', this.#pane);
        this.queueRender();
      });
    }

    document.addEventListener('back', (e) => {
      // Escape and right-click both arrive here, and they have to unwind the app one step at a time: the question
      // on the top layer first, then a value being typed. The rail and the tab bar are always on screen, so with
      // neither of those open there is nothing to step back FROM - and taking the press anyway would leave the
      // player unable to close the app at all.
      if (this.#confirm) {
        e.preventDefault();
        this.#confirm = null;
        this.queueRender();
        return;
      }

      if (!this.#editing) return;
      e.preventDefault();
      this.#editing = null;
      this.queueRender();
    });

    s1.on('ph.changed', () => this.pull());

    this.pull();

    // One second is all a seconds countdown needs, and this tick only ever writes background colours.
    setInterval(() => this.tick(), 1000);

    // The roster and the scoreboard carry values the host recomputes every second (how long someone has been
    // alive). Those two panes ask for a fresh snapshot on the same beat; the other two do not, because nothing
    // on them moves without an event.
    setInterval(() => {
      if (this.#pane === 'roster' || this.#pane === 'scores') this.pull();
    }, 1000);
  }

  pull() {
    const raw = s1.call('ph.snapshot');

    if (!raw) this.#snap = null;
    else {
      try { this.#snap = JSON.parse(raw); }
      catch (err) { console.error('bad snapshot: ' + err); this.#snap = null; }
    }

    this.#takenAt = Date.now();
    this.queueRender();
  }

  /**
   * Render at most once per burst.
   *
   * Anything the host does arrives twice: the command's own answer, and the state change the mod pushes a frame
   * or two later because that same command moved the state. Each render rebuilds every box on the page, so
   * applying a preset cost two full rebuilds back to back - which is exactly the stutter you feel when clicking
   * from one ruleset to the next. The snapshot itself is fetched every time and is cheap; only the drawing waits.
   *
   * The window is short enough not to read as lag on a tab switch and long enough to swallow the echo.
   */
  queueRender() {
    if (this.#renderQueued) return;

    this.#renderQueued = true;
    setTimeout(() => { this.#renderQueued = false; this.render(); }, 30);
  }

  /** Host time right now, from the snapshot's own stamp plus how long ago we read it. */
  now() {
    if (!this.#snap) return 0;
    return this.#snap.now + Math.floor((Date.now() - this.#takenAt) / 1000);
  }

  /**
   * The host-time moment the clock counts down to, or 0 when this phase has none.
   *
   * Between rounds that is the start of the next round, not the end of the phase. The host rolls the scoreboard,
   * the safehouse pause and the doors window into one countdown (RoundLogic.SecondsUntilNextRound); a clock that
   * ran out at the end of the scoreboard and then started again disagreed with every other countdown in the game.
   */
  deadline() {
    const s = this.#snap;
    if (!s) return 0;
    if ((s.phase === 'RoundEnd' || s.phase === 'Safehouse') && s.nextRound >= 0) return s.now + s.nextRound;
    return s.ends || 0;
  }

  secondsLeft() {
    const end = this.deadline();
    if (!end) return -1;
    return Math.max(0, end - this.now());
  }

  /* ---- the per-second beat: colours only ---- */

  tick() {
    const s = this.#snap;
    if (!s || !s.ok) { this.#clock.show('----'); return; }

    const left = this.secondsLeft();

    if (left < 0) {
      this.#clock.show('----');
      this.#gauge.set(0, '#20272A');
      this.#paintWhistle();
      return;
    }

    this.#clock.show(mmss(left));

    // The colour walk to amber and then to orange is a `color` write, which is inherited and so costs a rebuild -
    // but it crosses a threshold twice in a phase rather than once a second, so it is paid where it is cheap.
    const urgency = left <= 15 ? 'clock urgent' : left <= 45 ? 'clock warn' : 'clock';
    const clock = $('clock');
    if (clock.className !== urgency) clock.className = urgency;

    // A round phase has a known length. The countdown between rounds spans several phases and has none, so its
    // full length is the longest value seen since it started.
    const key = s.phase + '|' + s.round;
    if (this.#spanKey !== key) { this.#spanKey = key; this.#spanMax = 0; }
    this.#spanMax = Math.max(this.#spanMax, left);
    const between = s.phase === 'RoundEnd' || s.phase === 'Safehouse';
    const span = between ? Math.max(1, this.#spanMax) : s.phaseLen > 0 ? s.phaseLen : Math.max(1, left);
    this.#gauge.set(left / span, left <= 15 ? '#E4572E' : left <= 45 ? '#E8B22A' : '#08A6A6');

    this.#paintWhistle();
  }

  #paintWhistle() {
    if (!this.#whistle) return;

    const s = this.#snap;
    const interval = Number(this.#settingValue('taunt') || 0);
    const due = s && s.whistle >= 0 ? s.whistle : -1;

    if (due < 0 || interval <= 0) { this.#whistle.set(0, '#20272A'); return; }

    // Fills up TOWARDS the whistle rather than draining away from it: the useful question is how close the
    // next forced reveal is, not how much quiet is left.
    this.#whistle.set(1 - due / interval, due <= 5 ? '#E4572E' : '#E8B22A');
  }

  #settingValue(key) {
    const s = this.#snap;
    if (!s || !s.settings) return null;
    for (const row of s.settings) if (row.key === key) return row.value;
    return null;
  }

  /* ---- render ---- */

  render() {
    const s = this.#snap;

    this.#renderRail(s);

    const pane = $('pane');
    pane.replaceChildren();

    this.#renderLayer(s);

    if (!s || !s.ok) { this.#renderNoSession(pane); this.tick(); return; }

    if (this.#pane === 'board') this.#renderBoard(pane, s);
    else if (this.#pane === 'roster') this.#renderRoster(pane, s);
    else if (this.#pane === 'rules') this.#renderRules(pane, s);
    else this.#renderScores(pane, s);

    for (const tab of all('.tab'))
      tab.className = tab.getAttribute('data-pane') === this.#pane ? 'tab on' : 'tab';

    this.tick();
  }

  /* ---- the top layer ---- */

  /**
   * Ask before doing something that cannot be taken back.
   *
   * Both callers end a round or a match for everyone in it, from a button one tap away from a thumb that was
   * aiming at the auto-start toggle above it. The hazard band was only ever a warning; this is the stop.
   *
   * The phase it was opened in is recorded with it: if the round ends on its own while the question is up, the
   * question no longer means what it said, so it goes away instead of firing at whatever the state has become.
   */
  #ask(title, body, verb, iconName, run) {
    this.#confirm = { title, body, verb, iconName, run, phase: this.#snap ? this.#snap.phase : '' };
    this.queueRender();
  }

  #renderLayer(s) {
    const layer = $('layer');
    layer.replaceChildren();

    const ask = this.#confirm;
    if (!ask) return;

    // Nobody to ask, or the situation moved on underneath it.
    if (!s || !s.ok || !s.host || s.phase !== ask.phase) { this.#confirm = null; return; }

    const scrim = el('div', 'scrim');

    // Anywhere off the card cancels. The card stops the press going further, so pressing a button inside it is
    // not also a dismissal - a click bubbles here exactly as it does in a browser.
    scrim.addEventListener('click', () => { this.#confirm = null; this.queueRender(); });

    const card = el('div', 'dialog');
    card.addEventListener('click', (e) => e.stopPropagation());

    card.appendChild(el('div', 'dialog-title', ask.title));
    card.appendChild(el('div', 'dialog-body', ask.body));
    card.appendChild(this.#tape());

    const actions = el('div', 'dialog-actions');
    actions.appendChild(button('btn', t('Keep playing'), null, () => { this.#confirm = null; this.queueRender(); }));
    actions.appendChild(button('danger', ask.verb, ask.iconName, () => {
      this.#confirm = null;
      ask.run();
    }));
    card.appendChild(actions);

    scrim.appendChild(card);
    layer.appendChild(scrim);
  }

  #renderNoSession(pane) {
    $('phase').textContent = t('NO MATCH');
    $('seat').textContent = '';
    $('seat').className = 'stamp seat';
    $('role').textContent = t('NO ROLE YET');
    $('role').className = 'stamp role';
    $('tallycount').textContent = '0 / 0';
    $('tally').replaceChildren();
    $('vitals').replaceChildren();
    $('clocknote').textContent = '';

    const box = el('div', 'empty');
    box.appendChild(el('div', 'empty-title', t('No match running.')));
    box.appendChild(el('div', 'empty-note', t('Start one from the main menu: Side Hustle, then PropHunt.')));
    pane.appendChild(box);
  }

  #renderRail(s) {
    if (!s || !s.ok) return;

    $('phase').textContent = phaseLabel(s.phase) || s.phase.toUpperCase();

    const seat = $('seat');
    seat.textContent = s.host ? t('HOST') : t('VIEW ONLY');
    seat.className = s.host ? 'stamp seat host' : 'stamp seat';

    // Roles are dealt when a round starts and kept until the next one is dealt, so in the lobby and the safehouse
    // the snapshot still carries last round's role. Shown there it reads as the role you are about to play.
    const inRound = s.phase === 'Hiding' || s.phase === 'Hunting' || s.phase === 'RoundEnd';
    const me = s.me;
    const stamp = $('role');
    const caught = me.eliminated && me.role === 'Hider';
    const role = inRound || s.phase === 'MatchEnd' ? (caught ? 'Caught' : me.role) : 'Unassigned';
    stamp.textContent = roleStamp(role) || t('WAITING');
    stamp.className = 'stamp role ' + role.toLowerCase();

    // The tally is the headcount: one block per hider who started, filled while they are still out there. It is
    // counted at its highest for the round rather than read fresh, because in Infection a caught hider turns
    // hunter and leaves the hider count, and the total would shrink under the blocks it is supposed to frame.
    if (s.round !== this.#tallyRound) { this.#tallyRound = s.round; this.#tallyTotal = 0; }
    const hiders = s.players.filter((p) => p.role === 'Hider').length;
    this.#tallyTotal = Math.max(this.#tallyTotal, hiders, s.hidersAlive);
    const total = this.#tallyTotal;

    // Outside a round there is nobody to count, and "0 / 0" there reads as a round everyone already lost.
    $('tallybox').className = inRound ? 'tally-box' : 'tally-box hidden';
    $('tallycount').textContent = s.hidersAlive + ' / ' + total;

    const tally = $('tally');
    tally.replaceChildren();
    for (let i = 0; i < total; i++) tally.appendChild(el('div', i < s.hidersAlive ? 'mark' : 'mark out'));

    // A phase without a deadline has no clock, and a seven-segment frame showing two dashes reads as a broken
    // instrument rather than as "no timer". Hide the slab and let the line under it carry the phase instead.
    const running = this.deadline() > 0;
    $('clockbox').className = running ? 'clockbox' : 'clockbox blank';
    $('clocknote').textContent = this.#clockNote(s);

    this.#renderVitals(s);
  }

  /** The line under the clock. In a phase with no deadline it stands in for the clock entirely, so it has to
   *  say something on its own rather than annotate a number that is not there. */
  #clockNote(s) {
    if (s.phase === 'Lobby') return lobbyCount(s) === 1 ? t('{0} player in the lobby', 1) : t('{0} players in the lobby', lobbyCount(s));
    if (s.phase === 'Hiding') return t('Hunters are released when this runs out.');
    if (s.phase === 'Hunting') return t('Round {0}', s.round);
    // The number is the clock's. This line only says what the clock is counting to, so it never goes stale
    // between two snapshots.
    // With auto-start off the host's countdown out of RoundEnd stops at the end of the scoreboard, because the
    // round after it waits for the host.
    if (s.phase === 'RoundEnd' || s.phase === 'Safehouse') {
      const auto = this.#settingValue('autostart') === '1';
      if (s.phase === 'RoundEnd' && this.#settingValue('round') === 'Single') return t('The match ends when this runs out.');
      if (s.phase === 'RoundEnd' && !auto && s.ends > 0) return t('Then the host starts the next round.');
      if (s.nextRound >= 0) return t('Next round starts when this runs out.');
      return s.host ? t('Waiting for you to start the round.') : t('Waiting for the host.');
    }
    if (s.phase === 'MatchEnd') return t('Match over.');
    return '';
  }

  #renderVitals(s) {
    const box = $('vitals');
    box.replaceChildren();

    const me = s.me;
    const running = s.phase === 'Hiding' || s.phase === 'Hunting';

    if (me.downed) box.appendChild(this.#vital('downed', t('Knocked down'), t('up in {0}s', me.downedLeft), true));
    if (me.outside) box.appendChild(this.#vital('oob', me.water ? t('In deep water') : t('Outside the area'), t('back in {0}s', me.grace), true));

    if (!running) {
      // The whistle gauge belongs to the hunt. Build it anyway so the tick never has to test for it.
      this.#whistle = null;
      // Only before a round. On the scoreboard and after the match the round it promises is not coming.
      if (box.children.length === 0 && (s.phase === 'Lobby' || s.phase === 'Safehouse'))
        box.appendChild(el('div', 'note', t('Your prop, your hits and your gear show up here once the round starts.')));
      return;
    }

    if (me.role === 'Hider' && !me.eliminated) {
      // "Hits left" for both roles: for a hider it is the prop taking damage, for a hunter it is friendly fire
      // before they go down. Same question from the player's side, so the same words.
      box.appendChild(this.#vital('hp', t('Hits left'), Math.max(0, me.maxHp - me.hp) + ' / ' + me.maxHp));
      box.appendChild(this.#vital('change', t('Prop changes left'),
        me.freeChanges ? t('free now') : me.maxChanges > 0 ? String(Math.max(0, me.maxChanges - me.changes)) : t('unlimited')));
      if (me.maxDecoys > 0) box.appendChild(this.#vital('decoy', t('Decoys left'), String(Math.max(0, me.maxDecoys - me.decoys))));
      if (me.maxConc > 0) box.appendChild(this.#vital('concussion', t('Concussions left'), String(Math.max(0, me.maxConc - me.conc))));
    } else if (me.role === 'Hunter') {
      box.appendChild(this.#vital('hp', t('Hits left'), Math.max(0, me.hunterMaxHp - me.hunterHp) + ' / ' + me.hunterMaxHp));
    }

    if (s.phase === 'Hunting' && s.whistle >= 0) {
      const row = el('div', 'vital');
      row.appendChild(icon('whistle', 14));
      row.appendChild(el('div', 'vital-label', t('Next whistle')));
      box.appendChild(row);

      const bar = el('div', 'gauge');
      box.appendChild(bar);
      this.#whistle = new Gauge(bar, 28);
    } else {
      this.#whistle = null;
    }
  }

  #vital(iconName, label, value, alert) {
    const row = el('div', alert ? 'vital alert' : 'vital');
    row.appendChild(icon(iconName, 14));
    row.appendChild(el('div', 'vital-label', label));
    row.appendChild(el('div', 'vital-value', value));
    return row;
  }

  /* ---- board ---- */

  #renderBoard(pane, s) {
    if (s.phase === 'Lobby') return this.#boardLobby(pane, s);
    if (s.phase === 'Hiding') return this.#boardHiding(pane, s);
    if (s.phase === 'Hunting') return this.#boardHunting(pane, s);
    if (s.phase === 'RoundEnd' || s.phase === 'MatchEnd') return this.#boardResult(pane, s);
    if (s.phase === 'Safehouse') return this.#boardSafehouse(pane, s);
  }

  #boardLobby(pane, s) {
    const head = el('div', 'head');
    head.appendChild(el('div', 'title', t('Waiting to start')));
    head.appendChild(el('div', 'sub', lobbyCount(s) === 1 ? t('{0} player here', 1) : t('{0} players here', lobbyCount(s))));
    pane.appendChild(head);

    if (s.host) {
      // The button keeps its name whether or not it can be pressed, and the reason it cannot sits under it. A
      // button relabelled with its own blocker stops saying what it does and reads as a different control.
      const ready = s.lobby >= 2;
      pane.appendChild(button(ready ? 'act' : 'act off', t('START MATCH'), 'start',
        ready ? () => this.#send('ph.begin') : null));
      pane.appendChild(el('div', 'note', ready
        ? t('Set the rules first if you want to - they apply from the first round.')
        : t('PropHunt needs two players. Invite someone through the Steam overlay.')));
    } else {
      pane.appendChild(el('div', 'note', t('Waiting for the host to start.')));
    }

    pane.appendChild(el('div', 'rule'));
    this.#dressingRoom(pane, s);
  }

  /** The lobby dressing room. This is what used to be a whole tab that showed one sentence outside the lobby. */
  #dressingRoom(pane, s) {
    const head = el('div', 'head');
    head.appendChild(el('div', 'title', t('Try a prop')));
    pane.appendChild(head);

    if (s.becomable <= 0) {
      pane.appendChild(el('div', 'note', t('No props found here yet. Walk around a little and come back.')));
      return;
    }

    const wearing = s.me.prop >= 0;

    // The name and the buttons sit CENTRED against the picture rather than stacked under a paragraph. With the
    // hint still in this column the block was taller than the 96px tile and the button hung below it, which is
    // the kind of near-miss alignment that is more annoying than a wrong layout. The hint moved out to full
    // width underneath, where a line of help belongs anyway.
    const dress = el('div', 'dress');
    const shot = el('div', 'dress-shot');

    if (wearing && s.me.propImage) {
      shot.appendChild(picture(s.me.propImage, 88));
    } else {
      shot.appendChild(icon('prop', 34));
      shot.appendChild(el('div', 'dress-empty', wearing ? t('LOADING') : t('NO PROP')));
    }

    dress.appendChild(shot);

    const main = el('div', 'dress-main inline');
    main.appendChild(el('div', 'dress-name', wearing ? (s.me.propName || t('A prop')) : (s.becomable === 1 ? t('{0} prop nearby', 1) : t('{0} props nearby', s.becomable))));

    const pair = el('div', 'pair');
    pair.appendChild(button('btn', wearing ? t('Try another') : t('Try a random prop'), 'random', () => this.#send('ph.prop.roll')));
    if (wearing) pair.appendChild(button('btn', t('Take it off'), 'takeoff', () => this.#send('ph.prop.clear')));
    main.appendChild(pair);

    dress.appendChild(main);
    pane.appendChild(dress);

    // Three things that are only surprising once. Everyone can see the disguise, so hiding behind it in the lobby
    // fools nobody; it comes off by itself at the start of the match; and the gear that goes with being a prop is
    // not handed out until a round is actually running.
    pane.appendChild(el('div', 'note', t('Everyone can see you wearing it, and it comes off when the match starts. Decoys, concussions and taunts only work during a round.')));
    pane.appendChild(el('div', 'note', t('Or press [2] out in the world.')));
  }

  #boardHiding(pane, s) {
    const hunter = s.me.role === 'Hunter';

    const head = el('div', 'head');
    head.appendChild(el('div', 'title', hunter ? t('Hunters are blind') : t('Find a hiding spot')));
    head.appendChild(el('div', 'sub', t('Round {0}', s.round)));
    pane.appendChild(head);

    if (hunter) {
      pane.appendChild(el('div', 'note', t('You get your weapon and your sight back when the clock runs out.')));
    } else if (s.me.prop >= 0) {
      this.#wearing(pane, s);
      pane.appendChild(el('div', 'note', t('Hold [F] and move the mouse to sit the way a real one would.')));
    } else {
      pane.appendChild(el('div', 'note', t('Look at any prop and press [E] to become it. [2] picks one at random.')));
    }

    this.#hostRoundControls(pane, s);
  }

  #boardHunting(pane, s) {
    const head = el('div', 'head');
    head.appendChild(el('div', 'title', s.hidersAlive === 1 ? t('One hider left') : t('{0} hiders left', s.hidersAlive)));
    head.appendChild(el('div', 'sub', t('Round {0}', s.round)));
    pane.appendChild(head);

    const hiding = s.me.role === 'Hider' && !s.me.eliminated;
    if (hiding && s.me.prop >= 0) this.#wearing(pane, s);
    else if (hiding) pane.appendChild(el('div', 'note', t('Look at any prop and press [E] to become it. [2] picks one at random.')));
    else if (s.me.role === 'Hunter') pane.appendChild(el('div', 'note', t('Shoot a prop to catch it. Bigger props take more hits.')));
    else pane.appendChild(el('div', 'note', t('You are out for this round. Press [4] to switch between follow-cam and freecam.')));

    this.#hostRoundControls(pane, s);
  }

  /** The prop you are, as a picture. Falls back to its name alone, which is what the old app only ever had. */
  #wearing(pane, s) {
    const dress = el('div', 'dress');
    const shot = el('div', 'dress-shot');

    if (s.me.propImage) shot.appendChild(picture(s.me.propImage, 88));
    else shot.appendChild(icon('prop', 34));

    dress.appendChild(shot);

    const main = el('div', 'dress-main');
    main.appendChild(el('div', 'dress-name', s.me.propName || t('A prop')));
    main.appendChild(el('div', 'note', (s.me.maxHp === 1 ? t('{0} hit before you are caught', 1) : t('{0} hits before you are caught', s.me.maxHp))));
    if (s.me.locked) main.appendChild(el('div', 'note', t('Facing locked - [F] to turn')));
    dress.appendChild(main);

    pane.appendChild(dress);
  }

  #boardResult(pane, s) {
    const result = el('div', 'result');
    const word = s.winner === 0 ? t('HUNTERS WIN') : s.winner === 1 ? t('HIDERS WIN') : t('ROUND OVER');
    const cls = s.winner === 0 ? 'verdict hunters' : s.winner === 1 ? 'verdict hiders' : 'verdict';
    result.appendChild(el('div', cls, word));
    pane.appendChild(result);

    if (s.awards.length > 0) {
      pane.appendChild(el('div', 'rule'));
      for (const a of s.awards) {
        const row = el('div', 'award');
        row.appendChild(el('div', 'award-label', a.label.toUpperCase()));
        row.appendChild(el('div', 'award-name', a.name));
        row.appendChild(el('div', 'award-value', a.value));
        pane.appendChild(row);
      }
    }

    const top = [...s.players].sort((a, b) => b.score - a.score).slice(0, 3);
    if (top.length > 0) {
      pane.appendChild(el('div', 'rule'));
      // Ties share a place, as on the Scores tab, so the two never disagree about who came first.
      let place = 0;
      for (let i = 0; i < top.length; i++) {
        if (i === 0 || top[i].score !== top[i - 1].score) place = i + 1;
        const row = el('div', top[i].self ? 'row me' : 'row');
        row.appendChild(el('div', 'row-num', String(place)));
        row.appendChild(this.#face(top[i]));

        const main = el('div', 'row-main');
        main.appendChild(el('div', 'row-name', top[i].name));
        row.appendChild(main);

        row.appendChild(el('div', 'row-num', String(top[i].score)));
        pane.appendChild(row);
      }
    }

    if (s.phase === 'MatchEnd' && s.host) {
      pane.appendChild(this.#tape());
      pane.appendChild(button('danger', t('RETURN TO HUB'), 'hub', () => this.#ask(
        t('Close the match?'),
        t('Everyone still here goes back to the Side Hustle menu with you. The session ends - it cannot be picked up again, and the scores go with it.'),
        t('RETURN TO HUB'), 'hub', () => this.#send('ph.hub'))));
      pane.appendChild(el('div', 'note', t('Closes the match and sends everyone back to the Side Hustle menu.')));
    } else if (s.phase === 'MatchEnd') {
      // The client's half of the same moment. They cannot act on it, so they are told what is about to happen to
      // them instead of being left on a scoreboard that stops changing.
      pane.appendChild(el('div', 'rule'));
      pane.appendChild(el('div', 'note', t('The host is closing the match. You go back to the Side Hustle menu with everyone else.')));
    }
  }

  #boardSafehouse(pane, s) {
    const head = el('div', 'head');
    head.appendChild(el('div', 'title', t('Round {0} next', s.round + 1)));
    head.appendChild(el('div', 'sub', t('Starting from {0}', s.safehouse.name)));
    pane.appendChild(head);

    if (s.safehouse.ready) pane.appendChild(el('div', 'note', t('Doors are opening - get ready.')));

    if (!s.host) {
      pane.appendChild(el('div', 'note', t('The host is picking where everyone starts.')));
      return;
    }

    // With one eligible place the buttons have nowhere to go. They stay, greyed, with the reason under them -
    // a control that silently does nothing when pressed reads as broken, and the count IS the explanation.
    const stuck = s.safehouse.options <= 1;

    const pair = el('div', 'pair');
    pair.appendChild(button(stuck ? 'btn off' : 'btn', t('Previous start'), 'prev',
      stuck ? null : () => this.#send('ph.map', '-1')));
    pair.appendChild(button(stuck ? 'btn off' : 'btn', t('Next start'), 'forward',
      stuck ? null : () => this.#send('ph.map', '1')));
    pane.appendChild(pair);

    pane.appendChild(el('div', 'note', stuck
      ? t('Only this one place is big enough for {0} players.', lobbyCount(s))
      : t('{0} places are big enough for this many players.', s.safehouse.options)));

    pane.appendChild(button('act', t('START NEXT ROUND'), 'next-round', () => this.#send('ph.next')));
    this.#autoStart(pane, s);
  }

  #hostRoundControls(pane, s) {
    if (!s.host) return;

    pane.appendChild(el('div', 'rule'));
    this.#autoStart(pane, s);
    pane.appendChild(this.#tape());
    pane.appendChild(button('danger', t('END ROUND NOW'), 'end-round', () => this.#ask(
      t('End the round now?'),
      t('It is scored as a hunter win, whoever is still hidden. Everyone goes to the scoreboard and then back to the round setup, where you can pick a different place to start.'),
      t('END ROUND'), 'end-round', () => this.#send('ph.endround'))));
    pane.appendChild(el('div', 'note', t('Cuts the round short for everyone and goes straight to the scoreboard.')));
  }

  #autoStart(pane, s) {
    const on = this.#settingValue('autostart') === '1';
    pane.appendChild(button(on ? 'btn wide on' : 'btn wide',
      on ? t('Auto-start next round: ON') : t('Auto-start next round: OFF'), 'autostart',
      () => this.#send('ph.set', 'autostart\n' + (on ? '0' : '1'))));
  }

  /** Hazard band. Only ever directly above something the host cannot take back. */
  #tape() {
    const band = el('div', 'tape');
    for (let i = 0; i < 26; i++) band.appendChild(el('div', i % 2 ? 'tape-seg gap' : 'tape-seg'));
    return band;
  }

  /* ---- roster ---- */

  #renderRoster(pane, s) {
    const head = el('div', 'head');
    head.appendChild(el('div', 'title', t('Players')));
    head.appendChild(el('div', 'sub', t('{0} in the match', s.players.length)));
    pane.appendChild(head);

    if (s.players.length === 0) {
      pane.appendChild(el('div', 'note', t('Players show up here as they join.')));
      return;
    }

    for (const p of s.players) {
      const caught = p.eliminated && p.role === 'Hider';
      let cls = 'row';
      if (p.self) cls = 'row me';
      else if (p.role === 'Hunter') cls = 'row hunter';
      else if (p.role === 'Hider' && !p.eliminated) cls = 'row hider';

      const row = el('div', cls);
      row.appendChild(this.#face(p));

      const main = el('div', 'row-main');
      main.appendChild(el('div', 'row-name', p.name + (p.self ? '  ' + t('(you)') : '')));
      main.appendChild(el('div', 'row-note', this.#rosterNote(p, s, caught)));
      row.appendChild(main);

      // A caught hider's prop is no longer a secret worth keeping, and seeing what fooled you is the point.
      if (p.propImage) row.appendChild(picture(p.propImage, 34, 'row-thumb'));

      // Who you already know, before the round starts. A public lobby is a list of Steam names that mean nothing,
      // and the one thing worth reading off it is which of them you have played with before.
      if (p.friend) row.appendChild(el('div', 'stamp friend', t('FRIEND')));

      // No role exists before the first round, so the lobby shows none. Outside a round, someone who is not out
      // has no role yet either, whatever the snapshot calls them; the stamp then agrees with the note beside it.
      if (s.phase !== 'Lobby') {
        const inRound = s.phase === 'Hiding' || s.phase === 'Hunting';
        let stampRole = caught ? 'Caught' : p.role;
        if (!inRound && !p.eliminated && (p.role === 'Spectator' || p.role === 'Unassigned')) stampRole = 'Unassigned';
        row.appendChild(el('div', 'stamp', roleStamp(stampRole) || '?'));
      }

      if (s.host && !p.self && p.id !== '0')
        row.appendChild(button('btn', t('Kick'), 'kick', () => this.#send('ph.kick', p.id)));

      pane.appendChild(row);
    }
  }

  /** Never says where a living hider is or what they are wearing - that is not hidden by the page, it is absent
   *  from the snapshot. What this line can say is only ever how far along they are. */
  #rosterNote(p, s, caught) {
    if (p.role === 'Hunter') return p.catches === 1 ? t('{0} catch this session', 1) : t('{0} catches this session', p.catches);
    if (caught) return p.propName ? t('Caught as a {0}', p.propName.toLowerCase()) : t('Caught');
    if (p.self && p.prop >= 0) return t('{0}  -  {1} of {2} hits left', p.propName || t('A prop'), Math.max(0, p.maxHp - p.hp), p.maxHp);
    if (p.role === 'Hider') {
      if (s.phase === 'Hunting' || s.phase === 'Hiding') return t('Still hiding');
      // The round is decided, and the next one may swap roles or never come.
      if (s.phase === 'RoundEnd' || s.phase === 'MatchEnd') return t('Survived');
      return t('Hiding next round');
    }

    // Everyone left over is either out of the round or not in it yet, and those are not the same thing. Someone
    // who joined mid-round has no role and has not been caught - calling them a spectator, under a stamp that
    // already reads NO ROLE YET, has the row contradicting itself.
    if (p.eliminated) return t('Spectating');
    return s.phase === 'Lobby' ? t('Ready to play') : t('Waiting for the next round');
  }

  #face(p) {
    if (p.face) return picture(p.face, 30, 'row-face');

    const box = el('div', 'row-face');
    box.appendChild(el('div', 'row-initial', (p.name || '?').trim().charAt(0).toUpperCase() || '?'));
    return box;
  }

  /* ---- rules ---- */

  #renderRules(pane, s) {
    const head = el('div', 'head');
    head.appendChild(el('div', 'title', t('Rules')));
    head.appendChild(el('div', 'sub', s.host ? t('Changes apply from the next round') : t('Only the host can change these')));
    pane.appendChild(head);

    if (s.host && s.presets.length > 0) {
      // The mod does not record which preset was applied - it only stores values - so "active" means every value
      // this preset names still holds. Tweak one and the highlight goes out, which is the truth: the rules are no
      // longer that preset.
      const chips = el('div', 'chips');
      for (const name of s.presets) {
        const on = name === s.activePreset;
        chips.appendChild(button(on ? 'chip on' : 'chip', name, null, () => this.#send('ph.preset', name)));
      }
      pane.appendChild(chips);
      // Say what the dots measure against, because after one tweak nothing is highlighted any more and a mark
      // with an unnamed baseline is just a dot.
      pane.appendChild(el('div', 'note',
        s.baselinePreset
          ? (s.activePreset
              ? t('Rules match {0}. A dot marks anything changed away from it.', s.activePreset)
              : t('Changed away from {0}. A dot marks each one.', s.baselinePreset))
          : t('Pick a preset to start from, or tune the rules one by one.')));
      pane.appendChild(el('div', 'rule'));
    }

    const cats = [];
    for (const row of s.settings) if (!cats.includes(row.cat)) cats.push(row.cat);

    // A remembered category that no longer exists would show an empty pane with no way to tell why.
    if (this.#category !== 'all' && !cats.includes(this.#category)) this.#category = cats[0] || 'all';

    const filter = el('div', 'chips');
    filter.appendChild(button(this.#category === 'all' ? 'chip on' : 'chip', t('All'), null,
      () => this.#pickCategory('all')));
    for (const c of cats)
      filter.appendChild(button(this.#category === c ? 'chip on' : 'chip', categoryShort(c), null,
        () => this.#pickCategory(c)));
    pane.appendChild(filter);

    for (const row of s.settings) {
      if (this.#category !== 'all' && row.cat !== this.#category) continue;
      pane.appendChild(this.#settingRow(row, s.host));
    }
  }

  #pickCategory(name) {
    this.#category = name;
    s1.storage.set('rules.category', name);
    this.queueRender();
  }

  #settingRow(row, host) {
    const line = el('div', 'setting');

    const main = el('div', 'setting-main');
    const label = el('div', 'setting-label');
    label.appendChild(el('div', 'setting-name', row.label));
    if (row.value !== row.def) label.appendChild(el('div', 'moved'));
    main.appendChild(label);
    if (row.hint) main.appendChild(el('div', 'setting-hint', row.hint));
    line.appendChild(main);

    line.appendChild(host ? this.#control(row) : el('div', 'readonly', this.#display(row)));
    return line;
  }

  #display(row) {
    if (row.type === 'toggle') return row.value === '1' ? t('ON') : t('OFF');
    if (row.options) {
      const at = row.values.indexOf(row.value);
      if (at >= 0) return row.options[at];
    }
    return row.unit ? row.value + ' ' + row.unit : row.value;
  }

  #control(row) {
    if (row.type === 'toggle') {
      const on = row.value === '1';
      return button(on ? 'btn on' : 'btn', on ? t('ON') : t('OFF'), on ? 'check' : 'close',
        () => this.#send('ph.set', row.key + '\n' + (on ? '0' : '1')));
    }

    if (row.type === 'segmented') {
      const seg = el('div', 'seg');
      for (let i = 0; i < row.options.length; i++) {
        const value = row.values[i];
        const opt = el('div', value === row.value ? 'seg-opt on' : 'seg-opt', row.options[i]);
        opt.addEventListener('click', () => this.#send('ph.set', row.key + '\n' + value));
        seg.appendChild(opt);
      }
      return seg;
    }

    if (row.type === 'choice') {
      const at = Math.max(0, row.values.indexOf(row.value));
      const box = el('div', 'stepper');
      box.appendChild(this.#stepButton('prev', () =>
        this.#send('ph.set', row.key + '\n' + row.values[(at - 1 + row.values.length) % row.values.length])));
      box.appendChild(el('div', 'step-value', row.options[at] || row.value));
      box.appendChild(this.#stepButton('forward', () =>
        this.#send('ph.set', row.key + '\n' + row.values[(at + 1) % row.values.length])));
      return box;
    }

    // A number. There is no slider in this renderer and a drag would be the wrong control on a phone anyway;
    // the descriptors already carry sensible coarse steps, and tapping the value types an exact one.
    const box = el('div', 'stepper');
    const value = Number(row.value) || 0;
    const step = Number(row.step) || 1;

    box.appendChild(this.#stepButton('minus', () => this.#setNumber(row, value - step)));

    if (this.#editing === row.key) {
      const field = document.createElement('input');
      field.className = 'step-input';
      field.setAttribute('value', row.value);
      field.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter') return;
        this.#editing = null;
        this.#setNumber(row, Number(e.value));
      });
      box.appendChild(field);
    } else {
      const shown = el('div', 'step-value', row.unit ? row.value + ' ' + row.unit : row.value);
      shown.addEventListener('click', () => { this.#editing = row.key; this.queueRender(); });
      box.appendChild(shown);
    }

    box.appendChild(this.#stepButton('plus', () => this.#setNumber(row, value + step)));
    return box;
  }

  #stepButton(iconName, onClick) {
    const b = el('div', 'step');
    b.appendChild(icon(iconName, 14));
    b.addEventListener('click', onClick);
    return b;
  }

  #setNumber(row, raw) {
    let v = Number(raw);
    if (!isFinite(v)) return;

    v = Math.max(Number(row.min), Math.min(Number(row.max), v));
    const text = row.whole ? String(Math.round(v)) : String(Math.round(v * 100) / 100);
    this.#send('ph.set', row.key + '\n' + text);
  }

  /* ---- scores ---- */

  #renderScores(pane, s) {
    const head = el('div', 'head');
    head.appendChild(el('div', 'title', t('Scores')));
    head.appendChild(el('div', 'sub', t('Whole session, all rounds')));
    pane.appendChild(head);

    if (s.players.length === 0) {
      pane.appendChild(el('div', 'note', t('Scores appear after the first round.')));
      return;
    }

    if (s.awards.length > 0) {
      for (const a of s.awards) {
        const row = el('div', 'award');
        row.appendChild(el('div', 'award-label', a.label.toUpperCase()));
        row.appendChild(el('div', 'award-name', a.name));
        row.appendChild(el('div', 'award-value', a.value));
        pane.appendChild(row);
      }
      pane.appendChild(el('div', 'rule'));
    }

    const header = el('div', 'thead');
    header.appendChild(el('div', 'th rank', '#'));
    header.appendChild(el('div', 'th left', t('PLAYER')));
    for (const [label, width] of [[t('CAUGHT'), 54], [t('HITS'), 42], [t('BAITS'), 48], [t('STUNS'), 48], [t('ALIVE'), 50], [t('SCORE'), 50]]) {
      const th = el('div', 'th', label);
      th.style.width = width + 'px';
      header.appendChild(th);
    }
    pane.appendChild(header);

    // Two of these columns cannot be guessed from a five-letter heading, so they are spelled out once.
    pane.appendChild(el('div', 'legend',
      t('Baits: hunters who shot one of your decoys.   Stuns: hunters your concussion knocked down.')));

    const ranked = [...s.players].sort((a, b) => b.score - a.score);

    // Position is spelled out rather than left to be counted. Sorted order tells you who is above whom; with
    // twenty players it does not tell you whether you are seventh or eighth, which is the thing being looked for.
    let rank = 0;
    let previousScore = null;

    for (let i = 0; i < ranked.length; i++) {
      const p = ranked[i];

      // A tie shares its place and the next one skips - the standard competition ranking, and the only one where
      // two equal scores cannot be shown one above the other as if one of them were ahead.
      if (p.score !== previousScore) { rank = i + 1; previousScore = p.score; }

      const row = el('div', p.self ? 'row me' : 'row');
      row.appendChild(el('div', 'row-rank', String(rank)));

      const main = el('div', 'row-main');
      main.appendChild(el('div', 'row-name', p.name));
      row.appendChild(main);

      for (const [value, width] of [
        [p.catches, 54], [p.hits, 42], [p.baits, 48], [p.stuns, 48],
        [p.survived + 's', 50], [p.score, 50],
      ]) {
        const cell = el('div', 'row-num', String(value));
        cell.style.width = width + 'px';
        row.appendChild(cell);
      }

      pane.appendChild(row);
    }
  }

  /* ---- commands ---- */

  #send(name, arg) {
    const answer = s1.call(name, arg === undefined ? '' : arg);
    if (answer !== 'ok') console.error(name + ' was refused by the mod (answered "' + answer + '")');
    this.pull();
  }
}

const app = new App();
app.start();

// Script-written text is not translated by the host, so redraw it when the language switches.
window.addEventListener('languagechange', () => app.queueRender());
