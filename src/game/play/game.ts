import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { createRenderer, fitToCanvas } from '../../engine/renderer';
import { getProfile, setProfile, updateProfile } from '../../services/session';
import type { PlayerProfile } from '../../services/types';
import { Avatar } from '../avatar/avatar';
import { buildCity, type City } from '../city/cityBuilder';
import { HALF_CITY, LINES } from '../city/layout';
import { getVehicle } from '../vehicles/catalog';
import { SEATED_SCALE, seatedRootPosition, sharedVehicleMaterials } from '../vehicles/carBuilder';
import { createSky, skyEnvironment, SKY, SKY_TIME, Sun } from '../world/sky';
import { WEATHER, Weather } from '../world/weather';
import { updateWetShine } from '../vehicles/wetPaint';
import { Wipers } from '../vehicles/wipers';
import { CarShadow } from '../vehicles/carShadow';
import { CAR_INV, DROPS, DROP_SLANT, DROP_TIME, FROST, GLARE, GLARE_SUN, MIST, applyFrost } from '../vehicles/frost';
import { IceTruck } from './iceTruck';
import { pickQuality, ResolutionScaler } from '../world/quality';
import { CollisionWorld, groundHeight } from './collision';
import { FollowCamera } from './followCamera';
import type { Input } from './input';
import { type JobKind, Jobs, type ActiveJob, type PlaceKey } from './jobs';
import { createArrow, createIcon } from './markers';
import { Navigator } from './navigation';
import { Pedestrians } from './pedestrians';
import { BIRD_KINDS, Wildlife, type BirdKind } from './wildlife';
import { MAX_BASKETS, PICNIC_PRICE, Picnic } from './picnic';
import { Treehouse } from './treehouse';
import { IcePond, pondFrozen } from './icePond';
import { HOT_CHOC_PRICE, HOT_CHOC_TIME, HotChocStand, mugGeometry } from './hotChocolate';
import { Snowman } from './snowman';
import { SledHill } from './sledHill';
import { BirdFeeder, FEEDER_PRICE } from './birdFeeder';
import { WINDOW_BOX_PRICE, WindowBox } from './windowBox';
import { FLOWER_PRICE, FLOWER_TIME, FlowerStall, bouquetGeometry } from './flowerShop';
import { PLANE_STICKER_M, PaperPlane } from './paperPlane';
import { HUNT_BONUS, HUNT_COIN_REWARD, TeamHunt, parseHunt } from './teamHunt';
import { CarWash, WASH_PRICE, WASH_TIME } from './carWash';
import { Pet, PetShopBuilding, getPet } from './pets';
import { FURNITURE } from '../furniture';
import { EXTRA_PRICE, NEON_PRICE, PAINT_PRICE, PaintShopBuilding, SPOILER_PRICE } from './paintShop';
import { PizzeriaBuilding } from './pizzeria';
import { BusShelters } from './busStops';
import { BRUSH_PRICE, FEED_PRICE, PettingFarm, type FarmAnimalKind } from './pettingFarm';
import { APPLE_PIE_APPLES, BAKERY, BAKERY_TIME, BakeryBuilding, applePieGeometry, bakeryGeometry, type BakeryId } from './bakery';
import { FunFair, RIDE_PRICE, type RideKind as FairRide } from './funFair';
import { BALLOON_FRONT, BALLOON_PRICE, Balloon } from './balloon';
import { BOAT_FRONT, BOAT_PRICE, Boat } from './boat';
import { SkatePark } from './skatePark';
import { KITE_CONTEST_PRIZE, KITE_CONTEST_TIME, KITE_FRONT, KITE_PRICE, Kite, onBeach } from './kite';
import { Garden, HARVEST, SELLABLE, cropOf, growth, type CropId } from './garden';
import { APPLES_PICKED, Orchard } from './orchard';
import { SANDBOARD_END, SANDBOARD_FRONT, SANDBOARD_PRICE, SANDBOARD_TOP, Sandboard } from './sandboard';
import { FIREWORKS_FRONT, FIREWORKS_PRICE, FIREWORKS_STAND, Fireworks } from './fireworks';
import { Beach, FLOAT_FRONT, FLOAT_PRICE, floatGeometry } from './beach';
type RideKind = FairRide | 'balloon' | 'sandboard' | 'boat' | 'skate' | 'picnic' | 'sled' | 'read';
import { COIN_COUNT, COIN_REWARD, Coins } from './coins';
import { turnLinesMesh } from './turnLines';
import { BOOK_RETURN_REWARD, LibraryBuilding, POSTCARD_PRICE, QUIZ_REWARD, bookPileGeometry, postcardGeometry, today } from './library';
import { BREAD_DELIVERY_REWARD, breadBasketGeometry, duckBreadGeometry } from './bakery';
import { EGG_DELIVERY_REWARD, EggStand, eggBoxGeometry } from './eggStand';
import { CHALK_PICTURES, ChalkArt, Hopscotch } from './hopscotch';
import { BALL_STICKER_KICKS, Ball } from './ball';
import { Owl } from './owl';
import { SANDCASTLE_STEPS, Sandcastle } from './sandcastle';
import { SHELL_COUNT, SHELLS_FOR_BORDER, Shells } from './shells';
import { Bottle } from './bottle';
import { LIE_TIME, Towel } from './towel';
import { IceCart } from './iceCart';
import { Flags } from './flags';
import { VOLLEY_STICKER, Volley } from './volley';
import { Crab } from './crab';
import { mergeStatics } from './beachStatics';
import { LEMONADE_PRICE, LEMONADE_TIME, LemonadeStand, lemonadeGlassGeometry, lemonadeOpen } from './lemonade';
import { TREASURE_PRIZE, TREASURE_RADIUS, TreasureChest, postOfficeMesh, treasureSpot, weekNumber } from './treasure';
import { HORNS, isHorn, type HornId } from '../horns';
import { MAX_DENTS, REPAIR_PRICE, addDentMesh, clearDents, dentCount, findDent } from '../vehicles/dents';
import { CHECKPOINTS, MEDAL_PRIZE, RaceTrack, medalFor, type Medal } from './raceTrack';
import { BALLOON, BIG_DUNE, PETTING, RACE, swimDepth } from '../city/outskirts';
import { BITE_TIME, FISH, FISH_SPOT, FLOAT, FishingJetty, randomFish, rodGeometry } from './fishing';
import { missionDay, todaysMissions, type Mission, type MissionId } from '../missions';
import { PLATE_PRICE, applyNeon, applyPlate, applyRims, applySpoiler, applyStripe, glintSpots } from '../vehicles/carStyle';
import { Glints } from '../world/glints';
import { cleanPlate } from '../../services/textFilter';
import { SNACKS, SNACK_TIME, SupermarketBuilding, chocolateGeometry, type SnackId } from './supermarket';
import { FLAVORS, ICE_CREAM_PRICE, ICE_CREAM_TIME, IceCreamStand, coneGeometry, type Flavor } from './iceCream';
import { Garage, type GarageSpot } from './garage';
import { DAY, headlightRig, lightAt, loadEvening, saveEvening, SirenLights, StreetLamps, TurnSignals } from '../world/evening';
import { SKETCHFAB_VEHICLES } from '../vehicles/sketchfabManifest';
import type { MpSession } from '../../services/multiplayer';
import { RemotePlayers } from './remotePlayers';
import type { VehicleSpec } from '../vehicles/types';
import { awardSticker } from '../../ui/stickers';
import { RoadGraph, type P } from './roads';
import { loadTrafficOn, Traffic } from './traffic';
import { TrafficLights } from './trafficLights';
import { HighwaySigns } from './highwaySigns';
import { Player } from './player';
import { Vehicle } from './vehicle';
import { cleanText } from '../../services/textFilter';
import { GrassField } from './grassField';

// (v2: everyone starts in first person again once; a controller button used to switch it off by accident.)
const FP_KEY = 'carcity.firstPerson2';
/** First person (or the camera behind you), remembered on this device; first person unless chosen otherwise. */
function loadFirstPerson() { try { return localStorage.getItem(FP_KEY) !== '0'; } catch { return true; } }
function saveFirstPerson(on: boolean) { try { localStorage.setItem(FP_KEY, on ? '1' : '0'); } catch { /* private mode */ } }
import { CLOUDS, NIGHT } from '../city/materials';
import { Fireflies } from '../world/fireflies';
import { Bats } from '../world/bats';
import { Seagulls } from '../world/seagulls';
import { Leaves } from '../world/leaves';
import { Splashes, puddleAt } from '../world/splashes';
import { Vapour, morningChill } from '../world/vapour';
import { Mist } from '../world/mist';
import { SunShafts } from '../world/sunShafts';
import { GoldenDust } from '../world/goldenDust';
import { HeatShimmer } from '../world/heatShimmer';
import { CityLights } from '../world/cityLights';
import { LakeLights } from '../world/lakeLights';
import { RainRipples } from '../world/rainRipples';
import { BUBBLE_WAND_PRICE, Bubbles, bubbleWandGeometry } from '../world/bubbles';
import { Footprints } from '../world/footprints';
import { townChimneys } from '../city/outskirtsBuilder';
import { sounds } from './sounds';
import { Radio, type StationId } from './radio';
import { sameState } from './sameState';

export type Mode = 'driving' | 'walking';

/** Something you can do right here with the big blue button. */
export type ContextAction = { kind: 'buyFloat'; price: number } | { kind: 'fireworks'; price: number } | { kind: 'feed'; animal: FarmAnimalKind; price: number; brush: number } | { kind: 'bakery'; bread?: boolean } | { kind: 'paintShop' } | { kind: 'petShop' } | { kind: 'supermarket' } | { kind: 'iceCream'; price: number } | { kind: 'refuel' } | { kind: 'wash'; price: number } | { kind: 'takeCar'; id: string } | { kind: 'home' } | { kind: 'apartment' } | { kind: 'buyApartment'; price: number } | { kind: 'ride'; ride: RideKind; price: number; books?: boolean } | { kind: 'rideStop' } | { kind: 'raceStart' } | { kind: 'raceStop' } | { kind: 'fish' } | { kind: 'fishReel'; bite: boolean } | { kind: 'treasureMap'; postcard?: number } | { kind: 'openTreasure' } | { kind: 'library' } | { kind: 'buyKite'; price: number } | { kind: 'iceTruck' } | { kind: 'garden' } | { kind: 'gardenWait'; secs: number; crop: CropId; water: boolean } | { kind: 'harvest'; crop: CropId } | { kind: 'binoculars'; looking: boolean } | { kind: 'picnicNeed' } | { kind: 'throwPlane'; bubbles?: boolean } | { kind: 'bubbles' } | { kind: 'startJob'; job: JobKind } | { kind: 'treehouse'; up: boolean } | { kind: 'hotChoc'; price: number } | { kind: 'snowman'; stage: number } | { kind: 'buyFeeder'; price: number } | { kind: 'buyFlowers'; price: number; box?: number } | { kind: 'giveFlowers' } | { kind: 'returnBooks' } | { kind: 'deliverBread' } | { kind: 'postCard' } | { kind: 'takeEggs' } | { kind: 'pickApples'; done: boolean } | { kind: 'deliverEggs' } | { kind: 'lemonade'; price: number; open: boolean } | { kind: 'feedDucks' } | { kind: 'hopscotch' } | { kind: 'chalk' } | { kind: 'sandcastle'; step: number } | { kind: 'bottle' } | { kind: 'lie'; down: boolean } | { kind: 'iceCart' };

/** Empty tank: the car rolls on, slowing down by this much per second, down to a slow crawl (m/s). */
const COAST_DECEL = 0.6, EMPTY_CRAWL = 4;

const MAX_SPEED_KEY = 'carcity.maxSpeed';
function loadMaxSpeed(): number | null {
  try { const v = Number(localStorage.getItem(MAX_SPEED_KEY)); return v > 0 ? v : null; } catch { return null; }
}

/** Lamp colors per emergency vehicle: police red + blue, fire truck red, ambulance blue. */
const SIREN_COLORS: Record<NonNullable<VehicleSpec['siren']>, [string, string]> = {
  police: ['#ff2a2a', '#2a6bff'], fire: ['#ff2a2a', '#ff5a1a'], ambulance: ['#2a6bff', '#3aa0ff'],
};

/** Where the light bar goes: the top of the roof (found with a ray), over the cab for trucks and vans. */
function lightBarSpot(v: Vehicle): [number, number] {
  const sf = SKETCHFAB_VEHICLES[v.spec.id];
  const height = sf?.height ?? 1.4;
  const z = v.spec.siren === 'fire' ? v.length / 2 - 0.9 : v.spec.siren === 'ambulance' ? v.length / 2 - 2.3 : -0.15;
  v.car.root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(v.car.root.matrixWorld).invert();
  const from = new THREE.Vector3(0, height + 2, z).applyMatrix4(v.car.root.matrixWorld);
  const hit = new THREE.Raycaster(from, new THREE.Vector3(0, -1, 0)).intersectObject(v.car.root, true)[0];
  return [hit ? hit.point.applyMatrix4(inv).y : height, z];
}

export interface GameState {
  mode: Mode;
  canEnter: boolean;
  kmh: number;
  yielding: boolean;
  fuel: number;
  refueling: boolean;
  /** The car is in the car wash right now. */
  washing: boolean;
  context: ContextAction | null;
  /** Desert race: countdown (> 0 before the start), lap time, next gate (1..6, 0 = finish). */
  race: { countdown: number; time: number; gate: number; total: number } | null;
  /** Game clock "HH:MM". */
  clock: string;
  job: { kind: ActiveJob['kind']; place: PlaceKey; reward: number; meters: number; timeLeft?: number; stop?: number; stops?: number } | null;
  /** Navigation to a destination you picked on the map. */
  dest: { meters: number } | null;
  /** The car's real top speed and the player's own max speed (🏁), km/h; null = no limit. */
  topSpeed: number;
  maxSpeed: number | null;
  /** Multiplayer: server name and how many other players are there (null when playing alone). */
  mp: { room: string; others: number } | null;
  /** Dashboard view is on (the HUD shows the mirror frame). */
  cockpit: boolean;
  /** First person view chosen (walking: at your eyes; driving: the dashboard view). */
  firstPerson: boolean;
  /** The emoji of the horn this vehicle uses (🔔 on bikes by default), for the horn button. */
  hornEmoji: string;
  /** Turn signal that is blinking right now. */
  blinker: 'left' | 'right' | 'both' | null;
  /** Driving an emergency vehicle (shows the 🚨 button), and whether its siren is on. */
  police: boolean;
  siren: boolean;
  /** Looking through the binoculars at a bird (the HUD shows the round view and its name). */
  binoc: { kind: BirdKind; fresh: boolean; seen: number; owl?: boolean } | null;
  /** 🪁 Daily kite contest while your kite flies (seconds up in one go, of the goal), null when not on. */
  kite: { t: number; goal: number; prize: number } | null;
  /** 📻 The car radio station that is on (null = off). */
  radio: StationId | null;
}

/** Everything the minimap / big map needs to draw. */
export interface MapState {
  x: number;
  z: number;
  heading: number;
  path: P[];
  job: P | null;
  dest: P | null;
  /** Other players in the multiplayer server (empty when playing alone). */
  players: { id: string; name: string; x: number; z: number }[];
  /** The player we're navigating to, if any. */
  following: string | null;
  /** Treasure map: the blurry spot where this week's chest is (null = no map, or already found). */
  treasure: { x: number; z: number; r: number } | null;
  /** Multiplayer coin hunt: the middle of the trail while one is open. */
  hunt: P | null;
}

export interface GameEvents {
  onProgress(p: number): void;
  onReady(): void;
  onState(state: GameState): void;
  /** Money earned (shown as a big "+€" popup). */
  onMoney(amount: number, reason: 'job' | 'daily' | 'apartment' | 'fuel' | 'wash' | 'iceCream' | 'supermarket' | 'petShop' | 'paintShop' | 'furniture' | 'funFair' | 'mission' | 'coin' | 'race' | 'fish' | 'bakery' | 'farm' | 'balloon' | 'fireworks' | 'beach' | 'treasure' | 'sandboard' | 'quiz' | 'boat' | 'garden' | 'kite'): void;
  /** A daily mission is finished (its reward was paid). */
  onMission?(m: Mission): void;
  /** Coin hunt: a coin was found (found = how many you have now). */
  onCoin?(found: number, total: number): void;
  /** A shell was picked up on the beach (found = how many today). */
  onShell?(found: number, total: number, border: boolean): void;
  /** The message in a bottle was opened: which note is in it. */
  onBottle?(note: number): void;
  /** Beach volleyball: the ball went over the net (n in a row). */
  onVolley?(n: number): void;
  /** Jumped into a puddle (n in this shower). */
  onPuddleJump?(n: number): void;
  /** Desert race finished. */
  /** Fishing: caught something (`isNew` = first of its kind). */
  onFish?(fish: (typeof FISH)[number], isNew: boolean): void;
  onRaceDone?(r: { medal: Medal; time: number; best: number; record: boolean; prize: number }): void;
  onJobStart(job: ActiveJob): void;
  onJobDone?(job: ActiveJob): void;
  /** Bus route: people got on at stop `stop` of `stops`. */
  onBusStop?(stop: number, stops: number): void;
  /** Post round: letters delivered at house `stop` of `stops`. */
  onPostStop?(stop: number, stops: number): void;
  /** Petting farm: you fed an animal. */
  onFed?(animal: FarmAnimalKind): void;
  /** The paper plane landed: how far it flew, your best, and whether that's a new record. */
  onPlane?(meters: number, best: number, record: boolean): void;
  /** Player walked into the house/apartment. */
  onPlace(place: 'home' | 'apartment' | 'iceCream' | 'supermarket' | 'petShop' | 'paintShop' | 'bakery' | 'library' | 'garden' | 'reading'): void;
  /** Short message (i18n key + optional number). */
  onMessage(key: 'needMoney' | 'freeFuel' | 'fuelEmpty' | 'arrived' | 'washed' | 'fishWait' | 'fishGone' | 'dented' | 'fireworksEvening' | 'floatBought' | 'kiteBought' | 'harvested' | 'gardenGrowing' | 'treasureMapGot' | 'treasureHave' | 'treasureNextWeek' | 'picnicNeed' | 'huntStart' | 'huntDone' | 'kiteContestStart' | 'kiteWon' | 'treehouseUp' | 'iceSkate' | 'hotChocBought' | 'snowmanDone' | 'feederBought' | 'flowersBought' | 'flowersGiven' | 'booksTaken' | 'booksReturned' | 'breadTaken' | 'breadDelivered' | 'postcardBought' | 'postcardSent' | 'eggsTaken' | 'eggsDelivered' | 'windowBoxBought' | 'gardenWatered' | 'applesPicked' | 'applesTomorrow' | 'lemonadeBought' | 'lemonadeClosed' | 'duckBreadTaken' | 'ducksFed' | 'hopDone' | 'chalk_sun' | 'chalk_flower' | 'chalk_house' | 'chalk_car' | 'ballChamp' | 'goalScored' | 'owlSeen' | 'rainbowKite' | 'castle1' | 'castle2' | 'castle3' | 'castleDone' | 'lieDown' | 'flagsSeen' | 'crabHides', n?: number): void;
  /** Multiplayer: someone joined / left the server, or we reached the player we navigated to. */
  onPlayer?(kind: 'joined' | 'left' | 'found', name: string): void;
  /** Photo mode: the interact key / controller A was pressed (take the picture). */
  onPhotoKey?(): void;
}

const ENTER_DISTANCE = 4;
export const APARTMENT_PRICE = 5000;
const DAILY_BONUS = 500;
/** Money per 100 m driven. */
const KM_REWARD = 2;
/** A full tank lasts this many meters. */
const TANK_METERS = 14000;
/** Price of a full tank. */
const TANK_PRICE = 60;

/** The playable game: city + car + avatar + people + jobs, driven by Input. */
export class Game {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(55, 1, 0.5, 6000);
  private follow = new FollowCamera(this.camera);
  private sun: Sun;
  private scaler: ResolutionScaler;
  city?: City;
  private world?: CollisionWorld;
  vehicle?: Vehicle;
  people?: Pedestrians;
  wildlife?: Wildlife;
  /** Picnic blanket by the park pond. */
  picnic?: Picnic;
  /** Fireflies over the park at night. */
  private fireflies?: Fireflies;
  private bats?: Bats;
  private gulls?: Seagulls;
  /** Leaves and blossom drifting down from the trees near you. */
  private leaves?: Leaves;
  /** Morning mist over the lake and the park pond. */
  private mist?: Mist;
  private sunShafts?: SunShafts;
  private goldenDust = new GoldenDust();
  private heatShimmer?: HeatShimmer;
  private cityLights?: CityLights;
  private lakeLights?: LakeLights;
  private rainRipples?: RainRipples;
  private footprints?: Footprints;
  /** Water drops when you drive through a puddle after the rain. */
  private splashes = new Splashes();
  /** Exhaust puffs and breath on cold mornings. */
  private vapour = new Vapour();
  private lastThrottle = 0;
  /** The treehouse in the park, and the lookout view while you're up in it (which way you look). */
  private treehouse?: Treehouse;
  private treeUp: { yaw: number; pitch: number } | null = null;
  /** The park pond frozen on cold mornings (5:00-8:00): skate on it. */
  private icePond?: IcePond;
  private skateTime = 0;
  /** The hot chocolate stand on the frozen pond's bank, and seconds left with a warm mug in your hand. */
  private hotChoc?: HotChocStand;
  private hotChocTimer = 0;
  /** Tops of the town chimneys (smoke on cold mornings, from about half of them, only near you). */
  private chimneys: THREE.Vector3[] = [];
  /** The snowman you can build by the frozen pond. */
  private snowman?: Snowman;
  /** The sledding hill in the park (frozen mornings). */
  private sledHill?: SledHill;
  /** The bird feeder by your garden (once bought). */
  private feeder?: BirdFeeder;
  /** The flower box on the front of your house (once bought). */
  private windowBox?: WindowBox;
  /** The flower stall in the park, and seconds left holding a bouquet (give it to someone on the street). */
  private flowerStall?: FlowerStall;
  private flowerTimer = 0;
  /** Carrying something to bring somewhere: library books (to the return box in the park) or a basket of bread (to the ice cream stand). */
  carry: 'books' | 'bread' | 'postcard' | 'eggs' | 'duckBread' | null = null;
  private eggStand?: EggStand;
  private lemonade?: LemonadeStand;
  private hopscotch?: Hopscotch;
  private chalk?: ChalkArt;
  private ball?: Ball;
  private owl?: Owl;
  private sandcastle?: Sandcastle;
  private shells?: Shells;
  private bottle?: Bottle;
  private towel?: Towel;
  private iceCart?: IceCart;
  private flags?: Flags;
  private volley?: Volley;
  private crab?: Crab;
  private beachStatics?: THREE.Mesh;
  /** Lying on the beach towel (seconds so far), looking up at the sky. */
  private lying: number | null = null;
  /** How far today's sandcastle is built (0 when not started today). */
  private castleStep() { const sc = this.profile.sandcastle; return sc && sc.day === today() ? sc.step : 0; }
  /** Kicks of the park ball this session (the ⚽ sticker at 10). */
  private ballKicks = 0;
  /** Your car's own shadow, drawn every frame (see carShadow.ts). */
  private carShadow?: CarShadow;
  /** Your own shadow on foot, drawn every frame like the car's (see carShadow.ts). */
  private personShadow?: CarShadow;
  /** Hopping the hopscotch right now (seconds since the start). */
  private hopping: { t: number } | null = null;
  private orchard?: Orchard;
  private steamTmp = [new THREE.Vector3(), new THREE.Vector3()];
  private skateTold = false;
  private treeSave = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() };
  /** Little sun sparkles on top of your car. */
  private glints?: Glints;
  /** Whether your avatar casts a shadow now (not while sitting inside a car). */
  private avatarShadow = true;
  /** Empty tank: the speed the car is still rolling at (slowly going down). */
  private coastLimit = Infinity;
  /** The paper plane from the library. */
  private plane = new PaperPlane();
  /** Soap bubbles from the bubble wand. */
  private bubbles = new Bubbles();
  carWash?: CarWash;
  private iceStand?: IceCreamStand;
  private postOffice?: THREE.Mesh;
  private weather?: Weather;
  private wipers?: Wipers;
  private iceTruck?: IceTruck;
  private jingleTimer = 0;
  private fogBase = { near: 0, far: 0 };
  private library?: LibraryBuilding;
  private sandboard?: Sandboard;
  private boat?: Boat;
  private skate?: SkatePark;
  private skateRolling = false;
  private kite?: Kite;
  private garden?: Garden;
  private kiteAwarded = false;
  /** The daily kite contest is on (your kite flies and you haven't won it today). */
  private kiteContest = false;
  private sandboardAnim: 'walk' | 'slide' | null = null;
  private turnLines?: THREE.Mesh;
  private chest?: TreasureChest;
  private week = weekNumber();
  private supermarket?: SupermarketBuilding;
  private petShop?: PetShopBuilding;
  private paintShop?: PaintShopBuilding;
  private pizzeria?: PizzeriaBuilding;
  private busShelters?: BusShelters;
  private farm?: PettingFarm;
  private bakery?: BakeryBuilding;
  private funFair?: FunFair;
  private balloon?: Balloon;
  private fireworks?: Fireworks;
  private beach?: Beach;
  /** The duck float around your waist (shown while swimming, if you have one). */
  private floatMesh?: THREE.Mesh;
  private wasSwimming = false;
  /** Paddling in the lake's shallows: time to the next splash ring, and which foot. */
  private paddleT = 0;
  /** Puddle jumps in this shower (5: a sticker); back to 0 when the puddles have dried. */
  private puddleJumps = 0;
  private paddleFoot = 1;
  private coins?: Coins;
  private raceTrack?: RaceTrack;
  private jetty?: FishingJetty;
  /** Fishing at the end of the jetty: waiting for a bite, or the float is under (tap now!). */
  private fishing: { phase: 'wait' | 'bite'; t: number } | null = null;
  /** The race you're driving: countdown first, then the lap time; `next` = the gate to drive through (0 = finish). */
  private race: { count: number; t: number; next: number; passed: number } | null = null;
  /** Riding the Ferris wheel or the carousel (as a passenger: no walking). */
  private ride: { kind: RideKind; t: number; dur: number; exit: { x: number; z: number }; from: { x: number; z: number } } | null = null;
  /** Your pet that comes along (follows you on foot, sits next to you in the car). */
  private pet?: Pet;
  /** Seconds left holding an ice cream (0 = none). */
  private iceCreamTimer = 0;
  /** Binoculars at the park pond: the bird you're looking at, for how long, and where you stood. */
  private binoc: { kind: BirdKind; index: number; t: number; fresh: boolean; x: number; z: number; owl?: boolean } | null = null;
  private binocLook = new THREE.Vector3();
  private binocAim = new THREE.Vector3();
  private binocSave = { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), fov: 0 };
  garage?: Garage;
  lamps?: StreetLamps;
  /** Soft evening light on (street lamps and headlights glow). */
  evening = loadEvening();
  /** Game clock (minutes after midnight): one game minute per real second, so a day takes 24 minutes. */
  clock = (loadEvening() ? 20 : 10) * 60;
  private lightTimer = 0;
  private bakedLook = '';
  private sunDirShown = new THREE.Vector3();
  jobs?: Jobs;
  traffic?: Traffic;
  private trafficLights?: TrafficLights;
  private highwaySigns?: HighwaySigns;
  /** Places outside the city that aren't drawn when you're far away (saves draw calls): center, size. */
  private farCull: { obj: THREE.Object3D; x: number; z: number; r: number; keep?: () => boolean; far?: number }[] = [];
  private cullTimer = 0;
  roads?: RoadGraph;
  private nav?: Navigator;
  /** Destination picked on the big map. */
  private dest: P | null = null;
  private trafficCount = 8;
  /** Nearby traffic cars that may use the detailed model. */
  private trafficDetail = 2;
  /** Grass blades around the player (m); 0 = off (Snel). */
  private grassRadius = 26;
  private grass?: GrassField;
  player?: Player;
  avatar?: Avatar;
  mode: Mode = 'driving';
  private arrow = createArrow();
  private raf = 0;
  private last = performance.now();
  private disposed = false;
  /** The HUD state last sent to the UI (sent again only when something in it changed). */
  private lastState: GameState | null = null;
  private focus = new THREE.Vector3();
  private shake = 0;
  private peopleCount = 24;
  private yieldTimer = 0;
  private meters = 0;
  /** Meters driven / walked that still have to count for the daily missions. */
  private missionDrive = 0;
  private missionWalk = 0;
  private dirty = false;
  private lastSave = 0;
  private refueling = false;
  /** Seconds left of the current car wash (0 = not washing). */
  private washTimer = 0;
  /** Seconds left of the extra shine after a wash. */
  private shineTimer = 0;
  private paused = false;
  private fuelWarned = false;
  private fuelBill = 0;
  private pendingCar = false;
  private pendingContext = false;
  private pendingBrush = false;
  private honking = false;
  /** Police car: flashing lights on its roof, and whether the siren is on. */
  private sirenLights?: SirenLights;
  private sirenOn = false;
  /** 📻 Car radio (off by default; plays only while driving). */
  private radio = new Radio();
  /** Turn signals (1 / 2, d-pad left / right); they switch off by themselves after the turn. */
  private signals?: TurnSignals;
  private blinkTurned = 0;
  /**
   * First person (like Minecraft): walking, the camera is at your eyes; driving, it sits in the driver's
   * seat (dashboard view). F2 / 🎥 switches between this and the camera behind you; the choice is remembered.
   */
  private cockpit = loadFirstPerson();
  /** First person on foot: looking up / down (the left-right look is follow.yaw, also used for walking). */
  private fpPitch = 0;
  /** Seconds since you last looked around (the dashboard view only turns back to the road after a while). */
  private lookIdle = 0;
  /** 📷 Photo mode: the car / you stand still and the camera turns freely around (distance in meters). */
  private photo = false;
  private photoDist = 7;
  private cockpitYaw = 0;
  private cockpitPitch = 0;
  /** The rear-view mirror in the dashboard view: a small second view, looking back from the car's rear. */
  // The mirrors are small: 140 m behind you is plenty (it was 300 m, twice the world to draw).
  private mirrorCam = new THREE.PerspectiveCamera(48, 3.3, 0.3, 140);
  /** Multiplayer server we're on (if any), and the other players there. */
  private mp: MpSession | null = null;
  /** Multiplayer: the team coin hunt, and the other players' latest states (for their found coins). */
  private hunt?: TeamHunt;
  private others = new Map<string, { hunt?: string }>();
  private remote?: RemotePlayers;
  private offPlayers?: () => void;
  /** The player's max speed (km/h, 🏁 next to the home button), saved on this device; null = the car's top speed. */
  private maxKmh: number | null = loadMaxSpeed();

  constructor(canvas: HTMLCanvasElement, private input: Input, profile: PlayerProfile, private events: GameEvents) {
    const q = pickQuality();
    this.peopleCount = q.people;
    this.trafficCount = q.traffic;
    this.trafficDetail = q.name === 'fast' ? 0 : q.name === 'low' ? 1 : 2;
    this.grassRadius = q.name === 'fast' ? 0 : q.name === 'low' ? 16 : 26;
    this.renderer = createRenderer(canvas, { shadows: q.shadowMap > 0, antialias: q.antialias });
    this.scaler = new ResolutionScaler(this.renderer, q.maxPixelRatio, q.minPixelRatio);
    this.scene.fog = new THREE.Fog(SKY.horizon, q.fogNear, q.fogFar);
    this.fogBase = { near: q.fogNear, far: q.fogFar };
    // Rain showers and rainbows (only on the higher quality settings).
    this.weather = new Weather(q.name === 'max' || q.name === 'high');
    this.weather.onRainbow = () => awardSticker('rainbow');
    this.scene.add(this.weather.group);
    this.scene.environment = skyEnvironment(this.renderer);
    this.scene.environmentIntensity = 0.7;
    this.scene.add(createSky());
    this.sun = new Sun(this.renderer, q.shadowSize, q.shadowMap);
    this.sun.addTo(this.scene);
    this.arrow.visible = false;
    this.scene.add(this.arrow);
    this.load(q, profile);
    this.loop();
    document.addEventListener('visibilitychange', this.onHide);
    window.addEventListener('pagehide', this.onHide);
  }

  /** Save right away when the tab is hidden or closed. */
  private onHide = () => { this.save(true); sounds.setHidden(document.hidden); };

  private get profile() { return getProfile()!; }

  private async load(q: ReturnType<typeof pickQuality>, profile: PlayerProfile) {
    const [city, avatar] = await Promise.all([
      buildCity(q, (p) => this.events.onProgress(p * 0.95)),
      Avatar.create(profile.gender, profile.equipped.outfit),
    ]);
    if (this.disposed) { city.dispose(); avatar.dispose(); return; }
    this.city = city;
    this.avatar = avatar;
    this.scene.add(city.group);
    this.world = new CollisionWorld(city.layout.colliders);
    this.player = new Player(avatar);
    this.player.hasFloat = this.profile.swimFloat;
    avatar.root.traverse((o) => { o.castShadow = !o.userData.glass; });

    const spawn = this.spawnPoint(profile.spawn);
    await this.setVehicle(profile.selectedVehicle, spawn);
    if (this.disposed) return;
    // Your other cars wait in the front yard at home.
    this.garage = new Garage(city.layout, this.world);
    this.scene.add(this.garage.group);
    void this.refreshGarage();
    this.seatAvatar();
    this.follow.yaw = spawn.rot + Math.PI;
    this.focus.set(spawn.x, 1.2, spawn.z);
    this.follow.update(0, this.focus, { behindYaw: this.follow.yaw, distance: 8, pitch: 0.28, snap: true });
    this.sun.follow(this.focus, true);

    // Map pins for important places: always visible, so kids can find them.
    const pois = city.layout.pois;
    const pin = (emoji: string, ring: string, x: number, z: number, y: number) => {
      const s = createIcon(emoji, ring, 0.045);
      s.position.set(x, y, z);
      this.scene.add(s);
    };
    pin('🏠', '#ff8a2b', pois.home.x, pois.home.z, 16);
    pin('🏢', '#8e5bd9', pois.apartment.x, pois.apartment.z, 34);
    pin('⛽', '#e5484d', pois.gasStation.x, pois.gasStation.z, 12);

    this.events.onProgress(1);
    this.events.onReady();
    this.dailyBonus();
    void city.loadLater().then(() => this.warmShaders()); // the far-away models (the pines in the hills) and the towns, farms and desert, now that the city is shown; then their shaders

    // People and jobs load in the background after the city is visible.
    this.people = new Pedestrians(city.layout, this.world, this.peopleCount);
    this.scene.add(this.people.group);
    this.people.load();
    this.wildlife = new Wildlife(city.layout);
    this.scene.add(this.wildlife.group);
    this.picnic = new Picnic(city.layout, this.wildlife);
    this.scene.add(this.picnic.group);
    this.treehouse = new Treehouse(city.layout);
    this.scene.add(this.treehouse.group);
    this.icePond = new IcePond(city.layout);
    this.scene.add(this.icePond.mesh);
    this.hotChoc = new HotChocStand(city.layout);
    this.scene.add(this.hotChoc.group);
    this.snowman = new Snowman(city.layout);
    this.scene.add(this.snowman.group);
    // The sledding hill: on an empty spot of the park, away from the treehouse and the pond.
    const th = this.treehouse!.group.position, pd = city.layout.park.pond;
    this.sledHill = new SledHill(city.layout, [{ x: th.x, z: th.z, r: 8 }, { x: pd.x, z: pd.z, r: pd.r + 10 }]);
    this.scene.add(this.sledHill.group);
    this.scene.add(this.plane.mesh);
    this.scene.add(this.bubbles.mesh);
    this.fireflies = new Fireflies(city.layout);
    this.bats = new Bats(city.layout);
    this.scene.add(this.bats.mesh);
    this.gulls = new Seagulls();
    this.gulls.onCry = (vol) => sounds.gull(vol);
    this.scene.add(this.gulls.mesh);
    this.scene.add(this.fireflies.points);
    this.leaves = new Leaves(city.layout);
    this.scene.add(this.leaves.mesh, this.splashes.mesh, this.vapour.points);
    this.chimneys = townChimneys(city.layout).filter((_, i) => i % 2 === 0);
    this.mist = new Mist(city.layout);
    this.scene.add(this.mist.mesh);
    this.sunShafts = new SunShafts(city.layout);
    this.scene.add(this.sunShafts.mesh);
    this.scene.add(this.goldenDust.points);
    this.heatShimmer = new HeatShimmer();
    this.scene.add(this.heatShimmer.mesh);
    this.cityLights = new CityLights(city.layout);
    this.scene.add(this.cityLights.points);
    this.lakeLights = new LakeLights();
    this.scene.add(this.lakeLights.group);
    this.rainRipples = new RainRipples(city.layout);
    this.scene.add(this.rainRipples.mesh);
    this.footprints = new Footprints();
    this.scene.add(this.footprints.mesh);
    if (this.grassRadius > 0) {
      // (No grass blades growing through the picnic blanket.)
      this.grass = new GrassField(city.layout, (x, z) => this.world!.pointBlocked(x, z) || !!this.picnic?.covers(x, z), this.grassRadius);
      this.scene.add(this.grass.mesh, this.grass.flowers);
    }
    this.carWash = new CarWash(city.layout);
    this.scene.add(this.carWash.group);
    this.iceStand = new IceCreamStand(city.layout);
    this.scene.add(this.iceStand.group);
    this.postOffice = postOfficeMesh(city.layout);
    this.chest = new TreasureChest(treasureSpot(city.layout, this.week));
    this.scene.add(this.postOffice, this.chest.group);
    this.supermarket = new SupermarketBuilding(city.layout);
    this.scene.add(this.supermarket.group);
    this.petShop = new PetShopBuilding(city.layout);
    this.scene.add(this.petShop.group);
    this.paintShop = new PaintShopBuilding(city.layout);
    this.scene.add(this.paintShop.group);
    this.pizzeria = new PizzeriaBuilding(city.layout);
    this.scene.add(this.pizzeria.group);
    this.busShelters = new BusShelters(city.layout);
    this.scene.add(this.busShelters.group);
    this.eggStand = new EggStand();
    this.scene.add(this.eggStand.mesh);
    this.lemonade = new LemonadeStand();
    this.hopscotch = new Hopscotch(city.layout);
    this.ball = new Ball(city.layout);
    this.scene.add(this.ball.mesh, this.ball.goalMesh);
    this.owl = new Owl(city.layout);
    this.sandcastle = new Sandcastle();
    this.scene.add(this.sandcastle.mesh);
    { const sc = this.profile.sandcastle; if (sc && sc.day === today()) this.sandcastle.show(sc.step); } // today's castle is still there
    this.shells = new Shells(today(), this.sandcastle.front);
    this.scene.add(this.shells.group);
    this.bottle = new Bottle(today(), [this.sandcastle.front, ...this.shells.spots]);
    this.bottle.opened = this.profile.bottleDay === today();
    this.scene.add(this.bottle.mesh);
    this.towel = new Towel();
    this.scene.add(this.towel.mesh);
    this.iceCart = new IceCart();
    this.iceCart.onBell = (vol) => sounds.cartBell(vol);
    this.scene.add(this.iceCart.mesh);
    this.flags = new Flags();
    this.scene.add(this.flags.group);
    this.volley = new Volley();
    this.scene.add(this.volley.group);
    this.crab = new Crab();
    this.scene.add(this.crab.mesh);
    // The beach things that never move, in one draw call.
    this.beachStatics = mergeStatics([this.towel.mesh, this.flags.poles, this.volley.net]);
    this.scene.add(this.beachStatics);
    { const sh = this.profile.shells; if (sh && sh.day === today()) { this.shells.setGot(sh.got); if (sh.got.length >= SHELLS_FOR_BORDER) this.sandcastle.show(this.castleStep(), true); } }
    this.scene.add(this.owl.group);
    this.scene.add(this.hopscotch.mesh);
    this.chalk = new ChalkArt(this.hopscotch);
    this.scene.add(this.chalk.group);
    { const ch = this.profile.chalk; if (ch && ch.day === today()) this.chalk.show(ch.pic, false); } // today's picture is still there
    this.scene.add(this.lemonade.group);
    this.orchard = new Orchard();
    this.scene.add(this.orchard.mesh);
    this.farm = new PettingFarm();
    this.scene.add(this.farm.group);
    this.bakery = new BakeryBuilding(city.layout);
    this.scene.add(this.bakery.group);
    this.library = new LibraryBuilding(city.layout);
    this.scene.add(this.library.group);
    this.funFair = new FunFair(city.layout);
    this.scene.add(this.funFair.group);
    this.sandboard = new Sandboard();
    this.scene.add(this.sandboard.group);
    this.boat = new Boat();
    this.scene.add(this.boat.group);
    this.skate = new SkatePark(city.layout);
    this.scene.add(this.skate.group);
    this.kite = new Kite();
    if (this.profile.rainbowKite) this.kite.setRainbow(true);
    this.scene.add(this.kite.group);
    this.garden = new Garden(city.layout);
    this.scene.add(this.garden.group);
    this.feeder = new BirdFeeder(city.layout);
    this.scene.add(this.feeder.group);
    this.windowBox = new WindowBox(city.layout);
    this.scene.add(this.windowBox.group, this.windowBox.beeMesh);
    this.flowerStall = new FlowerStall(city.layout);
    this.scene.add(this.flowerStall.group);
    this.balloon = new Balloon();
    this.scene.add(this.balloon.group);
    this.fireworks = new Fireworks((k) => sounds.firework(k));
    this.scene.add(this.fireworks.group);
    this.beach = new Beach();
    this.scene.add(this.beach.group);
    this.coins = new Coins(city.layout, this.profile.coins, (c) => {
      const coins = [...new Set([...this.profile.coins, c.id])];
      setProfile({ ...this.profile, coins });
      void updateProfile({ coins });
      this.addMoney(COIN_REWARD, 'coin');
      this.events.onCoin?.(coins.length, COIN_COUNT);
    });
    this.scene.add(this.coins.group);
    this.raceTrack = new RaceTrack();
    this.scene.add(this.raceTrack.group);
    this.jetty = new FishingJetty();
    this.scene.add(this.jetty.group);
    this.setPet(this.profile.activePet);
    this.lamps = new StreetLamps(city.layout);
    this.scene.add(this.lamps.group);
    this.applyLight(true);
    this.jobs = new Jobs(city.layout, {
      onStart: (job) => this.events.onJobStart(job),
      onBusStop: (stop, stops, pay) => { this.addMoney(pay, 'job'); this.events.onBusStop?.(stop, stops); },
      onPostStop: (stop, stops, pay) => { this.addMoney(pay, 'job'); sounds.coin(); this.events.onPostStop?.(stop, stops); },
      onDone: (job) => {
        this.addMoney(job.reward, 'job');
        const p = this.profile;
        void updateProfile(job.kind === 'taxi' || job.kind === 'bus' ? { taxiRides: p.taxiRides + 1 } : { deliveries: p.deliveries + 1 });
        if (job.kind === 'bus') awardSticker('bus');
        if (job.kind === 'pizza') awardSticker('pizza');
        if (job.kind === 'post') awardSticker('postman');
        this.mission('jobs');
        if (job.kind === 'pizza' && job.hot) this.mission('pizza');
        this.events.onJobDone?.(job);
      },
    });
    this.scene.add(this.jobs.group);
    // Roads, navigation and friendly traffic.
    this.roads = new RoadGraph(city.layout);
    this.nav = new Navigator(this.roads);
    this.scene.add(this.nav.arrows);
    this.traffic = new Traffic(this.roads, loadTrafficOn() ? this.trafficCount : 0, this.trafficDetail);
    // Dutch traffic lights at the crossings, and the highway signs on the loop roads.
    this.trafficLights = new TrafficLights(this.roads);
    this.scene.add(this.trafficLights.group);
    this.traffic.setTrafficLights(this.trafficLights);
    this.highwaySigns = new HighwaySigns(this.roads);
    this.scene.add(this.highwaySigns.group);
    // The ice cream truck that drives round the park.
    this.iceTruck = new IceTruck(this.roads);
    this.scene.add(this.iceTruck.root);
    this.setupFarCull();
    // Dashed turning lines across the crossings: where to start steering, and how much.
    this.turnLines = turnLinesMesh(this.roads);
    this.scene.add(this.turnLines);
    this.scene.add(this.traffic.group);
    this.traffic.setLights(this.evening);
    void this.warmShaders();
  }

  /**
   * Compile the shaders of everything in the world in the background (also the far places that are
   * hidden now), so nothing stutters the first time it comes into view.
   */
  private async warmShaders() {
    // Everything hidden right now (far places, night lights, mist, rain rings, the snowman...) is made
    // visible for an instant: compileAsync collects the materials at once, so it can be hidden again
    // before the next frame while the shaders compile in the background.
    const hidden: THREE.Object3D[] = [];
    this.scene.traverse((o) => { if (!o.visible) { hidden.push(o); o.visible = true; } });
    let done: Promise<unknown> = Promise.resolve();
    try {
      done = this.renderer.compileAsync(this.scene, this.camera);
      // The shadow-map shaders are only made when shadows are drawn: draw them once, off screen, into a
      // tiny picture set up like the screen (so it needs no extra programs either).
      if (this.renderer.shadowMap.enabled) {
        const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
        rt.texture.colorSpace = THREE.SRGBColorSpace;
        (rt as unknown as { isXRRenderTarget: boolean }).isXRRenderTarget = true;
        this.renderer.shadowMap.needsUpdate = true;
        this.renderer.setRenderTarget(rt);
        this.renderer.render(this.scene, this.camera);
        this.renderer.setRenderTarget(null);
        rt.dispose();
      }
    } catch { /* older browsers: compiled on first sight */ }
    hidden.forEach((o) => { o.visible = false; });
    this.renderer.shadowMap.needsUpdate = true;
    this.cullTimer = 0;
    try { await done; } catch { /* (as above) */ }
  }

  /** Pick a destination (from the big map), or null to stop navigating. */
  setDestination(p: P | null) { this.dest = p; this.followId = null; }

  /** Navigate to another player in the server (the route follows them). Returns their name. */
  navigateToPlayer(id: string): string | null {
    const p = this.remote?.positions().find((q) => q.id === id);
    if (!p) return null;
    this.dest = { x: p.x, z: p.z };
    this.followId = id;
    this.followTimer = 0;
    return p.name;
  }
  private followId: string | null = null;
  /** Multiplayer: everyone we've seen, and since when they're missing (0 = here). */
  private knownPlayers = new Map<string, { name: string; goneAt: number }>();
  private followTimer = 0;

  /**
   * Things far from you aren't drawn: each place outside the city (and each highway sign) gets a
   * center and a size, and is hidden when you're more than ~450 m beyond it. Rides that move the
   * place (boat, balloon, sandboard) and things in use (race, fireworks, your kite) always stay.
   */
  private setupFarCull() {
    if (!this.city) return;
    const L = this.city.layout, add = (obj: THREE.Object3D | undefined, x: number, z: number, r: number, keep?: () => boolean, far?: number) => { if (obj) this.farCull.push({ obj, x, z, r, keep, far }); };
    add(this.farm?.group, PETTING.x, PETTING.z, 40);
    add(this.sandboard?.group, BIG_DUNE.x, BIG_DUNE.z, 110, () => this.ride?.kind === 'sandboard');
    add(this.boat?.group, -200, 1030, 260, () => this.ride?.kind === 'boat');
    add(this.balloon?.group, BALLOON.x, BALLOON.z, 40, () => this.ride?.kind === 'balloon');
    add(this.raceTrack?.group, RACE.x, RACE.z, 300, () => !!this.race);
    add(this.fireworks?.group, FIREWORKS_STAND.x, FIREWORKS_STAND.z, 70, () => !!this.fireworks?.active);
    add(this.beach?.group, FLOAT_FRONT.x, FLOAT_FRONT.z, 160);
    add(this.kite?.group, FLOAT_FRONT.x, FLOAT_FRONT.z, 40, () => this.profile.kite && this.mode === 'walking');
    add(this.library?.group, L.pois.library.x, L.pois.library.z, 15);
    add(this.bakery?.group, L.pois.bakery.x, L.pois.bakery.z, 15);
    add(this.garden?.group, L.pois.home.garden.x, L.pois.home.garden.z, 8);
    add(this.treehouse?.group, this.treehouse?.ladder.x ?? 0, this.treehouse?.ladder.z ?? 0, 10, undefined, 300);

    for (const sign of this.highwaySigns?.group.children ?? []) add(sign, sign.position.x, sign.position.z, 5);
    // In the city, buildings hide things sooner: the fun fair only within ~300 m (unless you're on a ride).
    const fw = L.pois.funFair.wheel;
    add(this.funFair?.group, fw.x, fw.z + 20, 30, () => this.ride?.kind === 'wheel' || this.ride?.kind === 'carousel', 300);
  }

  private updateFarCull(dt: number) {
    this.cullTimer -= dt;
    if (this.cullTimer > 0) return;
    this.cullTimer = 0.5;
    for (const c of this.farCull) c.obj.visible = (c.keep?.() ?? false) || Math.hypot(this.focus.x - c.x, this.focus.z - c.z) < c.r + (c.far ?? 450);
    // Traffic lights only stand at the city's crossings: from the highways, the lake and the towns they are
    // a pixel or two but were 66 k triangles. Hidden when you're more than 220 m outside the city.
    if (this.trafficLights) {
      const outside = Math.max(Math.abs(this.focus.x) - HALF_CITY, Math.abs(this.focus.z) - HALF_CITY, 0);
      this.trafficLights.group.visible = outside < 220;
      // The turn lines are painted on the same crossings.
      if (this.turnLines) this.turnLines.visible = outside < 220;
    }
  }

  /** You have this week's treasure map and haven't found the chest yet. */
  private hasTreasureMap() { return this.profile.treasureMap === this.week && this.profile.treasureFound !== this.week; }

  mapState(): MapState | null {
    if (!this.vehicle || !this.player) return null;
    const driving = this.mode === 'driving';
    const job = this.jobs?.active;
    return {
      x: driving ? this.vehicle.x : this.player.x,
      z: driving ? this.vehicle.z : this.player.z,
      heading: driving ? this.vehicle.heading : this.player.heading,
      path: this.nav?.remainingPath() ?? [],
      job: job ? { x: job.x, z: job.z } : null,
      dest: this.dest,
      players: this.remote?.positions() ?? [],
      following: this.followId,
      treasure: this.hasTreasureMap() && this.chest ? { x: this.chest.spot.cx, z: this.chest.spot.cz, r: TREASURE_RADIUS } : null,
      hunt: this.hunt?.center ?? null,
    };
  }

  /** Bump softly into traffic cars (no damage, they always stop for you anyway). */
  private bumpTraffic() {
    if (!this.traffic) return;
    const circles = this.traffic.circles();
    if (!circles.length) return;
    if (this.mode === 'driving') {
      const v = this.vehicle!, fx = Math.sin(v.heading), fz = Math.cos(v.heading), o = v.length / 2 - v.width / 2;
      for (const k of [o, 0, -o]) {
        const cx = v.x + fx * k, cz = v.z + fz * k;
        for (const c of circles) {
          const dx = cx - c.x, dz = cz - c.z, d = Math.hypot(dx, dz), min = c.r + v.width / 2;
          if (d < min && d > 1e-4) {
            v.x += (dx / d) * (min - d);
            v.z += (dz / d) * (min - d);
            if (Math.abs(v.speed) > 4 && this.crashTimer === 0) this.carCrash(c.car, Math.abs(v.speed));
            v.speed *= 0.5;
            if (Math.abs(v.speed) > 2) v.bumped = 0.3;
          }
        }
      }
    } else {
      const p = this.player!;
      for (const c of circles) {
        const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), min = c.r + 0.4;
        if (d < min && d > 1e-4) { p.x += (dx / d) * (min - d); p.z += (dz / d) * (min - d); }
      }
    }
  }

  /** No new crash (sound + dents) for a moment after one, so one bump is one crash. */
  private crashTimer = 0;

  /** You drove into a traffic car: a crunch, and a dent in both cars (yours stays until the garage repairs it). */
  private carCrash(other: THREE.Object3D, speed: number) {
    const v = this.vehicle!, id = v.spec.id;
    this.crashTimer = 1.5;
    sounds.carCrash(Math.min(1, speed / 18));
    this.shake = 0.35;
    if (dentCount(other) < 3) {
      const od = findDent(other, v);
      if (od) addDentMesh(other, od);
    }
    if (v.isBike) return;
    const mine = this.profile.vehicleDents[id] ?? [];
    if (mine.length >= MAX_DENTS) return;
    const pos = other.getWorldPosition(new THREE.Vector3());
    const d = findDent(v.car.root, pos);
    if (!d) return;
    addDentMesh(v.car.root, d);
    const vehicleDents = { ...this.profile.vehicleDents, [id]: [...mine, d] };
    setProfile({ ...this.profile, vehicleDents });
    void updateProfile({ vehicleDents });
    if (!mine.length) this.events.onMessage('dented', REPAIR_PRICE);
  }

  /** Garage: take all the dents out of the car you're in. False if there isn't enough money. */
  repairCar(): boolean {
    const v = this.vehicle, p = this.profile;
    if (!v || !(p.vehicleDents[v.spec.id]?.length)) return false;
    if (p.money < REPAIR_PRICE) { this.events.onMessage('needMoney', REPAIR_PRICE - p.money); return false; }
    clearDents(v.car.root);
    const vehicleDents = { ...p.vehicleDents, [v.spec.id]: [] };
    setProfile({ ...p, money: p.money - REPAIR_PRICE, vehicleDents });
    void updateProfile({ money: p.money - REPAIR_PRICE, vehicleDents });
    this.events.onMoney(-REPAIR_PRICE, 'paintShop');
    sounds.coin();
    this.setShine(false);
    this.setShine(true);
    this.shineTimer = 20;
    return true;
  }

  /** Decide where to navigate: a job first, then your map destination, then fuel. */
  private updateNav(dt: number, pos: P) {
    if (!this.nav) return;
    // Following another player: move the destination with them (not every frame: re-routing costs).
    if (this.followId) {
      const p = this.remote?.positions().find((q) => q.id === this.followId);
      if (!p) { this.followId = null; this.dest = null; }
      else {
        this.followTimer -= dt;
        if (Math.hypot(pos.x - p.x, pos.z - p.z) < 10) {
          this.followId = null;
          this.dest = null;
          this.events.onPlayer?.('found', p.name);
        } else if (this.followTimer <= 0 && this.dest && Math.hypot(p.x - this.dest.x, p.z - this.dest.z) > 8) {
          this.dest = { x: p.x, z: p.z };
          this.followTimer = 1;
        }
      }
    }
    if (this.dest && !this.followId && Math.hypot(pos.x - this.dest.x, pos.z - this.dest.z) < 14) {
      this.dest = null;
      this.events.onMessage('arrived');
    }
    const job = this.jobs?.active;
    const target = job ? { x: job.x, z: job.z } : this.dest ?? (this.profile.fuel < 0.15 ? this.city!.layout.pois.gasStation : null);
    const cur = this.nav.target;
    const heading = this.mode === 'driving' ? this.vehicle!.heading : this.player!.heading;
    if (!target !== !cur || (target && cur && Math.hypot(target.x - cur.x, target.z - cur.z) > 1)) this.nav.setTarget(target, pos, heading);
    this.nav.update(dt, pos, heading);
  }

  /** A spot on the road lane next to a door, facing along the road. */
  private roadSpotNear(x: number, z: number) {
    const near = (v: number) => LINES.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a));
    const lx = near(x), lz = near(z);
    if (Math.abs(lz - z) <= Math.abs(lx - x)) {
      // horizontal road (runs along X): drive east in the lane on the south side
      const cx = THREE.MathUtils.clamp(x, -HALF_CITY + 12, HALF_CITY - 12);
      return { x: cx, z: lz + 2.5, rot: Math.PI / 2 };
    }
    const cz = THREE.MathUtils.clamp(z, -HALF_CITY + 12, HALF_CITY - 12);
    return { x: lx - 2.5, z: cz, rot: 0 };
  }

  private spawnPoint(where: 'home' | 'apartment') {
    const pois = this.city!.layout.pois;
    if (where === 'apartment') return this.roadSpotNear(pois.apartment.door.x, pois.apartment.door.z);
    return pois.spawn;
  }

  private async setVehicle(id: string, at: { x: number; z: number; rot: number }) {
    // Load the model first, so the old car stays until the new one is ready.
    const v = await Vehicle.create(getVehicle(id), this.profile.vehicleColors[id]);
    if (this.disposed) { v.dispose(); return; }
    // Paint shop extras on this car.
    applyStripe(v.car, this.profile.vehicleStripes[id] ?? '', v.isBike);
    applyRims(v.car, this.profile.vehicleRims[id] ?? '');
    applyNeon(v.car, this.profile.vehicleNeon[id] ?? '', v.isBike);
    applySpoiler(v.car, this.profile.vehicleSpoiler[id] ?? '', v.isBike);
    applyPlate(v.car, this.profile.plate, v.isBike);
    if (!v.isBike) applyFrost(v.car.root); // icy windows on frozen mornings
    if (pondFrozen(this.clock)) FROST.value = 1; // a car that stood out all night on a frozen morning
    // Sun glints on top of the car (found before the dents and the driver are added).
    this.glints?.dispose();
    this.glints = new Glints(glintSpots(v.car, v.isBike));
    v.car.root.add(this.glints.points);
    for (const d of this.profile.vehicleDents[id] ?? []) addDentMesh(v.car.root, d);
    // Cars: their shadow comes from a simple shape drawn every frame (it never lags behind as you
    // drive); they're left out of the sun's shadow map.
    this.carShadow?.dispose();
    this.carShadow = undefined;
    // (Bikes too: a thin bike-and-rider shape.)
    v.car.root.traverse((o) => { o.castShadow = false; });
    this.carShadow = new CarShadow({ width: v.width, length: v.length, height: SKETCHFAB_VEHICLES[v.spec.id]?.height ?? 1.45, bike: v.isBike }, SKY.sunDir);
    v.root.add(this.carShadow.mesh);
    const wasSeated = this.mode === 'driving' && this.avatar?.root.parent === this.vehicle?.car.root;
    if (wasSeated) this.scene.add(this.avatar!.root);
    this.setSiren(false);
    this.sirenLights?.dispose();
    this.sirenLights = undefined;
    this.signals?.dispose();
    this.signals = new TurnSignals(v.length, v.width);
    this.blinkTurned = 0;
    this.vehicle?.dispose();
    v.place(at.x, at.z, at.rot);
    v.root.add(this.signals.group);
    if (v.spec.siren) {
      this.sirenLights = new SirenLights(v.width, ...lightBarSpot(v), SIREN_COLORS[v.spec.siren]);
      v.root.add(this.sirenLights.group);
    }
    const lights = headlightRig(v.length, v.width, true);
    lights.visible = this.evening;
    v.root.add(lights);
    // Windscreen wipers (they sweep while it rains).
    this.wipers = v.isBike ? undefined : new Wipers(v.car.root, id, v.length, v.width, SKETCHFAB_VEHICLES[id]?.height ?? 1.45);
    if (this.wipers) v.car.root.add(this.wipers.group);
    this.scene.add(v.root);
    this.vehicle = v;
  }

  // ---------------- money ----------------

  /** Daily missions: add progress; a finished mission pays its reward right away. */
  private mission(id: MissionId, amount = 1) {
    const list = todaysMissions();
    const m = list.find((x) => x.id === id);
    if (!m) return;
    const st = missionDay(this.profile);
    if (st.done.includes(id)) return;
    const value = Math.min(m.goal, (st.progress[id] ?? 0) + amount);
    const finished = value >= m.goal - 1e-6;
    const next = { day: st.day, progress: { ...st.progress, [id]: Math.round(value * 100) / 100 }, done: finished ? [...st.done, id] : st.done };
    setProfile({ ...this.profile, missions: next });
    if (!finished) { this.dirty = true; return; }
    void updateProfile({ missions: next });
    this.addMoney(m.reward, 'mission');
    this.events.onMission?.(m);
    if (list.every((x) => next.done.includes(x.id))) awardSticker('missions');
  }

  private addMoney(amount: number, reason: 'job' | 'daily' | 'apartment' | 'fuel' | 'km' | 'mission' | 'coin' | 'race' | 'fish') {
    const p = this.profile;
    setProfile({ ...p, money: Math.max(0, p.money + amount) });
    this.dirty = true;
    if (reason !== 'km' && amount > 0) { this.events.onMoney(amount, reason); sounds.coin(); }
  }

  private dailyBonus() {
    const p = this.profile;
    const today = new Date().toDateString();
    if (new Date(p.lastDailyBonus).toDateString() === today) return;
    setProfile({ ...p, lastDailyBonus: Date.now() });
    updateProfile({ lastDailyBonus: Date.now() });
    setTimeout(() => this.addMoney(DAILY_BONUS, 'daily'), 1200);
  }

  /** Buy an ice cream at the stand: you hold it for a minute. False if there isn't enough money. */
  buyIceCream(flavor: Flavor): boolean {
    const p = this.profile;
    if (p.money < ICE_CREAM_PRICE) { this.events.onMessage('needMoney', ICE_CREAM_PRICE - p.money); return false; }
    setProfile({ ...p, money: p.money - ICE_CREAM_PRICE });
    void updateProfile({ money: p.money - ICE_CREAM_PRICE });
    this.events.onMoney(-ICE_CREAM_PRICE, 'iceCream');
    const f = FLAVORS.find((q) => q.id === flavor) ?? FLAVORS[0];
    this.avatar?.holdItem(coneGeometry(f.color).scale(1.6, 1.6, 1.6)); // a bit bigger: easy to see
    this.iceCreamTimer = ICE_CREAM_TIME;
    sounds.coin();
    awardSticker('iceCream');
    this.mission('iceCream');
    return true;
  }

  /** Buy a snack at the supermarket (juice: run faster, banana: jump higher, chocolate: hold it). */
  /** Bakery: buy a treat; you hold it for a minute and it gives a small boost. */
  /**
   * Library quiz: an answer was given. A right answer pays €10, once a day per question; returns the
   * money earned (0 when wrong or already earned today).
   */
  answerQuiz(n: number, right: boolean): number {
    if (!right) return 0;
    const p = this.profile, day = today();
    const done = p.quizDay === day ? p.quizRight : [];
    if (done.includes(n)) return 0;
    const quizRight = [...done, n];
    setProfile({ ...p, money: p.money + QUIZ_REWARD, quizDay: day, quizRight });
    void updateProfile({ money: p.money + QUIZ_REWARD, quizDay: day, quizRight });
    this.events.onMoney(QUIZ_REWARD, 'quiz');
    sounds.coin();
    return QUIZ_REWARD;
  }

  buyBakery(id: BakeryId): boolean {
    const item = BAKERY.find((q) => q.id === id)!;
    const p = this.profile;
    if (p.money < item.price) { this.events.onMessage('needMoney', item.price - p.money); return false; }
    setProfile({ ...p, money: p.money - item.price });
    void updateProfile({ money: p.money - item.price });
    this.events.onMoney(-item.price, 'bakery');
    if (this.player) {
      if (id === 'croissant') this.player.speedBoost = BAKERY_TIME;
      if (id === 'cake') this.player.jumpBoost = BAKERY_TIME;
      if (id === 'cookie') { this.player.speedBoost = BAKERY_TIME / 2; this.player.jumpBoost = BAKERY_TIME / 2; }
    }
    this.avatar?.holdItem(bakeryGeometry(id).scale(1.6, 1.6, 1.6));
    this.iceCreamTimer = BAKERY_TIME;
    sounds.coin();
    awardSticker('baker');
    return true;
  }

  /** Bakery: swap 6 apples from your basket for a warm apple pie (run faster for a minute). */
  bakeApplePie(): boolean {
    const p = this.profile, have = p.basket.apple ?? 0;
    if (have < APPLE_PIE_APPLES) return false;
    const basket = { ...p.basket, apple: have - APPLE_PIE_APPLES };
    setProfile({ ...p, basket });
    void updateProfile({ basket });
    if (this.player) this.player.speedBoost = BAKERY_TIME;
    this.avatar?.holdItem(applePieGeometry().scale(1.6, 1.6, 1.6));
    this.iceCreamTimer = BAKERY_TIME;
    sounds.coin();
    awardSticker('applePie');
    return true;
  }

  /** Vegetable garden: buy seeds and sow all four beds with one crop. */
  sowGarden(crop: CropId): boolean {
    const c = cropOf(crop)!, p = this.profile;
    if (p.garden) return false;
    if (p.money < c.price) { this.events.onMessage('needMoney', c.price - p.money); return false; }
    const garden = { crop, at: Date.now() };
    setProfile({ ...p, money: p.money - c.price, garden });
    void updateProfile({ money: p.money - c.price, garden });
    this.events.onMoney(-c.price, 'garden');
    sounds.coin();
    return true;
  }

  /** Supermarket: sell all the vegetables you harvested; returns the money earned. */
  sellHarvest(): number {
    const p = this.profile;
    const total = SELLABLE.reduce((s, c) => s + (p.basket[c.id] ?? 0) * c.sell, 0);
    if (!total) return 0;
    setProfile({ ...p, money: p.money + total, basket: {} });
    void updateProfile({ money: p.money + total, basket: {} });
    this.events.onMoney(total, 'garden');
    sounds.coin();
    awardSticker('gardener');
    return total;
  }

  /** Library: a free paper plane (you keep it and can throw it again and again). */
  getPaperPlane() {
    if (this.profile.paperPlane) return;
    setProfile({ ...this.profile, paperPlane: true });
    void updateProfile({ paperPlane: true });
  }
  get hasPaperPlane() { return this.profile.paperPlane; }

  /** Ice cream stand: buy the bubble wand (you keep it). */
  buyBubbleWand(): boolean {
    const p = this.profile;
    if (p.bubbleWand) return false;
    if (p.money < BUBBLE_WAND_PRICE) { this.events.onMessage('needMoney', BUBBLE_WAND_PRICE - p.money); return false; }
    setProfile({ ...p, money: p.money - BUBBLE_WAND_PRICE, bubbleWand: true });
    void updateProfile({ money: p.money - BUBBLE_WAND_PRICE, bubbleWand: true });
    this.events.onMoney(-BUBBLE_WAND_PRICE, 'iceCream');
    sounds.coin();
    return true;
  }
  get hasBubbleWand() { return !!this.profile.bubbleWand; }

  /** Blow a stream of soap bubbles from the wand in your hand, the way you look. */
  private blowBubbles() {
    const pl = this.player;
    if (!pl || this.mode !== 'walking') return;
    const dir = this.camera.getWorldDirection(new THREE.Vector3()), yaw = Math.atan2(dir.x, dir.z);
    this.bubbles.blow(pl.x, pl.y + 1.4, pl.z, yaw);
    if (!this.carry) { this.avatar?.holdItem(bubbleWandGeometry().scale(1.6, 1.6, 1.6)); this.iceCreamTimer = Math.max(this.iceCreamTimer, 2.5); }
    sounds.bubbles();
    awardSticker('bubbles');
  }

  /** Multiplayer coin hunt with friends: picks up coins, shares them, rewards. */
  private updateHunt(dt: number, pos: { x: number; z: number }) {
    if (!this.mp || !this.city) return;
    if (!this.hunt) { this.hunt = new TeamHunt(this.city.layout, this.mp.roomId); this.scene.add(this.hunt.group); }
    const others = [...this.others.values()].map((o) => parseHunt(o.hunt)).filter((h): h is { id: number; mask: number } => !!h);
    const ev = this.hunt.update(dt, Date.now(), pos, others);
    if (ev.started) this.events.onMessage('huntStart');
    if (ev.picked) { this.addMoney(HUNT_COIN_REWARD * ev.picked, 'coin'); sounds.coin(); }
    if (ev.completed) { this.addMoney(HUNT_BONUS, 'coin'); this.events.onMessage('huntDone', HUNT_BONUS); awardSticker('teamHunt'); }
  }

  private planeLanded(meters: number) {
    const m = Math.round(meters * 10) / 10, p = this.profile;
    const record = m > p.planeBest;
    if (record) {
      setProfile({ ...p, planeBest: m });
      void updateProfile({ planeBest: m });
    }
    this.events.onPlane?.(m, Math.max(m, p.planeBest), record && p.planeBest > 0);
    if (m >= PLANE_STICKER_M) awardSticker('pilot');
  }

  /** Supermarket / bakery: a picnic basket for the blanket by the park pond (you can carry a few). */
  buyPicnicBasket(): boolean {
    const p = this.profile;
    if (p.picnicBaskets >= MAX_BASKETS) return false;
    if (p.money < PICNIC_PRICE) { this.events.onMessage('needMoney', PICNIC_PRICE - p.money); return false; }
    const picnicBaskets = p.picnicBaskets + 1;
    setProfile({ ...p, money: p.money - PICNIC_PRICE, picnicBaskets });
    void updateProfile({ money: p.money - PICNIC_PRICE, picnicBaskets });
    this.events.onMoney(-PICNIC_PRICE, 'supermarket');
    sounds.coin();
    return true;
  }
  get picnicBaskets() { return this.profile.picnicBaskets; }

  /** The harvest you carry (crop → how many). */
  get basket() { return this.profile.basket; }

  buySnack(id: SnackId): boolean {
    const item = SNACKS.find((q) => q.id === id)!;
    const p = this.profile;
    if (p.money < item.price) { this.events.onMessage('needMoney', item.price - p.money); return false; }
    setProfile({ ...p, money: p.money - item.price });
    void updateProfile({ money: p.money - item.price });
    this.events.onMoney(-item.price, 'supermarket');
    if (id === 'juice' && this.player) this.player.speedBoost = SNACK_TIME;
    if (id === 'banana' && this.player) this.player.jumpBoost = SNACK_TIME;
    if (id === 'chocolate') { this.avatar?.holdItem(chocolateGeometry().scale(1.6, 1.6, 1.6)); this.iceCreamTimer = SNACK_TIME; }
    sounds.coin();
    awardSticker('supermarket');
    return true;
  }

  /**
   * Paint shop: new paint (EUR 50), a roof stripe or rim color (EUR 80 each) for the car you're in.
   * Choosing what the car already has is free. The car shines afterwards.
   */
  paintCar(part: 'color' | 'stripe' | 'rims' | 'neon' | 'spoiler', value: string): boolean {
    const v = this.vehicle, p = this.profile;
    if (!v) return false;
    const id = v.spec.id;
    const current = part === 'color' ? p.vehicleColors[id] ?? v.spec.color : part === 'stripe' ? p.vehicleStripes[id] ?? '' : part === 'neon' ? p.vehicleNeon[id] ?? '' : part === 'spoiler' ? p.vehicleSpoiler[id] ?? '' : p.vehicleRims[id] ?? '';
    if (current === value) return true;
    const price = part === 'color' ? PAINT_PRICE : part === 'neon' ? NEON_PRICE : part === 'spoiler' ? SPOILER_PRICE : EXTRA_PRICE;
    if (p.money < price) { this.events.onMessage('needMoney', price - p.money); return false; }
    const changes: Partial<PlayerProfile> = { money: p.money - price };
    if (part === 'color') { changes.vehicleColors = { ...p.vehicleColors, [id]: value }; v.car.setColor(value); }
    if (part === 'stripe') { changes.vehicleStripes = { ...p.vehicleStripes, [id]: value }; applyStripe(v.car, value, v.isBike); }
    if (part === 'rims') { changes.vehicleRims = { ...p.vehicleRims, [id]: value }; applyRims(v.car, value); }
    if (part === 'neon') { changes.vehicleNeon = { ...p.vehicleNeon, [id]: value }; applyNeon(v.car, value, v.isBike); }
    if (part === 'spoiler') { changes.vehicleSpoiler = { ...p.vehicleSpoiler, [id]: value }; applySpoiler(v.car, value, v.isBike); }
    setProfile({ ...p, ...changes });
    void updateProfile(changes);
    this.events.onMoney(-price, 'paintShop');
    this.setShine(false);
    this.setShine(true);
    this.shineTimer = 20;
    sounds.coin();
    awardSticker('paintShop');
    return true;
  }

  /**
   * Paint shop: your own number plate text on the back of your cars (all of them), EUR 30.
   * Returns 'rude' when the word isn't allowed, 'money' when there isn't enough money.
   */
  setPlate(text: string): 'ok' | 'rude' | 'money' {
    const v = this.vehicle, p = this.profile;
    const typed = text.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
    const plate = cleanPlate(typed);
    if (typed && !plate) return 'rude';
    if (plate === p.plate) return 'ok';
    // Taking your plate off again is free.
    const price = plate ? PLATE_PRICE : 0;
    if (p.money < price) { this.events.onMessage('needMoney', price - p.money); return 'money'; }
    const changes: Partial<PlayerProfile> = { plate, money: p.money - price };
    setProfile({ ...p, ...changes });
    void updateProfile(changes);
    if (v) applyPlate(v.car, plate, v.isBike);
    if (price) { this.events.onMoney(-price, 'paintShop'); sounds.coin(); }
    return 'ok';
  }

  /** The horn of the car you're in. */
  carHorn(): HornId {
    const id = this.vehicle ? this.profile.vehicleHorns[this.vehicle.spec.id] : undefined;
    // Bikes and scooters ring a bell unless you chose another horn for them in the horn shop.
    return isHorn(id) ? id : this.vehicle?.isBike ? 'bell' : 'normal';
  }

  /** Horn shop: hear a horn for a moment. */
  previewHorn(id: HornId) {
    sounds.hornStart(id);
    clearTimeout(this.previewTimer);
    this.previewTimer = window.setTimeout(() => { if (!this.honking) sounds.hornStop(); }, 1400);
  }
  private previewTimer = 0;

  /** Horn shop: buy a horn (once) and/or choose it for the car you're in. False if there isn't enough money. */
  chooseHorn(id: HornId): boolean {
    const v = this.vehicle, p = this.profile, horn = HORNS.find((x) => x.id === id);
    if (!v || !horn) return false;
    const owned = horn.price === 0 || p.horns.includes(id);
    if (!owned && p.money < horn.price) { this.events.onMessage('needMoney', horn.price - p.money); return false; }
    const changes: Partial<PlayerProfile> = { vehicleHorns: { ...p.vehicleHorns, [v.spec.id]: id } };
    if (!owned) { changes.horns = [...p.horns, id]; changes.money = p.money - horn.price; }
    setProfile({ ...p, ...changes });
    void updateProfile(changes);
    if (!owned) { this.events.onMoney(-horn.price, 'paintShop'); sounds.coin(); awardSticker('hornShop'); }
    return true;
  }

  /** What the car you're in has now (for the paint shop panel). */
  carLook() {
    const v = this.vehicle, p = this.profile;
    if (!v) return null;
    const id = v.spec.id;
    return { neon: p.vehicleNeon[id] ?? '', spoiler: p.vehicleSpoiler[id] ?? '', dents: p.vehicleDents[id]?.length ?? 0, color: p.vehicleColors[id] ?? v.spec.color, stripe: p.vehicleStripes[id] ?? '', rims: p.vehicleRims[id] ?? '', paintable: SKETCHFAB_VEHICLES[id]?.paintable ?? true, bike: v.isBike, plate: p.plate };
  }

  /** Buy a piece of furniture for the apartment. False if there isn't enough money. */
  buyFurniture(id: string): boolean {
    const item = FURNITURE.find((f) => f.id === id), p = this.profile;
    if (!item || p.furniture.includes(id)) return false;
    if (p.money < item.price) { this.events.onMessage('needMoney', item.price - p.money); return false; }
    const furniture = [...p.furniture, id];
    setProfile({ ...p, money: p.money - item.price, furniture });
    void updateProfile({ money: p.money - item.price, furniture });
    this.events.onMoney(-item.price, 'furniture');
    sounds.coin();
    awardSticker('furniture');
    return true;
  }

  /** Buy a pet in the pet shop (it comes along right away). False if there isn't enough money. */
  buyPet(id: string): boolean {
    const spec = getPet(id), p = this.profile;
    if (!spec) return false;
    if (p.pets.includes(id)) { this.choosePet(id); return true; }
    if (p.money < spec.price) { this.events.onMessage('needMoney', spec.price - p.money); return false; }
    const pets = [...p.pets, id];
    setProfile({ ...p, money: p.money - spec.price, pets, activePet: id });
    void updateProfile({ money: p.money - spec.price, pets, activePet: id });
    this.events.onMoney(-spec.price, 'petShop');
    this.setPet(id);
    sounds.coin();
    return true;
  }

  /** Pick which of your pets comes along ('' = none). */
  choosePet(id: string) {
    const p = this.profile;
    if (id && !p.pets.includes(id)) return;
    setProfile({ ...p, activePet: id });
    void updateProfile({ activePet: id });
    this.setPet(id);
  }

  private setPet(id: string) {
    if (this.pet?.spec.id === id) return;
    this.pet?.dispose();
    this.pet = undefined;
    const spec = getPet(id);
    if (!spec || !this.player) return;
    this.pet = new Pet(spec);
    const pl = this.player;
    this.pet.place(pl.x - Math.sin(pl.heading) * 1.5, pl.z - Math.cos(pl.heading) * 1.5, pl.heading);
    this.scene.add(this.pet.root);
  }

  /** On foot: the pet trots after you (a bit behind, to the side). In the car: on the passenger seat. */
  private updatePet(dt: number) {
    const pet = this.pet, v = this.vehicle, pl = this.player;
    if (!pet || !v || !pl) return;
    if (this.mode === 'driving') {
      if (pet.root.parent !== v.car.root) {
        v.car.root.add(pet.root);
        const s = v.car.seat;
        pet.root.position.set(-s.x, s.y - 0.32, s.z);
        pet.root.rotation.set(0, 0, 0);
        pet.root.scale.setScalar(0.85);
      }
      pet.animate(dt);
      return;
    }
    if (pet.root.parent !== this.scene) {
      this.scene.add(pet.root);
      pet.root.scale.setScalar(1);
      pet.place(pl.x - Math.sin(pl.heading) * 1.2 + Math.cos(pl.heading) * 0.8, pl.z - Math.cos(pl.heading) * 1.2 - Math.sin(pl.heading) * 0.8, pl.heading);
    }
    const back = 1.3, side = 0.6;
    pet.follow(dt, { x: pl.x - Math.sin(pl.heading) * back + Math.cos(pl.heading) * side, z: pl.z - Math.cos(pl.heading) * back - Math.sin(pl.heading) * side }, pl.speed);
  }

  /** Save right now (before the page reloads for an update). */
  saveNow() { this.save(true); }

  /** Saves money/fuel/km at most every few seconds (and on exit). */
  private save(force = false) {
    if (!this.dirty) return;
    // Real time (not game time), so slow devices still save every few seconds.
    const now = performance.now();
    if (!force && now - this.lastSave < 4000) return;
    this.lastSave = now;
    this.dirty = false;
    const p = this.profile;
    updateProfile({ money: Math.round(p.money), fuel: Math.round(p.fuel * 1000) / 1000, km: Math.round(p.km * 10) / 10, ...(p.missions ? { missions: p.missions } : {}) });
  }

  // ---------------- car / walking ----------------

  private seatAvatar() {
    const v = this.vehicle!, a = this.avatar!;
    v.car.root.add(a.root);
    const scale = v.car.seatScale ?? SEATED_SCALE;
    a.root.position.copy(seatedRootPosition(v.car.seat, scale));
    a.root.rotation.set(0, 0, 0);
    a.root.scale.setScalar(scale);
    a.setTallGear(false);
    a.play('SitDown', { once: true, fade: 0.2, then: null });
    this.mode = 'driving';
  }

  private startFishing() {
    const p = this.player, a = this.avatar;
    if (!p || !a) return;
    this.iceCreamTimer = 0;
    a.holdItem(rodGeometry());
    p.heading = Math.atan2(FLOAT.x - p.x, FLOAT.z - p.z);
    this.follow.yaw = Math.PI - 0.35; // camera a bit to the left, so the float shows next to you
    this.fishing = { phase: 'wait', t: 3 + Math.random() * 5 };
  }

  private stopFishing() {
    this.fishing = null;
    this.avatar?.holdItem(null);
  }

  private catchFish() {
    const fish = randomFish(), p = this.profile;
    const isNew = !p.fish[fish.id];
    const counts = { ...p.fish, [fish.id]: (p.fish[fish.id] ?? 0) + 1 };
    setProfile({ ...this.profile, fish: counts });
    void updateProfile({ fish: counts });
    this.addMoney(fish.reward, 'fish');
    this.events.onFish?.(fish, isNew);
    awardSticker('fish');
    if (FISH.every((f) => counts[f.id])) awardSticker('fishAll');
    if (this.fishing) this.fishing = { phase: 'wait', t: 3 + Math.random() * 6 };
  }

  /** Fishing: wait for a bite, then the float stays under for a moment; walking away stops. */
  private updateFishing(dt: number) {
    const f = this.fishing, p = this.player, a = this.avatar;
    if (!p || !a) return;
    if (f && (this.mode !== 'walking' || Math.hypot(p.x - FISH_SPOT.x, p.z - FISH_SPOT.z) > 3.2)) this.stopFishing();
    let tip: THREE.Vector3 | null = null;
    if (this.fishing) {
      const g = this.fishing;
      g.t -= dt;
      if (g.t <= 0 && g.phase === 'wait') { g.phase = 'bite'; g.t = BITE_TIME; sounds.blinkerTick(true); }
      else if (g.t <= 0) { this.events.onMessage('fishGone'); g.phase = 'wait'; g.t = 3 + Math.random() * 5; }
      tip = new THREE.Vector3(p.x + Math.sin(p.heading) * 1.7, p.y + 2.5, p.z + Math.cos(p.heading) * 1.7);
    }
    this.jetty?.update(dt, tip, this.fishing?.phase === 'bite');
  }

  /** Swimming: splash + sticker when you go in, the duck float around your waist, ripples. */
  private updateSwimming(dt: number) {
    const pl = this.player, a = this.avatar;
    if (!pl || !a) return;
    const swimming = this.mode === 'walking' && !this.ride && pl.swimming;
    if (swimming && !this.wasSwimming) { sounds.splash(); awardSticker('swim'); }
    this.wasSwimming = swimming;
    if (swimming && pl.hasFloat && !this.floatMesh) {
      this.floatMesh = new THREE.Mesh(floatGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4 }));
      this.floatMesh.position.y = 1.0;
    }
    if (this.floatMesh) {
      if (swimming && pl.hasFloat && this.floatMesh.parent !== a.root) a.root.add(this.floatMesh);
      this.floatMesh.visible = swimming && pl.hasFloat;
    }
    this.beach?.update(dt, swimming ? { x: pl.x, z: pl.z, moving: pl.speed > 0.1 } : null);
  }

  private stopRace() {
    this.race = null;
    this.raceTrack?.highlight(null);
  }

  /** Desert race: 3-2-1 (the car waits), then drive through the gates in order and back over the finish line. */
  private updateRace(dt: number) {
    const r = this.race, v = this.vehicle, track = this.raceTrack;
    if (!r || !v || !track) return;
    if (this.mode !== 'driving' || r.t > 600) { this.stopRace(); return; }
    if (r.count > 0) {
      v.limit = 0;
      const before = Math.ceil(r.count);
      r.count -= dt;
      if (Math.ceil(r.count) !== before) sounds.blinkerTick(r.count > 0);
      if (r.count <= 0) { r.count = 0; sounds.coin(); }
      return;
    }
    r.t += dt;
    const g = track.gates[r.next];
    if (Math.hypot(v.x - g.x, v.z - g.z) > RACE.half + 4) return;
    if (r.next === 0) { this.finishRace(r.t); return; }
    r.passed++;
    sounds.blinkerTick(true);
    r.next = r.passed >= CHECKPOINTS ? 0 : r.next + 1;
    track.highlight(r.next);
  }

  private finishRace(time: number) {
    const v = this.vehicle!, p = this.profile, id = v.spec.id;
    this.stopRace();
    const medal = medalFor(time, v.spec.topSpeed);
    const old = p.raceBest[id];
    const record = !old || time < old;
    const best = record ? time : old;
    const raceBest = { ...p.raceBest, [id]: Math.round(best * 10) / 10 };
    setProfile({ ...this.profile, raceBest });
    void updateProfile({ raceBest });
    const prize = MEDAL_PRIZE[medal];
    this.addMoney(prize, 'race');
    this.events.onRaceDone?.({ medal, time, best, record, prize });
    awardSticker('race');
    if (medal === 'gold') awardSticker('raceGold');
  }

  /** Pay and get on the Ferris wheel or the carousel; you get off by yourself when the ride is over. */
  private startRide(kind: RideKind, price: number) {
    if (!this.funFair || !this.balloon || !this.avatar || !this.city || this.ride) return;
    const p = this.profile;
    if (p.money < price) { this.events.onMessage('needMoney', price - p.money); return; }
    setProfile({ ...p, money: p.money - price });
    void updateProfile({ money: p.money - price });
    if (kind === 'skate') {
      // Skateboarding is free: you stand on the board and the ride does the tricks.
      if (!this.skate) return;
      const { seat, duration } = this.skate.start();
      const a = this.avatar;
      seat.add(a.root);
      a.root.position.set(0, 0.12, 0);
      a.root.rotation.set(0, 0, 0);
      a.root.scale.setScalar(1);
      a.play('Walk', { fade: 0.2 });
      this.skateRolling = false;
      const sp = this.city.layout.pois.skatePark;
      this.ride = { kind, t: 0, dur: duration, exit: sp.front, from: { x: sp.x, z: sp.z } };
      awardSticker('skater');
      return;
    }
    if (kind === 'sandboard') {
      // Sandboard: you stand on it (no sitting); pulled up by the rope tow, then you slide down.
      if (!this.sandboard) return;
      this.events.onMoney(-price, 'sandboard');
      const { seat, duration } = this.sandboard.start();
      const a = this.avatar;
      seat.add(a.root);
      a.root.position.set(0, 0.06, 0);
      a.root.rotation.set(0, 0, 0);
      a.root.scale.setScalar(1);
      a.play('Walk', { fade: 0.2 });
      this.sandboardAnim = 'walk';
      this.ride = { kind, t: 0, dur: duration, exit: SANDBOARD_END, from: SANDBOARD_TOP };
      awardSticker('sandboard');
      return;
    }
    if (kind === 'read') {
      // Reading chair by the library (free): sit down; the story stays open until you close it.
      if (!this.library) return;
      const a = this.avatar, scale = 0.9;
      this.library.seat.add(a.root);
      a.root.position.copy(seatedRootPosition(new THREE.Vector3(), scale));
      a.root.rotation.set(0, 0, 0);
      a.root.scale.setScalar(scale);
      a.setTallGear(false);
      a.play('SitDown', { once: true, fade: 0.2, then: null });
      this.ride = { kind, t: 0, dur: Infinity, exit: this.library.readSpot, from: this.library.chair };
      return;
    }
    if (kind === 'sled') {
      // Sledding is free: sit on the sled at the top and slide down.
      if (!this.sledHill) return;
      const { seat, duration } = this.sledHill.board();
      const a = this.avatar, scale = 0.9;
      seat.add(a.root);
      a.root.position.copy(seatedRootPosition(new THREE.Vector3(), scale)).add(new THREE.Vector3(0, 0.12, -0.15));
      a.root.rotation.set(0, 0, 0);
      a.root.scale.setScalar(scale);
      a.setTallGear(false);
      a.play('SitDown', { once: true, fade: 0.2, then: null });
      this.ride = { kind, t: 0, dur: duration, exit: this.sledHill.end, from: this.sledHill.center };
      awardSticker('sledder');
      return;
    }
    if (kind === 'picnic') {
      // Picnic: one basket from your bag; sit on the blanket facing the pond, the ducks come over.
      if (!this.picnic || p.picnicBaskets <= 0) return;
      const picnicBaskets = p.picnicBaskets - 1;
      setProfile({ ...this.profile, picnicBaskets });
      void updateProfile({ picnicBaskets });
      const { seat, duration } = this.picnic.board();
      const a = this.avatar, scale = 0.9;
      seat.add(a.root);
      a.root.position.copy(seatedRootPosition(new THREE.Vector3(), scale));
      a.root.rotation.set(0, 0, 0);
      a.root.scale.setScalar(scale);
      a.setTallGear(false);
      a.play('SitDown', { once: true, fade: 0.2, then: null });
      this.ride = { kind, t: 0, dur: duration, exit: this.picnic.front, from: this.picnic.spot };
      awardSticker('picnic');
      return;
    }
    if (kind === 'boat' && !this.boat) return;
    this.events.onMoney(-price, kind === 'balloon' ? 'balloon' : kind === 'boat' ? 'boat' : 'funFair');
    const { seat, duration } = kind === 'balloon' ? this.balloon.board() : kind === 'boat' ? this.boat!.board() : this.funFair.board(kind);
    const fair = kind === 'balloon' || kind === 'boat' ? null : this.city.layout.pois.funFair[kind];
    // Off the boat you step back onto the jetty, facing land (north).
    const exit = fair ? fair.front : kind === 'boat' ? BOAT_FRONT : BALLOON_FRONT;
    const from = fair ?? (kind === 'boat' ? { x: BOAT_FRONT.x, z: BOAT_FRONT.z + 3 } : { x: BALLOON_FRONT.x, z: BALLOON_FRONT.z + 3 });
    const a = this.avatar, scale = 0.9;
    seat.add(a.root);
    a.root.position.copy(seatedRootPosition(new THREE.Vector3(), scale));
    a.root.rotation.set(0, 0, 0);
    a.root.scale.setScalar(scale);
    a.setTallGear(false);
    a.play('SitDown', { once: true, fade: 0.2, then: null });
    this.ride = { kind, t: 0, dur: duration, exit, from };
    awardSticker(kind === 'balloon' ? 'balloon' : kind === 'boat' ? 'boat' : 'funFair');
    if (kind !== 'boat') this.mission('funFair');
  }

  private endRide() {
    if (!this.ride || !this.avatar || !this.player || !this.city) return;
    const front = this.ride.exit, fair = this.ride.from;
    if (this.ride.kind === 'skate') this.skate?.leave();
    if (this.ride.kind === 'balloon') this.balloon?.leave();
    else if (this.ride.kind === 'boat') this.boat?.leave();
    else if (this.ride.kind === 'sandboard') this.sandboard?.leave();
    else if (this.ride.kind === 'picnic') this.picnic?.leave();
    else if (this.ride.kind === 'sled') this.sledHill?.leave();
    else if (this.ride.kind !== 'read') this.funFair?.leave();
    const wasBoard = this.ride.kind === 'sandboard' || this.ride.kind === 'skate';
    this.ride = null;
    const a = this.avatar;
    this.scene.add(a.root);
    a.root.scale.setScalar(1);
    a.setTallGear(true);
    // Step off facing away from the ride.
    this.player.place(front.x, front.z, Math.atan2(front.x - fair.x, front.z - fair.z));
    if (wasBoard) a.play('Idle', { fade: 0.2 }); else a.play('StandUp', { once: true, fade: 0.15, then: 'Idle' });
  }

  private toggleCar() {
    const v = this.vehicle!, a = this.avatar!, p = this.player!;
    if (this.mode === 'driving') {
      if (v.kmh > 8) return;
      v.speed = 0;
      const door = v.localToWorld(v.width / 2 + 0.9, v.car.seat.z);
      this.scene.add(a.root);
      a.root.scale.setScalar(1);
      a.setTallGear(true);
      p.place(door.x, door.z, v.heading + Math.PI / 2);
      a.play('StandUp', { once: true, fade: 0.15, then: 'Idle' });
      this.mode = 'walking';
      if (this.cockpit) { this.follow.yaw = v.heading + this.cockpitYaw + Math.PI; this.fpPitch = 0; } // keep looking the same way
      this.setSiren(false);
      if (this.signals) this.signals.side = null;
      sounds.door();
    } else if (this.canEnter()) {
      this.seatAvatar();
      sounds.door();
    }
  }

  /** Play on a multiplayer server: share my state, show the others. */
  setMultiplayer(session: MpSession) {
    this.mp = session;
    this.remote = new RemotePlayers();
    this.scene.add(this.remote.group);
    // "<name> joined the server" (not for the players who were already there when we joined).
    // Someone only counts as gone after missing for a few seconds, so a short connection hiccup
    // doesn't show "left" + "joined" again.
    const since = Date.now();
    this.offPlayers = session.onPlayers((players) => {
      this.remote?.sync(players);
      this.others = players as Map<string, { hunt?: string }>;
      for (const [id, p] of players) {
        const k = this.knownPlayers.get(id);
        if (k) { k.goneAt = 0; k.name = p.name; continue; }
        this.knownPlayers.set(id, { name: p.name, goneAt: 0 });
        if (Date.now() - since > 4000) this.events.onPlayer?.('joined', cleanText(p.name, 20) || '?');
      }
      for (const [id, k] of this.knownPlayers) if (!players.has(id) && !k.goneAt) k.goneAt = Date.now();
    });
  }

  /**
   * The camera's near/far range. Normally near = 0.5 m (good depth precision for the whole city), but
   * in the dashboard view the steering wheel and gauges are closer than that and would be cut away.
   */
  private setCameraRange(cockpit: boolean) {
    const near = cockpit ? 0.05 : 0.5, far = cockpit ? 2500 : 6000;
    if (this.camera.near === near) return;
    this.camera.near = near;
    this.camera.far = far;
    this.camera.updateProjectionMatrix();
  }

  /**
   * How far along the car the driver's eyes are (car-local z). As far back as 30 cm behind the hips,
   * but never behind a wall (the partition behind a van's cab, a supercar's rear bulkhead): it tries
   * spots from back to front and takes the first one with nothing right in front of it. Cached per car.
   */
  private cockpitEyeZ(v: Vehicle): number {
    const car = v.car;
    if (car.root.userData.eyeZ !== undefined) return car.root.userData.eyeZ as number;
    const scale = car.seatScale ?? 0.74;
    // Ray in the car's own space (car root without its world transform).
    const holder = new THREE.Group();
    const parent = car.root.parent;
    const saved = car.root.matrix.clone();
    holder.add(car.root);
    car.root.position.set(0, 0, 0); car.root.rotation.set(0, 0, 0); car.root.scale.setScalar(1);
    holder.updateMatrixWorld(true);
    const ray = new THREE.Raycaster();
    const dir = new THREE.Vector3(0, Math.sin(-0.12), Math.cos(-0.12));
    let eyeZ = car.seat.z + 0.1;
    for (const dz of [-0.3, -0.2, -0.1, 0, 0.1]) {
      ray.set(new THREE.Vector3(car.seat.x, car.seat.y + 1.0 * scale, car.seat.z + dz), dir);
      ray.far = 0.35;
      // Ignore your own driver (sitting right there, hidden in this view).
      const avatarRoot = this.avatar?.root;
      const isAvatar = (o: THREE.Object3D | null) => { for (; o; o = o.parent) if (o === avatarRoot) return true; return false; };
      const hit = ray.intersectObject(car.root, true).find((h) => !isAvatar(h.object));
      if (!hit) { eyeZ = car.seat.z + dz; break; }
    }
    // Put the car back where it was.
    parent?.add(car.root);
    saved.decompose(car.root.position, car.root.quaternion, car.root.scale);
    car.root.userData.eyeZ = eyeZ;
    return eyeZ;
  }

  /**
   * Mirrors (dashboard view only): the view back along the left and the right side of the car, drawn over
   * the wing mirrors (so they don't hide the traffic lights ahead). Same size formula as the frames in the
   * HUD (.mirror-frame): 4% from the side, top 43%, width min(19vw, 320px), height 56% of the width.
   */
  private mirrorTurn = 0;
  /** Each mirror's own little picture (drawn every other frame), and a quad that shows it on screen. */
  private mirrorRT: Record<string, THREE.WebGLRenderTarget> = {};
  private mirrorBlit: { scene: THREE.Scene; cam: THREE.OrthographicCamera; mat: THREE.ShaderMaterial } | null = null;

  private renderMirror(v: Vehicle, side: 1 | -1, fresh = true) {
    const r = this.renderer, canvas = r.domElement;
    const cssW = canvas.clientWidth, cssH = canvas.clientHeight;
    if (!cssW || !cssH) return;
    const w = Math.min(cssW * 0.19, 320), h = w * 0.56, top = cssH * 0.43;
    const left = side > 0 ? cssW * 0.04 : cssW * 0.96 - w;
    const dpr = r.getPixelRatio(), pw = Math.max(1, Math.round(w * dpr)), ph = Math.max(1, Math.round(h * dpr));
    const key = side > 0 ? 'L' : 'R';
    let rt = this.mirrorRT[key];
    if (!rt || rt.width !== pw || rt.height !== ph) {
      rt?.dispose();
      rt = this.mirrorRT[key] = new THREE.WebGLRenderTarget(pw, ph, { type: THREE.HalfFloatType, depthBuffer: true });
      // Drawn exactly like the screen (tone mapped, sRGB out), so every material uses the same shader
      // program in the mirrors as on screen. A normal render target gets linear output without tone
      // mapping, which made three.js compile a second program for nearly every material (~30 extra).
      // three.js renders "XR" targets with the screen's settings, taking the color space from the texture.
      rt.texture.colorSpace = THREE.SRGBColorSpace;
      (rt as unknown as { isXRRenderTarget: boolean }).isXRRenderTarget = true;
      fresh = true; // a new (empty) picture: draw it now
    }
    if (fresh) this.drawMirror(v, side, rt, w / h);
    // Show the mirror's picture in its frame on screen.
    if (!this.mirrorBlit) {
      // The picture is already tone mapped and in sRGB: copy it as it is (no conversions).
      const mat = new THREE.ShaderMaterial({
        uniforms: { map: { value: null } }, depthTest: false, depthWrite: false, toneMapped: false,
        vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: 'uniform sampler2D map; varying vec2 vUv; void main() { gl_FragColor = vec4(texture2D(map, vUv).rgb, 1.0); }',
      });
      const scene = new THREE.Scene();
      scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
      this.mirrorBlit = { scene, cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), mat };
    }
    this.mirrorBlit.mat.uniforms.map.value = rt.texture;
    r.setScissorTest(true);
    r.setScissor(left, cssH - top - h, w, h);
    r.setViewport(left, cssH - top - h, w, h);
    r.autoClear = false;
    r.render(this.mirrorBlit.scene, this.mirrorBlit.cam);
    r.autoClear = true;
    r.setScissorTest(false);
    r.setViewport(0, 0, cssW, cssH);
  }

  /**
   * Parts of your own car a wing mirror can't see: it looks backwards, so nothing ahead of it (front
   * wheels, headlights, the bonnet), and nothing on the other side of the car (those wheels, lights,
   * doors). Worked out once per car and side (in the car's own space).
   */
  private mirrorBlindCache = new WeakMap<THREE.Object3D, Record<string, THREE.Object3D[]>>();
  private mirrorBlind(v: Vehicle, side: 1 | -1, mirrorZ: number): THREE.Object3D[] {
    const root = v.car.root;
    let c = this.mirrorBlindCache.get(root);
    if (!c) this.mirrorBlindCache.set(root, (c = {}));
    const key = String(side);
    if (c[key]) return c[key];
    // The wheels (rim, tyre, brake disc each): only the rear wheel on the mirror's own side can be seen.
    // (The car's parts are merged per material and span the whole car, so only the wheels can be told apart.)
    const w = v.car.wheels, out = new Set<THREE.Object3D>();
    for (const p of [w.fl, w.fr, w.rl, w.rr]) {
      const ahead = p.position.z > mirrorZ, otherSide = p.position.x * side < 0;
      if (ahead || otherSide) out.add(p);
    }
    // Bikes share one pivot per axle: never hide the one that's also the visible wheel.
    for (const p of [w.rl, w.rr]) if (p.position.z <= mirrorZ && p.position.x * side >= 0) out.delete(p);
    return (c[key] = [...out]);
  }

  /** Draws the view from one wing mirror into its picture. */
  private drawMirror(v: Vehicle, side: 1 | -1, rt: THREE.WebGLRenderTarget, aspect: number) {
    const r = this.renderer;
    const w = aspect, h = 1;
    const sf = SKETCHFAB_VEHICLES[v.spec.id];
    // From the wing mirror (+x is the car's left side, -x its right), looking back and a little outward.
    const back = new THREE.Vector3(side * (v.width / 2 + 0.25), (sf?.height ?? 1.4) * 0.75, v.length / 2 - 1.4);
    v.car.root.updateWorldMatrix(true, false);
    const from = back.clone().applyMatrix4(v.car.root.matrixWorld);
    const yaw = v.heading + Math.PI - 0.12 * side;
    this.mirrorCam.aspect = w / h;
    this.mirrorCam.updateProjectionMatrix();
    this.mirrorCam.position.copy(from);
    this.mirrorCam.lookAt(from.x + Math.sin(yaw) * 10, from.y - 0.6, from.z + Math.cos(yaw) * 10);
    r.setRenderTarget(rt);
    r.clear(true, true, false);
    // Your own car in the mirror: only its body and wheels (not the seats, dashboard, badges, calipers).
    // Also small things you don't miss in a little mirror: grass blades, falling leaves, coins, the
    // turn lines on the road and the birds.
    const skip: (THREE.Object3D | undefined)[] = [this.grass?.mesh, this.grass?.flowers, this.leaves?.mesh, this.coins?.group, this.turnLines, this.wildlife?.group, this.goldenDust.points, this.fireflies?.points, this.bats?.mesh, this.gulls?.mesh];
    const hide = [...v.mirrorHide, ...this.mirrorBlind(v, side, back.z), ...skip.filter((o): o is THREE.Object3D => !!o)], was = hide.map((m) => m.visible);
    for (const m of hide) m.visible = false;
    r.render(this.scene, this.mirrorCam);
    hide.forEach((m, i) => { m.visible = was[i]; });
    r.setRenderTarget(null);
  }

  /** First person on foot (not on a ride, not in photo mode). */
  private firstPersonWalk() { return this.cockpit && this.mode === 'walking' && !this.ride && !this.photo; }

  /** First person on foot: the camera at your eyes, looking where you look (you don't see yourself). */
  private placeEyesCamera() {
    const pl = this.player!;
    this.setCameraRange(true);
    // Look direction: follow.yaw is where a camera behind you would stand, so you look the other way.
    const yaw = this.follow.yaw + Math.PI, pitch = this.fpPitch;
    // A gentle bob while walking.
    const bob = Math.min(1, Math.abs(pl.speed) / 4) * Math.sin(performance.now() / 120) * 0.035;
    this.camera.position.set(pl.x, pl.y + 1.45 + bob, pl.z);
    this.camera.lookAt(pl.x + Math.sin(yaw) * Math.cos(pitch), pl.y + 1.45 + bob + Math.sin(pitch), pl.z + Math.cos(yaw) * Math.cos(pitch));
  }

  /** Dashboard view: the camera at the driver's eyes, looking out of the windscreen. */
  private placeCockpitCamera(v: Vehicle) {
    this.setCameraRange(true);
    const car = v.car, scale = car.seatScale ?? 0.74;
    // Update from the top (the car's root moved this frame), or the camera lags a frame behind.
    car.root.updateWorldMatrix(true, false);
    // Eyes: above the hips, and a bit behind them (you lean back in the seat), so the steering
    // wheel and the gauges are in front of you instead of right under your nose.
    const eyeZ = this.cockpitEyeZ(v);
    const eye = new THREE.Vector3(car.seat.x, car.seat.y + 1.0 * scale, eyeZ).applyMatrix4(car.root.matrixWorld);
    const yaw = v.heading + this.cockpitYaw, pitch = -0.12 + this.cockpitPitch;
    const dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    this.camera.position.copy(eye);
    this.camera.lookAt(eye.clone().add(dir));
  }

  /** Show a chat line / emote above the player who sent it. */
  showChatBubble(playerId: string, text: string, emote: boolean) {
    this.remote?.showBubble(playerId, text, emote);
  }

  private shareState() {
    const v = this.vehicle, pl = this.player, p = this.profile;
    if (!this.mp || !v || !pl) return;
    const driving = this.mode === 'driving';
    this.mp.publish({
      name: p.username, gender: p.gender, outfit: p.equipped.outfit, vehicle: v.spec.id,
      color: p.vehicleColors[v.spec.id] ?? v.spec.color, mode: this.mode,
      stripe: p.vehicleStripes[v.spec.id] ?? '', rims: p.vehicleRims[v.spec.id] ?? '',
      neon: p.vehicleNeon[v.spec.id] ?? '', spoiler: p.vehicleSpoiler[v.spec.id] ?? '', plate: p.plate,
      x: driving ? v.x : pl.x, z: driving ? v.z : pl.z, h: driving ? v.heading : pl.heading,
      v: driving ? v.speed : pl.speed, siren: this.sirenOn, blink: driving ? this.signals?.side ?? null : null,
      hunt: this.hunt?.share ?? '',
    });
  }

  /** 🏁 Max speed (km/h), or null for no limit (the car's own top speed). */
  setMaxSpeed(kmh: number | null) {
    this.maxKmh = kmh;
    try { if (kmh) localStorage.setItem(MAX_SPEED_KEY, String(kmh)); else localStorage.removeItem(MAX_SPEED_KEY); } catch { /* private mode */ }
  }

  /** Siren + flashing lights on/off (police, fire truck, ambulance); traffic pulls over while it is on. */
  private setSiren(on: boolean) {
    if (on === this.sirenOn) return;
    this.sirenOn = on;
    if (this.sirenLights) this.sirenLights.on = on;
    if (on) sounds.sirenOn(this.vehicle?.spec.siren); else sounds.sirenOff();
  }

  private canEnter() {
    if (this.mode !== 'walking' || !this.vehicle || !this.player) return false;
    return Math.hypot(this.player.x - this.vehicle.x, this.player.z - this.vehicle.z) < ENTER_DISTANCE;
  }

  // ---------------- places ----------------

  private context(): ContextAction | null {
    if (!this.city || !this.vehicle || !this.player) return null;
    const L = this.city.layout, v = this.vehicle;
    // At a job offer: confirm to start the job.
    const offer = this.race ? null : this.jobs?.nearOffer;
    if (offer) return { kind: 'startJob', job: offer };
    if (this.mode === 'driving') {
      if (this.race) return { kind: 'raceStop' };
      const start = this.raceTrack?.gates[0];
      if (start && Math.hypot(v.x - start.x, v.z - start.z) < 14 && v.kmh < 15) return { kind: 'raceStart' };
      if (this.carWash?.inside(v.x, v.z) && (v.kmh < 4 || this.washTimer > 0)) return { kind: 'wash', price: WASH_PRICE };
      const c = L.gas.canopy;
      const under = v.x > c.x0 - 2 && v.x < c.x1 + 2 && v.z > c.z0 - 2 && v.z < c.z1 + 2;
      if (under && v.kmh < 4 && (this.profile.fuel < 0.98 || this.refueling)) return { kind: 'refuel' };
      const ps = L.pois.paintShop.front;
      if (Math.hypot(v.x - ps.x, v.z - ps.z) < 7 && v.kmh < 6) return { kind: 'paintShop' };
      return null;
    }
    if (this.ride) return { kind: 'rideStop' };
    if (this.fishing) return { kind: 'fishReel', bite: this.fishing.phase === 'bite' };
    const p = this.player;
    if (Math.hypot(p.x - FISH_SPOT.x, p.z - FISH_SPOT.z) < 2.6) return { kind: 'fish' };
    const near = (d: { x: number; z: number }) => Math.hypot(p.x - d.x, p.z - d.z) < 3.2;
    if (near(L.pois.funFair.wheel.front)) return { kind: 'ride', ride: 'wheel', price: RIDE_PRICE };
    if (near(L.pois.funFair.carousel.front)) return { kind: 'ride', ride: 'carousel', price: RIDE_PRICE };
    if (near(BALLOON_FRONT)) return { kind: 'ride', ride: 'balloon', price: BALLOON_PRICE };
    if (near(BOAT_FRONT)) return { kind: 'ride', ride: 'boat', price: BOAT_PRICE };
    if (near(L.pois.skatePark.front)) return { kind: 'ride', ride: 'skate', price: 0 };
    if (near(SANDBOARD_FRONT)) return { kind: 'ride', ride: 'sandboard', price: SANDBOARD_PRICE };
    if (near(FLOAT_FRONT) && !this.profile.swimFloat) return { kind: 'buyFloat', price: FLOAT_PRICE };
    if (near(KITE_FRONT) && !this.profile.kite) return { kind: 'buyKite', price: KITE_PRICE };
    if (near(FIREWORKS_FRONT) && !this.fireworks?.active) return { kind: 'fireworks', price: FIREWORKS_PRICE };
    if (near(L.pois.home.door)) return { kind: 'home' };
    // Holding flowers: give them to someone nearby.
    if (this.flowerTimer > 0 && this.mode === 'walking' && this.people?.someoneNear(p.x, p.z, 2.6)) return { kind: 'giveFlowers' };
    if (this.flowerStall && this.flowerTimer <= 0 && this.mode === 'walking' && Math.hypot(p.x - this.flowerStall.front.x, p.z - this.flowerStall.front.z) < 2.2) return { kind: 'buyFlowers', price: FLOWER_PRICE, box: this.profile.windowBox ? undefined : WINDOW_BOX_PRICE };
    // Bird feeder by the garden: buy it once.
    if (this.feeder && !this.profile.birdFeeder && Math.hypot(p.x - this.feeder.spot.x, p.z - this.feeder.spot.z) < 2.4) return { kind: 'buyFeeder', price: FEEDER_PRICE };
    // Vegetable garden: sow (empty), wait (growing) or harvest (ripe).
    const gd = L.pois.home.garden;
    if (Math.hypot(p.x - gd.x, p.z - gd.z) < 3.6) {
      const g = this.profile.garden;
      if (!g) return { kind: 'garden' };
      const k = growth(g.crop, g.at);
      if (k >= 1) return { kind: 'harvest', crop: g.crop };
      return { kind: 'gardenWait', crop: g.crop, secs: Math.ceil((1 - k) * cropOf(g.crop)!.minutes * 60), water: !g.watered };
    }
    if (this.carry === 'bread' && this.mode === 'walking' && near(L.pois.iceCream.front)) return { kind: 'deliverBread' };
    if (near(L.pois.iceCream.front)) return { kind: 'iceCream', price: ICE_CREAM_PRICE };
    if (this.iceTruck?.isParked && near(this.iceTruck.hatch)) return { kind: 'iceTruck' };
    if (this.iceCart?.open && this.mode === 'walking' && Math.hypot(p.x - this.iceCart.hatch.x, p.z - this.iceCart.hatch.z) < 2) return { kind: 'iceCart' };
    // Books to bring back: put them in the return box.
    if (this.carry === 'books' && this.mode === 'walking' && Math.hypot(p.x - L.pois.bookDrop.front.x, p.z - L.pois.bookDrop.front.z) < 2.4) return { kind: 'returnBooks' };
    if (near(L.pois.postOffice.front)) return { kind: 'treasureMap', postcard: this.carry ? undefined : POSTCARD_PRICE };
    if (this.chest && this.hasTreasureMap() && Math.hypot(p.x - this.chest.spot.x, p.z - this.chest.spot.z) < 2.6) return { kind: 'openTreasure' };
    if (Math.hypot(p.x - L.pois.supermarket.front.x, p.z - L.pois.supermarket.front.z) < 4) return { kind: 'supermarket' };
    if (near(L.pois.petShop.front)) return { kind: 'petShop' };
    if (this.carry === 'eggs' && this.mode === 'walking' && near(L.pois.bakery.front)) return { kind: 'deliverEggs' };
    { const pd = L.park.pond; if (this.carry === 'duckBread' && this.mode === 'walking' && Math.hypot(p.x - pd.x, p.z - pd.z) < pd.r + 4) return { kind: 'feedDucks' }; }
    if (near(L.pois.bakery.front)) return { kind: 'bakery', bread: !this.carry };
    if (this.library && this.mode === 'walking' && Math.hypot(p.x - this.library.readSpot.x, p.z - this.library.readSpot.z) < 2.2) return { kind: 'ride', ride: 'read', price: 0, books: !this.carry };
    if (this.carry === 'postcard' && this.library && this.mode === 'walking' && Math.hypot(p.x - this.library.letterbox.x, p.z - this.library.letterbox.z) < 2.2) return { kind: 'postCard' };
    if (near(L.pois.library.front)) return { kind: 'library' };
    // Picnic blanket by the pond: sit down with a basket (or a hint where to buy one).
    if (this.picnic && Math.hypot(p.x - this.picnic.spot.x, p.z - this.picnic.spot.z) < 2.8) {
      return this.profile.picnicBaskets > 0 ? { kind: 'ride', ride: 'picnic', price: 0 } : { kind: 'picnicNeed' };
    }
    // Sledding hill (frozen mornings): at its foot.
    if (this.sledHill?.group.visible && this.mode === 'walking' && Math.hypot(p.x - this.sledHill.front.x, p.z - this.sledHill.front.z) < 2.6) return { kind: 'ride', ride: 'sled', price: 0 };
    // Snowman (only on frozen mornings, until it is finished).
    if (this.snowman?.group.visible && this.snowman.stage < 3 && this.mode === 'walking' && Math.hypot(p.x - this.snowman.spot.x, p.z - this.snowman.spot.z) < 2.6) return { kind: 'snowman', stage: this.snowman.stage };
    // Hot chocolate stand (only on frozen mornings).
    if (this.hotChoc?.group.visible && Math.hypot(p.x - this.hotChoc.front.x, p.z - this.hotChoc.front.z) < 2.4) return { kind: 'hotChoc', price: HOT_CHOC_PRICE };
    // Treehouse: at the foot of the ladder (or up in it: climb down).
    const th = this.treehouse;
    if (th && (this.treeUp || Math.hypot(p.x - th.ladder.x, p.z - th.ladder.z) < 2)) return { kind: 'treehouse', up: !!this.treeUp };
    // Binoculars: anywhere on the edge of the park pond.
    const pd = L.park.pond;
    if (this.binoc || Math.max(Math.abs(p.x - pd.x), Math.abs(p.z - pd.z)) < pd.r + 6) return { kind: 'binoculars', looking: !!this.binoc };
    if (this.orchard && this.mode === 'walking' && Math.hypot(p.x - this.orchard.front.x, p.z - this.orchard.front.z) < 2.6) return { kind: 'pickApples', done: this.profile.applesDay === today() };
    if (this.towel && this.mode === 'walking' && (this.lying !== null || Math.hypot(p.x - this.towel.front.x, p.z - this.towel.front.z) < 1.4)) return { kind: 'lie', down: this.lying !== null };
    if (this.bottle && this.mode === 'walking' && this.profile.bottleDay !== today() && Math.hypot(p.x - this.bottle.spot.x, p.z - this.bottle.spot.z) < 1.6) return { kind: 'bottle' };
    if (this.sandcastle && this.mode === 'walking' && Math.hypot(p.x - this.sandcastle.front.x, p.z - this.sandcastle.front.z) < 2) {
      const sc = this.profile.sandcastle;
      return { kind: 'sandcastle', step: sc && sc.day === today() ? sc.step : 0 };
    }
    if (this.chalk && this.mode === 'walking' && Math.hypot(p.x - this.chalk.front.x, p.z - this.chalk.front.z) < 1.4) return { kind: 'chalk' };
    if (this.hopscotch && !this.hopping && this.mode === 'walking' && Math.hypot(p.x - this.hopscotch.start.x, p.z - this.hopscotch.start.z) < 1.3) return { kind: 'hopscotch' };
    if (this.lemonade && this.mode === 'walking' && Math.hypot(p.x - this.lemonade.front.x, p.z - this.lemonade.front.z) < 2.2) return { kind: 'lemonade', price: LEMONADE_PRICE, open: this.lemonade.open };
    if (this.eggStand && !this.carry && this.mode === 'walking' && Math.hypot(p.x - this.eggStand.front.x, p.z - this.eggStand.front.z) < 2.2) return { kind: 'takeEggs' };
    const animal = this.farm?.nearest(p.x, p.z);
    if (animal) return { kind: 'feed', animal: animal.kind, price: FEED_PRICE, brush: BRUSH_PRICE };
    const parked = this.garage?.near(p.x, p.z);
    if (parked) return { kind: 'takeCar', id: parked.id };
    if (near(L.pois.apartment.door)) return this.profile.ownsApartment ? { kind: 'apartment' } : { kind: 'buyApartment', price: APARTMENT_PRICE };
    // Nothing else here: throw your paper plane (if you have one and it's not in the air).
    if (this.profile.paperPlane && !this.plane.flying) return { kind: 'throwPlane', bubbles: this.profile.bubbleWand && this.mode === 'walking' };
    // ... or blow soap bubbles (if you have the bubble wand).
    if (this.profile.bubbleWand && this.mode === 'walking') return { kind: 'bubbles' };
    return null;
  }

  private doContext(c: ContextAction) {
    switch (c.kind) {
      case 'startJob':
        this.jobs?.acceptNear();
        break;
      case 'refuel':
        this.refueling = !this.refueling;
        break;
      case 'wash': {
        if (this.washTimer > 0) break;
        const p = this.profile;
        if (p.money < c.price) { this.events.onMessage('needMoney', c.price - p.money); break; }
        setProfile({ ...p, money: p.money - c.price });
        void updateProfile({ money: p.money - c.price });
        this.events.onMoney(-c.price, 'wash');
        this.washTimer = WASH_TIME;
        this.mission('wash');
        break;
      }
      case 'takeCar': {
        const spot = this.garage?.near(this.player!.x, this.player!.z)?.spot;
        if (spot) void this.takeCar(c.id, spot);
        break;
      }
      case 'home':
      case 'apartment':
      case 'iceTruck':
      case 'iceCart':
        this.paused = true;
        this.events.onPlace('iceCream');
        break;
      case 'iceCream':
      case 'supermarket':
      case 'petShop':
      case 'paintShop':
      case 'bakery':
      case 'library':
      case 'garden':
        this.paused = true;
        this.events.onPlace(c.kind);
        break;
      case 'ride':
        this.startRide(c.ride, c.price);
        if (c.ride === 'read' && this.ride?.kind === 'read') { this.paused = true; this.events.onPlace('reading'); }
        break;
      case 'treasureMap': {
        // One free map a week; the chest moves every Monday.
        const p = this.profile;
        if (p.treasureFound === this.week) { this.events.onMessage('treasureNextWeek'); break; }
        if (p.treasureMap === this.week) { this.events.onMessage('treasureHave'); break; }
        setProfile({ ...p, treasureMap: this.week });
        void updateProfile({ treasureMap: this.week });
        sounds.coin();
        this.events.onMessage('treasureMapGot');
        break;
      }
      case 'openTreasure': {
        const p = this.profile;
        if (!this.hasTreasureMap()) break;
        setProfile({ ...p, money: p.money + TREASURE_PRIZE, treasureFound: this.week });
        void updateProfile({ money: p.money + TREASURE_PRIZE, treasureFound: this.week });
        this.chest?.openUp();
        this.events.onMoney(TREASURE_PRIZE, 'treasure');
        sounds.coin();
        awardSticker('treasure');
        break;
      }
      case 'gardenWait': {
        const p = this.profile, g = p.garden;
        if (!c.water || !g || g.watered || !this.city) { this.events.onMessage('gardenGrowing'); break; }
        // 💧 Watering (once per crop): what is still left to grow goes 40% faster.
        const left = (1 - growth(g.crop, g.at)) * cropOf(g.crop)!.minutes * 60000;
        const garden = { ...g, at: g.at - left * 0.4, watered: true };
        setProfile({ ...p, garden });
        void updateProfile({ garden });
        const gd = this.city.layout.pois.home.garden;
        this.splashes.sprinkle(gd.x, groundHeight(gd.x, gd.z), gd.z, 2.2);
        sounds.bubbles();
        this.events.onMessage('gardenWatered');
        awardSticker('waterer');
        break;
      }
      case 'harvest': {
        const p = this.profile;
        if (!p.garden) break;
        const basket = { ...p.basket, [p.garden.crop]: (p.basket[p.garden.crop] ?? 0) + HARVEST };
        setProfile({ ...p, garden: null, basket });
        void updateProfile({ garden: null, basket });
        sounds.coin();
        this.events.onMessage('harvested'); // (8 vegetables: HARVEST)
        break;
      }
      case 'buyKite': {
        const p = this.profile;
        if (p.money < c.price) { this.events.onMessage('needMoney', c.price - p.money); break; }
        setProfile({ ...p, money: p.money - c.price, kite: true });
        void updateProfile({ money: p.money - c.price, kite: true });
        this.events.onMoney(-c.price, 'beach');
        sounds.coin();
        this.events.onMessage('kiteBought');
        break;
      }
      case 'buyFloat': {
        const p = this.profile;
        if (p.money < c.price) { this.events.onMessage('needMoney', c.price - p.money); break; }
        setProfile({ ...p, money: p.money - c.price, swimFloat: true });
        void updateProfile({ money: p.money - c.price, swimFloat: true });
        this.events.onMoney(-c.price, 'beach');
        if (this.player) this.player.hasFloat = true;
        sounds.coin();
        this.events.onMessage('floatBought');
        break;
      }
      case 'fireworks': {
        // Fireworks only show up well in the dark: by day you get a hint (and pay nothing).
        if (!this.evening) { this.events.onMessage('fireworksEvening'); break; }
        const p = this.profile, pl = this.player!;
        if (p.money < c.price) { this.events.onMessage('needMoney', c.price - p.money); break; }
        setProfile({ ...p, money: p.money - c.price });
        void updateProfile({ money: p.money - c.price });
        this.events.onMoney(-c.price, 'fireworks');
        this.fireworks?.start();
        // Turn around to watch the lake.
        pl.heading = Math.atan2(FIREWORKS_STAND.x - pl.x, 900 - pl.z);
        this.follow.yaw = pl.heading + Math.PI;
        awardSticker('fireworks');
        break;
      }
      case 'feed': {
        const p = this.profile, pl = this.player!, a = this.farm?.nearest(pl.x, pl.z);
        if (!a || a.happy > 0) break;
        if (p.money < c.price) { this.events.onMessage('needMoney', c.price - p.money); break; }
        const animalsFed = p.animalsFed.includes(a.kind) ? p.animalsFed : [...p.animalsFed, a.kind];
        setProfile({ ...p, money: p.money - c.price, animalsFed });
        void updateProfile({ money: p.money - c.price, animalsFed });
        this.events.onMoney(-c.price, 'farm');
        this.farm!.feed(a, pl.x, pl.z);
        sounds.coin();
        this.events.onFed?.(a.kind);
        if (['goat', 'sheep', 'rabbit', 'pony'].every((k) => animalsFed.includes(k))) awardSticker('farmFriend');
        break;
      }
      case 'throwPlane': {
        // From your hand, where you look (the camera's direction), a little in front of you.
        const pl = this.player!, dir = this.camera.getWorldDirection(new THREE.Vector3());
        const yaw = Math.atan2(dir.x, dir.z);
        this.plane.throw(pl.x + Math.sin(yaw) * 0.5, pl.y + 1.45, pl.z + Math.cos(yaw) * 0.5, yaw);
        break;
      }
      case 'bubbles':
        this.blowBubbles();
        break;
      case 'picnicNeed':
        this.events.onMessage('picnicNeed');
        break;
      case 'binoculars':
        this.lookAtBird();
        break;
      case 'buyFlowers': {
        const pm = this.profile;
        if (pm.money < FLOWER_PRICE) { this.events.onMessage('needMoney', FLOWER_PRICE - pm.money); break; }
        setProfile({ ...pm, money: pm.money - FLOWER_PRICE });
        void updateProfile({ money: pm.money - FLOWER_PRICE });
        this.events.onMoney(-FLOWER_PRICE, 'supermarket');
        sounds.coin();
        this.avatar?.holdItem(bouquetGeometry().scale(1.6, 1.6, 1.6));
        this.iceCreamTimer = FLOWER_TIME; // (the timer that puts the held item away)
        this.flowerTimer = FLOWER_TIME;
        this.events.onMessage('flowersBought');
        break;
      }
      case 'pickApples': {
        const p = this.profile;
        if (c.done || p.applesDay === today()) { this.events.onMessage('applesTomorrow'); break; }
        const basket = { ...p.basket, apple: (p.basket.apple ?? 0) + APPLES_PICKED };
        setProfile({ ...p, basket, applesDay: today() });
        void updateProfile({ basket, applesDay: today() });
        sounds.coin();
        this.events.onMessage('applesPicked');
        awardSticker('appleTree');
        break;
      }
      case 'takeEggs':
        this.takeCarry('eggs');
        break;
      case 'feedDucks': {
        // Throw the crumbs: little rings where they land, the duck families paddle over and quack.
        this.carry = null;
        this.avatar?.holdItem(null);
        this.dest = null;
        const pl = this.player!, pd = this.city!.layout.park.pond;
        const dx = pd.x - pl.x, dz = pd.z - pl.z, d = Math.hypot(dx, dz) || 1;
        for (let i = 0; i < 6; i++) {
          setTimeout(() => {
            const k = (d - pd.r) + 1.5 + Math.random() * 3, s = (Math.random() - 0.5) * 3;
            this.rainRipples?.crumb(pl.x + (dx / d) * k - (dz / d) * s, pl.z + (dz / d) * k + (dx / d) * s);
          }, 150 + i * 220);
        }
        this.wildlife?.attract(pl.x + (dx / d) * (d - pd.r), pl.z + (dz / d) * (d - pd.r), 30);
        setTimeout(() => sounds.quack(), 2500);
        setTimeout(() => sounds.quack(0.8), 4200);
        setTimeout(() => sounds.quack(0.6), 7000);
        this.events.onMessage('ducksFed');
        awardSticker('duckFeeder');
        break;
      }
      case 'deliverEggs':
        this.carry = null;
        this.avatar?.holdItem(null);
        { const bk = this.city?.layout.pois.bakery; if (bk && this.dest && Math.hypot(this.dest.x - bk.front.x, this.dest.z - bk.front.z) < 20) this.dest = null; }
        this.addMoney(EGG_DELIVERY_REWARD, 'job');
        this.events.onMessage('eggsDelivered');
        awardSticker('eggCourier');
        break;
      case 'postCard':
        this.carry = null;
        this.avatar?.holdItem(null);
        if (this.library && this.dest && Math.hypot(this.dest.x - this.library.letterbox.x, this.dest.z - this.library.letterbox.z) < 20) this.dest = null;
        sounds.coin();
        this.events.onMessage('postcardSent');
        awardSticker('postcard');
        break;
      case 'deliverBread':
        this.carry = null;
        this.avatar?.holdItem(null);
        { const ic = this.city?.layout.pois.iceCream; if (ic && this.dest && Math.hypot(this.dest.x - ic.x, this.dest.z - ic.z) < 20) this.dest = null; }
        this.addMoney(BREAD_DELIVERY_REWARD, 'job');
        this.events.onMessage('breadDelivered');
        awardSticker('breadCourier');
        break;
      case 'returnBooks':
        this.carry = null;
        this.avatar?.holdItem(null);
        { const bd = this.city?.layout.pois.bookDrop; if (bd && this.dest && Math.hypot(this.dest.x - bd.x, this.dest.z - bd.z) < 20) this.dest = null; }
        this.addMoney(BOOK_RETURN_REWARD, 'job');
        this.events.onMessage('booksReturned');
        awardSticker('bookCourier');
        break;
      case 'giveFlowers':
        if (this.player && this.people?.thank(this.player.x, this.player.z, 2.6)) {
          this.flowerTimer = 0;
          this.iceCreamTimer = 0;
          this.avatar?.holdItem(this.carriedGeometry());
          this.events.onMessage('flowersGiven');
          awardSticker('flowers');
          sounds.coin();
        }
        break;
      case 'buyFeeder': {
        const pm = this.profile;
        if (pm.money < FEEDER_PRICE) { this.events.onMessage('needMoney', FEEDER_PRICE - pm.money); break; }
        setProfile({ ...pm, money: pm.money - FEEDER_PRICE, birdFeeder: true });
        void updateProfile({ money: pm.money - FEEDER_PRICE, birdFeeder: true });
        this.events.onMoney(-FEEDER_PRICE, 'garden');
        sounds.coin();
        this.events.onMessage('feederBought');
        break;
      }
      case 'snowman': {
        const st = this.snowman!.build();
        sounds.door(); // a soft "plop" of snow
        if (st === 3) { this.events.onMessage('snowmanDone'); awardSticker('snowman'); }
        break;
      }
      case 'hotChoc': {
        const pm = this.profile;
        if (pm.money < HOT_CHOC_PRICE) { this.events.onMessage('needMoney', HOT_CHOC_PRICE - pm.money); break; }
        setProfile({ ...pm, money: pm.money - HOT_CHOC_PRICE });
        void updateProfile({ money: pm.money - HOT_CHOC_PRICE });
        this.events.onMoney(-HOT_CHOC_PRICE, 'iceCream');
        sounds.coin();
        this.avatar?.holdItem(mugGeometry().scale(1.6, 1.6, 1.6));
        this.iceCreamTimer = HOT_CHOC_TIME; // (the timer that puts the held item away)
        this.hotChocTimer = HOT_CHOC_TIME;
        this.events.onMessage('hotChocBought');
        break;
      }
      case 'lie': {
        // Lie down on the beach towel for a moment (looking up at the sky), or get up again.
        if (this.lying !== null) { this.getUp(); break; }
        this.lying = 0;
        this.player!.place(this.towel!.center.x, this.towel!.center.z + 0.2, 0);
        this.events.onMessage('lieDown');
        break;
      }
      case 'bottle': {
        // Open today's message in a bottle: read the note; a new bottle washes up tomorrow.
        const bottleDay = today();
        setProfile({ ...this.profile, bottleDay });
        void updateProfile({ bottleDay });
        this.bottle!.opened = true;
        sounds.clink();
        this.events.onBottle?.(this.bottle!.note);
        awardSticker('bottle');
        break;
      }
      case 'sandcastle': {
        // One building step per press (a mound, then walls and towers, then the flag); it stays today.
        if (c.step >= SANDCASTLE_STEPS) { this.events.onMessage('castleDone'); break; }
        const step = c.step + 1, sandcastle = { day: today(), step };
        setProfile({ ...this.profile, sandcastle });
        void updateProfile({ sandcastle });
        this.sandcastle!.show(step);
        sounds.splash();
        this.events.onMessage(step === 1 ? 'castle1' : step === 2 ? 'castle2' : 'castle3');
        if (step === SANDCASTLE_STEPS) { sounds.coin(); awardSticker('sandcastle'); }
        break;
      }
      case 'chalk': {
        // Draw the next of the four pictures; it stays for the rest of the day.
        const pm = this.profile, prev = pm.chalk && pm.chalk.day === today() ? pm.chalk.pic : -1;
        const chalk = { day: today(), pic: (prev + 1) % CHALK_PICTURES.length };
        setProfile({ ...pm, chalk });
        void updateProfile({ chalk });
        this.chalk!.show(chalk.pic, true);
        sounds.bubbles();
        this.events.onMessage(`chalk_${CHALK_PICTURES[chalk.pic]}` as 'chalk_sun');
        awardSticker('chalkArtist');
        break;
      }
      case 'hopscotch': {
        // Line up at the start, facing the squares; the hopping itself is in the walking update.
        const hs = this.hopscotch!, pl = this.player!;
        pl.place(hs.start.x, hs.start.z, Math.atan2(hs.end.x - hs.start.x, hs.end.z - hs.start.z));
        this.hopping = { t: 0 };
        break;
      }
      case 'lemonade': {
        if (!c.open) { this.events.onMessage('lemonadeClosed'); break; }
        const pm = this.profile;
        if (pm.money < LEMONADE_PRICE) { this.events.onMessage('needMoney', LEMONADE_PRICE - pm.money); break; }
        setProfile({ ...pm, money: pm.money - LEMONADE_PRICE });
        void updateProfile({ money: pm.money - LEMONADE_PRICE });
        this.events.onMoney(-LEMONADE_PRICE, 'iceCream');
        sounds.coin();
        setTimeout(() => sounds.clink(), 350);
        this.avatar?.holdItem(lemonadeGlassGeometry().scale(1.6, 1.6, 1.6));
        this.iceCreamTimer = LEMONADE_TIME; // (the timer that puts the held item away)
        this.events.onMessage('lemonadeBought');
        awardSticker('lemonade');
        break;
      }
      case 'treehouse':
        if (this.treeUp) { this.treeUp = null; break; }
        this.treeUp = { yaw: this.treehouse!.face, pitch: -0.12 };
        this.events.onMessage('treehouseUp');
        awardSticker('treehouse');
        break;
      case 'fish':
        this.startFishing();
        break;
      case 'fishReel':
        if (c.bite) this.catchFish();
        else this.events.onMessage('fishWait');
        break;
      case 'raceStart':
        this.race = { count: 2.999, t: 0, next: 1, passed: 0 };
        this.raceTrack?.highlight(1);
        sounds.blinkerTick(true);
        break;
      case 'raceStop':
        this.stopRace();
        break;
      case 'rideStop':
        this.endRide();
        break;
      case 'buyApartment': {
        const p = this.profile;
        if (p.money < c.price) { this.events.onMessage('needMoney', c.price - p.money); break; }
        setProfile({ ...p, money: p.money - c.price, ownsApartment: true });
        updateProfile({ money: p.money - c.price, ownsApartment: true });
        this.events.onMoney(-c.price, 'apartment');
        break;
      }
    }
  }

  private refuel(dt: number, ctx: ContextAction | null) {
    const p = this.profile;
    if (!this.refueling) return;
    // Stop when full, when driving off or when getting out.
    if (p.fuel >= 0.999 || ctx?.kind !== 'refuel' || this.mode !== 'driving') { this.refueling = false; this.payFuel(true); return; }
    const add = Math.min(1 - p.fuel, dt * 0.3);
    const cost = add * TANK_PRICE;
    if (p.money >= this.fuelBill + cost) {
      this.fuelBill += cost;
      setProfile({ ...p, fuel: p.fuel + add });
      this.payFuel(false);
    } else if (p.fuel < 0.3) {
      // Can't pay? The friendly attendant fills you up to 30% for free.
      setProfile({ ...p, fuel: 0.3 });
      this.events.onMessage('freeFuel');
      this.refueling = false;
    } else {
      this.refueling = false;
      this.payFuel(true);
      this.events.onMessage('needMoney', Math.ceil(cost));
    }
    this.dirty = true;
  }

  /** Money is always whole euros: pay the fuel bill per full euro (and the rest at the end). */
  private payFuel(final: boolean) {
    const euros = final ? Math.ceil(this.fuelBill - 1e-6) : Math.floor(this.fuelBill);
    if (euros <= 0) { if (final) this.fuelBill = 0; return; }
    this.fuelBill = final ? 0 : this.fuelBill - euros;
    const p = this.profile;
    setProfile({ ...p, money: Math.max(0, p.money - euros) });
  }

  /** From the home panel: switch to another owned car (it appears on the road outside). */
  /**
   * Freshly washed: glossier paint and brighter reflections (the original values are kept in
   * userData and put back when the shine wears off or the car changes).
   */
  private setShine(on: boolean) {
    this.vehicle?.car.root.traverse((o) => {
      const mats = (o as THREE.Mesh).material;
      if (!mats) return;
      for (const m of (Array.isArray(mats) ? mats : [mats]) as THREE.MeshStandardMaterial[]) {
        if (!m.isMeshStandardMaterial) continue;
        const ud = m.userData as { shine?: { r: number; e: number } };
        if (on && !ud.shine) {
          ud.shine = { r: m.roughness, e: m.envMapIntensity };
          m.roughness = Math.max(0.05, m.roughness * 0.35);
          m.envMapIntensity = m.envMapIntensity * 1.8;
        } else if (!on && ud.shine) {
          m.roughness = ud.shine.r;
          m.envMapIntensity = ud.shine.e;
          delete ud.shine;
        }
      }
    });
  }

  /** 🌙 / ☀️ button: switch between day and the soft evening light (remembered on this device). */
  setEvening(on: boolean) {
    // The 🌙 / ☀️ button skips the clock to the evening or the morning.
    this.clock = (on ? 20 : 8) * 60;
    saveEvening(on);
    this.applyLight(true);
  }

  /** "14:05" */
  clockText() {
    const m = Math.floor(this.clock) % 1440;
    return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  }

  /**
   * The light for the clock time: sky, sun, fog and hemisphere blend smoothly through the day. The
   * expensive bits (sky reflections, shadows) are only redone when the light has really changed.
   */
  private applyLight(full = false) {
    const L = lightAt(this.clock);
    const hour = (this.clock / 60) % 24;
    // Rain: a grey sky, less sun, a bit more haze.
    const rain = this.weather?.amount ?? 0;
    const grey = (c: THREE.Color) => c.clone().lerp(new THREE.Color(c.r * 0.3 + c.g * 0.59 + c.b * 0.11, c.r * 0.3 + c.g * 0.59 + c.b * 0.11, c.r * 0.3 + c.g * 0.59 + c.b * 0.11).multiplyScalar(0.8), rain * 0.75);
    SKY.zenith.copy(grey(L.zenith));
    SKY.horizon.copy(grey(L.horizon));
    SKY.sunDir.copy(L.sunDir);
    const fog = this.scene.fog as THREE.Fog;
    fog.color.copy(SKY.horizon);
    fog.near = this.fogBase.near * (1 - 0.4 * rain); fog.far = this.fogBase.far * (1 - 0.3 * rain);
    this.sun.light.color.copy(L.sun);
    this.sun.light.intensity = L.sunI * (1 - 0.55 * rain);
    this.sun.hemi.color.copy(L.hemiSky);
    this.sun.hemi.groundColor.copy(L.hemiGround);
    this.sun.hemi.intensity = L.hemiI;
    this.scene.environmentIntensity = L.env;
    // Reflections come from the sky: bake them again when its colors changed noticeably.
    const look = `${SKY.zenith.getHexString().slice(0, 4)}${SKY.horizon.getHexString().slice(0, 4)}`;
    if (full || look !== this.bakedLook) {
      this.bakedLook = look;
      const old = this.scene.environment;
      this.scene.environment = skyEnvironment(this.renderer);
      old?.dispose();
    }
    if (full || this.sunDirShown.angleTo(L.sunDir) > 0.03) {
      this.sunDirShown.copy(L.sunDir);
      this.sun.follow(this.focus, true);
    }
    // Evening and night: street lamps, headlights and traffic lights glow.
    const evening = hour >= 18.5 || hour < 6.2;
    if (full || evening !== this.evening) {
      this.evening = evening;
      if (this.lamps) this.lamps.group.visible = evening;
      const head = this.vehicle?.root.getObjectByName('CCG_HEADLIGHTS');
      if (head) head.visible = evening;
      this.traffic?.setLights(evening);
    }
    // Darker → the lamps glow stronger (0 at dusk 18:30 / dawn 6:12, 1 from 20:30 until 5:12), and the
    // lit windows of the buildings fade in with them (from 18:00, a little before the lamps).
    this.lamps?.setDarkness(hour >= 12 ? THREE.MathUtils.smoothstep(hour, 18.5, 20.5) : 1 - THREE.MathUtils.smoothstep(hour, 5.2, 6.2));
    NIGHT.value = hour >= 12 ? THREE.MathUtils.smoothstep(hour, 18, 20) : 1 - THREE.MathUtils.smoothstep(hour, 5.5, 6.5);
    // The soft shadow under every car is a bit darker at night (the street lamps and headlights light the road around it).
    sharedVehicleMaterials().shadow.opacity = 0.72 + 0.2 * NIGHT.value;
    // Highway: 100 km/h by day (6:00-18:00), 120 km/h at night.
    const kmh = hour >= 6 && hour < 18 ? 100 : 120;
    this.traffic?.setHighwayKmh(kmh);
    this.highwaySigns?.setKmh(kmh);
  }

  swapVehicle(id: string, place: 'home' | 'apartment') {
    this.setShine(false);
    this.shineTimer = 0;
    if (!this.profile.ownedVehicles.includes(id)) return;
    setProfile({ ...this.profile, selectedVehicle: id });
    updateProfile({ selectedVehicle: id });
    void this.setVehicle(id, this.spawnPoint(place)).then(() => this.refreshGarage());
  }

  /** Walked up to a parked car at home: it becomes your car, the old one goes into the yard. */
  private async takeCar(id: string, spot: GarageSpot) {
    if (!this.profile.ownedVehicles.includes(id) || id === this.profile.selectedVehicle) return;
    this.setShine(false);
    this.shineTimer = 0;
    setProfile({ ...this.profile, selectedVehicle: id });
    void updateProfile({ selectedVehicle: id });
    await this.setVehicle(id, spot);
    await this.refreshGarage(spot);
  }

  /** Shows the right cars in the yard, and makes them solid (you can't walk or drive through). */
  private async refreshGarage(taken?: GarageSpot) {
    if (!this.garage || !this.city) return;
    const p = this.profile;
    await this.garage.refresh(p.ownedVehicles, p.selectedVehicle, p.vehicleColors, taken);
    if (this.disposed || !this.city) return;
    this.world = new CollisionWorld([...this.city.layout.colliders, ...this.garage.colliders()]);
  }

  /** From the home panel: change clothes (owned outfits only). */
  async changeOutfit(id: string) {
    const p = this.profile;
    if (!p.ownedClothes.includes(id) || !this.player) return;
    setProfile({ ...p, equipped: { outfit: id } });
    updateProfile({ equipped: { outfit: id } });
    const next = await Avatar.create(p.gender, id);
    if (this.disposed) return next.dispose();
    next.root.traverse((o) => { o.castShadow = !o.userData.glass; });
    const old = this.avatar!;
    this.avatar = next;
    const pl = new Player(next);
    pl.place(this.player.x, this.player.z, this.player.heading);
    this.player = pl;
    this.scene.add(next.root);
    old.dispose();
  }

  setSpawn(where: 'home' | 'apartment') {
    setProfile({ ...this.profile, spawn: where });
    updateProfile({ spawn: where });
  }

  /** Close the house panel / map and continue playing. */
  resume() { this.paused = false; }

  /** 🌷 A flower box for the front of your house (once): the map shows the way home to see it. */
  private buyWindowBox() {
    const pm = this.profile;
    if (pm.windowBox || !this.city) return;
    if (pm.money < WINDOW_BOX_PRICE) { this.events.onMessage('needMoney', WINDOW_BOX_PRICE - pm.money); return; }
    setProfile({ ...pm, money: pm.money - WINDOW_BOX_PRICE, windowBox: true });
    void updateProfile({ money: pm.money - WINDOW_BOX_PRICE, windowBox: true });
    this.events.onMoney(-WINDOW_BOX_PRICE, 'supermarket');
    sounds.coin();
    this.windowBox?.planted();
    const d = this.city.layout.pois.home.door;
    this.dest = { x: d.x, z: d.z };
    this.followId = null;
    this.events.onMessage('windowBoxBought');
    awardSticker('windowBox');
  }

  /** What you're carrying, to hold in your hand (null: nothing). */
  private carriedGeometry(): THREE.BufferGeometry | null {
    return this.carry === 'books' ? bookPileGeometry().scale(1.6, 1.6, 1.6) : this.carry === 'bread' ? breadBasketGeometry().scale(1.6, 1.6, 1.6)
      : this.carry === 'postcard' ? postcardGeometry().scale(1.6, 1.6, 1.6) : this.carry === 'eggs' ? eggBoxGeometry().scale(1.6, 1.6, 1.6)
      : this.carry === 'duckBread' ? duckBreadGeometry().scale(1.6, 1.6, 1.6) : null;
  }

  /**
   * 📚 / 🥖 Take something along to bring somewhere: library books to the return box in the park, or a
   * basket of fresh bread to the ice cream stand. It stays in your hand; the map shows the way.
   */
  /** Bakery: a free bag of old bread for the ducks on the park pond (false: your hands are full). */
  takeDuckBread(): boolean {
    if (this.carry) return false;
    this.takeCarry('duckBread');
    return true;
  }

  private takeCarry(what: 'books' | 'bread' | 'postcard' | 'eggs' | 'duckBread') {
    if (this.carry || !this.city) return;
    if (what === 'postcard') {
      // A postcard costs a little; it goes in the lake town's letterbox (by the library).
      const pm = this.profile;
      if (pm.money < POSTCARD_PRICE) { this.events.onMessage('needMoney', POSTCARD_PRICE - pm.money); return; }
      setProfile({ ...pm, money: pm.money - POSTCARD_PRICE });
      void updateProfile({ money: pm.money - POSTCARD_PRICE });
      this.events.onMoney(-POSTCARD_PRICE, 'supermarket');
      sounds.coin();
    }
    this.carry = what;
    this.iceCreamTimer = 0;
    this.avatar?.holdItem(this.carriedGeometry());
    const pd = this.city.layout.park.pond;
    const L = this.city.layout.pois, d = what === 'books' ? L.bookDrop.front : what === 'bread' ? L.iceCream.front : what === 'eggs' ? L.bakery.front
      : what === 'duckBread' ? { x: pd.x, z: pd.z + pd.r + 2 } : this.library?.letterbox ?? L.library.front;
    this.dest = { x: d.x, z: d.z };
    this.followId = null;
    this.events.onMessage(what === 'books' ? 'booksTaken' : what === 'bread' ? 'breadTaken' : what === 'eggs' ? 'eggsTaken' : what === 'duckBread' ? 'duckBreadTaken' : 'postcardBought');
  }

  /** The story book was closed: stand up from the reading chair. */
  stopReading() {
    this.paused = false;
    if (this.ride?.kind === 'read') this.endRide();
  }

  /** 📷 Photo mode on / off: everything stops, the camera turns around the car (or you) by dragging. */
  setPhotoMode(on: boolean) {
    this.photo = on;
    this.photoDist = this.mode === 'driving' ? 7 : 4.5;
    this.cockpit = on ? false : loadFirstPerson(); // photos are taken from behind; afterwards back to your view
  }
  get photoMode() { return this.photo; }
  /** Photo mode: camera closer (-1) or further away (+1). */
  photoZoom(dir: number) { this.photoDist = THREE.MathUtils.clamp(this.photoDist + dir * 1.5, 2.5, 16); }

  /**
   * Takes the picture: renders the view once more and reads it back right away (same frame), as a big
   * JPEG for downloading and a small one for the photo album.
   */
  takePhoto(frameLabel?: string): { full: string; thumb: string } {
    this.renderer.render(this.scene, this.camera);
    const src = this.renderer.domElement;
    const scaled = (maxW: number, q: number) => {
      const k = Math.min(1, maxW / src.width), c = document.createElement('canvas');
      c.width = Math.round(src.width * k); c.height = Math.round(src.height * k);
      const ctx = c.getContext('2d')!;
      ctx.drawImage(src, 0, 0, c.width, c.height);
      if (frameLabel) Game.drawBeachFrame(ctx, c.width, c.height, frameLabel);
      return c.toDataURL('image/jpeg', q);
    };
    return { full: scaled(1920, 0.9), thumb: scaled(360, 0.75) };
  }
  /**
   * The beach photo frame (offered when today's sandcastle is finished and you're near it): a sandy border
   * with a sun and shells in the corners, little shells along the edges and a label at the bottom.
   */
  get beachFrameReady(): boolean {
    const sc = this.profile.sandcastle, f = this.sandcastle?.front, p = this.mode === 'walking' ? this.player : this.vehicle;
    return !!sc && sc.day === today() && sc.step >= SANDCASTLE_STEPS && !!f && !!p && Math.hypot(p.x - f.x, p.z - f.z) < 40;
  }

  static drawBeachFrame(ctx: CanvasRenderingContext2D, w: number, h: number, label: string) {
    const b = Math.round(Math.min(w, h) * 0.07);
    ctx.save();
    ctx.fillStyle = '#f3dfb0';
    ctx.fillRect(0, 0, w, b); ctx.fillRect(0, h - b, w, b); ctx.fillRect(0, 0, b, h); ctx.fillRect(w - b, 0, b, h);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(2, b * 0.08);
    ctx.strokeRect(b, b, w - 2 * b, h - 2 * b);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `${Math.round(b * 1.25)}px sans-serif`;
    ctx.fillText('☀️', b * 0.85, b * 0.85);
    ctx.fillText('🐚', w - b * 0.85, b * 0.85);
    ctx.fillText('🐚', b * 0.85, h - b * 0.85);
    ctx.fillText('🏰', w - b * 0.85, h - b * 0.85);
    ctx.font = `${Math.round(b * 0.55)}px sans-serif`;
    const n = Math.max(2, Math.floor((w - 4 * b) / (b * 2.2)));
    for (let i = 0; i < n; i++) ctx.fillText(i % 2 ? '🐚' : '⭐', 2 * b + ((i + 0.5) / n) * (w - 4 * b), b * 0.5);
    ctx.font = `bold ${Math.round(b * 0.55)}px sans-serif`;
    ctx.fillStyle = '#8a5a2b';
    ctx.fillText(label, w / 2, h - b * 0.5);
    ctx.restore();
  }

  pause() { this.paused = true; }

  /** HUD buttons. (The E key does: context action first, otherwise get in/out.) */
  pressCar() { this.pendingCar = true; }
  pressContext() { this.pendingContext = true; }
  /** Second button (petting farm: brush the animal). */
  pressBrush() { this.pendingBrush = true; }

  /**
   * Up in the treehouse: the camera looks out from the hut (turn it by dragging / the right stick).
   * Returns true when the camera was moved for this frame (it is put back after rendering).
   */
  /** Where steam rises now: the big mug on the hot chocolate stand, and the mug in your hand. */
  /** Steam from the roads (0..1): the sun is out right after a rain shower, while the asphalt is still wet. */
  private roadSteam(): number {
    const h = (this.clock / 60) % 24;
    if ((this.weather?.amount ?? 0) > 0.02 || h < 8 || h > 17.5) return 0;
    return Math.min(1, Math.max(0, (WEATHER.wet.value - 0.2) / 0.6));
  }

  private steamSpots(): { p: THREE.Vector3; big: boolean }[] {
    const out: { p: THREE.Vector3; big: boolean }[] = [];
    if (this.hotChoc?.group.visible && Math.hypot(this.focus.x - this.hotChoc.front.x, this.focus.z - this.hotChoc.front.z) < 80) out.push({ p: this.hotChoc.steamAt(this.steamTmp[0]), big: true });
    // Chimney smoke in the towns on cold mornings: the (at most 6) nearest smoking chimneys within 180 m.
    if (morningChill(this.clock) > 0.1) {
      const f = this.focus;
      const near = this.chimneys.filter((c) => Math.abs(c.x - f.x) < 180 && Math.abs(c.z - f.z) < 180)
        .sort((a, b) => Math.hypot(a.x - f.x, a.z - f.z) - Math.hypot(b.x - f.x, b.z - f.z)).slice(0, 6);
      for (const c of near) out.push({ p: c, big: true });
    }
    if (this.hotChocTimer > 0 && this.mode === 'walking' && this.player) {
      const pl = this.player;
      out.push({ p: this.steamTmp[1].set(pl.x + Math.sin(pl.heading) * 0.25 + Math.cos(pl.heading) * 0.2, pl.y + 1.15, pl.z + Math.cos(pl.heading) * 0.25 - Math.sin(pl.heading) * 0.2), big: false });
    }
    return out;
  }

  /** Get up from the beach towel: you stand at its foot again. */
  private getUp() {
    if (this.lying === null) return;
    this.lying = null;
    if (this.towel && this.player) this.player.place(this.towel.front.x, this.towel.front.z, 0);
  }

  /** Lying on the towel: the view from your eyes, up past the parasol at the sky and the clouds. */
  private lieView(): boolean {
    const tw = this.towel;
    if (this.lying === null || !tw) return false;
    const cam = this.camera, t = this.lying;
    this.treeSave.pos.copy(cam.position); this.treeSave.quat.copy(cam.quaternion);
    cam.position.copy(tw.eye);
    // Looking up, a little towards your feet, slowly drifting as if you look around at the clouds.
    // (Away from the parasol, which stands at your right: it just peeks in at the edge.)
    const yaw = -0.9 + 0.3 * Math.sin(t * 0.25), lx = Math.sin(yaw) * 0.75, lz = Math.cos(yaw) * 0.75;
    cam.lookAt(tw.eye.x + lx, tw.eye.y + 1, tw.eye.z + lz);
    return true;
  }

  private treeView(): boolean {
    const u = this.treeUp, th = this.treehouse;
    if (!u || !th) return false;
    if (this.mode !== 'walking' || this.photo) { this.treeUp = null; return false; }
    const cam = this.camera;
    this.treeSave.pos.copy(cam.position); this.treeSave.quat.copy(cam.quaternion);
    cam.position.copy(th.eye);
    const cp = Math.cos(u.pitch);
    cam.lookAt(th.eye.x + Math.sin(u.yaw) * cp, th.eye.y + Math.sin(u.pitch), th.eye.z + Math.cos(u.yaw) * cp);
    return true;
  }

  /** Look through the binoculars at a bird by the pond (a new kind first); press again for another one. */
  private lookAtBird() {
    if (!this.wildlife || !this.player || this.mode !== 'walking') return;
    const p = this.profile;
    // At night the owl in the tree by the pond (the binoculars find it first, every other look after that).
    if (this.owl?.visible && !this.binoc?.owl && (!p.stickers.includes('owl') || Math.random() < 0.5)) {
      this.binoc = { kind: 'duck', index: 0, t: 8, fresh: false, x: this.player.x, z: this.player.z, owl: true };
      this.owl.where(this.binocAim);
      this.binocLook.copy(this.binocAim);
      sounds.hoot();
      this.events.onMessage('owlSeen');
      awardSticker('owl');
      return;
    }
    const b = this.wildlife.pick(p.birdsSeen, this.binoc?.kind, this.player);
    const fresh = !p.birdsSeen.includes(b.kind);
    const first = !this.binoc;
    this.binoc = { ...b, t: 8, fresh, x: this.player.x, z: this.player.z };
    this.wildlife.where(b, this.binocAim);
    if (first) this.binocLook.copy(this.binocAim); // start on the bird; later the view follows it smoothly
    if (!fresh) return;
    const birdsSeen = [...p.birdsSeen, b.kind];
    setProfile({ ...p, birdsSeen });
    void updateProfile({ birdsSeen });
    if (BIRD_KINDS.every((k) => birdsSeen.includes(k))) awardSticker('birdWatcher');
  }

  /**
   * Binocular view for this frame: from your eyes, zoomed in on the bird (narrow field of view). The normal
   * camera is put back right after rendering, so the follow camera and LOD don't notice.
   */
  private binocView(dt: number): boolean {
    const b = this.binoc, pl = this.player;
    if (!b || !pl || !this.wildlife) return false;
    b.t -= dt;
    // Walking away, time up, or anything else going on: put the binoculars down.
    if (b.t <= 0 || this.mode !== 'walking' || this.paused || this.photo || Math.hypot(pl.x - b.x, pl.z - b.z) > 1.2) { this.binoc = null; return false; }
    if (b.owl && this.owl) this.owl.where(this.binocAim); else this.wildlife.where(b, this.binocAim);
    this.binocLook.lerp(this.binocAim, 1 - Math.exp(-dt * 6));
    const cam = this.camera, s = this.binocSave;
    s.pos.copy(cam.position); s.quat.copy(cam.quaternion); s.fov = cam.fov;
    cam.position.set(pl.x, pl.y + 1.5, pl.z);
    const dist = cam.position.distanceTo(this.binocLook);
    cam.fov = THREE.MathUtils.clamp(THREE.MathUtils.radToDeg(2 * Math.atan(1.4 / Math.max(1, dist))), 5, 35);
    cam.updateProjectionMatrix();
    cam.lookAt(this.binocLook);
    return true;
  }

  /** Brush the animal you're next to (€2): it sways contentedly and hearts float up; a sticker for every kind. */
  private brushAnimal() {
    const p = this.profile, pl = this.player!, a = this.farm?.nearest(pl.x, pl.z);
    if (!a || a.brushed > 0 || this.mode !== 'walking') return;
    if (p.money < BRUSH_PRICE) { this.events.onMessage('needMoney', BRUSH_PRICE - p.money); return; }
    const animalsBrushed = p.animalsBrushed.includes(a.kind) ? p.animalsBrushed : [...p.animalsBrushed, a.kind];
    setProfile({ ...p, money: p.money - BRUSH_PRICE, animalsBrushed });
    void updateProfile({ money: p.money - BRUSH_PRICE, animalsBrushed });
    this.events.onMoney(-BRUSH_PRICE, 'farm');
    this.farm!.brush(a, pl.x, pl.z);
    pl.heading = Math.atan2(a.x - pl.x, a.z - pl.z);
    this.avatar?.holdItem(brushGeometry());
    this.iceCreamTimer = 3; // put the brush away again after brushing
    sounds.coin();
    if (['goat', 'sheep', 'rabbit', 'pony'].every((k) => animalsBrushed.includes(k))) awardSticker('groomer');
  }

  // ---------------- main loop ----------------

  private loop = () => {
    this.raf = requestAnimationFrame(this.loop);
    const now = performance.now();
    const dt = Math.min((now - this.last) / 1000, 0.05);
    this.last = now;
    fitToCanvas(this.renderer, this.camera);
    if (!this.city || !this.vehicle || !this.player || !this.avatar || !this.world) return;
    this.save();

    this.input.poll(dt); // game controllers / steering wheel
    const ctx = this.context();
    const key = this.input.takeInteract();
    if (this.photo) {
      if (key) this.events.onPhotoKey?.(); // E / controller A: take the picture
    } else if (!this.paused) {
      // Controller A also confirms a job (not only E / Y / the button); it then doesn't jump.
      const pressedA = this.input.takeConfirm(); // always taken, so an old press can't start a job later
      const confirmJob = ctx?.kind === 'startJob' && pressedA;
      if (confirmJob) this.input.takeJump();
      if ((key || this.pendingContext || confirmJob) && ctx) this.doContext(ctx);
      else if ((key || this.pendingCar) && !this.ride) this.toggleCar();
    }
    const brushKey = this.input.takeAlt();
    if ((brushKey || this.pendingBrush) && !this.paused && ctx?.kind === 'feed') this.brushAnimal();
    // 🫧 Extra bubbles in the car wash (the same second button / B / controller X).
    // 📚 At the reading chair: take a pile of books to bring back to the return box.
    else if ((brushKey || this.pendingBrush) && !this.paused && ctx?.kind === 'ride' && ctx.books) this.takeCarry('books');
    else if ((brushKey || this.pendingBrush) && !this.paused && ctx?.kind === 'bakery' && ctx.bread) this.takeCarry('bread');
    else if ((brushKey || this.pendingBrush) && !this.paused && ctx?.kind === 'throwPlane' && ctx.bubbles) this.blowBubbles();
    else if ((brushKey || this.pendingBrush) && !this.paused && ctx?.kind === 'treasureMap' && ctx.postcard) this.takeCarry('postcard');
    else if ((brushKey || this.pendingBrush) && !this.paused && ctx?.kind === 'buyFlowers' && ctx.box) this.buyWindowBox();
    else if ((brushKey || this.pendingBrush) && !this.paused && ctx?.kind === 'wash' && this.washTimer > 0 && this.vehicle) {
      this.carWash?.burst(this.vehicle);
      sounds.bubbles();
    }
    this.pendingCar = this.pendingContext = this.pendingBrush = false;
    const look = this.input.takeLook();
    if (this.input.takeView() && !this.paused && !this.photo) {
      this.cockpit = !this.cockpit;
      saveFirstPerson(this.cockpit);
      this.cockpitYaw = this.cockpitPitch = this.fpPitch = 0;
    }
    const inCockpit = this.cockpit && this.mode === 'driving';
    const looked = !!(look.dx || look.dy);
    this.lookIdle = looked ? 0 : this.lookIdle + dt;
    if (inCockpit) {
      // Look around from the seat (mouse / drag / right stick): out of the side windows and over your
      // shoulder. Only when you stop looking (and drive) does the view slowly turn back to the road.
      this.cockpitYaw = THREE.MathUtils.clamp(this.cockpitYaw - look.dx * 0.005, -2.4, 2.4);
      this.cockpitPitch = THREE.MathUtils.clamp(this.cockpitPitch - look.dy * 0.004, -0.7, 0.6);
      if (this.lookIdle > 1.5 && this.vehicle && this.vehicle.kmh > 8) {
        const k = 1 - Math.min(1, dt * 1.2);
        this.cockpitYaw *= k; this.cockpitPitch *= k;
      }
    } else if (this.firstPersonWalk()) {
      // First person on foot: look freely (walking goes the way you look).
      this.follow.yaw -= look.dx * 0.005;
      this.fpPitch = THREE.MathUtils.clamp(this.fpPitch - look.dy * 0.004, -1.35, 1.35);
    } else if (this.treeUp) {
      // In the treehouse: look around from the hut.
      this.treeUp.yaw -= look.dx * 0.005;
      this.treeUp.pitch = THREE.MathUtils.clamp(this.treeUp.pitch - look.dy * 0.004, -0.9, 0.5);
    } else this.follow.look(look.dx, look.dy);
    const jump = this.input.takeJump();
    const v = this.vehicle;
    const p = this.profile;

    // Fuel: when the tank runs empty the car doesn't stop at once: it keeps rolling and slows down very
    // slowly (0.6 m/s per second, no gas any more) until it crawls along (never stuck) to the gas station.
    if (p.fuel <= 0) this.coastLimit = Math.max(EMPTY_CRAWL, Math.min(this.coastLimit, Math.abs(v.speed) + 0.01) - COAST_DECEL * dt);
    else this.coastLimit = Infinity;
    v.limit = this.coastLimit;
    // In the car wash the car stands still until it is done, then it shines for a while.
    if (this.washTimer > 0) {
      v.limit = 0;
      this.washTimer = Math.max(0, this.washTimer - dt);
      if (this.washTimer === 0) {
        this.setShine(true);
        this.shineTimer = 60;
        this.events.onMessage('washed');
        awardSticker('carWash');
      }
    }
    this.updateRace(dt);
    this.updateFishing(dt);
    if (this.shineTimer > 0) {
      this.shineTimer = Math.max(0, this.shineTimer - dt);
      if (this.shineTimer === 0) this.setShine(false);
    }
    if (p.fuel <= 0 && !this.fuelWarned) { this.fuelWarned = true; this.events.onMessage('fuelEmpty'); }
    if (p.fuel > 0.05) this.fuelWarned = false;

    const driveInput = this.input.drive();
    const driving = this.mode === 'driving' && !this.paused && !this.photo;
    // Hold to honk: the sound plays (and repeats) while the horn is held, and stops when released.
    const honk = this.input.hornHeld() && this.mode === 'driving' && !this.paused;
    if (honk && !this.honking) {
      sounds.hornStart(this.carHorn());
      this.people?.honk(v.x, v.z);
      awardSticker('honk');
      // Mission "honk at cars": counts when a traffic car is close by.
      if (this.traffic?.cars.some((c) => Math.hypot(c.x - v.x, c.z - v.z) < 25)) this.mission('honk');
    } else if (!honk && this.honking) sounds.hornStop();
    this.honking = honk;
    // R / 🚨 / controller RB: siren on or off (police car only).
    // In other cars the same button (R / controller RB) changes the radio station.
    if (this.input.takeSiren() && this.mode === 'driving' && !this.paused) { if (v.spec.siren) this.setSiren(!this.sirenOn); else this.radio.next(); }
    if (this.input.takeRadio() && this.mode === 'driving' && !this.paused) this.radio.next();
    this.radio.setOn(this.mode === 'driving' && !this.paused && !document.hidden);
    this.sirenLights?.update(dt);
    // Turn signals: same side again = off, other side = switch; off by itself once the turn is made.
    const blink = this.input.takeBlink();
    if (this.signals) {
      if (blink && this.mode === 'driving' && !this.paused) {
        this.signals.side = this.signals.side === blink ? null : blink;
        this.blinkTurned = 0;
        sounds.blinkerTick(true);
      }
      if (this.signals.update(dt)) sounds.blinkerTick(this.signals.side !== null && this.signals.group.children.some((c) => c.visible));
    }
    v.cap = this.maxKmh ? this.maxKmh / 3.6 : Infinity;
    sounds.engine(driving, v.kmh, driving ? driveInput.throttle : 0, !!v.spec.electric, v.spec.topSpeed);
    this.lastThrottle = driving ? driveInput.throttle : 0;
    if (this.photo) {
      // Photo mode: the car rolls to a stop, the camera circles freely (drag / right stick).
      v.update(dt, null, this.world);
      if (this.mode === 'driving') this.focus.set(v.x, v.root.position.y + 1, v.z);
      else this.focus.set(this.player.x, this.player.y + 1.1, this.player.z);
      this.setCameraRange(false);
      this.follow.update(dt, this.focus, { behindYaw: null, distance: this.photoDist, pitch: 0.2, blocked: this.blocked });
    } else if (driving) {
      const before = { x: v.x, z: v.z };
      const h0 = v.heading;
      v.update(dt, driveInput, this.world); // you drive right through people: no stopping, no bump
      this.knockOver(v);
      this.bumpSoundTimer = Math.max(0, this.bumpSoundTimer - dt);
      this.crashTimer = Math.max(0, this.crashTimer - dt);
      if (v.wallHit) {
        if (this.bumpSoundTimer === 0) sounds.bump(Math.min(1, v.wallHit / 15));
        this.bumpSoundTimer = 0.4; // sliding along a wall doesn't keep thudding
        v.wallHit = 0;
      }
      if (this.signals?.side && this.signals.side !== 'both') { // hazard lights stay on until switched off
        // Left turns raise the heading, right turns lower it. Turned ~60° and the wheel is straight again: off.
        this.blinkTurned += (v.heading - h0) * (this.signals.side === 'left' ? 1 : -1);
        if (this.blinkTurned > 1.05 && Math.abs(driveInput.steer) < 0.15) this.signals.side = null;
      }
      const moved = Math.hypot(v.x - before.x, v.z - before.z);
      if (moved > 0) {
        this.meters += moved;
        const fuel = Math.max(0, p.fuel - moved / TANK_METERS);
        // Fresh profile, not `p` from the start of the frame: the horn may have just added a sticker.
        setProfile({ ...this.profile, fuel, km: p.km + moved / 1000 });
        this.dirty = true;
        while (this.meters >= 100) { this.meters -= 100; this.addMoney(KM_REWARD, 'km'); }
        this.missionDrive += moved;
        if (this.missionDrive >= 100) { this.mission('drive', this.missionDrive / 1000); this.missionDrive = 0; }
      }
      this.focus.set(v.x, v.root.position.y + 1.3, v.z);
      if (v.bumped > 0.25) this.shake = 0.25;
      if (this.cockpit) this.placeCockpitCamera(v);
      else this.setCameraRange(false);
      if (!this.cockpit) this.follow.update(dt, this.focus, {
        behindYaw: Math.abs(v.speed) > 0.5 ? v.heading + Math.PI + (v.speed < -0.5 ? Math.PI : 0) : null,
        distance: 7.5 + Math.min(v.kmh, 120) * 0.012, // only a little further back when fast
        pitch: 0.26,
        blocked: this.blocked,
      });
    } else {
      v.update(dt, null, this.world);
      if (this.ride) {
        // On a ride: the camera follows your gondola / horse (from the top of the wheel you see the whole city).
        this.ride.t += dt;
        this.avatar.root.getWorldPosition(this.focus);
        this.focus.y += 0.9;
        this.setCameraRange(false);
        if (this.ride.kind === 'sandboard' && this.sandboard) {
          // Walking with the tow, then standing on the board; the camera follows from behind.
          const ph = this.sandboard.phase;
          if (ph && ph !== this.sandboardAnim) { this.sandboardAnim = ph; this.avatar.play(ph === 'walk' ? 'Walk' : 'Idle', { fade: 0.25 }); }
          this.follow.update(dt, this.focus, { behindYaw: this.sandboard.seat.rotation.y + Math.PI, distance: 6.5, pitch: 0.28 });
        } else if (this.ride.kind === 'skate' && this.skate) {
          const rolling = this.skate.rolling;
          if (rolling !== this.skateRolling) { this.skateRolling = rolling; this.avatar.play(rolling ? 'Idle' : 'Walk', { fade: 0.2 }); }
          // Watch from the open side of the pipe, a little from above.
          const sp = this.city.layout.pois.skatePark;
          this.focus.set(sp.x, this.focus.y - 0.5, sp.z);
          this.follow.update(dt, this.focus, { behindYaw: 0, distance: 10.5, pitch: 0.32 });
        } else if (this.ride.kind === 'boat' && this.boat) {
          this.follow.update(dt, this.focus, { behindYaw: this.boat.heading + Math.PI, distance: 9, pitch: 0.3 });
        } else this.follow.update(dt, this.focus, { behindYaw: null, distance: this.ride.kind === 'wheel' ? 4.5 : this.ride.kind === 'balloon' ? 7 : 6, pitch: this.ride.kind === 'wheel' ? 0.2 : this.ride.kind === 'balloon' ? 0.3 : 0.35 });
        if (this.ride.t >= this.ride.dur) this.endRide();
      } else {
        const wx = this.player.x, wz = this.player.z;
        if (this.hopping && this.hopscotch) {
          // Hopscotch: hop along the squares (a jump each time you land, slowly forward: ~one square a hop).
          const hs = this.hopscotch.end, pl = this.player;
          this.hopping.t += dt;
          const dx = hs.x - pl.x, dz = hs.z - pl.z, d = Math.hypot(dx, dz);
          if (d < 0.25 || this.hopping.t > 14) {
            const done = d < 0.6;
            this.hopping = null;
            if (done) { sounds.coin(); setTimeout(() => sounds.coin(), 180); this.events.onMessage('hopDone'); awardSticker('hopper'); }
          } else if (!this.paused) {
            const yaw = this.follow.yaw, fx = -Math.sin(yaw), fz = -Math.cos(yaw), k = Math.min(0.29, d * 0.6) / d;
            this.player.update(dt, { x: (dx * -fz + dz * fx) * k, y: (dx * fx + dz * fz) * k, run: false }, this.hopping.t > 0.3, yaw, this.world);
          }
        } else if (!this.paused && !this.treeUp && this.lying === null) this.player.update(dt, this.input.walk(), jump, this.follow.yaw, this.world);
        this.missionWalk += Math.min(1, Math.hypot(this.player.x - wx, this.player.z - wz));
        if (this.missionWalk >= 10) { this.mission('walk', this.missionWalk); this.missionWalk = 0; }
        if (this.shells) {
          // Walk over a shell on the beach to pick it up; enough of them give the sandcastle a shell border.
          const i = this.shells.pick(this.player.x, this.player.z);
          if (i >= 0) {
            const sh = this.profile.shells, got = [...new Set([...(sh && sh.day === today() ? sh.got : []), i])];
            const shells = { day: today(), got };
            setProfile({ ...this.profile, shells });
            void updateProfile({ shells });
            sounds.clink();
            const border = got.length === SHELLS_FOR_BORDER;
            if (border) { this.sandcastle?.show(this.castleStep(), true); setTimeout(() => sounds.coin(), 250); }
            this.events.onShell?.(got.length, SHELL_COUNT, border);
          }
        }
        this.focus.set(this.player.x, this.player.y + 1.4, this.player.z);
        this.setCameraRange(false);
        // Watching fireworks near the stand: the camera looks out over the lake at sky level.
        const watching = this.fireworks?.active && Math.hypot(this.player.x - FIREWORKS_STAND.x, this.player.z - FIREWORKS_STAND.z) < 30;
        if (watching) this.focus.y += 10;
        if (this.firstPersonWalk() && !watching) this.placeEyesCamera();
        else this.follow.update(dt, this.focus, { behindYaw: null, distance: watching ? 9 : 5.5, pitch: watching ? 0.06 : 0.32, blocked: this.blocked });
      }
    }
    this.refuel(dt, ctx);
    if (this.shake > 0) {
      this.shake -= dt;
      this.camera.position.x += (Math.random() - 0.5) * this.shake * 0.4;
      this.camera.position.y += (Math.random() - 0.5) * this.shake * 0.4;
    }
    const pos = this.mode === 'driving' ? v : this.player;
    this.people?.update(dt, this.focus.x, this.focus.z, v, this.mode === 'walking' ? this.player : null, this.camera);
    this.jobs?.update(dt, pos, this.mode === 'driving', v.kmh);
    this.traffic?.update(dt, this.focus, v, this.mode === 'walking' ? this.player : null, this.people, this.sirenOn);
    this.bumpTraffic();
    this.updateNav(dt, pos);
    this.updateArrow(dt, pos);
    // Carry the package in your arms while walking with a delivery.
    if (this.mode === 'walking' && this.jobs?.active && this.jobs.active.kind !== 'taxi') {
      const n = this.avatar.currentName;
      if (n === 'Walk' || n === 'Run') this.avatar.play(n === 'Walk' ? 'Walk_Carry' : 'Run_Carry', { fade: 0.2 });
    }
    this.yieldTimer = v.yielding ? 1.2 : Math.max(0, this.yieldTimer - dt);
    // In the dashboard view your own driver is hidden, so you look over the real dashboard.
    this.avatar.root.visible = !(this.cockpit && this.mode === 'driving') && !this.binoc && !this.treeUp && this.lying === null && !this.firstPersonWalk(); // (first person / binoculars / treehouse: you look from your own eyes)
    this.funFair?.update(dt);
    this.trafficLights?.update(dt);
    this.trafficLights?.updateShadows(this.focus.x, this.focus.z);
    this.balloon?.update(dt);
    if (this.skate && (this.ride?.kind === 'skate' || Math.hypot(this.focus.x - this.city.layout.pois.skatePark.x, this.focus.z - this.city.layout.pois.skatePark.z) < 120)) this.skate.update(dt);
    if (this.boat && (this.ride?.kind === 'boat' || Math.hypot(this.focus.x - BOAT_FRONT.x, this.focus.z - (BOAT_FRONT.z + 200)) < 600)) this.boat.update(dt);
    if (this.sandboard && (this.ride?.kind === 'sandboard' || Math.hypot(this.focus.x - SANDBOARD_FRONT.x, this.focus.z - SANDBOARD_FRONT.z) < 300)) this.sandboard.update(dt);
    this.fireworks?.update(dt);
    this.updateSwimming(dt);
    this.updateFarCull(dt);
    if (this.iceTruck && this.traffic) {
      const obs = [...this.traffic.circles(), ...(this.people?.obstacles() ?? []), { x: v.x, z: v.z, r: v.width / 2 + 0.3 }, ...(this.mode === 'walking' && this.player ? [{ x: this.player.x, z: this.player.z, r: 0.6 }] : [])];
      this.iceTruck.update(dt, this.trafficLights, obs);
      this.traffic.obstacles = [this.iceTruck.body];
      // The jingle while it's parked, louder when you're close.
      const d = Math.hypot(this.focus.x - this.iceTruck.x, this.focus.z - this.iceTruck.z);
      this.jingleTimer -= dt;
      if (this.iceTruck.isParked && d < 90 && this.jingleTimer <= 0) { this.jingleTimer = 7; sounds.jingle(1 - d / 90); }
    }
    if (this.windowBox) {
      const h = (this.clock / 60) % 24, hp = this.city!.layout.pois.home;
      this.windowBox.update(dt, !!this.profile.windowBox, Math.hypot(this.focus.x - hp.x, this.focus.z - hp.z) < 120, h > 7 && h < 19 && (this.weather?.amount ?? 0) < 0.1);
    }
    if (this.feeder) {
      const fd = Math.hypot(this.focus.x - this.feeder.spot.x, this.focus.z - this.feeder.spot.z);
      this.feeder.update(dt, this.profile.birdFeeder, fd < 120);
      // The first time you're close by when the birds are there: the sticker.
      if (this.profile.birdFeeder && fd < 15) awardSticker('birdFriend');
    }
    if (this.garden && Math.hypot(this.focus.x - this.city.layout.pois.home.garden.x, this.focus.z - this.city.layout.pois.home.garden.z) < 150) {
      const g = this.profile.garden;
      this.garden.update(g?.crop ?? null, g ? growth(g.crop, g.at) : 0);
    }
    // Kite: flies while you walk on the beach or in the park (not swimming, not on a ride); a minute up = sticker.
    // Daily contest: keep it up 30 s in one go (it comes down when you stand still) = EUR 40, once a day.
    if (this.kite && this.player && this.avatar) {
      const pl = this.player, r = this.city.layout.park.rect;
      const inPark = pl.x > r.x0 && pl.x < r.x1 && pl.z > r.z0 && pl.z < r.z1;
      const flying = this.profile.kite && this.mode === 'walking' && !this.ride && !pl.swimming && (onBeach(pl.x, pl.z) || inPark);
      const hand = new THREE.Vector3(pl.x + Math.cos(pl.heading) * 0.3, pl.y + 1.15, pl.z - Math.sin(pl.heading) * 0.3);
      if (this.kite.update(dt, flying, hand, pl.speed) && !this.kiteAwarded) { this.kiteAwarded = true; awardSticker('kite'); }
      const contest = flying && this.profile.kiteDay !== today();
      if (contest && !this.kiteContest) this.events.onMessage('kiteContestStart');
      this.kiteContest = contest;
      if (contest && this.kite.upSeconds >= KITE_CONTEST_TIME) {
        const p = this.profile, money = p.money + KITE_CONTEST_PRIZE, kiteWins = (p.kiteWins ?? 0) + 1;
        // The third win: the kite shop gives you a rainbow kite (it flies from now on).
        const rainbowKite = p.rainbowKite || kiteWins >= 3;
        setProfile({ ...p, money, kiteDay: today(), kiteWins, rainbowKite });
        void updateProfile({ money, kiteDay: today(), kiteWins, rainbowKite });
        this.events.onMoney(KITE_CONTEST_PRIZE, 'kite');
        if (rainbowKite && !p.rainbowKite) {
          this.kite.setRainbow(true);
          setTimeout(() => this.events.onMessage('rainbowKite'), 2600); // after the prize toast
        }
        this.events.onMessage('kiteWon');
        sounds.coin();
        awardSticker('kiteChamp');
        this.kiteContest = false;
      }
    }
    if (this.farm && Math.hypot(this.focus.x - PETTING.x, this.focus.z - PETTING.z) < 400) this.farm.update(dt);
    this.coins?.update(dt, this.ride ? null : pos, this.mode === 'driving' ? 3.5 : 2, this.focus);
    this.chest?.update(dt, this.hasTreasureMap(), pos.x, pos.z);
    this.avatar.update(dt);
    this.updatePet(dt);
    // The clock runs on (one game minute per second); the light follows it.
    this.clock = (this.clock + dt) % 1440;
    SKY_TIME.value += dt;
    if (this.weather) {
      const hr = (this.clock / 60) % 24;
      this.weather.update(dt, this.camera, SKY.sunDir, hr >= 7 && hr < 18);
      sounds.rain(this.weather.amount);
      this.wipers?.update(dt, this.weather.amount);
      this.traffic?.setRain(this.weather.amount);
      updateWetShine(WEATHER.wet.value); // cars glossier while wet
    }
    this.lightTimer -= dt;
    if (this.lightTimer <= 0) { this.lightTimer = 0.5; this.applyLight(); }
    this.sun.follow(this.focus);
    this.shareState();
    this.remote?.update(dt);
    for (const [id, k] of this.knownPlayers) {
      if (k.goneAt && Date.now() - k.goneAt > 6000) { this.knownPlayers.delete(id); this.events.onPlayer?.('left', cleanText(k.name, 20) || '?'); }
    }
    this.city.update(this.camera.position, dt);
    this.wildlife?.update(dt, this.camera.position, this.focus);
    this.picnic?.update(dt);
    if (this.fireflies) this.fireflies.off = (this.weather?.amount ?? 0) > 0.15 || !!this.icePond?.frozen;
    this.fireflies?.update(dt, this.camera.position, this.renderer.domElement.height);
    this.bats?.update(dt, this.clock, this.weather?.amount ?? 0, this.camera.position);
    // Cloud shadows drift over the land (none under the grey rain sky: it's all overcast then).
    CLOUDS.t.value += dt;
    CLOUDS.amount.value = 0.65 * (1 - Math.min(1, (this.weather?.amount ?? 0) * 1.5));
    {
      const pl = this.player, walker = this.mode === 'walking' && !this.ride && pl && !pl.swimming ? pl : null;
      this.gulls?.update(dt, this.clock, this.weather?.amount ?? 0, this.camera.position, walker, !!walker && onBeach(walker.x, walker.z), 1 - NIGHT.value);
    }
    this.leaves?.update(dt, this.focus);
    this.mist?.update(dt, this.clock, this.camera.position, this.icePond?.frozen);
    this.sunShafts?.update(dt, this.clock, this.camera.position, this.weather?.amount ?? 0);
    this.goldenDust.update(dt, this.clock, this.weather?.amount ?? 0, NIGHT.value, this.renderer.getPixelRatio());
    this.heatShimmer?.update(dt, this.clock, this.camera, this.weather?.amount ?? 0);
    this.cityLights?.update(dt, this.renderer.getPixelRatio());
    this.lakeLights?.update(dt, this.camera.position);
    this.rainRipples?.update(dt, this.camera.position, this.weather?.amount ?? 0, !!this.icePond?.frozen);
    this.bottle?.update(dt);
    {
      const pl = this.player, walker = this.mode === 'walking' && !this.ride && pl ? pl : null;
      this.iceCart?.update(dt, this.clock, this.weather?.amount ?? 0, this.camera.position, walker);
      this.flags?.update(dt);
      // The hermit crab hides in its shell when you come close (the first time: a sticker).
      if (this.crab?.update(dt, walker && !walker.swimming ? walker : null) && !this.profile.stickers.includes('crab')) { this.events.onMessage('crabHides'); awardSticker('crab'); }
      if (this.volley) {
        const r = this.volley.update(dt, walker && !walker.swimming ? walker : null);
        if (r === 'bump') sounds.pok();
        if (r === 'over') {
          const n = this.volley.streak;
          this.events.onVolley?.(n);
          if (n === VOLLEY_STICKER) { sounds.coin(); awardSticker('volley'); }
        }
      }
      // The first time you walk under the beach flags: a sticker.
      if (walker && this.flags?.under(walker.x, walker.z) && !this.profile.stickers.includes('flags')) { this.events.onMessage('flagsSeen'); awardSticker('flags'); }
    }
    if (this.lying !== null) {
      this.lying += dt;
      if (this.lying > LIE_TIME || this.mode !== 'walking' || this.ride) this.getUp();
    }
    this.footprints?.update(dt, this.mode === 'walking' && !this.ride && this.player && !this.player.onIce ? this.player : null, (this.weather?.amount ?? 0) > 0.05);
    this.lamps?.update(dt);
    // Frozen pond: walk onto it and you skate; 5 seconds of skating = the sticker.
    if (this.icePond && this.player) {
      this.icePond.update(this.clock);
      if (this.hotChoc) this.hotChoc.group.visible = this.icePond.frozen;
      if (this.lemonade) this.lemonade.open = lemonadeOpen(this.clock, this.weather?.amount ?? 0, this.icePond.frozen);
      this.snowman?.update(dt, this.icePond.frozen);
      this.sledHill?.update(dt, this.icePond.frozen);
      if (this.sledHill && !this.player.extraGround) { const sh = this.sledHill; this.player.extraGround = (x, z) => sh.groundAt(x, z); }
      this.hotChocTimer = Math.max(0, this.hotChocTimer - dt);
      this.flowerTimer = Math.max(0, this.flowerTimer - dt);
      // Frosty car windows on frozen mornings: they ice over while the car stands still and clear within
      // about half a minute of driving (the heater); gone once the morning warms up.
      if (this.vehicle) {
        const moving = this.mode === 'driving' && Math.abs(this.vehicle.speed) > 1.5;
        // Misty windows in the rain: sitting still in the car they slowly mist up from the bottom;
        // driving (the fan) clears them in a few seconds.
        const wet = (this.weather?.amount ?? 0) > 0.2 && this.mode === 'driving';
        MIST.value = wet && !moving ? Math.min(1, MIST.value + dt / 40) : Math.max(0, MIST.value - dt / 6);
        // Your car's (or bike's) own shadow, drawn every frame.
        this.carShadow?.update(this.vehicle.root.position.y, this.sun.light.castShadow ? Math.min(1, this.sun.light.intensity / 2.1) : 0);
        // Raindrops running down the side windows: more as it rains harder, drying up slowly after; while
        // driving they run faster and the wind blows them backwards.
        const rain = this.weather?.amount ?? 0, sp = Math.abs(this.vehicle.speed);
        DROPS.value += (Math.min(1, rain * 1.3) - DROPS.value) * Math.min(1, dt / (rain > DROPS.value ? 6 : 25));
        // Low sun glare on the windscreen: only in the dashboard view, at the low morning / evening sun
        // (the game's sun is lowest, y ≈ 0.27, at sunrise and sunset), not at night or in the rain.
        const sy = SKY.sunDir.y;
        const glare = this.cockpit && this.mode === 'driving' ? Math.min(1, Math.max(0, (0.46 - sy) / 0.17)) * (1 - NIGHT.value) * (1 - Math.min(1, rain * 2)) : 0;
        GLARE.value += (glare - GLARE.value) * Math.min(1, dt * 2);
        GLARE_SUN.value.copy(SKY.sunDir);
        if (GLARE.value > 0.001) CAR_INV.value.copy(this.vehicle.root.matrixWorld).invert();
        if (DROPS.value > 0.001) {
          DROP_TIME.value += dt * (1 + Math.min(3, sp / 6));
          DROP_SLANT.value += (Math.min(1.6, sp / 12) - DROP_SLANT.value) * Math.min(1, dt * 2);
          CAR_INV.value.copy(this.vehicle.root.matrixWorld).invert();
        }
        FROST.value = !this.icePond.frozen ? Math.max(0, FROST.value - dt / 20)
          : moving ? Math.max(0, FROST.value - dt / 30) : Math.min(1, FROST.value + dt / 150);
      }
      if (this.wildlife) this.wildlife.frozen = this.icePond.frozen;
      const pl = this.player;
      pl.iceBoost = this.hotChocTimer > 0;
      const onIce = this.icePond.frozen && this.mode === 'walking' && this.icePond.inside(pl.x, pl.z);
      if (onIce && !pl.onIce && !this.skateTold) { this.skateTold = true; this.events.onMessage('iceSkate'); }
      pl.onIce = onIce;
      this.skateTime = onIce && pl.speed > 1 ? this.skateTime + dt : onIce ? this.skateTime : 0;
      if (this.skateTime > 5) awardSticker('iceSkater');
    }
    // From the driver's seat you don't see your own roof.
    this.glints?.update(dt, !(this.cockpit && this.mode === 'driving'), this.camera, this.renderer.domElement.height);
    this.splashes.update(dt, this.mode === 'driving' && !this.paused ? v : null);
    { // Splashing through puddles on foot: drops and a ring.
      const pl = this.player, walking = this.mode === 'walking' && !this.ride && !this.paused && pl && !pl.swimming;
      const hit = this.splashes.step(walking ? pl : null);
      // In rain boots the splashes are extra big (that's what they're for!).
      const boots = this.profile.equipped.outfit === 'rain';
      if (hit && boots) this.splashes.bigSplash(hit.x, hit.y, hit.z, 0.6, 14);
      // Jumping into a puddle: a big splash (and 5 in one shower: a sticker).
      if (WEATHER.puddles.value < 0.05) this.puddleJumps = 0;
      if (walking && pl.landed && WEATHER.puddles.value > 0.05 && puddleAt(pl.x, pl.z) > 0.3) {
        this.splashes.bigSplash(pl.x, pl.y, pl.z, boots ? 1.05 : 0.75, boots ? 44 : 26);
        this.rainRipples?.stepRing(pl.x, pl.y, pl.z);
        sounds.splash();
        this.puddleJumps++;
        this.events.onPuddleJump?.(this.puddleJumps);
        if (this.puddleJumps === 5) awardSticker('puddle');
      }
      if (hit) this.rainRipples?.stepRing(hit.x, hit.y, hit.z);
      // Paddling at the lake's edge (in the water but not deep enough to swim): a ring at each step
      // and a soft splash.
      const wading = walking && pl.speed > 0.4 && swimDepth(pl.x, pl.z) > 0.04;
      this.paddleT -= dt;
      if (wading && this.paddleT <= 0) {
        this.paddleT = pl.speed > 4 ? 0.28 : 0.4;
        this.paddleFoot = -this.paddleFoot;
        const s = this.paddleFoot * 0.15;
        const fx = pl.x + Math.cos(pl.heading) * s, fz = pl.z - Math.sin(pl.heading) * s;
        this.rainRipples?.stepRing(fx, 0.02, fz);
        this.splashes.kick(fx, 0.02, fz);
        sounds.paddle();
      }
    }
    // Driving (a car, or a bike / scooter) your shadow is part of the vehicle's own projected shadow
    // (the bike's shape includes the rider), so the avatar casts none then.
    // On foot your shadow is a projected person shape drawn every frame (it never trails behind when
    // you stop); on rides and swimming the avatar casts into the shadow map as before.
    const pl = this.player, onFoot = this.mode === 'walking' && !this.ride && !!pl && !pl.swimming;
    if (!this.personShadow && this.avatar) {
      const box = new THREE.Box3().setFromObject(this.avatar.root);
      const h = Math.max(0.8, box.max.y - box.min.y) / 1.7;
      this.personShadow = new CarShadow({ width: 0.5, length: 0.3, height: 1.7, person: true }, SKY.sunDir);
      this.personShadow.mesh.scale.setScalar(h);
      this.scene.add(this.personShadow.mesh);
    }
    if (this.personShadow && pl) {
      const ps = this.personShadow.mesh;
      ps.position.set(pl.x, pl.y, pl.z);
      ps.rotation.y = pl.heading;
      this.personShadow.update(groundHeight(pl.x, pl.z), onFoot && this.sun.light.castShadow ? Math.min(1, this.sun.light.intensity / 2.1) : 0);
    }
    const avatarShadow = !onFoot && (this.mode !== 'driving' || !this.carShadow);
    if (this.avatar && avatarShadow !== this.avatarShadow) {
      this.avatarShadow = avatarShadow;
      this.avatar.root.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = avatarShadow && !o.userData.glass; });
    }
    {
      const live = !this.paused && !this.photo, pl = this.player;
      this.vapour.update(dt, morningChill(this.clock), this.camera, this.renderer.domElement.height,
        live && this.mode === 'driving' && !v.spec.electric ? { x: v.x, z: v.z, heading: v.heading, speed: v.speed, length: v.length, width: v.width, y: v.root.position.y, throttle: this.lastThrottle, bike: v.isBike } : null,
        live && this.mode === 'walking' && pl && !pl.swimming ? { x: pl.x, z: pl.z, heading: pl.heading, y: pl.y } : null, this.steamSpots(),
        live ? { amount: this.roadSteam(), x: this.focus.x, z: this.focus.z, ground: groundHeight } : null);
    }
    this.updateHunt(dt, pos);
    if (this.world) {
      const flew = this.plane.update(dt, this.world);
      this.bubbles.update(dt);
      this.chalk?.update(dt);
      if (this.owl?.update(dt, NIGHT.value, this.camera.position)) sounds.hoot(0.7);
      if (this.ball && this.city && Math.hypot(this.focus.x - this.ball.mesh.position.x, this.focus.z - this.ball.mesh.position.z) < 150) {
        const pl = this.player, onFoot = this.mode === 'walking' && !this.ride && pl && !pl.swimming;
        const hit = this.ball.update(dt, this.world, onFoot ? pl : null);
        if (hit === 'kick') {
          sounds.bump(0.35);
          if (++this.ballKicks === BALL_STICKER_KICKS) { this.events.onMessage('ballChamp'); awardSticker('ballKicker'); }
        } else if (hit === 'goal') {
          // GOAL! A happy jingle of coins and a toast.
          sounds.coin(); setTimeout(() => sounds.coin(), 150); setTimeout(() => sounds.coin(), 300);
          this.events.onMessage('goalScored');
          awardSticker('goal');
        }
      }
      if (flew !== null) this.planeLanded(flew);
    }
    this.grass?.update(dt, this.focus);
    this.carWash?.update(dt, this.camera.position, this.washTimer, v);
    if (this.iceCreamTimer > 0) {
      this.iceCreamTimer -= dt;
      if (this.iceCreamTimer <= 0) this.avatar.holdItem(this.carriedGeometry()); // finished it (still carrying books / bread: those again)
    }
    this.scaler.update(dt);
    const binoc = this.binocView(dt);
    const tree = this.treeView() || this.lieView();
    this.renderer.render(this.scene, this.camera);
    if (tree) { this.camera.position.copy(this.treeSave.pos); this.camera.quaternion.copy(this.treeSave.quat); }
    if (binoc) {
      const s = this.binocSave;
      this.camera.position.copy(s.pos); this.camera.quaternion.copy(s.quat); this.camera.fov = s.fov;
      this.camera.updateProjectionMatrix();
    }
    if (this.cockpit && this.mode === 'driving') {
      // The wing mirrors take turns: each frame one of them is drawn fresh (half the cost), and both show
      // their latest picture.
      // Standing still, the view behind hardly changes: then a fresh mirror only every other frame
      // (each mirror ~15 times a second, still smooth for the traffic passing by).
      this.mirrorTurn = (this.mirrorTurn + 1) % 4;
      const still = Math.abs(v.speed) < 0.5, fresh = still ? this.mirrorTurn % 2 === 0 : true;
      const left = fresh && (still ? this.mirrorTurn === 0 : this.mirrorTurn % 2 === 0);
      this.renderMirror(v, 1, left);
      this.renderMirror(v, -1, fresh && !left);
    }
    this.emitState(ctx);
  };

  /** Points the yellow arrow at the job destination, or at the gas station when fuel is low. */
  private updateArrow(dt: number, pos: { x: number; z: number }) {
    // Point at a spot on the route a little ahead, so the arrow shows where to turn.
    const target = this.nav?.lookAhead(22) ?? null;
    // While driving on the route, the arrows on the road guide you; the big floating
    // arrow only helps when walking or when you are far from the route.
    const onRoute = this.mode === 'driving' && (this.nav?.offRoute ?? 99) < 8;
    this.arrow.visible = !!target && (this.nav?.remaining ?? 0) > 12 && !onRoute;
    if (!target || !this.arrow.visible) return;
    const y = this.mode === 'driving' ? 2.7 : 2.4;
    this.arrow.position.set(pos.x, y + Math.sin(performance.now() / 300) * 0.15, pos.z);
    const want = Math.atan2(target.x - pos.x, target.z - pos.z);
    const diff = Math.atan2(Math.sin(want - this.arrow.rotation.y), Math.cos(want - this.arrow.rotation.y));
    this.arrow.rotation.y += diff * Math.min(1, dt * 8);
    this.arrow.scale.setScalar(this.mode === 'driving' ? 1.15 : 0.65);
  }

  private emitState(ctx: ContextAction | null) {
    const v = this.vehicle!, p = this.profile;
    const job = this.jobs?.active;
    const pos = this.mode === 'driving' ? v : this.player!;
    const state: GameState = {
      mode: this.mode,
      canEnter: this.canEnter(),
      kmh: Math.round(v.kmh),
      yielding: this.mode === 'driving' && this.yieldTimer > 0,
      fuel: Math.round(p.fuel * 100) / 100,
      refueling: this.refueling,
      washing: this.washTimer > 0,
      context: ctx,
      job: job ? { kind: job.kind, place: job.place, reward: job.reward, meters: Math.round((this.nav?.remaining || Math.hypot(job.x - pos.x, job.z - pos.z)) / 10) * 10, timeLeft: job.timeLeft === undefined ? undefined : Math.ceil(job.timeLeft), stop: job.stop, stops: job.stops } : null,
      dest: !job && this.dest ? { meters: Math.round((this.nav?.remaining ?? 0) / 10) * 10 } : null,
      topSpeed: v.spec.topSpeed,
      clock: this.clockText(),
      race: this.race ? { countdown: Math.ceil(this.race.count), time: this.race.t, gate: this.race.passed, total: CHECKPOINTS } : null,
      maxSpeed: this.maxKmh,
      blinker: this.mode === 'driving' ? this.signals?.side ?? null : null,
      cockpit: this.cockpit && this.mode === 'driving',
      firstPerson: this.cockpit,
      hornEmoji: HORNS.find((x) => x.id === this.carHorn())?.emoji ?? '📯',
      mp: this.mp ? { room: this.mp.roomName, others: this.remote?.count ?? 0 } : null,
      police: this.mode === 'driving' && !!v.spec.siren,
      siren: this.sirenOn,
      binoc: this.binoc ? { kind: this.binoc.kind, fresh: this.binoc.fresh, seen: p.birdsSeen.length, owl: this.binoc.owl } : null,
      radio: this.radio.id,
      kite: this.kiteContest ? { t: Math.floor(this.kite?.upSeconds ?? 0), goal: KITE_CONTEST_TIME, prize: KITE_CONTEST_PRIZE } : null,
    };
    if (!sameState(state, this.lastState)) {
      this.lastState = state;
      this.events.onState(state);
    }
  }

  /** Trees / lamp posts the car just hit tip over the way it drove, and come back later. */
  private bumpSoundTimer = 0;

  private knockOver(v: Vehicle) {
    const hits = this.world?.takeKnocked();
    if (!hits?.length || !this.city) return;
    const dx = Math.sin(v.heading) * Math.sign(v.speed || 1), dz = Math.cos(v.heading) * Math.sign(v.speed || 1);
    for (const b of hits) {
      const x = (b.x0 + b.x1) / 2, z = (b.z0 + b.z1) / 2;
      // Lean a little away from the car's middle too, so a tree hit with the corner falls to that side.
      const side = (x - v.x) * dz - (z - v.z) * dx;
      const sx = dx + dz * Math.sign(side) * 0.35, sz = dz - dx * Math.sign(side) * 0.35;
      this.lamps?.setLit(x, z, false);
      this.city.knock(x, z, sx, sz, () => { b.off = false; this.lamps?.setLit(x, z, true); });
    }
    // One sound per kind (several trees at once still sound like one crash).
    for (const kind of new Set(hits.map((b) => b.knock ?? 'tree'))) sounds.knock(kind, Math.min(1, Math.abs(v.speed) / 20));
    this.shake = Math.max(this.shake, 0.2);
  }

  private blocked = (x: number, z: number) => this.world!.pointBlocked(x, z);

  dispose() {
    this.disposed = true;
    sounds.stopEngine();
    sounds.sirenOff();
    sounds.hornStop();
    this.radio.dispose();
    this.sirenLights?.dispose();
    this.signals?.dispose();
    this.offPlayers?.();
    this.remote?.dispose();
    this.hunt?.dispose();
    this.mp?.leave();
    cancelAnimationFrame(this.raf);
    document.removeEventListener('visibilitychange', this.onHide);
    window.removeEventListener('pagehide', this.onHide);
    this.payFuel(true);
    this.save(true);
    this.jobs?.dispose();
    this.traffic?.dispose();
    this.nav?.dispose();
    this.people?.dispose();
    this.wildlife?.dispose();
    this.picnic?.dispose();
    this.fireflies?.dispose();
    this.bats?.dispose();
    this.gulls?.dispose();
    this.leaves?.dispose();
    this.mist?.dispose();
    this.sunShafts?.dispose();
    this.goldenDust.dispose();
    this.heatShimmer?.dispose();
    this.cityLights?.dispose();
    this.lakeLights?.dispose();
    this.eggStand?.dispose();
    this.lemonade?.dispose();
    this.hopscotch?.dispose();
    this.chalk?.dispose();
    this.ball?.dispose();
    this.personShadow?.dispose();
    this.owl?.dispose();
    this.sandcastle?.dispose();
    this.shells?.dispose();
    this.bottle?.dispose();
    this.towel?.dispose();
    this.iceCart?.dispose();
    this.flags?.dispose();
    this.volley?.dispose();
    this.crab?.dispose();
    if (this.beachStatics) { this.beachStatics.geometry.dispose(); (this.beachStatics.material as THREE.Material).dispose(); this.beachStatics.removeFromParent(); }
    this.carShadow?.dispose();
    this.orchard?.dispose();
    this.rainRipples?.dispose();
    this.footprints?.dispose();
    for (const rt of Object.values(this.mirrorRT)) rt.dispose();
    if (this.mirrorBlit) { this.mirrorBlit.mat.dispose(); (this.mirrorBlit.scene.children[0] as THREE.Mesh).geometry.dispose(); }
    this.treehouse?.dispose();
    this.icePond?.dispose();
    this.hotChoc?.dispose();
    this.snowman?.dispose();
    this.sledHill?.dispose();
    this.feeder?.dispose();
    this.windowBox?.dispose();
    this.flowerStall?.dispose();
    this.glints?.dispose();
    this.splashes.dispose();
    this.vapour.dispose();
    this.plane.dispose();
    this.bubbles.dispose();
    this.grass?.dispose();
    this.carWash?.dispose();
    this.iceStand?.dispose();
    this.chest?.dispose();
    if (this.postOffice) { this.postOffice.geometry.dispose(); (this.postOffice.material as THREE.Material).dispose(); this.postOffice.removeFromParent(); }
    this.supermarket?.dispose();
    this.petShop?.dispose();
    this.paintShop?.dispose();
    this.pizzeria?.dispose();
    this.busShelters?.dispose();
    this.farm?.dispose();
    this.bakery?.dispose();
    this.library?.dispose();
    this.funFair?.dispose();
    this.balloon?.dispose();
    this.sandboard?.dispose();
    this.boat?.dispose();
    this.weather?.dispose();
    this.iceTruck?.dispose();
    sounds.rain(0);
    this.skate?.dispose();
    this.kite?.dispose();
    this.garden?.dispose();
    this.fireworks?.dispose();
    this.beach?.dispose();
    this.coins?.dispose();
    this.raceTrack?.dispose();
    this.jetty?.dispose();
    this.pet?.dispose();
    this.garage?.dispose();
    this.lamps?.dispose();
    this.trafficLights?.dispose();
    if (this.turnLines) { this.turnLines.geometry.dispose(); (this.turnLines.material as THREE.Material).dispose(); this.turnLines.removeFromParent(); }
    this.highwaySigns?.dispose();
    // The sky colors are shared (also used by the menu backdrop): put the day colors back.
    SKY.zenith.set(DAY.zenith); SKY.horizon.set(DAY.horizon); SKY.sunDir.set(DAY.sunDir[0], DAY.sunDir[1], DAY.sunDir[2]).normalize();
    this.avatar?.dispose();
    this.vehicle?.dispose();
    this.city?.dispose();
    this.scene.environment?.dispose();
    this.renderer.dispose();
  }
}


/** A pet brush you hold while brushing (in the hand, pointing forward). */
function brushGeometry() {
  const wood = new THREE.BoxGeometry(0.06, 0.05, 0.3).translate(0, 0, 0.1);
  const head = new THREE.BoxGeometry(0.12, 0.05, 0.1).translate(0, -0.03, 0.27);
  const bristles = new THREE.BoxGeometry(0.11, 0.04, 0.09).translate(0, -0.07, 0.27);
  const paintG = (g: THREE.BufferGeometry, c: string) => {
    const geo = g.toNonIndexed(), col = new THREE.Color(c), n = geo.getAttribute('position').count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) a.set([col.r, col.g, col.b], i * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
    return geo;
  };
  return mergeGeometries([paintG(wood, '#a0703f'), paintG(head, '#a0703f'), paintG(bristles, '#f2e6c9')])!;
}
