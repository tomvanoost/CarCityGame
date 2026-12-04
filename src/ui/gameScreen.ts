import { FLAVORS, ICE_CREAM_PRICE } from '../game/play/iceCream';
import { SNACKS } from '../game/play/supermarket';
import { PETS, getPet } from '../game/play/pets';
import { FURNITURE } from '../game/furniture';
import { EXTRA_PRICE, NEON_PRICE, PAINT_PRICE, SPOILER_PRICE } from '../game/play/paintShop';
import { PLATE_PRICE } from '../game/vehicles/carStyle';
import { PAINT_COLORS } from '../game/vehicles/catalog';
import { EXTRA_PAINT, NEON_COLORS, RIM_COLORS, SPOILER_COLORS, STRIPE_COLORS } from '../game/vehicles/carStyle';
import { isTouch } from '../engine/renderer';
import { getClothes } from '../game/avatar/clothes';
import { Game, type GameState } from '../game/play/game';
import { Input } from '../game/play/input';
import { getVehicle, vehicleName } from '../game/vehicles/catalog';
import { getLang, t } from '../i18n';
import { BIRD_EMOJI, BIRD_KINDS } from '../game/play/wildlife';
import { getProfile, onProfileChange, updateProfile } from '../services/session';
import { createTutorial } from './tutorial';
import { ApartmentRoom } from '../game/apartmentRoom';
import { euro } from './money';
import { CHAT_MAX, EMOTES, getCurrentSession, loadChatOn, setCurrentSession } from '../services/multiplayer';
import { h, icons, svgIcon } from './dom';
import type { Screen } from './screens';
import { toast } from './toast';
/** Job offers: the emoji on the "Start job" button. */
const JOB_EMOJI: Record<string, string> = { delivery: '📦', taxi: '🚕', pizza: '🍕', bus: '🚌', post: '📮' };
import { sameState } from '../game/play/sameState';
import { addPhoto, downloadPhoto, loadPhotos } from './photos';
import { BOOK_RETURN_REWARD, quizRound, STORIES } from '../game/play/library';
import { BREAD_DELIVERY_REWARD } from '../game/play/bakery';
import { EGG_DELIVERY_REWARD } from '../game/play/eggStand';
import { CROPS, SELLABLE } from '../game/play/garden';
import { awardSticker } from './stickers';
import { BigMap, Minimap, renderBaseMap, type MapPlaces } from './cityMap';
import { TouchControls } from './touchControls';
import { missionText } from './missions';
import { HORNS } from '../game/horns';
import { APPLE_PIE_APPLES, BAKERY } from '../game/play/bakery';
import { BUBBLE_WAND_PRICE } from '../game/world/bubbles';
import { ANIMAL_EMOJI } from '../game/play/pettingFarm';
import { REPAIR_PRICE } from '../game/vehicles/dents';
import { MAX_BASKETS, PICNIC_PRICE } from '../game/play/picnic';
import { WEATHER } from '../game/world/weather';
import { sounds } from '../game/play/sounds';

const TABLET_KEY = 'carcity.tablet';
const loadTablet = () => {
  try { const v = localStorage.getItem(TABLET_KEY); if (v !== null) return v === '1'; } catch { /* ignore */ }
  return isTouch;
};

/** The game: drive, walk, earn money. Simple HUD, big buttons. */
export const gameScreen: Screen = (root, nav) => {
  const profile = getProfile();
  if (!profile) return nav('login');

  const canvas = h('canvas', { class: 'game-canvas' });
  const bar = h('div', { class: 'load-bar-fill' });
  const loading = h('div', { class: 'loading' },
    h('div', { class: 'loading-car' }, '🚗'),
    h('div', { class: 'loading-text' }, t('loadingCity')),
    h('div', { class: 'load-bar' }, bar),
  );
  const back = h('button', { class: 'icon-btn back-btn', 'aria-label': t('back'), onclick: () => nav('menu') },
    svgIcon('<path d="M3 11l9-7 9 7"/><path d="M5 10v10h14V10"/>', 24));
  const money = h('div', { class: 'hud-money game-money' }, svgIcon(icons.coin, 20), h('span', {}, euro(profile.money)));
  const clockEl = h('div', { class: 'hud-clock' }, '🕐 --:--');

  // 🏁 Max speed: tap to set how fast your car may go (up to its real top speed).
  const speedBtn = h('button', { class: 'speed-limit-btn', 'aria-label': t('maxSpeed'), title: t('maxSpeed') }, '🏁 ', h('b', {}, 'MAX'));
  const speedValue = h('b', { class: 'speed-pop-value' }, '');
  const slider = h('input', { type: 'range', min: '10', step: '5', class: 'speed-slider', 'aria-label': t('maxSpeed') }) as HTMLInputElement;
  const minus = h('button', { class: 'btn speed-step' }, '−');
  const plus = h('button', { class: 'btn speed-step' }, '+');
  const noLimit = h('button', { class: 'btn btn-primary speed-nolimit' }, `🚀 ${t('noLimit')}`);
  const speedPop = h('div', { class: 'card speed-pop', hidden: true },
    h('div', { class: 'place-head' }, h('h2', {}, `🏁 ${t('maxSpeed')}`),
      h('button', { class: 'icon-btn close-btn', 'aria-label': t('back'), onclick: () => { speedPop.hidden = true; } }, '✕')),
    speedValue,
    h('div', { class: 'speed-row' }, minus, slider, plus),
    noLimit,
  );
  /** Shows the limit; a value at (or over) the car's top speed means "no limit". */
  const setLimit = (kmh: number | null) => {
    const top = state.topSpeed || 250;
    const v = kmh && kmh < top ? Math.max(10, Math.round(kmh / 5) * 5) : null;
    game.setMaxSpeed(v);
    showLimit(v);
  };
  const showLimit = (v: number | null) => {
    const top = state.topSpeed || 250;
    slider.max = String(top);
    slider.value = String(v ?? top);
    speedValue.textContent = v ? `${v} km/h` : `${t('noLimit')} (${top} km/h)`;
    speedBtn.lastElementChild!.textContent = v ? String(v) : 'MAX';
  };
  slider.addEventListener('input', () => setLimit(Number(slider.value)));
  minus.addEventListener('click', () => setLimit((state.maxSpeed ?? state.topSpeed) - 10));
  plus.addEventListener('click', () => setLimit((state.maxSpeed ?? state.topSpeed) + 10));
  noLimit.addEventListener('click', () => setLimit(null));
  speedBtn.addEventListener('click', () => { showLimit(state.maxSpeed); speedPop.hidden = !speedPop.hidden; });

  const input = new Input();
  const touch = new TouchControls(input);
  let tablet = loadTablet();
  const tabletBtn = h('button', { class: 'icon-btn tablet-btn', title: t('tabletMode'), 'aria-label': t('tabletMode') },
    svgIcon('<rect x="4" y="2" width="16" height="20" rx="2.5"/><circle cx="12" cy="18" r="1"/>', 22));

  const speakerOn = '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/><path d="M19 6a8.5 8.5 0 0 1 0 12"/>';
  const speakerOff = '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M17 9l5 6M22 9l-5 6"/>';
  const soundBtn = h('button', { class: 'icon-btn sound-btn', title: t('soundOnOff'), 'aria-label': t('soundOnOff') });
  // 🎥 Dashboard view on/off (also F2, or View / Create / Capture on a controller).
  // The rear-view mirror's frame (the game draws the view behind the car inside it, dashboard view only).
  const mirrorFrame = h('div', { class: 'mirror-frame', hidden: true });
  const mirrorFrameR = h('div', { class: 'mirror-frame right', hidden: true });
  // Binoculars: two round lenses over the zoomed view, with the bird's name.
  const binocName = h('div', { class: 'binoc-name', hidden: true });
  const binocView = h('div', { class: 'binoc-view', hidden: true });
  const viewBtn = h('button', { class: 'icon-btn view-btn', title: `${t('dashView')} (F2)`, 'aria-label': t('dashView') }, '🎥');
  viewBtn.addEventListener('click', () => input.queueView());
  // 📷 Photo mode: all buttons hide, drag to turn the camera around the car, then take the picture.
  const photoBtn = h('button', { class: 'icon-btn photo-btn', title: t('photoMode'), 'aria-label': t('photoMode') }, '📷');
  const flash = h('div', { class: 'photo-flash', hidden: true });
  const albumCount = h('span', { class: 'album-count' });
  // The beach frame (when your sandcastle is finished and you're near it): on by default, a toggle in the bar.
  let frameOn = true;
  const framePreview = h('div', { class: 'photo-frame-preview', hidden: true }, h('span', {}, '☀️'), h('span', {}, '🐚'), h('span', {}, '🐚'), h('span', {}, '🏰'));
  const frameBtn = h('button', { class: 'btn photo-frame-btn', hidden: true });
  const renderFrame = () => {
    const ready = game.beachFrameReady;
    frameBtn.hidden = !ready;
    frameBtn.textContent = `🐚 ${t(frameOn ? 'frameOn' : 'frameOff')}`;
    framePreview.hidden = !(ready && frameOn && game.photoMode);
  };
  frameBtn.addEventListener('click', () => { frameOn = !frameOn; renderFrame(); });
  const snap = () => {
    const shot = game.takePhoto(game.beachFrameReady && frameOn ? t('frameLabel') : undefined);
    addPhoto(shot.thumb);
    downloadPhoto(shot.full);
    sounds.coin();
    flash.hidden = false;
    flash.classList.remove('go'); void flash.offsetWidth; flash.classList.add('go');
    setTimeout(() => { flash.hidden = true; }, 450);
    renderAlbumCount();
    toast(t('photoSaved'));
  };
  const renderAlbumCount = () => { albumCount.textContent = String(loadPhotos().length); };
  const closePhoto = () => { game.setPhotoMode(false); root.classList.remove('photo-mode'); document.body.classList.remove('photo-on'); renderFrame(); render(); };
  const photoBar = h('div', { class: 'photo-bar' },
    h('div', { class: 'photo-hint' }, t('photoHint')),
    h('div', { class: 'photo-row' },
      h('button', { class: 'icon-btn photo-zoom', 'aria-label': t('photoCloser'), title: t('photoCloser'), onclick: () => game.photoZoom(-1) }, '➕'),
      h('button', { class: 'btn btn-primary photo-snap', onclick: snap }, `📸 ${t('takePhoto')}`),
      h('button', { class: 'icon-btn photo-zoom', 'aria-label': t('photoFurther'), title: t('photoFurther'), onclick: () => game.photoZoom(1) }, '➖'),
      frameBtn,
      h('button', { class: 'btn photo-album-btn', onclick: () => openAlbum() }, '🖼️ ', albumCount),
      h('button', { class: 'icon-btn close-btn photo-close', 'aria-label': t('back'), onclick: closePhoto }, '✕'),
    ),
  );
  photoBtn.addEventListener('click', () => {
    touch.reset();
    game.setPhotoMode(true);
    root.classList.add('photo-mode');
    document.body.classList.add('photo-on');
    renderAlbumCount();
    renderFrame();
    render();
  });
  function openAlbum() {
    const photos = loadPhotos();
    const close = () => { panel.hidden = true; render(); };
    fillPanel(h('div', { class: 'card place-card' },
      h('div', { class: 'place-head' },
        h('h2', {}, `🖼️ ${t('photoAlbum')}`),
        h('button', { class: 'icon-btn close-btn', 'aria-label': t('back'), onclick: close }, '✕'),
      ),
      photos.length
        ? h('div', { class: 'album-grid' }, ...photos.map((p) => {
          const b = h('button', { class: 'album-photo', title: t('photoDownload'), 'aria-label': t('photoDownload') }, h('img', { src: p.src, alt: '' }));
          b.addEventListener('click', () => downloadPhoto(p.src, p.at));
          return b;
        }))
        : h('p', { class: 'album-empty' }, t('albumEmpty')),
      h('button', { class: 'btn btn-primary btn-big', onclick: close }, t('continuePlaying')),
    ));
    panel.hidden = false;
    render();
  }
  const renderSound = () => {
    soundBtn.replaceChildren(svgIcon(sounds.isMuted ? speakerOff : speakerOn, 22));
    soundBtn.classList.toggle('muted', sounds.isMuted);
  };
  renderSound();
  soundBtn.addEventListener('click', () => { sounds.unlock(); sounds.setMuted(!sounds.isMuted); renderSound(); });
  // 🌙 / ☀️: soft evening light with street lamps and headlights, or daylight.
  const eveningBtn = h('button', { class: 'icon-btn evening-btn', title: t('eveningOnOff'), 'aria-label': t('eveningOnOff') });
  const renderEvening = () => { eveningBtn.textContent = game.evening ? '☀️' : '🌙'; eveningBtn.classList.toggle('active', game.evening); };
  eveningBtn.addEventListener('click', () => { game.setEvening(!game.evening); renderEvening(); });
  // Browsers only allow sound after a tap or key press.
  window.addEventListener('pointerdown', sounds.unlock);
  window.addEventListener('keydown', sounds.unlock);

  // Horn: a friendly toot; people nearby wave back.
  const hornBtn = h('button', { class: 'horn-btn', title: t('honk'), 'aria-label': t('honk') });
  hornBtn.textContent = '📯';
  // Hold to honk: the horn sounds while the button is held down.
  hornBtn.addEventListener('pointerdown', (e) => {
    e.preventDefault(); e.stopPropagation(); sounds.unlock();
    hornBtn.setPointerCapture?.(e.pointerId);
    input.queueHorn(); input.touch.horn = true;
  });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) hornBtn.addEventListener(ev, () => { input.touch.horn = false; });
  // Police car: 🚨 switches the siren and flashing lights on/off (also R or controller RB).
  const sirenBtn = h('button', { class: 'siren-btn', title: t('siren'), 'aria-label': t('siren') }, '🚨');
  sirenBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); sounds.unlock(); input.queueSiren(); });
  const fuelFill = h('i', {});
  const fuel = h('div', { class: 'fuel' }, h('span', {}, '⛽'), h('div', { class: 'fuel-bar' }, fuelFill));
  const speed = h('div', { class: 'speed' }, h('b', {}, '0'), h('small', {}, 'km/h'));
  // Turn signals: the green arrows next to the speed (tap them, or 1 / 2, or the d-pad).
  const blinkBtn = (side: 'left' | 'right') => {
    const b = h('button', { class: `blinker-btn ${side}`, 'aria-label': t(side === 'left' ? 'blinkLeft' : 'blinkRight'), title: t(side === 'left' ? 'blinkLeft' : 'blinkRight') }, side === 'left' ? '◀' : '▶');
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); sounds.unlock(); input.queueBlink(side); });
    return b;
  };
  const blinkL = blinkBtn('left'), blinkR = blinkBtn('right');
  // Hazard lights (both turn signals): ⚠️ next to the fuel bar (or 3, or the Capture / Share button).
  const hazardBtn = h('button', { class: 'hazard-btn', 'aria-label': t('hazardLights'), title: `${t('hazardLights')} (3)` }, '⚠️');
  hazardBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); sounds.unlock(); input.queueBlink('both'); });
  // 📻 Car radio: each tap goes to the next station (off → 3 stations → off; also 4, or R / RB in cars without a siren).
  const radioBtn = h('button', { class: 'hazard-btn radio-btn', 'aria-label': t('radio'), title: `${t('radio')} (4)` }, '📻');
  radioBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); sounds.unlock(); input.queueRadio(); });
  let radioShown: string | null = null;
  const dash = h('div', { class: 'dash' }, h('div', { class: 'dash-row' }, blinkL, speed, blinkR), h('div', { class: 'dash-row fuel-row' }, radioBtn, fuel, hazardBtn));
  const action = h('button', { class: 'action-btn' });
  const actionLabel = h('span', {});
  const actionKey = h('kbd', {}, 'E');
  action.append(svgIcon('<path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4"/><path d="M9 17l5-5-5-5"/><path d="M14 12H3"/>', 26), actionLabel, actionKey);
  const ctxBtn = h('button', { class: 'context-btn' });
  // Second context button (petting farm: brush the animal; also B or controller X).
  const ctxAlt = h('button', { class: 'context-btn ctx-alt', hidden: true });
  ctxAlt.addEventListener('click', () => game.pressBrush());
  const countEl = h('div', { class: 'race-count', hidden: true }, '3');
  /** 0:52.3 */
  const raceTime = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;
  const hint = h('div', { class: 'keys-hint' }, t('keysHint'));
  const yieldBubble = h('div', { class: 'yield-bubble' }, '✋ ', t('yieldPeople'));
  const jobCard = h('div', { class: 'job-card' });
  const popups = h('div', { class: 'popups' });
  const panel = h('div', { class: 'place-panel', hidden: true });
  const mapWrap = h('div', { class: 'minimap-wrap' });
  // ➕ / ➖ zoom buttons on top of the big map (also mouse wheel and pinch on the map itself).
  const zoomBtn = (label: string, f: number, aria: string) => h('button', { class: 'icon-btn map-zoom-btn', 'aria-label': aria, title: aria, onclick: () => bigMap?.zoomBy(f) }, label);
  const bigHolder = h('div', { class: 'bigmap-holder' },
    h('div', { class: 'map-zoom' }, zoomBtn('➕', 1.6, t('zoomIn')), zoomBtn('➖', 1 / 1.6, t('zoomOut'))));
  const closeMap = () => { mapOverlay.hidden = true; game.resume(); render(); };
  const navBtn = (label: string, onClick: () => void) => h('button', { class: 'btn nav-btn', onclick: onClick }, label);
  let places: MapPlaces | null = null;
  const goTo = (key: keyof MapPlaces) => { if (places) { game.setDestination(places[key]); toast(t('destSet')); closeMap(); } };
  const mapOverlay = h('div', { class: 'bigmap', hidden: true },
    h('div', { class: 'card bigmap-card' },
      h('div', { class: 'place-head' }, h('h2', {}, `🗺️ ${t('map')}`), h('button', { class: 'icon-btn close-btn', 'aria-label': t('back'), onclick: () => closeMap() }, '✕')),
      h('div', { class: 'try-hint' }, t('mapHint')),
      bigHolder,
      h('div', { class: 'nav-btns' },
        navBtn(`🏠 ${t('goHome')}`, () => goTo('home')),
        navBtn(`🏢 ${t('goApartment')}`, () => goTo('apartment')),
        navBtn(`⛽ ${t('goGas')}`, () => goTo('gas')),
        navBtn(`✕ ${t('stopNav')}`, () => { game.setDestination(null); closeMap(); }),
      ),
    ),
  );

  root.append(canvas, binocView, binocName, touch.drive, touch.walk, dash, yieldBubble, jobCard, countEl, ctxBtn, ctxAlt, action, hornBtn, sirenBtn, hint, popups, back, speedBtn, money, clockEl, speedPop, tabletBtn, soundBtn, eveningBtn, viewBtn, photoBtn, photoBar, framePreview, flash, mirrorFrame, mirrorFrameR, mapWrap, panel, mapOverlay, loading);

  let tutorialOpen = false;
  let state: GameState = { mode: 'driving', canEnter: false, kmh: 0, yielding: false, fuel: 1, refueling: false, washing: false, context: null, race: null, clock: '', job: null, dest: null, topSpeed: 0, maxSpeed: null, blinker: null, cockpit: false, firstPerson: false, hornEmoji: '📯', mp: null, police: false, siren: false, binoc: null, radio: null, kite: null };
  /**
   * The parts of the HUD that change all the time while driving (speed, fuel, clock). When only
   * these changed, just they are updated instead of the whole HUD (render), and only if their text
   * really differs, so the browser has less to restyle.
   */
  const GAUGES = new Set<keyof GameState>(['kmh', 'fuel', 'clock']);
  const shown = { kmh: '', fuel: '', clock: '', low: false, slow: true };
  const renderGauges = () => {
    const kmh = String(state.kmh);
    if (kmh !== shown.kmh) speed.firstElementChild!.textContent = shown.kmh = kmh;
    const width = `${Math.max(3, Math.round(state.fuel * 100))}%`;
    if (width !== shown.fuel) fuelFill.style.width = shown.fuel = width;
    if ((state.fuel < 0.2) !== shown.low) fuel.classList.toggle('low', shown.low = state.fuel < 0.2);
    const slow = !(state.mode === 'driving' && state.kmh > 8);
    if (slow !== shown.slow) action.classList.toggle('disabled', !(shown.slow = slow));
    if (state.clock && state.clock !== shown.clock) {
      const hr = Number(state.clock.slice(0, 2));
      clockEl.textContent = `${hr >= 6 && hr < 18 ? '☀️' : '🌙'} ${state.clock}`;
      shown.clock = state.clock;
    }
  };
  const render = () => {
    const driving = state.mode === 'driving';
    if (!speedPop.hidden) showLimit(state.maxSpeed); else speedBtn.lastElementChild!.textContent = state.maxSpeed && state.maxSpeed < state.topSpeed ? String(state.maxSpeed) : 'MAX';
    root.classList.toggle('tablet', tablet);
    const overlay = !panel.hidden || !mapOverlay.hidden || tutorialOpen;
    root.classList.toggle('panel-open', overlay);
    touch.drive.hidden = !(tablet && driving) || overlay;
    touch.walk.hidden = !(tablet && !driving) || overlay;
    dash.hidden = !driving;
    hornBtn.hidden = !driving || overlay;
    sirenBtn.hidden = !(driving && state.police) || overlay;
    viewBtn.hidden = overlay;
    if (hornBtn.textContent !== state.hornEmoji) hornBtn.textContent = state.hornEmoji; // 🔔 on bikes
    if (overlay && document.pointerLockElement) document.exitPointerLock(); // a panel / map is open: the mouse is needed
    viewBtn.classList.toggle('active', state.firstPerson);
    photoBtn.hidden = state.context?.kind === 'rideStop' || overlay;
    mirrorFrame.hidden = mirrorFrameR.hidden = !state.cockpit;
    binocView.hidden = binocName.hidden = !state.binoc;
    if (state.binoc) {
      const b = state.binoc;
      binocName.replaceChildren(...(b.owl ? [h('b', {}, `🦉 ${t('bird_owl')}`)] : [
        h('b', {}, `${BIRD_EMOJI[b.kind]} ${t(`bird_${b.kind}` as TKey)}`),
        h('small', {}, `${b.fresh ? `✨ ${t('binocNew')} · ` : ''}${b.seen}/${BIRD_KINDS.length}`),
      ]));
    }
    if (state.mp) mpPill.textContent = `🌐 ${state.mp.room} · 👥 ${state.mp.others + 1}`;
    blinkL.classList.toggle('on', state.blinker === 'left' || state.blinker === 'both');
    blinkR.classList.toggle('on', state.blinker === 'right' || state.blinker === 'both');
    hazardBtn.classList.toggle('on', state.blinker === 'both');
    radioBtn.classList.toggle('on', !!state.radio);
    if (state.radio !== radioShown) {
      if (driving) toast(state.radio ? `📻 ${t(`station_${state.radio}` as TKey)}` : `📻 ${t('radioOff')}`);
      radioShown = state.radio;
    }
    sirenBtn.classList.toggle('on', state.siren);
    renderGauges();
    action.hidden = !(driving || state.canEnter);
    action.classList.toggle('enter', !driving);
    actionLabel.textContent = driving ? t('getOut') : t('getIn');
    actionKey.hidden = tablet;
    tabletBtn.classList.toggle('active', tablet);
    yieldBubble.classList.toggle('show', state.yielding);
    // Game clock (top left).
    // Context button: refuel / go inside / buy apartment.
    const c = state.context;
    ctxBtn.hidden = !c;
    ctxAlt.hidden = !(c?.kind === 'feed' || (c?.kind === 'wash' && state.washing) || (c?.kind === 'ride' && c.books) || (c?.kind === 'bakery' && c.bread) || (c?.kind === 'treasureMap' && !!c.postcard) || (c?.kind === 'buyFlowers' && !!c.box) || (c?.kind === 'throwPlane' && !!c.bubbles));
    if (c?.kind === 'ride' && c.books) ctxAlt.textContent = `📚 ${t('takeBooks')}`;
    if (c?.kind === 'bakery' && c.bread) ctxAlt.textContent = `🥖 ${t('takeBread')}`;
    if (c?.kind === 'throwPlane' && c.bubbles) ctxAlt.textContent = `🫧 ${t('blowBubbles')}`;
    if (c?.kind === 'buyFlowers' && c.box) ctxAlt.textContent = `🌷 ${t('buyWindowBox')} ${euro(c.box)}`;
    if (c?.kind === 'treasureMap' && c.postcard) ctxAlt.textContent = `✉️ ${t('buyPostcard')} ${euro(c.postcard)}`;
    if (c?.kind === 'feed') ctxAlt.textContent = `🪮 ${t('brushAnimal')} ${ANIMAL_EMOJI[c.animal]} ${euro(c.brush)}`;
    if (c?.kind === 'wash' && state.washing) ctxAlt.textContent = `🫧 ${t('moreBubbles')}`;
    if (c) {
      ctxBtn.textContent = c.kind === 'refuel' ? (state.refueling ? `⛽ ${t('refueling')}` : `⛽ ${t('refuel')}`)
        : c.kind === 'wash' ? (state.washing ? `🫧 ${t('washing')}` : `🫧 ${t('wash')} ${euro(c.price)}`)
        : c.kind === 'takeCar' ? `🔑 ${t('takeCar')}: ${vehicleName(getVehicle(c.id))}`
        : c.kind === 'iceCream' ? `🍦 ${t('buyIceCream')} ${euro(c.price)}`
        : c.kind === 'supermarket' ? `🛒 ${t('goShopping')}`
        : c.kind === 'petShop' ? `🐾 ${t('visitPetShop')}`
        : c.kind === 'bakery' ? `🥐 ${t('visitBakery')}`
        : c.kind === 'library' ? `📚 ${t('visitLibrary')}`
        : c.kind === 'garden' ? `🌱 ${t('gardenSow')}`
        : c.kind === 'gardenWait' ? (c.water ? `💧 ${t('gardenWater')} ${CROPS.find((x) => x.id === c.crop)!.emoji}` : `${CROPS.find((x) => x.id === c.crop)!.emoji} ${t('gardenGrowingBtn')} ${Math.floor(c.secs / 60)}:${String(c.secs % 60).padStart(2, '0')}`)
        : c.kind === 'harvest' ? `🧺 ${t('gardenHarvest')} ${CROPS.find((x) => x.id === c.crop)!.emoji}`
        : c.kind === 'treasureMap' ? `📮 ${t('treasureMapBtn')}`
        : c.kind === 'openTreasure' ? `💎 ${t('openTreasure')}`
        : c.kind === 'buyFloat' ? `🦆 ${t('buyFloat')} ${euro(c.price)}`
        : c.kind === 'iceTruck' ? `🍦 ${t('iceTruck')}`
        : c.kind === 'iceCart' ? `🍦 ${t('iceCart')}`
        : c.kind === 'buyKite' ? `🪁 ${t('buyKite')} ${euro(c.price)}`
        : c.kind === 'fireworks' ? `🎆 ${t('fireworks')} ${euro(c.price)}`
        : c.kind === 'feed' ? `🥕 ${t('feedAnimal')} ${ANIMAL_EMOJI[c.animal]} ${euro(c.price)}`
        : c.kind === 'paintShop' ? `🎨 ${t('paintShop')}`
        : c.kind === 'ride' && c.ride === 'picnic' ? `🧺 ${t('ridePicnic')} (${game.picnicBaskets})`
        : c.kind === 'ride' && c.ride === 'sled' ? `🛷 ${t('rideSled')}`
        : c.kind === 'ride' && c.ride === 'read' ? `📖 ${t('readStory')}`
        : c.kind === 'pickApples' ? (c.done ? `🍎 ${t('applesDone')}` : `🍎 ${t('pickApples')}`)
        : c.kind === 'takeEggs' ? `🥚 ${t('takeEggs')}`
        : c.kind === 'deliverEggs' ? `🥚 ${t('deliverEggs')} +${euro(EGG_DELIVERY_REWARD)}`
        : c.kind === 'feedDucks' ? `🦆 ${t('feedDucks')}`
        : c.kind === 'hopscotch' ? `🦘 ${t('hopscotch')}`
        : c.kind === 'chalk' ? `🖍️ ${t('chalkDraw')}`
        : c.kind === 'lie' ? (c.down ? `🧍 ${t('lieUp')}` : `🏖️ ${t('lieOn')}`)
        : c.kind === 'bottle' ? `🍾 ${t('bottleOpen')}`
        : c.kind === 'sandcastle' ? `🏰 ${t(c.step >= 3 ? 'castleReady' : c.step ? 'castleMore' : 'castleBuild')}`
        : c.kind === 'postCard' ? `✉️ ${t('postCard')}`
        : c.kind === 'deliverBread' ? `🥖 ${t('deliverBread')} +${euro(BREAD_DELIVERY_REWARD)}`
        : c.kind === 'returnBooks' ? `📚 ${t('returnBooks')} +${euro(BOOK_RETURN_REWARD)}`
        : c.kind === 'picnicNeed' ? `🧺 ${t('picnicNeedBtn')}`
        : c.kind === 'throwPlane' ? `✈️ ${t('throwPlane')}`
        : c.kind === 'bubbles' ? `🫧 ${t('blowBubbles')}`
        : c.kind === 'ride' ? `${c.ride === 'wheel' ? '🎡' : c.ride === 'balloon' ? '🎈' : c.ride === 'sandboard' ? '🏂' : c.ride === 'boat' ? '⛴️' : c.ride === 'skate' ? '🛹' : '🎠'} ${t(c.ride === 'wheel' ? 'rideWheel' : c.ride === 'balloon' ? 'rideBalloon' : c.ride === 'sandboard' ? 'rideSandboard' : c.ride === 'boat' ? 'rideBoat' : c.ride === 'skate' ? 'rideSkate' : 'rideCarousel')}${c.price ? ` ${euro(c.price)}` : ''}`
        : c.kind === 'rideStop' ? `🚶 ${t('rideStop')}`
        : c.kind === 'binoculars' ? `🔭 ${t(c.looking ? 'binocNext' : 'binocLook')}`
        : c.kind === 'treehouse' ? (c.up ? `🪜 ${t('treehouseDown')}` : `🌳 ${t('treehouseClimb')}`)
        : c.kind === 'hotChoc' ? `☕ ${t('hotChoc')} ${euro(c.price)}`
        : c.kind === 'lemonade' ? (c.open ? `🍋 ${t('lemonade')} ${euro(c.price)}` : `🍋 ${t('lemonadeShut')}`)
        : c.kind === 'buyFlowers' ? `💐 ${t('buyFlowers')} ${euro(c.price)}`
        : c.kind === 'giveFlowers' ? `💐 ${t('giveFlowers')}`
        : c.kind === 'buyFeeder' ? `🐦 ${t('buyFeeder')} ${euro(c.price)}`
        : c.kind === 'snowman' ? `☃️ ${t(c.stage === 0 ? 'snowmanBase' : c.stage === 1 ? 'snowmanMiddle' : 'snowmanHead')}`
        : c.kind === 'fish' ? `🎣 ${t('fishStart')}`
        : c.kind === 'fishReel' ? (c.bite ? `❗ ${t('fishReel')}` : `🎣 ${t('fishWaiting')}`)
        : c.kind === 'startJob' ? `${JOB_EMOJI[c.job]} ${t('startJob')}: ${t(`jobName_${c.job}` as TKey)}`
        : c.kind === 'raceStart' ? `🏁 ${t('raceStart')}`
        : c.kind === 'raceStop' ? `✋ ${t('raceStop')}`
        : c.kind === 'buyApartment' ? `🏢 ${t('buyApartment')} ${euro(c.price)}` : `🏠 ${t('goInside')}`;
      ctxBtn.classList.toggle('busy', state.refueling || state.washing || (c.kind === 'fishReel' && !c.bite));
      ctxBtn.classList.toggle('alert', c.kind === 'fishReel' && c.bite);
    }
    // Job card: what to do and how far.
    jobCard.hidden = !state.job && !state.dest && !state.kite;
    if (!state.job && state.dest) {
      const cancel = h('button', { class: 'job-cancel', 'aria-label': t('stopNav') }, '✕');
      cancel.addEventListener('click', () => game.setDestination(null));
      jobCard.replaceChildren(h('span', { class: 'job-icon' }, '📍'), h('span', { class: 'job-text' }, t('toDest')), h('b', {}, `${state.dest.meters} m`), cancel);
    }
    // Desert race: lap time and gates, plus the big 3-2-1.
    countEl.hidden = !state.race || state.race.countdown <= 0;
    if (state.race) {
      const r = state.race;
      if (r.countdown > 0) countEl.textContent = String(r.countdown);
      jobCard.hidden = false;
      jobCard.replaceChildren(h('span', { class: 'job-icon' }, '🏁'), h('b', {}, raceTime(r.time)), h('span', { class: 'job-text' }, `🚩 ${r.gate}/${r.total}`));
    } else if (state.job) {
      const j = state.job;
      jobCard.replaceChildren(
        h('span', { class: 'job-icon' }, j.kind === 'delivery' ? '📦' : j.kind === 'pizza' ? '🍕' : j.kind === 'bus' ? '🚌' : j.kind === 'post' ? '📮' : '🚕'),
        h('span', { class: 'job-text' }, j.kind === 'bus' ? `${t('busTo')} ${j.stop}/${j.stops}` : j.kind === 'post' ? `${t('postTo')} ${j.stop}/${j.stops}` : `${t(j.kind === 'taxi' ? 'driveTo' : j.kind === 'pizza' ? 'pizzaTo' : 'deliverTo')} ${t(j.place)}`),
        h('b', {}, `${j.meters} m`),
        h('span', { class: 'job-reward' }, euro(j.reward)),
      );
      if (j.timeLeft !== undefined) {
        jobCard.append(h('span', { class: `job-timer ${j.timeLeft > 0 ? '' : 'cold'}`, title: j.timeLeft > 0 ? t('pizzaWarm') : t('pizzaCold') }, j.timeLeft > 0 ? `🔥 ${j.timeLeft} s` : '❄️'));
      }
    } else if (state.kite && !state.dest) {
      // Daily kite contest: seconds up in one go, of 30.
      const k = state.kite;
      jobCard.replaceChildren(h('span', { class: 'job-icon' }, '🪁'), h('span', { class: 'job-text' }, t('kiteContest')),
        h('b', {}, `${k.t} / ${k.goal} s`), h('span', { class: 'job-reward' }, euro(k.prize)));
    }
  };

  const popup = (amount: number, label: string) => {
    const el = h('div', { class: `popup ${amount < 0 ? 'neg' : ''}` }, h('b', {}, `${amount > 0 ? '+' : '−'}${euro(Math.abs(amount))}`), h('span', {}, label));
    popups.append(el);
    setTimeout(() => el.remove(), 2600);
  };

  const game = new Game(canvas, input, profile, {
    onProgress: (p) => { bar.style.width = `${Math.round(p * 100)}%`; },
    onReady: () => {
      performance.mark('carcity-ready'); // (for measuring the start-up time)
      loading.classList.add('done');
      if (!tablet) setTimeout(() => hint.classList.add('hide'), 7000);
      else hint.classList.add('hide');
      // Very first play: a few friendly tips, shown only once.
      if (!getProfile()?.tutorialDone) {
        tutorialOpen = true;
        game.pause();
        touch.reset();
        root.append(createTutorial(tablet, () => {
          tutorialOpen = false;
          game.resume();
          void updateProfile({ tutorialDone: true });
          render();
        }));
        render();
      }
    },
    onState: (s) => {
      if (s.mode !== state.mode) touch.reset();
      const prev = state;
      state = s;
      // Only the speed / fuel / clock changed (most frames while driving): update just those.
      let gaugesOnly = true;
      for (const k in s) {
        const key = k as keyof GameState;
        if (!GAUGES.has(key) && !sameState(prev[key], s[key])) { gaugesOnly = false; break; }
      }
      if (gaugesOnly) renderGauges(); else render();
    },
    onMoney: (amount, reason) => popup(amount, t(reason === 'job' ? 'jobDone' : reason === 'daily' ? 'dailyBonus' : reason === 'apartment' ? 'apartmentBought' : reason === 'wash' ? 'carWash' : reason === 'iceCream' ? 'iceCreamShop' : reason === 'supermarket' ? 'supermarket' : reason === 'petShop' ? 'petShop' : reason === 'paintShop' ? 'paintShop' : reason === 'furniture' ? 'furnitureShop' : reason === 'funFair' ? 'funFair' : reason === 'mission' ? 'missionDone' : reason === 'coin' ? 'coinFound' : reason === 'race' ? 'raceFinish' : reason === 'fish' ? 'fishShort' : reason === 'bakery' ? 'bakery' : reason === 'farm' ? 'pettingFarm' : reason === 'balloon' ? 'rideBalloon' : reason === 'fireworks' ? 'fireworks' : reason === 'beach' ? 'buyFloat' : reason === 'treasure' ? 'treasureFound' : reason === 'sandboard' ? 'rideSandboard' : reason === 'quiz' ? 'quizRight' : reason === 'boat' ? 'rideBoat' : reason === 'garden' ? 'gardenTitle' : reason === 'kite' ? 'kiteContest' : 'refuel')),
    onJobStart: (job) => toast(job.kind === 'delivery' ? t('pickedPackage') : job.kind === 'pizza' ? t('pickedPizza') : job.kind === 'bus' ? t('busStart') : job.kind === 'post' ? t('postStart') : t('pickedPassenger')),
    onFed: (a) => toast(`${ANIMAL_EMOJI[a]} ${t(`fed_${a}` as TKey)}`),
    onBusStop: (n, total) => toast(`🚌 ${t('busHopOn')} ${n}/${total}`),
    onPostStop: (n, total) => toast(`📬 ${t('postDelivered')} ${n}/${total}`),
    onPlane: (m, best, record) => toast(`✈️ ${t('planeFlew').replace('{m}', String(m))}${record ? ` 🎉 ${t('planeRecord')}` : ` · ${t('planeBest').replace('{m}', String(best))}`}`),
    onFish: (f, isNew) => toast(`${f.emoji} ${t('fishCaught').replace('{fish}', t(`fish_${f.id}` as TKey))}${isNew ? ` ${t('fishNew')}` : ''}`),
    onRaceDone: (r) => toast(`${r.medal === 'gold' ? '🥇' : r.medal === 'silver' ? '🥈' : '🥉'} ${t(r.medal === 'gold' ? 'medalGold' : r.medal === 'silver' ? 'medalSilver' : 'medalBronze')} ${raceTime(r.time)}${r.record ? ` — ${t('raceRecord')}` : ` (${t('raceBest')} ${raceTime(r.best)})`}`),
    onCoin: (n, total) => toast(`🪙 ${t('coinFound')} ${n}/${total}`),
    onPuddleJump: (n) => toast(n === 5 ? `💦 ${t('puddleFive')}` : `💦 ${t('puddleJump')} ${n}`),
    onVolley: (n) => toast(n >= 5 && n % 5 === 0 ? `🏐 ${t('volleyFive').replace('{n}', String(n))}` : `🏐 ${t('volleyOver')} ${n}`),
    onBottle: (n) => toast(`🍾 ${t(`bottleNote${n}` as TKey)}`, 7000),
    onShell: (n, total, border) => toast(border ? `🐚 ${t('shellBorder')}` : `🐚 ${t('shellFound')} ${n}/${total}`),
    onMission: (m) => toast(`${m.emoji} ${t('missionDone')} ${missionText(m)}`),
    onJobDone: (job) => { if (job.kind === 'pizza') toast(job.hot ? t('pizzaHot') : t('pizzaThanks')); if (job.kind === 'bus') toast(`🚌 ${t('busDone')}`); if (job.kind === 'post') toast(`📮 ${t('postDone')}`); },
    onPlace: (place) => (place === 'iceCream' ? openIceCream() : place === 'supermarket' ? openSupermarket() : place === 'petShop' ? openPetShop() : place === 'paintShop' ? openPaintShop() : place === 'bakery' ? openBakery() : place === 'library' ? openLibrary() : place === 'reading' ? openStory() : place === 'garden' ? openGarden() : openPanel(place)),
    onMessage: (key, n) => toast(n ? `${t(key)} ${euro(n)}` : t(key)),
    onPhotoKey: () => { if (panel.hidden) snap(); },
    onPlayer: (kind, name) => toast(t(kind === 'joined' ? 'mpJoined' : kind === 'left' ? 'mpLeft' : 'mpFound').replace('{name}', name)),
  });

  let chatCleanup = () => {};
  // Multiplayer: join the server picked on the multiplayer screen.
  const mpSession = getCurrentSession();
  setCurrentSession(null);
  if (mpSession) game.setMultiplayer(mpSession);
  const mpPill = h('div', { class: 'mp-pill', hidden: !mpSession }, '');
  root.append(mpPill);

  // 💬 Chat + emotes (multiplayer only). Every line is filtered (rude words, links, phone numbers);
  // tap a name to mute that player; chat can be switched off in ⚙️ Settings (then only emotes).
  if (mpSession) {
    const chatOn = loadChatOn();
    const muted = new Set<string>();
    let unread = 0;
    const badge = h('span', { class: 'chat-badge', hidden: true }, '');
    const chatBtn = h('button', { class: 'chat-btn', 'aria-label': t('chat'), title: `${t('chat')} (T)` }, '💬', badge);
    const log = h('div', { class: 'chat-log' });
    const input = h('input', { class: 'chat-input', maxlength: String(CHAT_MAX), placeholder: t('chatPlaceholder'), 'aria-label': t('chat') }) as HTMLInputElement;
    const sendBtn = h('button', { class: 'btn btn-primary chat-send' }, t('chatSend'));
    const emotes = h('div', { class: 'chat-emotes' }, ...EMOTES.map((em) => {
      const b = h('button', { class: 'chat-emote' }, em);
      b.addEventListener('click', () => { if (!mpSession.sendEmote(em)) toast(t('chatTooFast')); });
      return b;
    }));
    const panel = h('div', { class: 'card chat-panel', hidden: true },
      h('div', { class: 'place-head' }, h('h2', {}, `💬 ${t('chat')}`),
        h('button', { class: 'icon-btn close-btn', 'aria-label': t('back'), onclick: () => { panel.hidden = true; input.blur(); } }, '✕')),
      log, emotes,
      chatOn ? h('div', { class: 'chat-row' }, input, sendBtn) : h('div', { class: 'try-hint' }, t('chatOffHint')),
      h('div', { class: 'try-hint' }, t('chatMuteHint')),
    );
    const send = () => {
      const text = input.value.trim();
      if (!text) return;
      if (mpSession.sendChat(text)) input.value = '';
      else toast(t('chatTooFast'));
    };
    sendBtn.addEventListener('click', send);
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); send(); } e.stopPropagation(); });
    const open = () => { panel.hidden = !panel.hidden; unread = 0; badge.hidden = true; if (!panel.hidden && chatOn) setTimeout(() => input.focus(), 50); };
    chatBtn.addEventListener('click', open);
    window.addEventListener('keydown', onChatKey);
    function onChatKey(e: KeyboardEvent) { if (e.code === 'KeyT' && document.activeElement !== input && panel.hidden) { e.preventDefault(); open(); } }
    const offChat = mpSession.onChat((m) => {
      if (muted.has(m.from) || (!chatOn && m.text)) return;
      const mine = m.from === mpSession.myId;
      const name = h('button', { class: 'chat-name', title: t('chatMute') }, mine ? t('chatYou') : m.name);
      if (!mine) name.addEventListener('click', () => { muted.add(m.from); toast(`🔇 ${m.name}`); [...log.querySelectorAll(`[data-from="${m.from}"]`)].forEach((el) => el.remove()); });
      const row = h('div', { class: `chat-line ${m.emote ? 'emote' : ''} ${mine ? 'mine' : ''}`, 'data-from': m.from }, name, h('span', {}, m.emote ?? m.text ?? ''));
      log.append(row);
      while (log.childElementCount > 20) log.firstElementChild!.remove();
      log.scrollTop = log.scrollHeight;
      if (!mine) game.showChatBubble(m.from, m.emote ?? m.text ?? '', !!m.emote);
      if (panel.hidden && !mine) { unread++; badge.textContent = String(unread); badge.hidden = false; }
    });
    root.append(chatBtn, panel);
    chatCleanup = () => { offChat(); window.removeEventListener('keydown', onChatKey); };
  }
  action.addEventListener('click', () => game.pressCar());
  renderEvening();
  ctxBtn.addEventListener('click', () => game.pressContext());
  tabletBtn.addEventListener('click', () => {
    tablet = !tablet;
    try { localStorage.setItem(TABLET_KEY, tablet ? '1' : '0'); } catch { /* ignore */ }
    touch.reset();
    render();
  });
  // ---------- minimap + big map ----------
  let minimap: Minimap | null = null, bigMap: BigMap | null = null, mapRaf = 0, lastMap = 0;
  const openMap = () => {
    touch.reset();
    game.pause();
    mapOverlay.hidden = false;
    render();
    const ms = game.mapState();
    if (ms) requestAnimationFrame(() => bigMap?.draw(ms));
  };
  const mapLoop = (now: number) => {
    mapRaf = requestAnimationFrame(mapLoop);
    if (now - lastMap < 100) return; // 10 times per second is plenty
    lastMap = now;
    const ms = game.mapState();
    if (!ms) return;
    if (!minimap && game.roads && game.city) {
      const L = game.city.layout;
      const base = renderBaseMap(L, game.roads);
      places = { home: L.pois.home.door, apartment: L.pois.apartment.door, gas: L.pois.gasStation, iceCream: L.pois.iceCream.front, supermarket: L.pois.supermarket.front, petShop: L.pois.petShop.front, paintShop: L.pois.paintShop.front, pizzeria: L.pois.pizzeria.front, funFair: L.pois.funFair.wheel.front, postOffice: L.pois.postOffice, bakery: L.pois.bakery.front, busDepot: L.pois.busStops[0]?.stop ?? L.pois.spawn };
      minimap = new Minimap(base, places, openMap, (id) => {
        const name = game.navigateToPlayer(id);
        if (name) toast(t('mpNavTo').replace('{name}', name));
      });
      mapWrap.append(minimap.el, minimap.tip);
      bigMap = new BigMap(base, places, (p) => { game.setDestination(p); toast(t('destSet')); closeMap(); });
      bigHolder.append(bigMap.canvas);
    }
    minimap?.draw(ms);
    if (!mapOverlay.hidden) bigMap?.draw(ms);
  };
  mapRaf = requestAnimationFrame(mapLoop);

  const offProfile = onProfileChange((p) => { money.lastElementChild!.textContent = euro(p.money); });

  // ---------- house / apartment panel ----------
  // Inside the apartment: a cozy 3D room with your avatar (kept while the panel is open).
  let room: ApartmentRoom | null = null;
  let roomCanvas: HTMLCanvasElement | null = null;
  const closeRoom = () => { room?.dispose(); room = null; roomCanvas = null; };
  /** The ice cream stand: four flavors as big buttons. */
  function openIceCream() {
    touch.reset();
    const close = () => { panel.hidden = true; game.resume(); render(); };
    fillPanel(h('div', { class: 'card place-card' },
      h('div', { class: 'place-head' },
        h('h2', {}, `🍦 ${t('iceCreamShop')}`),
        h('button', { class: 'icon-btn close-btn', 'aria-label': t('back'), onclick: close }, '✕'),
      ),
      h('h3', {}, `${t('pickFlavor')} (${euro(ICE_CREAM_PRICE)})`),
      h('div', { class: 'tiles' }, ...FLAVORS.map((f) => {
        const b = h('button', { class: 'tile flavor-tile' },
          h('span', { class: 'tile-emoji flavor-scoop', style: `background:${f.color}` }, f.emoji),
          h('span', {}, t(`fl_${f.id}`)));
        b.addEventListener('click', () => { if (game.buyIceCream(f.id)) { close(); toast(t('yum')); } });
        return b;
      })),
      // 🫧 The bubble wand (you keep it; afterwards the button blows bubbles).
      game.hasBubbleWand ? h('p', { class: 'muted' }, `🫧 ${t('wandHave')}`) : (() => {
        const b = h('button', { class: 'btn btn-big' }, `🫧 ${t('buyWand')} ${euro(BUBBLE_WAND_PRICE)}`);
        b.addEventListener('click', () => { if (game.buyBubbleWand()) { close(); toast(t('wandBought')); } });
        return b;
      })(),
      h('button', { class: 'btn btn-primary btn-big', onclick: close }, t('continuePlaying')),
    ));
    panel.hidden = false;
    render();
  }

  /** The supermarket: three snacks as big buttons, each with what it does. */
  function openSupermarket() {
    touch.reset();
    const close = () => { panel.hidden = true; game.resume(); render(); };
    fillPanel(h('div', { class: 'card place-card' },
      h('div', { class: 'place-head' },
        h('h2', {}, `🛒 ${t('supermarket')}`),
        h('button', { class: 'icon-btn close-btn', 'aria-label': t('back'), onclick: close }, '✕'),
      ),
      ...harvestRow(close),
      h('h3', {}, t('pickSnack')),
      h('div', { class: 'tiles' }, picnicTile(close), ...SNACKS.map((sn) => {
        const b = h('button', { class: 'tile snack-tile' },
          h('span', { class: 'tile-emoji' }, sn.emoji),
          h('b', {}, `${t(`sn_${sn.id}`)} ${euro(sn.price)}`),
          h('small', {}, t(`sn_${sn.id}_info`)));
        b.addEventListener('click', () => { if (game.buySnack(sn.id)) { close(); toast(t('snackBought')); } });
        return b;
      })),
      h('button', { class: 'btn btn-primary btn-big', onclick: close }, t('continuePlaying')),
    ));
    panel.hidden = false;
    render();
  }

  /** Supermarket / bakery: a picnic basket for the blanket by the park pond. */
  function picnicTile(close: () => void) {
    const b = h('button', { class: 'tile snack-tile' },
      h('span', { class: 'tile-emoji' }, '🧺'),
      h('b', {}, `${t('picnicBasket')} ${euro(PICNIC_PRICE)}`),
      h('small', {}, `${t('picnicBasketInfo')}${game.picnicBaskets ? ` (${game.picnicBaskets}/${MAX_BASKETS})` : ''}`));
    b.addEventListener('click', () => {
      if (game.picnicBaskets >= MAX_BASKETS) { toast(t('picnicFull')); return; }
      if (game.buyPicnicBasket()) { close(); toast(t('picnicBought')); }
    });
    return b;
  }

  /** Supermarket: "sell your harvest" button when you carry vegetables from your garden. */
  function harvestRow(close: () => void) {
    const items = SELLABLE.filter((c) => (game.basket[c.id] ?? 0) > 0);
    if (!items.length) return [];
    const total = items.reduce((s, c) => s + game.basket[c.id] * c.sell, 0);
    const b = h('button', { class: 'btn btn-primary btn-big harvest-sell' }, `🧺 ${t('sellHarvest')}: ${items.map((c) => `${c.emoji}×${game.basket[c.id]}`).join(' ')} = ${euro(total)}`);
    b.addEventListener('click', () => { const got = game.sellHarvest(); if (got) { close(); toast(`${t('harvestSold')} ${euro(got)}`); } });
    return [b];
  }

  /** 🌱 Your vegetable garden: pick what to sow (seeds €5, ready in a few real minutes). */
  function openGarden() {
    touch.reset();
    const close = () => { panel.hidden = true; game.resume(); render(); };
    fillPanel(h('div', { class: 'card place-card' },
      h('div', { class: 'place-head' },
        h('h2', {}, `🌱 ${t('gardenTitle')}`),
        h('button', { class: 'icon-btn close-btn', 'aria-label': t('back'), onclick: close }, '✕'),
      ),
      h('h3', {}, t('gardenPick')),
      h('div', { class: 'tiles' }, ...CROPS.map((c) => {
        const b = h('button', { class: 'tile snack-tile' },
          h('span', { class: 'tile-emoji' }, c.emoji),
          h('b', {}, `${t(`crop_${c.id}` as TKey)} ${euro(c.price)}`),
          h('small', {}, t('gardenInfo').replace('{min}', String(c.minutes)).replace('{sell}', euro(c.sell))));
        b.addEventListener('click', () => { if (game.sowGarden(c.id)) { close(); toast(t('gardenSown')); } });
        return b;
      })),
      h('button', { class: 'btn btn-primary btn-big', onclick: close }, t('continuePlaying')),
    ));
    panel.hidden = false;
    render();
  }

  function openBakery() {
    touch.reset();
    const close = () => { panel.hidden = true; game.resume(); render(); };
    // 🥧 Swap 6 apples from the orchard for a warm apple pie (greyed out until you have them).
    const pieTile = () => {
      const have = getProfile()?.basket.apple ?? 0, ok = have >= APPLE_PIE_APPLES;
      const b = h('button', { class: `tile snack-tile${ok ? '' : ' disabled'}` },
        h('span', { class: 'tile-emoji' }, '🥧'),
        h('b', {}, `${t('bk_pie')} ${APPLE_PIE_APPLES} 🍎`),
        h('small', {}, ok ? t('bk_pie_info') : t('bk_pie_need')));
      b.addEventListener('click', () => { if (ok && game.bakeApplePie()) { close(); toast(t('pieBaked')); } else toast(t('bk_pie_need')); });
      return b;
    };
    // 🦆 A free bag of bread for the ducks on the park pond (not when your hands are full).
    const duckTile = () => {
      const ok = !game.carry;
      const b = h('button', { class: `tile snack-tile${ok ? '' : ' disabled'}` },
        h('span', { class: 'tile-emoji' }, '🦆'),
        h('b', {}, t('bk_duck')),
        h('small', {}, ok ? t('bk_duck_info') : t('bk_duck_full')));
      b.addEventListener('click', () => { if (game.takeDuckBread()) close(); else toast(t('bk_duck_full')); });
      return b;
    };
    fillPanel(h('div', { class: 'card place-card' },
      h('div', { class: 'place-head' },
        h('h2', {}, `🥐 ${t('bakery')}`),
        h('button', { class: 'icon-btn close-btn', 'aria-label': t('back'), onclick: close }, '✕'),
      ),
      h('h3', {}, t('pickTreat')),
      h('div', { class: 'tiles' }, picnicTile(close), pieTile(), duckTile(), ...BAKERY.map((it) => {
        const b = h('button', { class: 'tile snack-tile' },
          h('span', { class: 'tile-emoji' }, it.emoji),
          h('b', {}, `${t(`bk_${it.id}` as TKey)} ${euro(it.price)}`),
          h('small', {}, t(`bk_${it.id}_info` as TKey)));
        b.addEventListener('click', () => { if (game.buyBakery(it.id)) { close(); toast(t('treatBought')); } });
        return b;
      })),
      h('button', { class: 'btn btn-primary btn-big', onclick: close }, t('continuePlaying')),
    ));
    panel.hidden = false;
    render();
  }

  /** 📚 Library quiz: 5 picture questions about the game world, 3 big answer buttons each. */
  function openLibrary() {
    touch.reset();
    const close = () => { panel.hidden = true; game.resume(); render(); };
    const round = quizRound();
    let i = 0, right = 0, earned = 0;
    const show = () => {
      if (i >= round.length) {
        if (right === round.length) awardSticker('clever');
        fillPanel(h('div', { class: 'card place-card quiz-card' },
          h('div', { class: 'place-head' },
            h('h2', {}, `📚 ${t('library')}`),
            h('button', { class: 'icon-btn close-btn', 'aria-label': t('back'), onclick: close }, '✕'),
          ),
          h('div', { class: 'quiz-score' }, right === round.length ? '🦉🎉' : right >= 3 ? '👏' : '🙂'),
          h('h3', {}, t('quizScore').replace('{n}', String(right)).replace('{total}', String(round.length))),
          h('p', { class: 'quiz-earned' }, earned ? `${t('quizEarned')} ${euro(earned)}` : t('quizNoMoney')),
          h('button', { class: 'btn btn-primary btn-big', onclick: () => openLibrary() }, `🔁 ${t('quizAgain')}`),
          h('button', { class: 'btn btn-big quiz-done', onclick: close }, t('continuePlaying')),
        ));
        return;
      }
      const q = round[i];
      const key = (s: string) => `quiz_${q.n}_${s}` as TKey;
      const next = h('button', { class: 'btn btn-primary btn-big quiz-next', hidden: true, onclick: () => { i++; show(); } }, `${t('quizNext')} ▶`);
      const feedback = h('p', { class: 'quiz-feedback' });
      const answers = q.order.map((a) => {
        // (data-ok marks the right answer for the dev-only browser tests)
        const b = h('button', { class: 'btn quiz-answer', 'data-ok': import.meta.env.DEV && a === 'a' ? '1' : '0' }, t(key(a)));
        b.addEventListener('click', () => {
          if (!next.hidden) return; // already answered
          const ok = a === 'a';
          b.classList.add(ok ? 'right' : 'wrong');
          answers.forEach((x, k) => { if (q.order[k] === 'a') x.classList.add('right'); x.disabled = true; });
          if (ok) right++;
          const got = game.answerQuiz(q.n, ok);
          earned += got;
          feedback.textContent = ok ? (got ? `✅ ${t('quizRight')} +${euro(got)}` : `✅ ${t('quizRight')}`) : `❌ ${t('quizWrong')} ${t(key('a'))}`;
          next.hidden = false;
        });
        return b;
      });
      fillPanel(h('div', { class: 'card place-card quiz-card' },
        h('div', { class: 'place-head' },
          h('h2', {}, `📚 ${t('library')} · ${i + 1}/${round.length}`),
          h('button', { class: 'icon-btn close-btn', 'aria-label': t('back'), onclick: close }, '✕'),
        ),
        // A free paper plane to take along (only offered until you have one).
        ...(i === 0 && !game.hasPaperPlane ? [h('button', { class: 'btn btn-big plane-get', onclick: (e: Event) => {
          game.getPaperPlane(); (e.currentTarget as HTMLElement).remove(); toast(t('planeGot'));
        } }, `✈️ ${t('planeGet')}`)] : []),
        h('div', { class: 'quiz-picture' }, q.emoji),
        h('h3', { class: 'quiz-question' }, t(key('q'))),
        h('div', { class: 'quiz-answers' }, ...answers),
        feedback,
        next,
      ));
    };
    show();
    panel.hidden = false;
    render();
  }

  let storyNext = Math.floor(Math.random() * STORIES.length);
  /**
   * 📖 Reading chair by the library: a short picture story (3 pages: a big emoji picture and big text),
   * flipped with big arrow buttons. A different story each time; the 📖 sticker after the first one.
   */
  function openStory() {
    touch.reset();
    const close = () => { panel.hidden = true; game.stopReading(); render(); };
    const story = STORIES[storyNext++ % STORIES.length];
    let page = 0;
    const show = () => {
      const last = page === story.emoji.length - 1;
      if (last) awardSticker('reader');
      const key = (k: string) => `story_${story.n}_${k}` as TKey;
      fillPanel(h('div', { class: 'card place-card story-card' },
        h('div', { class: 'place-head' },
          h('h2', {}, `📖 ${t(key('title'))}`),
          h('button', { class: 'icon-btn close-btn', 'aria-label': t('back'), onclick: close }, '✕'),
        ),
        h('div', { class: 'quiz-picture story-picture' }, story.emoji[page]),
        h('p', { class: 'story-text' }, t(key(String(page + 1)))),
        h('div', { class: 'story-dots' }, ...story.emoji.map((_, i) => h('span', { class: i === page ? 'on' : '' }))),
        h('div', { class: 'story-nav' },
          h('button', { class: 'btn btn-big story-prev', disabled: page === 0, 'aria-label': t('back'), onclick: () => { page--; show(); } }, '◀'),
          last
            ? h('button', { class: 'btn btn-primary btn-big story-again', onclick: () => openStory() }, `📖 ${t('storyAgain')}`)
            : h('button', { class: 'btn btn-primary btn-big story-next', onclick: () => { page++; show(); } }, `${t('quizNext')} ▶`),
        ),
        ...(last ? [h('p', { class: 'story-end' }, `🌟 ${t('storyEnd')} 🌟`), h('button', { class: 'btn btn-big quiz-done', onclick: close }, t('continuePlaying'))] : []),
      ));
    };
    show();
    panel.hidden = false;
    render();
  }

  type TKey = Parameters<typeof t>[0];
  /** A pet tile: the animal emoji on its own color, the name, and the price or "with you". */
  const petTile = (id: string, extra: string, active: boolean, onPick: () => void) => {
    const spec = getPet(id)!;
    const b = h('button', { class: `tile pet-tile ${active ? 'active' : ''}` },
      h('span', { class: 'tile-emoji pet-dot', style: `background:${spec.color}` }, spec.kind === 'dog' ? '🐶' : '🐱'),
      h('b', {}, t(`pet_${id}` as TKey)), h('small', {}, extra));
    b.addEventListener('click', onPick);
    return b;
  };

  /**
   * Shows a card in the place panel. When the same panel is shown again after a tap (same title), it
   * keeps where you had scrolled to and doesn't pop in again (it used to jump back to the top).
   */
  function fillPanel(card: HTMLElement) {
    const old = panel.querySelector('.place-card') as HTMLElement | null;
    const title = (c: Element | null) => c?.querySelector('h2')?.textContent ?? '';
    const again = !panel.hidden && !!old && title(old) === title(card);
    const top = again ? old!.scrollTop : 0;
    if (again) card.classList.add('still');
    panel.replaceChildren(card);
    if (again) card.scrollTop = top;
  }

  /** The paint shop: new paint, a roof stripe, rim colors for the car you're in. */
  /** Paint shop: type your own number plate (max 6 letters / digits) and save it. */
  function plateRow(current: string) {
    const input = h('input', { class: 'plate-input', type: 'text', value: current, placeholder: t('platePlaceholder'), autocapitalize: 'characters', autocomplete: 'off', spellcheck: 'false', 'aria-label': t('plateTitle') }) as HTMLInputElement;
    input.addEventListener('input', () => { input.value = input.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6); });
    // Typing W A S D here must not drive the car.
    for (const ev of ['keydown', 'keyup'] as const) input.addEventListener(ev, (e) => { e.stopPropagation(); if (ev === 'keydown' && (e as KeyboardEvent).key === 'Enter') save(); });
    const save = () => {
      const r = game.setPlate(input.value);
      if (r === 'rude') { toast(`🙈 ${t('plateRude')}`); input.value = ''; input.focus(); return; }
      if (r === 'ok') { toast(input.value ? `🚗 ${t('plateDone')}` : `🚗 ${t('plateRemoved')}`); openPaintShop(); }
    };
    return h('div', { class: 'plate-row' }, input,
      h('button', { class: 'btn btn-primary plate-save', onclick: save }, `✔ ${t('plateSave')} ${euro(PLATE_PRICE)}`));
  }

  function openPaintShop() {
    touch.reset();
    const close = () => { panel.hidden = true; game.resume(); render(); };
    const look = game.carLook();
    if (!look) return close();
    const row = (part: 'color' | 'stripe' | 'rims' | 'neon' | 'spoiler', colors: string[], current: string, price: number) =>
      h('div', { class: 'swatches paint-swatches' }, ...colors.map((c) => {
        const b = h('button', { class: `swatch ${c === current ? 'active' : ''} ${c ? '' : 'swatch-none'}`, style: c ? `background:${c}` : '', 'aria-label': c || t('noPet') }, c ? '' : '🚫');
        // Only the chosen swatch changes: no need to build the whole panel again.
        b.addEventListener('click', () => {
          if (!game.paintCar(part, c)) return;
          toast(`🎨 ${t('painted')}`);
          b.parentElement?.querySelectorAll('.swatch').forEach((x) => x.classList.toggle('active', x === b));
        });
        return b;
      }), h('span', { class: 'paint-price' }, euro(price)));
    fillPanel(h('div', { class: 'card place-card' },
      h('div', { class: 'place-head' },
        h('h2', {}, `🔧 ${t('paintShop')} 🎨`),
        h('button', { class: 'icon-btn close-btn', 'aria-label': t('back'), onclick: close }, '✕'),
      ),
      look.dents ? h('h3', {}, `🔧 ${t('repairTitle')}`) : null,
      look.dents ? h('div', { class: 'repair-row' },
        h('span', { class: 'repair-dents' }, '💥'.repeat(Math.min(5, look.dents))),
        h('button', { class: 'btn btn-primary repair-btn', onclick: () => { if (game.repairCar()) { toast(`🔧 ${t('repairDone')}`); openPaintShop(); } } }, `🔧 ${t('repairBtn')} ${euro(REPAIR_PRICE)}`),
      ) : null,
      look.dents ? h('div', { class: 'try-hint' }, t('repairHint')) : null,
      look.paintable ? h('h3', {}, t('paintColor')) : null,
      look.paintable ? row('color', [...PAINT_COLORS, ...EXTRA_PAINT], look.color, PAINT_PRICE) : null,
      look.bike ? null : h('h3', {}, t('roofStripe')),
      look.bike ? null : row('stripe', STRIPE_COLORS, look.stripe, EXTRA_PRICE),
      h('h3', {}, t('rimColor')),
      row('rims', RIM_COLORS, look.rims, EXTRA_PRICE),
      look.bike ? null : h('h3', {}, `💡 ${t('neonTitle')}`),
      look.bike ? null : row('neon', NEON_COLORS, look.neon, NEON_PRICE),
      look.bike ? null : h('h3', {}, `🏎️ ${t('spoilerTitle')}`),
      look.bike ? null : row('spoiler', SPOILER_COLORS, look.spoiler, SPOILER_PRICE),
      h('h3', {}, `🔤 ${t('plateTitle')}`),
      plateRow(look.plate),
      h('div', { class: 'try-hint' }, t('plateHint')),
      h('h3', {}, `📯 ${t('hornShop')}`),
      h('div', { class: 'horn-grid' }, ...HORNS.map((hn) => {
        const owned = hn.price === 0 || getProfile()!.horns.includes(hn.id);
        const chosen = game.carHorn() === hn.id;
        const b = h('button', { class: `horn-tile ${chosen ? 'active' : ''}` },
          h('span', { class: 'horn-emoji' }, hn.emoji),
          h('b', {}, t(`horn_${hn.id}` as TKey)),
          h('small', {}, chosen ? `✓ ${t('hornChosen')}` : owned ? t('hornChoose') : euro(hn.price)),
        );
        b.addEventListener('click', () => {
          game.previewHorn(hn.id);
          if (chosen) return;
          if (game.chooseHorn(hn.id)) { toast(`${hn.emoji} ${t('hornNew')}`); openPaintShop(); }
        });
        return b;
      })),
      h('div', { class: 'try-hint' }, t('hornHint')),
      h('button', { class: 'btn btn-primary btn-big', onclick: close }, t('continuePlaying')),
    ));
    panel.hidden = false;
    render();
  }

  /** The pet shop: every dog and cat; owned ones can be chosen, others bought. */
  function openPetShop() {
    touch.reset();
    const close = () => { panel.hidden = true; game.resume(); render(); };
    const p = getProfile()!;
    fillPanel(h('div', { class: 'card place-card' },
      h('div', { class: 'place-head' },
        h('h2', {}, `🐾 ${t('petShop')}`),
        h('button', { class: 'icon-btn close-btn', 'aria-label': t('back'), onclick: close }, '✕'),
      ),
      h('h3', {}, t('pickPet')),
      h('div', { class: 'tiles' }, ...PETS.map((pt) => {
        const owned = p.pets.includes(pt.id), active = p.activePet === pt.id;
        return petTile(pt.id, active ? t('petWithYou') : owned ? t('petOwned') : euro(pt.price), active, () => {
          if (game.buyPet(pt.id)) { close(); toast(t('petComes').replace('{name}', t(`pet_${pt.id}` as TKey))); }
        });
      })),
      h('button', { class: 'btn btn-primary btn-big', onclick: close }, t('continuePlaying')),
    ));
    panel.hidden = false;
    render();
  }

  function openPanel(place: 'home' | 'apartment') {
    const p = getProfile()!;
    touch.reset();
    const close = () => { panel.hidden = true; closeRoom(); game.resume(); render(); };
    if (place === 'apartment' && !room) {
      roomCanvas = h('canvas', { class: 'room-canvas', title: '🙂' }) as HTMLCanvasElement;
      room = new ApartmentRoom(roomCanvas, p.furniture);
    }
    if (place === 'apartment') void room!.show(p.gender, p.equipped.outfit);
    const tiles = (items: { id: string; label: string; emoji: string; active: boolean; onPick: () => void }[]) =>
      h('div', { class: 'tiles' }, ...items.map((it) => {
        const b = h('button', { class: `tile ${it.active ? 'active' : ''}` }, h('span', { class: 'tile-emoji' }, it.emoji), h('span', {}, it.label));
        b.addEventListener('click', () => { it.onPick(); openPanel(place); });
        return b;
      }));
    const lang = getLang();
    fillPanel(h('div', { class: 'card place-card' },
      h('div', { class: 'place-head' },
        h('h2', {}, place === 'home' ? `🏠 ${t('yourHouse')}` : `🏢 ${t('yourApartment')}`),
        h('button', { class: 'icon-btn close-btn', 'aria-label': t('back'), onclick: close }, '✕'),
      ),
      place === 'apartment' ? roomCanvas : null,
      place === 'apartment' ? h('h3', {}, `🛋️ ${t('furnitureShop')}`) : null,
      place === 'apartment' ? h('div', { class: 'tiles' }, ...FURNITURE.filter((f) => f.price > 0 || p.furniture.includes(f.id)).map((f) => {
        const owned = p.furniture.includes(f.id);
        const b = h('button', { class: `tile furniture-tile ${owned ? 'active' : ''}` },
          h('span', { class: 'tile-emoji' }, f.emoji), h('b', {}, t(`fu_${f.id}` as TKey)), h('small', {}, owned ? `✓ ${t('inYourRoom')}` : euro(f.price)));
        if (!owned) b.addEventListener('click', () => { if (game.buyFurniture(f.id)) { room?.setFurniture(getProfile()!.furniture); openPanel(place); } });
        return b;
      })) : null,
      h('h3', {}, t('myVehicles')),
      tiles(p.ownedVehicles.map((id) => ({
        id, emoji: getVehicle(id).kind === 'motor' ? '🏍️' : '🚗', label: vehicleName(getVehicle(id)), active: id === p.selectedVehicle,
        onPick: () => game.swapVehicle(id, place),
      }))),
      p.pets.length ? h('h3', {}, `🐾 ${t('myPets')}`) : null,
      p.pets.length ? h('div', { class: 'tiles' },
        ...p.pets.map((id) => petTile(id, p.activePet === id ? t('petWithYou') : '', p.activePet === id, () => { game.choosePet(id); openPanel(place); })),
        (() => { const b = h('button', { class: `tile ${p.activePet ? '' : 'active'}` }, h('span', { class: 'tile-emoji' }, '🚫'), h('span', {}, t('noPet'))); b.addEventListener('click', () => { game.choosePet(''); openPanel(place); }); return b; })(),
      ) : null,
      h('h3', {}, t('myClothes')),
      tiles(p.ownedClothes.map((id) => ({
        id, emoji: '👕', label: getClothes(id).name[lang], active: id === p.equipped.outfit,
        onPick: () => game.changeOutfit(id),
      }))),
      h('label', { class: 'spawn-toggle' },
        (() => {
          const cb = h('input', { type: 'checkbox' }) as HTMLInputElement;
          cb.checked = p.spawn === place;
          cb.addEventListener('change', () => game.setSpawn(cb.checked ? place : 'home'));
          return cb;
        })(),
        h('span', {}, t('startHere')),
      ),
      h('button', { class: 'btn btn-primary btn-big', onclick: close }, t('continuePlaying')),
    ));
    panel.hidden = false;
    render();
  }

  // Drag on the 3D view to look around.
  const drags = new Map<number, { x: number; y: number }>();
  // First person with a mouse (like Minecraft): click the 3D view and the mouse looks around without
  // dragging (pointer lock); Esc gives the mouse back.
  const locked = () => document.pointerLockElement === canvas;
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && state.firstPerson && !locked() && canvas.requestPointerLock) {
      try { const r = canvas.requestPointerLock() as unknown as Promise<void> | undefined; r?.catch?.(() => {}); } catch { /* not allowed here */ }
      return;
    }
    canvas.setPointerCapture(e.pointerId); drags.set(e.pointerId, { x: e.clientX, y: e.clientY });
  });
  document.addEventListener('pointerlockchange', () => { if (locked()) toast(t('mouseLookOn')); });
  canvas.addEventListener('pointermove', (e) => {
    if (locked()) { input.addLook(e.movementX, e.movementY); return; }
    const d = drags.get(e.pointerId);
    if (!d) return;
    input.addLook(e.clientX - d.x, e.clientY - d.y);
    d.x = e.clientX; d.y = e.clientY;
  });
  const endDrag = (e: PointerEvent) => drags.delete(e.pointerId);
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  render();

  // Controller B / ○ or Esc: close the open panel (taps its ✕ button).
  const onBack = (e: Event) => {
    if (e instanceof KeyboardEvent && e.key !== 'Escape') return;
    if (locked()) document.exitPointerLock();
    const btn = [...root.querySelectorAll<HTMLButtonElement>('.close-btn')].find((b) => b.offsetParent !== null);
    btn?.click();
  };
  window.addEventListener('carcity-back', onBack);
  window.addEventListener('keydown', onBack);

  if (import.meta.env.DEV) Object.assign(window, { carcityDebug: { game, input, weather: WEATHER, get minimap() { return minimap; } } });
  // A new version is about to load: save money / fuel / km first.
  const onUpdateSave = () => game.saveNow();
  window.addEventListener('carcity-save', onUpdateSave);

  return () => {
    window.removeEventListener('carcity-save', onUpdateSave);
    document.body.classList.remove('photo-on');
    chatCleanup();
    window.removeEventListener('carcity-back', onBack);
    window.removeEventListener('keydown', onBack);
    if (document.pointerLockElement) document.exitPointerLock();
    closeRoom();
    cancelAnimationFrame(mapRaf);
    window.removeEventListener('pointerdown', sounds.unlock);
    window.removeEventListener('keydown', sounds.unlock);
    offProfile();
    game.dispose();
    touch.dispose();
    input.dispose();
  };
};
