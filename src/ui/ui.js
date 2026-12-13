// DOM overlay: menus, HUD, level-up cards, pause and end screens.
// Kept separate from Phaser so text stays crisp at any window size.

const fmtTime = (s) => {
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
};

import { TreeScreen } from './treescreen.js';
import './treescreen.css';
import { Hud } from './hud.js';
import { OfferView } from './cardsui.js';
import { orderOffer } from './cardview.js';
import '../cards.css';
import { deskKeyAction, NUMBER_SCREENS } from './deskkeys.js';
import { mountInstallCard, fullscreenEntry, updateNotice } from '../pwa/card.js';
import './kit.css';
import { EvoPlate, plateModel } from './evoplate.js';
import './evoplate.css';
import './title.css';
import { TitleCover } from '../gfx/titlecover.js';
import { buildTitle, buildHeroSelect, buildSpiritSelect } from './title.js';
import { buildCharacters } from './charsui.js';
import './charsui.css';
import { buildLanternScreen } from './lanternsui.js';
import './lanterns.css';
import { buildNightSelect } from './nightsui.js';
import { buildWear } from './wearui.js';
import { buildDarkChoice } from './darkui.js';
import './darkui.css';
import { WEAR } from './wearcopy.js';
import './wear.css';
import './nights.css';
import { heroView, LOADOUT, SPIRIT_LINES, RESPIRIT } from './titlecopy.js';
import { petOf } from './companioncopy.js'; // C10
import { petPortraitUrl } from '../gfx/petportrait.js'; // C10: hero-card companion row
import { buildPause } from './pause.js';
import { buildSettings } from './settings.js';
import { pauseView } from './u4copy.js';
import { buildResults } from './results.js';
import { buildNextLights } from './nextlights.js';
import { cleanMoved, movedIds } from '../meta/moved.js';
import './nextlights.css';
import { resultsView } from './resultscopy.js';
import './results.css';
import './u4.css';
import wrenPortrait from '../assets/heroes/wren.webp';
import eliasPortrait from '../assets/heroes/elias.webp';
import lucindaPortrait from '../assets/heroes/hearthwarden.webp';
const PORTRAITS = { wren: wrenPortrait, elias: eliasPortrait, hearthwarden: lucindaPortrait };
/** An enemy's code-drawn portrait (the same one the Almanac shows) as a blob url, or null; only our own painters make these. */
function enemyPortrait(id) { return typeof id === 'string' ? portraitUrl(id) : null; }
const PORTRAIT_IMGS = new Map(); // hero id -> Image, loaded once from the bundled portrait files (used by the tree's hub medallion)
function portraitImage(hero, redraw) {
  if (typeof hero !== 'string' || !Object.hasOwn(PORTRAITS, hero)) return null;
  let im = PORTRAIT_IMGS.get(hero);
  if (!im) { im = new Image(); PORTRAIT_IMGS.set(hero, im); im.addEventListener('load', () => redraw && redraw()); im.src = PORTRAITS[hero]; }
  return im;
}
const SPIRIT_LINE = (id, data) => (SPIRIT_LINES[id] || (data.weapons[id] && typeof data.weapons[id].desc === 'string' ? data.weapons[id].desc.split('.')[0] : ''));
const HERO_NEXT = 'Next';
import { FIRST_RUN_HINT, NEW_CARD_TOAST, toastWeapons } from '../meta/gatewords.js';
import { WhisperPlate } from './whisperplate.js';
import './whispers.css';
import { cardModel } from './cardview.js';
import { buildAlmanac } from './codexui.js';
import { portraitUrl } from '../gfx/husk/portrait.js';
import './codex.css';
import './titlecover.css'; // the title cover layout: imported after title / lanterns / chars / codex css so its .tc-on rules win ties
import './a11y.css';
import './menunav.css';
import { buildMenuNav } from './menunav.js';
import { buildCelebration } from './celebrateui.js';
import './celebrate.css';
import { buildIntro } from './introui.js';
import './introui.css';

export class UI {
  constructor(root, data) {
    this.root = root;
    this.data = data;
    this.layers = {};
    this.hudCache = {};
    this.handlers = {};
    this.toastTimer = null;
    this.toastedWeapons = new Set(); // per page session: first NEW gated-weapon card only
    this.tree = new TreeScreen(this, portraitImage, enemyPortrait);
    this.buildHud();
    this.nav = null;
    if (root && root.appendChild && typeof document !== 'undefined' && document.createElement) { this.nav = buildMenuNav(document, (id) => this.navTo(id)); root.insertBefore(this.nav.root, root.firstChild || null); } // first in the page: the tab row is the first thing a keyboard or screen-reader user meets, as it is the first thing on screen
    window.addEventListener('keydown', (e) => this.onKey(e));
    window.addEventListener('keydown', (e) => this.onDeskKey(e)); // DESKTOP D5: 1-6 tabs, F full screen (through the key map)
  }

  setHandlers(h) { this.handlers = h; }

  /** DESKTOP D5: menu-only shortcuts (src/ui/deskkeys.js). Never in a run; yields to remapping, modals and typing. */
  onDeskKey(e) {
    const on = (n) => !!(this.layers[n] && this.layers[n].style.display !== 'none');
    const menu = !!(this.nav && this.nav.root.style.display !== 'none');
    const pause = on('pause');
    const blocked = this.celActive() || !!(this.codexView && this.codexView.isSheet && this.codexView.isSheet()) || !!(this.tree.isOpen && this.tree.sheetOpen) || !!document.querySelector('.a3-key.is-waiting');
    const r = deskKeyAction(e, { menu, pause, active: menu ? this.navActive() : null, blocked });
    if (!r) return;
    e.preventDefault();
    if (r.type === 'tab') this.navTo(r.id);
    else if (this.pwa && this.pwa.canFullscreen && this.pwa.canFullscreen()) this.pwa.toggleFullscreen();
  }

  /** AU6: a UI / tree sound (no-op until the audio engine is set by main.js). */
  sound(id) { if (this.audio) this.audio.play(id); }

  layer(name) {
    if (!this.layers[name]) {
      const el = document.createElement('div');
      el.className = name === 'hud' ? 'hud' : `overlay layer-${name}`;
      el.style.display = 'none';
      this.root.appendChild(el);
      this.layers[name] = el;
    }
    return this.layers[name];
  }

  show(name) {
    const el = this.layer(name);
    el.style.display = name === 'hud' ? 'block' : 'flex';
    el.style.pointerEvents = name === 'hud' ? 'none' : 'auto';
    this.syncNav();
    return el;
  }

  hide(name) {
    if (name === 'end' && this.endView) { this.endView.destroy(); this.endView = null; }
    if (name === 'start' && this.cover) this.dropCover();
    if (this.layers[name]) this.layers[name].style.display = 'none';
    this.syncNav();
  }

  // ------------------------------------------------------------------ persistent menu tab bar (never over a run)
  navActive() {
    const on = (n) => !!(this.layers[n] && this.layers[n].style.display !== 'none');
    if (on('settings')) return 'settings';
    if (on('codex')) return 'almanac';
    if (on('tree')) return this.tree && this.tree.panelMode === 'goals' ? 'goals' : 'tree';
    if (on('hero')) return this.layers.hero.querySelector('.ld-step-chars') ? 'character' : null;
    if (on('lanterns') || on('nights')) return null;
    if (on('start')) return 'home';
    return null;
  }

  syncNav() {
    if (!this.nav) return;
    const on = (n) => !!(this.layers[n] && this.layers[n].style.display !== 'none');
    const menu = ['start', 'hero', 'lanterns', 'nights', 'settings', 'codex', 'tree'].some(on);
    const inRun = ['hud', 'pause', 'end', 'levelup', 'dark'].some(on);
    const show = menu && !inRun;
    const act = show ? this.navActive() : null;
    const purse = this.nav.set(show, act, NUMBER_SCREENS.includes(act)); // D5: tab number badges only where the digits are free
    this.root.classList.toggle('has-purse', !!purse);
    this.root.classList.toggle('has-mnav', show);
  }

  /** Jump to another menu screen from any menu screen: close what is open WITHOUT its back-side-effects, then open the target. */
  navTo(dest) {
    const active = this.navActive();
    if (dest === active && dest !== 'goals') return;
    if (dest === 'goals' && active === 'goals') return;
    if (this.sound) this.sound('ui_step');
    if (this.settingsOpen) {
      this.settingsOpen = false;
      if (this.settingsView && this.settingsView.remap) this.settingsView.remap.stop(false);
      this.settingsView = null;
    }
    if (this.codexView) { this.codexView = null; this.codexFrom = null; if (this.layers.codex) this.layers.codex.replaceChildren(); }
    if (dest === 'goals' && this.tree.isOpen) { this.tree.toggleGoals(true); this.syncNav(); return; }
    if (this.tree.isOpen) { if (this.tree.api) this.tree.api.onClose = null; this.tree.close(); }
    this.hideAll();
    for (const n of Object.keys(this.layers)) if (this.layers[n]) this.layers[n].removeAttribute('inert');
    const h = this.handlers;
    if (dest === 'home') this.showStart(this.onPick);
    else if (dest === 'character') this.showCharacters();
    else if (dest === 'tree' && h.openTree) h.openTree();
    else if (dest === 'play') { this.showStart(this.onPick); this.loadoutFromTree = true; this.beginLoadout(); }
    else if (dest === 'wear' && h.wearView) { // WARDROBE v2: the ring-closed toast's 'Wear it' link: straight to the Wear drawer of the last hero
      const ids = Object.keys(this.data.characters), lo = h.lastLoadout && h.lastLoadout();
      const hid = [this.lastHero, lo && lo.hero].find((x) => typeof x === 'string' && Object.hasOwn(this.data.characters, x)) || ids[0];
      this.showStart(this.onPick); this.loadoutFromTree = true; this.lastHero = hid; this.showWear(hid);
    }
    else if (dest === 'goals' && h.openTree) { h.openTree(); this.tree.toggleGoals(true); }
    else if (dest === 'almanac') { this.showStart(this.onPick); this.showAlmanac('title'); }
    else if (dest === 'settings') { this.showStart(this.onPick); this.showSettings(); }
    this.syncNav();
  }

  // ------------------------------------------------------------------ HUD (HUD-1: src/ui/hud.js, display only)
  buildHud() {
    const hud = this.layer('hud');
    this.hudView = new Hud(document, hud, {
      onPause: () => { if (this.handlers.togglePause) this.handlers.togglePause(); },
      bossName: (type) => this.data.enemies[type].name,
    });
    this.hud = { toast: this.hudView.toast, bossIntro: this.hudView.bossIntro, flash: this.hudView.flash };
    this.evoPlate = null; // E9: one pooled evolution name plate, built on the first evolution (keeps the HUD DOM identical until then)
  }

  showHud() { this.show('hud'); this.hudCache = {}; this.hudView.reset(); }
  hideHud() { this.hide('hud'); }

  mapFrame(sim, dt, cfg) { if (this.hudView && this.hudView.mini) this.hudView.mini.frame(sim, dt, cfg); } // E6 minimap (every frame; cheap)
  updateHud(sim) { this.hudView.update(sim, this.data); }
  // Touch: a tap that lands on the weapon strip wakes it (the touch layer covers it).
  hudTapAt(x, y) { this.hudView.tapAt(x, y); }

  // whisper: FM1 pickup line (once per lantern), drawn under the toast text in the whisper voice (textContent only)
  toast(text, whisper = '') {
    const t = this.hud.toast;
    t.textContent = text;
    t.classList.toggle('has-w', !!whisper);
    if (whisper) { const w = document.createElement('span'); w.className = 'fm-tw'; w.textContent = whisper; t.appendChild(w); }
    t.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => t.classList.remove('show'), whisper ? 4000 : 2600);
  }

  // FM1: is something already speaking at the top of the screen (toast, boss banner, evolution plate)? The next whisper waits.
  busy() {
    const on = (n, c) => !!(n && n.classList && n.classList.contains(c));
    return on(this.hud.toast, 'show') || on(this.hud.bossIntro, 'on') || !!(this.evoPlate && this.evoPlate.root && on(this.evoPlate.root, 'on'));
  }

  // FM1: draw (or hide) the whisper plate. rings: the ability button(s) that get one gold ring while the ability plate is up.
  whisper(plate, frac, calm, rings) {
    if (!this.wPlate) {
      if (!plate) return;
      this.wPlate = new WhisperPlate(document, { onHide: () => { if (this.handlers.hideWhisper) this.handlers.hideWhisper(); } });
    }
    this.wPlate.show(plate, frac, calm, rings);
  }
  whisperOn() { return !!(this.wPlate && this.wPlate.cur); }

  // E9: name + codex line (+ the recipe on the first ever take). Replaces the old 'Evolved: X' toast.
  evolvePlate(evoId, first, calm) {
    const m = plateModel(evoId, this.data, first);
    if (!m) return;
    if (!this.evoPlate) this.evoPlate = new EvoPlate(this.layer('hud'));
    this.evoPlate.show(m, calm);
  }

  bossIntro(name, animate) {
    const el = this.hud.bossIntro;
    el.textContent = String(name).toUpperCase();
    el.classList.remove('on');
    if (animate) { void el.offsetWidth; el.classList.add('on'); }
    else { el.style.opacity = '1'; clearTimeout(this.introTimer); this.introTimer = setTimeout(() => { el.style.opacity = ''; }, 2000); }
  }

  hurt() {
    const f = this.hud.flash;
    if (this.hudView && this.hudView.hurtDip) this.hudView.hurtDip();
    f.classList.add('on');
    requestAnimationFrame(() => requestAnimationFrame(() => f.classList.remove('on')));
  }

  // ------------------------------------------------------------------ menus (U3: title and hero select are two screens)
  // Title: wordmark + Begin/Continue, Skill Tree, Settings. Begin opens hero select; Start there runs onPick(heroId).
  showStart(onPick) {
    this.onPick = onPick;
    const h = this.handlers;
    const fd = h.frontDoor ? h.frontDoor(this.lastHero) : null; // FD2: lantern chip, purses, Continue whisper, tree dot, New game
    const t = buildTitle({
      hasProgress: !!(h.hasProgress && h.hasProgress()),
      firstRun: !!(h.isFirstRun && h.isFirstRun()),
      bank: h.getBank ? h.getBank() : null,
      note: h.loadNote ? h.loadNote() : '',
      version: typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '',
      lantern: fd ? fd.lantern : null,
      purses: fd ? fd.purses : null,
      whisper: fd ? fd.whisper : '',
      treeDot: !!(fd && fd.treeDot),
      treeLine: fd ? fd.treeLine : null,
      newGame: fd ? fd.newGame : null,
      almanac: fd ? fd.almanac : null,
      bands: fd ? fd.bands : 0,
      onAlmanac: () => this.showAlmanac('title'),
      chars: fd && fd.chars ? fd.chars : null,
      resetNotice: h.resetNoticeData && h.resetNoticeData() ? { data: h.resetNoticeData(), onDone: () => { if (h.clearResetNotice) h.clearResetNotice(); } } : null,
      nudge: h.backupNudge && !(this.pwa && this.pwa.shouldShowCard && this.pwa.shouldShowCard()) && h.backupNudge() ? { onExport: () => (h.exportBackup ? h.exportBackup() : false), onLater: () => { if (h.dismissNudge) h.dismissNudge(); } } : null, // A1: one title card at a time (the install card first)
      onChars: () => this.showCharacters(),
      onBegin: () => h.openTree(), // Q5a: the Lantern Web is the home screen; Play there runs the 3-step loadout
      onTree: () => h.openTree(),
      onSettings: () => h.openSettings(),
      onSwitch: () => this.showLanterns('pick'),
      onNew: () => this.showLanterns(fd && fd.newGame && fd.newGame.free > 0 ? 'new' : 'replace'),
    });
    const el = this.layer('start');
    el.className = 'overlay layer-start u3';
    el.replaceChildren(t.root);
    this.hide('hero');
    this.hide('lanterns');
    this.hide('nights');
    this.show('start');
    if (this.pwa) {
      mountInstallCard(document, this.pwa, t.side, t.menu);
      const link = t.side.querySelector('.pwa-link');
      if (link) t.foot.appendChild(link);
      t.side.append(updateNotice(document, this.pwa));
    }
    this.mountCover(el, t, h);
    this.screen = { id: 'title', title: t };
    t.begin.focus({ preventScroll: true });
    if (h.titleCelebrations) { const q = h.titleCelebrations(); if (q && q.length) this.celebrate(q, { away: true, after: () => { if (this.screen && this.screen.id === 'title') this.screen.title.begin.focus({ preventScroll: true }); } }); } // CX5: big moments held back by a defeat
  }

  // TITLE COVER (Lantern Vigil): the picture behind the menu. Purely additive: any failure leaves the plain Lantern Glass title exactly as it was; the buttons are never gated by it.
  mountCover(el, t, h) {
    this.dropCover();
    if (!h.titleCover || !TitleCover.supported()) return;
    try {
      const spec = h.titleCover(this.lastHero); if (!spec) return; // the same hero the Continue whisper names (frontDoor(this.lastHero))
      this.cover = new TitleCover(el, spec); el.classList.add('tc-on'); t.root.classList.add('tc-on'); globalThis.__cover = this.cover;
    } catch (e) { this.dropCover(); }
  }
  dropCover() {
    if (this.cover) { try { this.cover.destroy(); } catch { /* cosmetic */ } this.cover = null; }
    const el = this.layers.start; if (el) { el.classList.remove('tc-on'); const r = el.querySelector && el.querySelector('.u3-title'); if (r) r.classList.remove('tc-on'); }
  }

  // FD3: "Whose lantern?" (mode pick | new | replace). The app supplies the cards and does every store change; this only draws and forwards.
  showLanterns(mode = 'pick', status = null) {
    const h = this.handlers;
    if (!h.lanternScreen) return;
    const m = h.lanternScreen();
    const back = () => this.showStart(this.onPick);
    const after = (r, msg) => { if (r && r.ok) this.showLanterns('pick', msg); return r; };
    const v = buildLanternScreen({
      mode, cards: m.cards, canCreate: m.canCreate, locked: m.locked, note: m.note, status, portraits: PORTRAITS,
      onLight: (id) => { const r = h.lightLantern(id); if (r && r.ok) back(); },
      onCreate: (name) => { const r = h.createLantern(name); if (r && r.ok) h.openTree(); return r; },
      onRename: (id, name) => after(h.renameLantern(id, name)),
      onExport: (id) => { const r = h.exportLantern(id); this.showLanterns(mode === 'replace' ? 'replace' : 'pick', { text: r.message }); },
      onDelete: (id) => { const r = h.deleteLantern(id); return after(r, r && r.ok ? { text: r.message, undo: !!r.undo } : null); },
      onReplace: (id, name) => { const r = h.replaceLantern(id, name); if (r && r.ok) h.openTree(); return r; },
      onUndo: () => { const r = h.undoDelete(); this.showLanterns('pick', { text: r.message }); },
      onBack: back,
    });
    const el = this.layer('lanterns');
    el.className = 'overlay layer-lanterns u3 fd';
    el.replaceChildren(v.root);
    this.hide('start');
    this.hide('hero');
    this.show('lanterns');
    this.screen = { id: 'lanterns', lanterns: v };
    v.focusFirst();
  }

  // CHARACTER SYSTEM v2 loadout (LOCKED 2026-10-24): THREE separate steps, map -> character -> starting spirit (the map step only once there is a
  // night choice, FD4 skip rule). A NEW profile first picks its starter set (one hero + one spirit from the data-driven offer), then walks straight in.
  /** Back out of a loadout step: to the tree when the loadout was started from it (the home screen), else to the title. */
  leaveLoadout() {
    if (this.loadoutFromTree) { this.loadoutFromTree = false; this.starterAfter = null; if (this.handlers.openTree) { this.handlers.openTree(); return; } }
    this.starterAfter = null;
    this.showStart(this.onPick);
  }

  beginLoadout() {
    const h = this.handlers;
    this.pickTier = null;
    if (h.needsStarter && h.needsStarter()) { this.showStarterHero(); return; }
    if (h.needsRespirit && h.needsRespirit()) { this.showRespirit(); return; } // C9
    if (h.nightChoice && h.nightChoice()) this.showNights(this.lastHero); else this.showHeroSelect();
  }

  heroCards(ids) {
    const h = this.handlers;
    return ids.map((id) => {
      const c = this.data.characters[id];
      const lvl = h.bondLevel ? h.bondLevel(id) : 0;
      const pet = h.companionsOn && h.companionsOn() ? petOf(c) : null; // C10: 'with Howie, her Tracker' while the companions switch is on
      return { ...heroView(id, c, '', pet ? { companion: pet.with, petImg: petPortraitUrl(pet.id) || '' } : {}), pips: null, badge: lvl > 0 ? LOADOUT.bond(lvl) : null };
    });
  }

  mountLoadout(view, name) {
    const el = this.layer('hero');
    this.hide('lanterns'); this.hide('nights'); this.hide('start');
    el.className = `overlay layer-hero u3${name ? ` ${name}` : ''}`;
    el.replaceChildren(view.root);
    this.show('hero');
    this.screen = { id: 'hero', hero: view };
    view.focusSelected();
  }

  // CH5: the Characters page ("Kindred"): Bond, skill, gifts of the awake heroes; keepsakes of the sleeping ones. Read-only. Esc back to the title.
  showCharacters(sel = null) {
    const h = this.handlers;
    if (!h.charsView) return;
    const v = buildCharacters({ view: h.charsView(), portraits: PORTRAITS, selected: sel || this.lastHero, onBack: () => this.showStart(this.onPick) });
    this.mountLoadout(v, 'ld-step-chars');
  }

  // Step 2: the character (awake heroes only; Bond badge; same body so no Health / Speed pips).
  showHeroSelect(back = false) {
    const h = this.handlers;
    const ids = Object.keys(this.data.characters).filter((id) => !h.heroUnlocked || h.heroUnlocked(id));
    const choice = !!(h.nightChoice && h.nightChoice());
    // LOCKED 2026-11-13: one awake hero = nothing to choose, so going forward skips this step (coming Back never lands on it).
    if (!back && ids.length === 1) { this.lastHero = ids[0]; this.showSpiritSelect(ids[0]); return; }
    const hs = buildHeroSelect({
      heroes: this.heroCards(ids), portraits: PORTRAITS, selected: this.lastHero || (h.lastLoadout && h.lastLoadout().hero), nextLabel: HERO_NEXT,
      copy: { title: LOADOUT.heroTitle, whisper: LOADOUT.heroWhisper },
      onStart: (id) => { this.lastHero = id; this.showSpiritSelect(id); },
      onBack: () => { if (choice) this.showNights(this.lastHero, this.pickTier); else this.leaveLoadout(); },
      onWear: h.wearView ? (id) => { this.lastHero = id; this.showWear(id); } : null, wearLabel: WEAR.open,
    });
    this.mountLoadout(hs, 'ld-step-hero');
  }

  // EXTRAS v1: the Lantern Wardrobe drawer (flame / trail / hero look). Back returns to the hero step with the same hero chosen.
  showWear(heroId) {
    const h = this.handlers;
    if (!h.wearView) return;
    const v = buildWear({
      view: h.wearView(heroId), viewFor: (sel) => h.wearView(heroId, sel),
      onWear: (sel) => { if (h.setWear) h.setWear(heroId, sel); },
      onBack: () => this.showHeroSelect(true),
    });
    v.focusSelected = v.focusFirst;
    this.mountLoadout(v, 'ld-step-wear');
  }

  // Step 3: the starting spirit (any weapon awake in the Lantern Web; sleeping ones shown dim). Starts the run.
  showSpiritSelect(heroId) {
    const h = this.handlers;
    const c = this.data.characters[heroId];
    const spirits = h.spiritChoices ? h.spiritChoices(heroId) : [];
    const vs = buildSpiritSelect({
      spirits, heroName: heroView(heroId, c, '').name, selected: h.lastLoadout ? h.lastLoadout(heroId).weapon : null,
      onStart: (wid) => { if (this.onPick) this.onPick(heroId, this.pickTier || undefined, wid); },
      onBack: () => {
        const only = Object.keys(this.data.characters).filter((id) => !h.heroUnlocked || h.heroUnlocked(id)).length === 1;
        if (!only) { this.showHeroSelect(true); return; }
        if (h.nightChoice && h.nightChoice()) this.showNights(this.lastHero, this.pickTier); else this.leaveLoadout();
      },
    });
    this.mountLoadout(vs, 'ld-step-spirit');
  }

  // New profile: the starter set (LOCKED: one hero + one weapon; everything else starts locked). The offer comes from balance.starter.
  showStarterHero() {
    const h = this.handlers;
    const pool = h.starterPool ? h.starterPool() : { heroes: Object.keys(this.data.characters), weapons: [] };
    const hs = buildHeroSelect({
      heroes: this.heroCards(pool.heroes), portraits: PORTRAITS, selected: this.starterHero, nextLabel: HERO_NEXT,
      copy: { kicker: LOADOUT.starterKicker, title: LOADOUT.starterHeroTitle, whisper: LOADOUT.starterHeroWhisper },
      onStart: (id) => { this.starterHero = id; this.showStarterSpirit(id); },
      onBack: () => this.leaveLoadout(),
    });
    this.mountLoadout(hs, 'ld-step-hero ld-starter');
  }

  showStarterSpirit(heroId) {
    const h = this.handlers;
    const pool = h.starterPool ? h.starterPool() : { weapons: [] };
    const c = this.data.characters[heroId];
    const spirits = pool.weapons.map((id) => ({ id, name: this.data.weapons[id].name, line: SPIRIT_LINE(id, this.data), open: true }));
    const vs = buildSpiritSelect({
      spirits, heroName: heroView(heroId, c, '').name, selected: null,
      copy: { kicker: LOADOUT.starterKicker, title: LOADOUT.starterSpiritTitle, whisper: LOADOUT.starterSpiritWhisper, walk: LOADOUT.starterBegin },
      onStart: (wid) => {
        if (!(h.chooseStarter && h.chooseStarter(heroId, wid))) return;
        const after = this.starterAfter; this.starterAfter = null;
        if (after) after(); // Q5a: picked from the tree home: back to the tree, now with your spirit lit
        else if (this.onPick) this.onPick(heroId, undefined, wid);
      },
      onBack: () => this.showStarterHero(),
    });
    this.mountLoadout(vs, 'ld-step-spirit ld-starter');
  }

  // Companions v2 C9: choose-your-new-spirit (blocking, per lantern): the lantern's first spirit was retired (Ghost Wolves / Raven Flock). Same
  // cards as the starter step (code-drawn medallions), every live starter open; one already lit says so. 1-4 pick, Enter / Space / tap again
  // confirm; Later (Esc) leaves with the flag kept, so the screen returns next time. The pick is granted once (app.chooseRespirit).
  showRespirit() {
    const h = this.handlers;
    const v = h.respiritView ? h.respiritView() : null;
    if (!v) { this.leaveLoadout(); return; }
    let done = false;
    const vs = buildSpiritSelect({
      spirits: v.spirits.map((s) => ({ id: s.id, name: s.name, line: s.line, open: true, badge: s.owned ? RESPIRIT.owned : '' })),
      heroName: '', selected: null, spaceStarts: true,
      copy: { kicker: RESPIRIT.kicker, title: RESPIRIT.title(v.from), whisper: RESPIRIT.whisper, choose: RESPIRIT.choose, walk: RESPIRIT.walk, back: RESPIRIT.later },
      onStart: (wid) => {
        if (done) return; // a double tap / held key: the first pick wins
        done = true;
        const ok = h.chooseRespirit(wid);
        if (!ok && h.needsRespirit && h.needsRespirit()) { done = false; return; } // refused (not a live starter): nothing changed, pick again
        const after = this.starterAfter; this.starterAfter = null; // ok, or another tab already chose (the flag is gone): walk on
        if (after) after(); else this.beginLoadout();
      },
      onBack: () => this.leaveLoadout(),
    });
    this.mountLoadout(vs, 'ld-step-spirit ld-starter ld-respirit');
  }

  // Step 1 (FD4 = DT7): "Choose your night" (only once there is a night choice). Next goes on to the character step.
  showNights(heroId, tier = null) {
    const h = this.handlers;
    if (!h.nightView) { this.showHeroSelect(); return; }
    const v = buildNightSelect({
      view: h.nightView(heroId, tier),
      viewFor: (tid) => h.nightView(heroId, tid),
      purses: h.frontDoor ? (h.frontDoor(heroId) || {}).purses : null,
      onPick: (tid) => { if (h.pickNight) h.pickNight(tid); },
      gentle: h.getSettings && h.setSetting ? { get: () => h.getSettings().gentleLight === true, set: (on) => h.setSetting({ gentleLight: on === true }) } : null, // EXTRAS v1 Gentle Light
      onBegin: (tid) => { this.pickTier = tid; this.showHeroSelect(); },
      onBack: () => this.leaveLoadout(),
      onTree: (gateId) => { if (h.openTree) h.openTree(gateId, () => this.showNights(heroId, this.screen && this.screen.nights ? this.screen.nights.current() : tier)); },
    });
    const el = this.layer('nights');
    el.className = 'overlay layer-nights u3 fd fdm';
    el.replaceChildren(v.root);
    this.hide('start'); this.hide('hero'); this.hide('lanterns');
    this.show('nights');
    this.screen = { id: 'nights', nights: v };
    v.focusSelected();
  }

  hideStart() { this.hide('start'); this.hide('hero'); this.hide('lanterns'); this.hide('nights'); this.screen = null; }

  // ------------------------------------------------------------------ level-up (HUD-2: src/ui/cardsui.js, presentation only)
  showLevelUp(sim) {
    const el = this.layer('levelup');
    if (!this.offerView) {
      this.offerView = new OfferView(document, el, {
        pick: (k) => this.handlers.pick(k),
        reroll: () => this.handlers.reroll(),
        banish: (k) => this.handlers.banish(k),
      });
    }
    // The 'Unlocked in the Skill Tree' hint is a whisper line inside this screen (a HUD toast sat hidden under the veil and collided with the title on phones).
    const all = sim.offer ? orderOffer(sim.offer).all : [];
    const fresh = toastWeapons(all, this.data, this.toastedWeapons);
    // FM2: one teaching line per level-up screen (kept across reroll / banish re-renders until the screen closes)
    if (this.luTeach === undefined) {
      let teach = null;
      if (this.handlers.offerTeach && sim.offer) {
        const mr = sim.balance.maxRank;
        const classes = all.map((c) => { try { return cardModel(c, this.data, mr).cls; } catch { return ''; } });
        teach = this.handlers.offerTeach({
          start: !!sim.offer.start, classes, weaponCard: all.some((c) => c && c.kind === 'weapon'),
          full: Array.isArray(sim.weapons) && sim.weapons.length >= (sim.weaponSlots | 0), rerolls: sim.rerollsLeft | 0, banishes: sim.banishesLeft | 0,
        });
      }
      this.luTeach = teach;
    }
    this.offerView.render(sim, this.data, fresh.length ? NEW_CARD_TOAST : '', this.luTeach);
    this.show('levelup');
    this.currentCards = this.offerView.cards;
    fresh.forEach((w) => this.toastedWeapons.add(w));
    if (this.layers.hud) this.layers.hud.inert = true; // Tab must not reach the HUD buttons under the offer
  }

  hideLevelUp() { this.hide('levelup'); this.currentCards = null; this.luTeach = undefined; if (this.layers.hud) this.layers.hud.inert = false; }

  // ------------------------------------------------------------------ pause / end
  // U4: lantern-glass pause panel over the frozen game (src/ui/pause.js; DOM built with the kit, textContent only).
  showPause(sim) {
    const h = this.handlers;
    const extras = [];
    if (this.pwa) {
      const fe = fullscreenEntry(document, this.pwa, 'btn');
      if (fe) extras.push(fe);
      extras.push(updateNotice(document, this.pwa));
    }
    this.pauseView = buildPause({
      view: sim ? pauseView(sim, this.data) : undefined,
      onResume: () => h.togglePause(),
      onSettings: () => h.openSettings(),
      onQuit: () => h.menu(),
      onAlmanac: h.almanacView ? () => this.showAlmanac('pause') : null,
      extras,
      nextLights: h.pauseNear ? (() => { const m = h.pauseNear(); return m && m.nearest.length ? buildNextLights({ moved: m, readOnly: true }).root : null; })() : null, // Q5b: the same goal list, read-only
    });
    const el = this.layer('pause');
    el.className = 'overlay layer-pause u4 u4-pausescreen';
    el.replaceChildren(this.pauseView.root);
    this.show('pause');
    this.pauseView.focusResume();
  }

  hidePause() { this.hide('pause'); this.pauseView = null; }

  // EXTRAS v1 Endless Dusk: the dawn choice (Enter = see the dawn, S = stay in the dark)
  showDarkChoice({ onDawn, onStay }) {
    const v = buildDarkChoice({ onDawn, onStay });
    const el = this.layer('dark');
    el.className = 'overlay layer-dark';
    el.replaceChildren(v.root);
    this.show('dark');
    this.darkView = v;
    v.focus();
  }
  hideDarkChoice() { this.hide('dark'); this.darkView = null; }

  // U6: results in Lantern Glass, Lit (src/ui/results.js). One screen, no scrolling; Again R/Enter, Main menu Esc, Tree T. Keys are handled in onKey below.
  showEnd(sim, bank) {
    const h = this.handlers;
    this.endView?.destroy();
    const view = resultsView(sim.result(), bank, this.data);
    this.sound(sim.state === 'victory' ? 'results_win' : 'results_lose');
    const reduced = document.documentElement.classList.contains('reduced-motion') || !!(typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches);
    const cel = bank && bank.cel ? bank.cel : null; // CX4: what this run wrote in the Almanac
    this.endView = buildResults({ view, reduced, ledger: cel ? cel.ledger : null, onAlmanac: cel && cel.any && h.almanacView ? () => this.showAlmanac('results') : null, onAgain: () => h.again(), onMenu: () => h.menu(), onTree: () => h.openTree(null, null, { pulse: movedIds(cleanMoved(view.moved)) }) });
    const el = this.layer('end');
    el.className = `overlay layer-end u6 ${view.won ? 'u6-won' : 'u6-lost'}`;
    el.replaceChildren(this.endView.root);
    this.show('end');
    this.endView.mounted();
    if (cel && cel.cards && cel.cards.length) { const ev = this.endView; this.celebrate(cel.cards, { after: () => { if (this.endView === ev) { ev.setShownAt(performance.now()); const f = ev.again; if (f && f.focus) f.focus({ preventScroll: true }); } } }); }
  }

  // ------------------------------------------------------------------ settings
  // U4: tabs (Sound, Picture, Controls, Saves) of wick toggles, thread sliders and segmented choices (src/ui/settings.js). Values come from the sanitised save.
  showSettings(message, tab) {
    const h = this.handlers;
    const el = this.layer('settings');
    el.className = 'overlay layer-settings settings u4 u4-settingsscreen';
    if (!this.settingsOpen) this.settingsFrom = this.pauseView && this.layers.pause && this.layers.pause.style.display !== 'none' ? 'pause' : 'title';
    this.settingsOpen = true;
    for (const n of ['start', 'hero', 'pause', 'lanterns', 'nights']) if (this.layers[n]) this.layers[n].setAttribute('inert', ''); // keep Tab inside settings
    const s = buildSettings({
      settings: h.getSettings(), message: message || '', tab: tab || 'sound', pwa: this.pwa || null,
      storageNote: h.storageNote ? h.storageNote() : null,
      api: { setSetting: h.setSetting, exportSave: h.exportSave, maxSaveBytes: h.maxSaveBytes, checkImport: h.checkImport, applyImport: h.applyImport, resetSave: h.resetSave, hasAutoRule: h.hasAutoRule, resetTips: h.resetTips, damagedText: h.damagedText },
      onBack: () => this.hideSettings(),
      onRebuild: (m, t) => this.showSettings(m, t),
    });
    el.replaceChildren(s.root);
    this.show('settings');
    this.settingsView = s;
    if (message) s.buttons.reset.focus(); else s.focusFirst();
  }

  hideSettings() {
    if (!this.settingsOpen) return;
    this.settingsOpen = false;
    if (this.settingsView && this.settingsView.remap) this.settingsView.remap.stop(false); // A3: never leave a key capture listening
    this.settingsView = null;
    this.hide('settings');
    for (const n of ['start', 'hero', 'pause', 'lanterns', 'nights']) if (this.layers[n]) this.layers[n].removeAttribute('inert');
    if (this.handlers.closeSettings) this.handlers.closeSettings(); // title: rebuilds the menu (Continue state may have changed)
    if (this.settingsFrom === 'pause' && this.pauseView) this.pauseView.focusSettings();
    else if (this.screen && this.screen.id === 'title') this.screen.title.settings.focus({ preventScroll: true });
  }

  hideEnd() { this.hide('end'); }

  hideAll() {
    for (const k of Object.keys(this.layers)) this.hide(k);
  }

  // ------------------------------------------------------------------ keys
  // The game captures Space (and arrows) with preventDefault, which stops a focused button, switch or radio from activating on Space. In the pause and
  // settings screens Space must work like on any web control, so activate it here and swallow the matching keyup so it cannot fire a second click.
  spaceActivate(e) {
    if (e.key !== ' ' || e.repeat || e.ctrlKey || e.altKey || e.metaKey) return false;
    const a = document.activeElement;
    if (!a || !a.closest || !a.closest('.overlay.u4, .layer-levelup, .layer-end, .layer-lanterns, .layer-nights, .layer-codex') || !a.matches('button, [role="radio"], [role="switch"], [role="tab"], .layer-levelup .card[role="button"]')) return false;
    e.preventDefault();
    // only THIS press's keyup: if it never arrives (focus lost), the swallow must not linger and eat a later gameplay keyup (CTL1)
    const t0 = performance.now();
    const off = () => { window.removeEventListener('keyup', swallow, true); window.removeEventListener('blur', off); };
    const swallow = (k) => { if (k.key !== ' ') return; off(); if (performance.now() - t0 < 2000) k.preventDefault(); };
    window.addEventListener('keyup', swallow, true);
    window.addEventListener('blur', off);
    a.click();
    return true;
  }

  // ------------------------------------------------------------------ CX2/CX3 the Almanac (title J, pause read-only, results link, tree heart link)
  // Opens over the current screen; Esc / Back returns to it (front-door rule). The app supplies the view model and stores read marks / titles.
  showAlmanac(from = 'title', tab = null, focus = null) {
    const h = this.handlers;
    if (!h.almanacView || this.codexView) return;
    const v = h.almanacView();
    if (!v) return;
    const prev = document.activeElement;
    const calm = !!(v.calm || document.documentElement.classList.contains('reduced-motion'));
    this.codexView = buildAlmanac({ book: v.book, from, tab, focus, heroPortraits: PORTRAITS, calm, titles: v.titles,
      onRead: (keys) => { if (h.almanacRead) h.almanacRead(keys); },
      onPickTitle: (id) => { if (h.pickTitle) h.pickTitle(id); },
      onHelp: h.introReplay ? () => h.introReplay() : null,
      onBack: () => this.hideAlmanac() });
    this.codexFrom = { from, prev };
    const el = this.layer('codex');
    el.className = 'overlay layer-codex';
    el.replaceChildren(this.codexView.root);
    for (const n of Object.keys(this.layers)) if (n !== 'codex' && n !== 'cel' && this.layers[n]) this.layers[n].setAttribute('inert', '');
    this.show('codex');
    this.sound('ui_step');
    this.codexView.focusFirst();
  }

  hideAlmanac() {
    if (!this.codexView) return;
    this.codexView = null;
    this.escAt = performance.now();
    this.hide('codex');
    if (this.layers.codex) this.layers.codex.replaceChildren();
    for (const n of Object.keys(this.layers)) if (this.layers[n] && !(n === 'start' && this.settingsOpen)) this.layers[n].removeAttribute('inert');
    const f = this.codexFrom;
    this.codexFrom = null;
    if (f && f.from === 'title' && this.handlers.closeAlmanac) this.handlers.closeAlmanac(); // title: the NEW dot / bands may have changed
    else if (f && f.prev && f.prev.isConnected && f.prev.focus) f.prev.focus({ preventScroll: true });
  }

  // ------------------------------------------------------------------ FIX3 new-feature card (full screen, first time only; src/ui/introui.js)
  showIntro(card, { pos = null, onDone = null } = {}) {
    this.hideIntro();
    const el = this.layer('intro');
    el.className = 'overlay layer-intro';
    const calm = document.documentElement.classList.contains('reduced-motion');
    const v = buildIntro({ card, pos, calm, onDone: () => { if (onDone) onDone(); } });
    this.introView = v;
    el.replaceChildren(v.root);
    this.show('intro');
    this.sound('ui_step');
    v.focus();
    return v;
  }
  hideIntro() {
    if (this.introView) { this.introView.destroy(); this.introView = null; }
    if (this.layers.intro) { this.layers.intro.replaceChildren(); this.hide('intro'); }
  }
  introActive() { return !!(this.introView && !this.introView.isDone()); }

  // ------------------------------------------------------------------ CX4/CX5 celebrations: big -> medium cards, any key / tap continues, Esc skips all
  celebrate(items, { away = false, after = null } = {}) {
    if (!items || !items.length) return;
    if (this.celView && !this.celView.isDone()) this.celView.finish();
    const calm = document.documentElement.classList.contains('reduced-motion');
    const el = this.layer('cel');
    el.className = 'overlay layer-cel';
    const v = buildCelebration(items, { calm, away, sound: (id) => this.sound(id), onDone: () => { if (this.celView === v) { this.celView = null; this.hide('cel'); el.replaceChildren(); } if (after) after(); } });
    this.celView = v;
    el.replaceChildren(v.root);
    this.show('cel');
    v.start();
  }
  celActive() { return !!(this.celView && !this.celView.isDone()); }

  onKey(e) {
    if (this.celActive()) { this.celView.onKey(e); return; }
    if (this.codexView) { if (!this.spaceActivate(e)) this.codexView.onKey(e); return; }
    if (this.tree.isOpen) return; // the tree screen handles its own keys
    if (e.key === 'Tab' && !e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey && !this.settingsOpen && this.whisperOn()) { e.preventDefault(); if (this.handlers.hideWhisper) this.handlers.hideWhisper(); return; } // FM1: Tab hides the whisper (only while one is up mid-run)
    if (this.spaceActivate(e)) return;
    if (this.settingsOpen) {
      if (e.key === 'Escape') { this.escAt = performance.now(); this.hideSettings(); }
      return;
    }
    if (this.darkView && this.layers.dark && this.layers.dark.style.display !== 'none') { this.darkView.onKey(e); return; } // EXTRAS v1 dawn choice
    if (this.endView && this.layers.end && this.layers.end.style.display !== 'none') { this.endView.onKey(e); return; }
    const pv = this.pauseView;
    if (pv && e.key === 'Escape' && this.layers.pause && this.layers.pause.style.display !== 'none' && pv.cancelConfirm()) { this.escAt = performance.now(); return; } // Esc backs out of "Leave this run?"
    if (pv && (e.key === 'j' || e.key === 'J') && pv.almanac && !pv.isConfirming() && this.layers.pause && this.layers.pause.style.display !== 'none' && !e.ctrlKey && !e.altKey && !e.metaKey) { e.preventDefault(); pv.almanac.click(); return; } // CX3
    const sc = this.screen;
    if (sc) {
      const vis = (n) => this.layers[n] && this.layers[n].style.display !== 'none';
      if (sc.id === 'hero' && vis('hero')) { sc.hero.onKey(e); return; }
      if (sc.id === 'lanterns' && vis('lanterns')) { sc.lanterns.onKey(e); return; }
      if (sc.id === 'nights' && vis('nights')) { sc.nights.onKey(e); return; }
      if (sc.id === 'title' && vis('start') && !e.ctrlKey && !e.altKey && !e.metaKey) {
        const a = document.activeElement;
        const onBtn = a && a.closest && a.closest('.lg-btn');
        const t = sc.title;
        if (e.key === 'Enter' && !onBtn) { e.preventDefault(); t.begin.click(); } else if ((e.key === 'j' || e.key === 'J') && t.almanac) { e.preventDefault(); t.almanac.click(); } else if (e.key === 't' || e.key === 'T') { e.preventDefault(); t.tree.click(); } else if (e.key === 's' || e.key === 'S') { e.preventDefault(); t.settings.click(); } else if ((e.key === 'n' || e.key === 'N') && t.newGame) { e.preventDefault(); t.newGame.click(); } else if ((e.key === 'c' || e.key === 'C') && t.chars) { e.preventDefault(); t.chars.click(); }
        return;
      }
    }
    const lu = this.layers.levelup;
    if (lu && lu.style.display !== 'none' && this.currentCards && this.offerView) this.offerView.onKey(e);
  }
}
