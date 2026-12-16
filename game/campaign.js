// NINTHBELL — sound stealth in a bell tower. The toll is your only cover:
// while the great bell speaks, no step you take can be heard. In the silence
// between tolls, gravel betrays you, boards creak, and Brother Anselm feels
// your feet through the floor. Cut the rope and the silver clapper is yours
// (+$120) — but the tower never tolls again, and every listener hunts.
// Shared by game/index.html (classic script) and tools/verify.mjs (vm eval).
(function (root) {
  'use strict';

  var TOOLS = [
    { id: 'pebbles', name: 'Pebble pouch', price: 35, blurb: 'Throw a false footstep (G)' },
    { id: 'felt', name: 'Felt slippers', price: 40, blurb: 'Every surface one step quieter' },
    { id: 'oil', name: 'Hinge oil', price: 45, blurb: 'Ladders and doors make no sound' },
    { id: 'muffle', name: 'Muffle cloth', price: 60, blurb: 'Next rope-cut is silent' },
    { id: 'sandbag', name: 'Sandbag counterweight', price: 70, blurb: 'Cut rope still tolls twice' },
    { id: 'fork', name: 'Tuning fork', price: 85, blurb: 'False toll anywhere (Q), tuner hunts it' }
  ];

  var KINDS = {
    listener: { name: 'Listener', hear: 150, sight: 90, speed: 34, memory: 6, note: 'Hunts the last sound it heard' },
    watcher: { name: 'Watcher', hear: 70, sight: 190, speed: 30, memory: 5, note: 'Long amber gaze, deaf to stone' },
    keeper: { name: 'Keeper', hear: 110, sight: 110, speed: 42, memory: 8, note: 'Re-tensions ropes, investigates the bell' },
    ringer: { name: 'Ringer', hear: 90, sight: 100, speed: 26, memory: 5, note: 'Stands at the rope; startles at a false toll' },
    sweeper: { name: 'Sweeper', hear: 100, sight: 80, speed: 38, memory: 4, note: 'Sweeps gravel into your path' },
    tuner: { name: 'Tuner', hear: 190, sight: 70, speed: 46, memory: 9, note: 'Hears a false toll and knows it is false' },
    anselm: { name: 'Brother Anselm', hear: 120, sight: 130, speed: 40, memory: 12, note: 'Feels running feet through any floor he stands on' }
  };

  // Surfaces: how far a walking step carries, in pixels. Sneaking halves it,
  // running multiplies by 1.8, felt slippers drop one class.
  var SURFACES = {
    stone: { name: 'stone', radius: 34, color: '#b8ab90' },
    boards: { name: 'boards', radius: 92, color: '#a97c50' },
    gravel: { name: 'gravel', radius: 158, color: '#8d8577' }
  };
  var SURFACE_ORDER = ['stone', 'boards', 'gravel'];

  var TOWER_NAMES = [
    'St. Swithun', 'The Ninth Bell', 'Vesper Tower', 'St. Cuthbert', 'The Rookery',
    'Matins Tower', 'Anselm\u2019s Stair', 'The Drowned Bell', 'St. Frideswide',
    'The Counterweight', 'Compline Tower', 'St. Aldhelm', 'The Silent Tier',
    'The Last Toll'
  ];

  // Deterministic campaign: 14 towers, 4 floors each. Guard rosters grow and
  // mix kinds; Anselm himself keeps towers 7, 10 and 14 (index 6, 9, 13).
  function buildCampaign() {
    var towers = [];
    var rosterPlans = [
      ['listener', 'watcher', 'ringer'],
      ['listener', 'listener', 'watcher', 'keeper'],
      ['watcher', 'listener', 'sweeper', 'ringer'],
      ['listener', 'tuner', 'watcher', 'keeper'],
      ['sweeper', 'listener', 'watcher', 'listener', 'ringer'],
      ['tuner', 'listener', 'keeper', 'watcher', 'sweeper'],
      ['anselm', 'listener', 'watcher', 'keeper', 'ringer'],
      ['listener', 'tuner', 'sweeper', 'watcher', 'keeper'],
      ['watcher', 'listener', 'tuner', 'listener', 'sweeper', 'ringer'],
      ['anselm', 'tuner', 'listener', 'keeper', 'watcher', 'sweeper'],
      ['listener', 'watcher', 'tuner', 'keeper', 'listener', 'ringer'],
      ['tuner', 'sweeper', 'listener', 'watcher', 'keeper', 'listener'],
      ['keeper', 'tuner', 'watcher', 'listener', 'sweeper', 'ringer'],
      ['anselm', 'tuner', 'keeper', 'listener', 'watcher', 'sweeper', 'ringer']
    ];
    for (var i = 0; i < 14; i++) {
      var floors = [];
      for (var f = 0; f < 4; f++) {
        // Surface strips per floor, deterministic rotation; gravel grows later.
        var strips = [];
        var seed = (i * 7 + f * 3) % 5;
        var pattern = [
          ['stone', 'boards', 'stone', 'gravel'],
          ['boards', 'stone', 'gravel', 'stone'],
          ['stone', 'gravel', 'boards', 'stone'],
          ['gravel', 'stone', 'boards', 'boards'],
          ['boards', 'gravel', 'stone', 'boards']
        ][seed];
        for (var s = 0; s < 4; s++) strips.push(pattern[s]);
        floors.push({ strips: strips, ladderX: f % 2 === 0 ? 0.82 : 0.16 });
      }
      var guards = rosterPlans[i].map(function (kind, g) {
        return {
          kind: kind,
          floor: (g * 2 + i) % 4,
          x: 0.18 + ((g * 37 + i * 13) % 64) / 100,
          dir: g % 2 === 0 ? 1 : -1
        };
      });
      towers.push({
        name: TOWER_NAMES[i],
        floors: floors,
        guards: guards,
        reliquary: 240 + i * 35,           // carried out or dropped when caught
        clapper: 120,                      // the rope-cut prize, every tower
        silver: 180 + i * 60,              // loose silver on the floors
        tollCycle: Math.max(9, 14 - Math.floor(i / 2)),  // seconds between tolls
        parTolls: 5 + Math.floor(i / 2)
      });
    }
    return towers;
  }

  var CAMPAIGN = buildCampaign();

  function totals() {
    var guards = 0, silver = 0, kinds = {};
    CAMPAIGN.forEach(function (t) {
      guards += t.guards.length;
      silver += t.reliquary + t.clapper + t.silver;
      t.guards.forEach(function (g) { kinds[g.kind] = true; });
    });
    return {
      towers: CAMPAIGN.length,
      guards: guards,
      kinds: Object.keys(kinds).length,
      tools: TOOLS.length,
      stars: CAMPAIGN.length * 3,
      silver: silver
    };
  }

  // --- Core rules (the verifier exercises exactly these) ---

  function noiseRadius(surface, mode, felt) {
    var idx = SURFACE_ORDER.indexOf(surface);
    if (felt && idx > 0) idx -= 1;
    var r = SURFACES[SURFACE_ORDER[idx]].radius;
    if (mode === 'sneak') r *= 0.45;
    else if (mode === 'run') r *= 1.8;
    else if (mode === 'still') r = 0;
    return Math.round(r);
  }

  // The bell cycle: silence, then a masked toll window. A cut rope ends it.
  function tollPhase(t, cycle, ropeCut, sandbagTollsLeft) {
    if (ropeCut && !(sandbagTollsLeft > 0)) {
      return { masked: false, label: 'ROPE CUT — NO TOLL WILL COME', frac: 0, untilToll: Infinity };
    }
    var pos = ((t % cycle) + cycle) % cycle;
    var tollLen = 3.5;
    if (pos < tollLen) return { masked: true, label: 'THE BELL SPEAKS — MOVE', frac: pos / tollLen, untilToll: 0 };
    return { masked: false, label: 'SILENCE — THEY LISTEN', frac: (pos - tollLen) / (cycle - tollLen), untilToll: cycle - pos };
  }

  // Can this guard hear a step? Masked steps are never heard. Anselm also
  // feels running on boards/gravel anywhere on his own floor.
  function hearsStep(guardKind, distPx, radiusPx, masked, sameFloor, surface, mode) {
    if (masked || radiusPx <= 0) return false;
    if (guardKind === 'anselm' && sameFloor && mode === 'run' && surface !== 'stone') return true;
    var ear = KINDS[guardKind].hear;
    return distPx <= Math.min(radiusPx, ear) + (radiusPx > ear ? (radiusPx - ear) * 0.35 : 0);
  }

  function falseToll(state) {
    // Ringing early masks you now, but the keeper comes to the rope and
    // heat rises; a tuner knows the note is wrong and hunts the ringer.
    return {
      maskedNow: true,
      keeperInvestigates: true,
      tunerHunts: state.hasTuner === true,
      heatDelta: 8
    };
  }

  function cutRope(state) {
    // +$120 clapper, but no toll will ever mask you again in this tower
    // (a sandbag buys two last tolls; a muffle cloth silences the cut).
    return {
      gain: 120,
      tollsLeft: state.sandbag ? 2 : 0,
      guardsHunt: true,
      noiseBurst: state.muffle ? 0 : 260,
      heatDelta: state.muffle ? 4 : 14
    };
  }

  function exitOutcome(state) {
    // Holding E at the door while seen or hunted is being caught on the
    // threshold: the reliquary drops. Blind pressing is negative-EV.
    if (state.seen || state.maxSuspicion >= 0.85) {
      return { caught: true, banked: 0, dropped: state.carried };
    }
    return { caught: false, banked: state.carried, dropped: 0 };
  }

  function buyTool(purse, toolId, owned) {
    var tool = null;
    TOOLS.forEach(function (t) { if (t.id === toolId) tool = t; });
    if (!tool) return { ok: false, purse: purse, reason: 'no such tool' };
    if (owned && owned[toolId]) return { ok: false, purse: purse, reason: 'already owned' };
    if (purse < tool.price) return { ok: false, purse: purse, reason: 'purse too light' };
    return { ok: true, purse: purse - tool.price, reason: 'bought ' + tool.name };
  }

  root.NINTHBELL = {
    TOOLS: TOOLS, KINDS: KINDS, SURFACES: SURFACES, CAMPAIGN: CAMPAIGN,
    totals: totals, noiseRadius: noiseRadius, tollPhase: tollPhase,
    hearsStep: hearsStep, falseToll: falseToll, cutRope: cutRope,
    exitOutcome: exitOutcome, buyTool: buyTool
  };
})(typeof window !== 'undefined' ? window : globalThis);
