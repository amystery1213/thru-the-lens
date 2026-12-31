/* ==========================================================================
   THRU THE LENS — site data (locations, loop, kit, trends, feed seed)
   ========================================================================== */
(function () {
  'use strict';
  const TTL = (window.TTL = window.TTL || {});

  TTL.locations = [
    {
      id: 'waterpark', num: '01', name: 'Abandoned Water Park', scene: 'waterpark',
      tier: 'Tier 1, tutorial', status: 'Unlocked', stamp: 'clear',
      line: 'Closed after one bad summer. The groundskeeper still does his rounds at dusk.',
      body: 'Cracked concrete, drained pools, lane paint gone chalky, and a tube slide lying flat. The pump room still hums like someone is down there. Good place to learn your camera.',
      unlock: 'Free entry', tools: 'None needed',
      hazard: 'Groundskeeper doing rounds, slippery tile, one weak deck panel',
      shots: ['Slide tower, wide, from the shallow end', 'Tele down the pump-room stairs', 'Roots coming through the lazy-river ceiling', 'Snack-bar menu board, one light still going'],
      note: 'Go early or just before dusk: the groundskeeper walks the loop at dusk. Tile near the pump room stays slick, and the deck panel by the shallow end flexes, so test it before you put weight on it.',
      tag: '#AbandonedWaterPark', hot: true
    },
    {
      id: 'mall', num: '02', name: 'Dead Mall', scene: 'mall',
      tier: 'Tier 1–2', status: '500 followers', stamp: 'lock',
      line: 'Two floors, one skylight, and a carousel that still turns.',
      body: 'Dead escalators, sun-bleached storefronts, and service halls behind the food court that aren’t on the mall directory. A caretaker sweeps the atrium on a loop.',
      unlock: '500 followers or 250 cash after your first short', tools: 'Light recommended',
      hazard: 'Torch patrol in the atrium, ceiling panels drop when bumped, shutters need two hands',
      shots: ['Skylight shaft cutting through the dust', 'Escalator up to the dark floor', 'Carousel horse, close, peeling paint', 'Staff rosters still pinned in the back hall'],
      note: 'The caretaker sweeps the atrium on a loop, so time your crossings. The back hall behind the food court still has the rosters pinned up; shoot them before you move on. The skylight shaft is strongest around midday.',
      tag: '#DeadMall', hot: false
    },
    {
      id: 'hospital', num: '03', name: 'Derelict Hospital', scene: 'hospital',
      tier: 'Tier 2', status: '2K followers', stamp: 'lock',
      line: 'Shut overnight, in a hurry. The records room is still full.',
      body: 'Wards left mid-strip: bed frames, taped-off doors, charts still in the wall folders. Mold is coming through the east wing. The old generator still turns over.',
      unlock: 'Sponsor note from the mall and 2K followers', tools: 'Respirator, light',
      hazard: 'Caretaker checks the generator on a schedule, mold in the east wing, noisy breakers',
      shots: ['Long hall with half the lights dead', 'Torch sweep across the operating room', 'Records room, one reading lamp left on', 'Light coming through the roof of the stairwell'],
      note: 'Wear the respirator in the east wing. The generator kicks in on a schedule and drowns out footsteps, so plan your hallway shots around it. The records room has one reading lamp that still works.',
      tag: '#ScaryMoments', hot: true
    },
    {
      id: 'subway', num: '04', name: 'Flooded Subway', scene: 'subway',
      tier: 'Tier 2–3', status: 'Intel and waders', stamp: 'lock',
      line: 'Black water on the platform. The tunnel runs longer than the plans say.',
      body: 'A closed station with tunnel stubs at both ends. Dead signage, a service corridor that smells like rust and diesel, and a work lamp glowing further down than anyone should be.',
      unlock: 'Hospital intel and waders owned', tools: 'Waders, light',
      hazard: 'Track-side caretaker working a route, deep water slows you down and makes noise, dripping covers footsteps',
      shots: ['Platform in the water, dead emergency lights reflected', 'Tunnel mouth, tele on the far work lamp', 'Turnstiles from above, ticket hall', 'Your mate wading across with the light'],
      note: 'Waders only, and stay on the platform edge where you can still read the floor. The service corridor is the quiet way in. Use the work lamp further down the tunnel as your depth marker.',
      tag: '#Flooded', hot: false
    },
    {
      id: 'motel', num: '05', name: 'Motel Resort', scene: 'motel',
      tier: 'Tier 3', status: '10K followers', stamp: 'lock',
      line: 'Long sightlines, half-dead neon, and one room that’s still occupied.',
      body: 'A roadside motel and resort way out past town. L-shaped guest wing, drained pool, a bar with a rusted jukebox, rooms left the way people dropped them. Better after dark.',
      unlock: 'Subway intel and 10K followers', tools: 'Torch or flood, night site',
      hazard: 'Night manager swinging a torch, wide open lot, loose railing, a sign box that sparks',
      shots: ['Neon sign, half lit, over the empty lot', 'Balcony walkway at night, doors going back into the dark', 'Room interior: unmade bed, TV glow', 'Pool at night, one underwater light still on'],
      note: 'Best after dark, from the far end of the lot. The night manager swings a torch around the office, so keep to the back of the wing. The balcony rail on the north side is loose; don’t lean on it for a shot.',
      tag: '#LostPlaces', hot: true
    },
    {
      id: 'quarry', num: '06', name: 'Quarry Mine', scene: 'quarry',
      tier: 'Tier 3–4, deep site', status: '25K followers', stamp: 'lock',
      line: 'The plans say the shaft ends at 40 metres.',
      body: 'An old quarry with a mine adit cut into the rock face, a rusted crusher house, and a shaft that goes deeper than anyone wrote down. Don’t try it without rope and a proper light.',
      unlock: 'Motel intel and 25K followers', tools: 'Rope, strong light',
      hazard: 'Watchman around the crusher house, rope work, loose rock, deep drops, no light at all',
      shots: ['Quarry wall from the lip, fog in the pit', 'Conveyor belts in the torch beam', 'Mine-cart rails running into the tunnel mouth', 'Going down the shaft on rope'],
      note: 'Rope and a strong light, or don’t go down. The watchman passes the crusher house on the hour. Check your anchors before you weight them and watch for loose rock at the adit mouth.',
      tag: '#HiddenRooms', hot: true
    }
  ];

  TTL.loop = [
    { n: '01', name: 'Plan at the hub', text: 'Pick a site and what you’re going in for.' },
    { n: '02', name: 'Gear up', text: 'One pick per slot. Nothing comes free.' },
    { n: '03', name: 'Travel in', text: 'Find the way in without being seen.' },
    { n: '04', name: 'Explore & film', text: 'Move slow, roll tape. Grades come when you stop.' },
    { n: '05', name: 'Handle heat', text: 'Caretakers are on their rounds. Stay out of the light.' },
    { n: '06', name: 'Extract', text: 'Get out with what you’ve shot. Don’t push it.' },
    { n: '07', name: 'Edit & post', text: 'Cut the good parts into a short, or sell the raw clips.' },
    { n: '08', name: 'Get paid & grow', text: 'Views pay out. Trends pull in sponsors.' },
    { n: '09', name: 'Go deeper', text: 'Better gear opens worse places.' }
  ];

  TTL.gearSlots = [
    {
      id: 'body', label: 'Body', items: [
        { id: 'camcorder', name: 'Camcorder Mk I', tag: 'Starter', desc: 'Capped framing and storage. It’s what you’ve got starting out.', mods: { framing: 10, storage: 12 } },
        { id: 'dslr', name: 'DSLR', tag: 'Reliable', desc: 'Sharper frames and two card slots.', mods: { framing: 22, storage: 22 } },
        { id: 'cine', name: 'Cine Rig', tag: 'Top shelf', desc: 'The best frames and storage you can buy. The fan is loud enough to follow you.', mods: { framing: 34, storage: 30, stealth: -6 } }
      ]
    },
    {
      id: 'lens', label: 'Lens', items: [
        { id: 'wide', name: 'Wide', tag: 'Interiors', desc: 'Fits more of the room in. The subject gets smaller.', mods: { framing: 14, stealth: 6 } },
        { id: 'standard', name: 'Standard', tag: 'Balanced', desc: 'Does a bit of everything.', mods: { framing: 12, stability: 8 } },
        { id: 'tele', name: 'Tele', tag: 'Detail and distance', desc: 'Reaches across the room. Every twitch shows.', mods: { framing: 20, stability: -8 } }
      ]
    },
    {
      id: 'support', label: 'Support', items: [
        { id: 'gimbal', name: 'Gimbal', tag: 'Moving shots', desc: 'Keeps the frame steady while you walk.', mods: { stability: 28 } },
        { id: 'tripod', name: 'Tripod', tag: 'Static wides', desc: 'Plant it and the shake stops.', mods: { stability: 34, stealth: 4 } },
        { id: 'selfie', name: 'Selfie Grip', tag: 'Solo talent', desc: 'Puts you in the shot, so you count as talent too.', mods: { stability: 10, framing: 10, moment: 8 } },
        { id: 'chest', name: 'Chest Mount', tag: 'Hands free', desc: 'Both hands stay free. It wobbles when you breathe.', mods: { stability: 14, framing: 4, stealth: 4 } },
        { id: 'headcam', name: 'Headcam', tag: 'Crew POV', desc: 'Clips to a head strap. Whoever’s wearing it films their own POV while the camera op works the main frame.', mods: { framing: 6, moment: 12, stealth: 2 } }
      ]
    },
    {
      id: 'light', label: 'Light', items: [
        { id: 'torch', name: 'Torch', tag: 'Starter', desc: 'One narrow beam and one battery. Hardly any glow.', mods: { light: 16, stealth: -4 }, lit: true },
        { id: 'flood', name: 'Flood Panel', tag: 'Sees far', desc: 'Lights up the whole room. And you, from the parking lot.', mods: { light: 34, stealth: -22 }, lit: true },
        { id: 'spot', name: 'Spot', tag: 'Reach', desc: 'Throws a long way down halls and tunnels.', mods: { light: 26, stealth: -12 }, lit: true }
      ]
    },
    {
      id: 'tool', label: 'Tool', items: [
        { id: 'crowbar', name: 'Crowbar', tag: 'Stuck doors', desc: 'Levers jammed service doors and shutter boxes open. One good pull and the back rooms are yours.', mods: { moment: 8, stability: 6, stealth: 4 } },
        { id: 'cutters', name: 'Bolt Cutters', tag: 'Locks and chains', desc: 'Snips padlocks and chain hasps on gate boxes. Saves the detour when the side door is chained.', mods: { stealth: 12, stability: 6, framing: 4 } },
        { id: 'tape', name: 'Duct Tape', tag: 'Quick fixes', desc: 'Patches a rattling mount, a loose cable, or a split strap. Fine for one trip.', mods: { stability: 8, moment: 6, framing: 4 } },
        { id: 'rope', name: 'Rope', tag: 'Roofs and shafts', desc: 'Gets you onto roofs and down the quarry shaft.', mods: { framing: 8, stability: 4 } },
        { id: 'waders', name: 'Waders', tag: 'Flooded floors', desc: 'Cross the flooded platform without splashing.', mods: { stealth: 14, stability: 4 } },
        { id: 'respirator', name: 'Respirator', tag: 'Mold zones', desc: 'Lets you work in the mold rooms without your meter ticking.', mods: { stability: 10, stealth: 6 } },
        { id: 'gloves', name: 'Climbing Gloves', tag: 'Grip', desc: 'For ladders, ledges, and catching yourself.', mods: { stability: 10, framing: 4 } }
      ]
    },
    {
      id: 'van', label: 'Van', items: [
        { id: 'stock', name: 'Stock Van', tag: 'It starts. Usually.', desc: 'Bench seats and a radio that only picks up static.', mods: {} },
        { id: 'lockbox', name: 'Footage Lockbox', tag: 'Failsafe', desc: 'Keeps the reel safe if the run goes bad.', mods: { storage: 18 } },
        { id: 'tuned', name: 'Tuned Van', tag: 'Faster in, faster out', desc: 'Cuts the drive in and out, so you spend less time exposed.', mods: { stealth: 12, framing: 4 } }
      ]
    }
  ];
  TTL.gearBase = { framing: 30, stability: 30, light: 22, stealth: 52, storage: 26, moment: 20 };
  TTL.gearDefault = { body: 'camcorder', lens: 'standard', support: 'tripod', light: 'torch', tool: 'crowbar', van: 'stock' };
  TTL.gearStats = [
    { id: 'framing', label: 'Framing' },
    { id: 'stability', label: 'Stability' },
    { id: 'light', label: 'Light' },
    { id: 'stealth', label: 'Stealth' },
    { id: 'storage', label: 'Storage' },
    { id: 'moment', label: 'Moment' }
  ];

  TTL.tags = [
    { tag: '#AbandonedWaterPark', hot: true },
    { tag: '#ScaryMoments', hot: true },
    { tag: '#HiddenRooms', hot: true },
    { tag: '#LostPlaces', hot: true },
    { tag: '#DeadMall', hot: false },
    { tag: '#GearCheck', hot: false },
    { tag: '#Unfiltered', hot: false },
    { tag: '#Flooded', hot: false }
  ];

  TTL.posts = [
    { handle: '@dead_air.di', scene: 'subway', title: '3am on the flooded platform. listen at 0:09.', tags: ['#Flooded', '#LostPlaces'], views: 128400, grade: 'A', dur: '0:12', comment: 'rewatch 0:09. the water goes the wrong way', hot: false },
    { handle: '@lens.crew', scene: 'hospital', title: 'east wing, 3am. we didn’t stay for the rest.', tags: ['#ScaryMoments', '#HiddenRooms'], views: 1240000, grade: 'S', dur: '0:08', comment: 'a call light comes on at 0:06. from inside one of the rooms', hot: true },
    { handle: '@rusted.hours', scene: 'mall', title: 'carousel still turns. one bulb left.', tags: ['#DeadMall', '#Unfiltered'], views: 46800, grade: 'B', dur: '0:10', comment: 'count the horses in the first shot and then the last', hot: false },
    { handle: '@static.kid', scene: 'motel', title: 'room 13. tv’s on. nobody’s booked 13 since 2019.', tags: ['#LostPlaces', '#ScaryMoments'], views: 318200, grade: 'A', dur: '0:07', comment: 'no cable out there + tv playing static = i’m out', hot: true },
    { handle: '@pale.lamp', scene: 'quarry', title: 'the shaft doesn’t stop where the survey says it does', tags: ['#HiddenRooms', '#Unfiltered'], views: 74200, grade: 'A', dur: '0:14', comment: 'count the rungs going down, then again coming up. numbers don’t match', hot: false },
    { handle: '@soft.rewind', scene: 'waterpark', title: 'empty pool, 6am. nobody on the deck.', tags: ['#AbandonedWaterPark', '#LostPlaces'], views: 21500, grade: 'B', dur: '0:09', comment: 'watch the slide lights at 0:08. they blink once', hot: false }
  ];

  TTL.roles = [
    { id: 'cam', name: 'Camera op', line: 'Carries the camera, frames the shot, and decides when to roll.' },
    { id: 'spot', name: 'Spotter', line: 'Goes ahead, times the patrols, and calls it when it’s time to leave.' },
    { id: 'lamp', name: 'Lamp', line: 'Hauls the flood light and the spare batteries. Nothing gets shot dark.' },
    { id: 'talent', name: 'Talent', line: 'Stands in frame, opens the door nobody wants to open, pulls the best Moment scores.' }
  ];

  TTL.grades = {
    S: { line: 'Straight to the top of the feed.', min: 90 },
    A: { line: 'A strong short. The feed will take it.', min: 75 },
    B: { line: 'Fine as raw footage.', min: 55 },
    C: { line: 'Dead take. Cut it.', min: 0 }
  };

  TTL.axes = [
    { id: 'framing', label: 'Framing', weight: 0.20 },
    { id: 'stability', label: 'Stability', weight: 0.15 },
    { id: 'light', label: 'Light', weight: 0.15 },
    { id: 'novelty', label: 'Novelty', weight: 0.20 },
    { id: 'moment', label: 'Moment', weight: 0.20 },
    { id: 'length', label: 'Length', weight: 0.10 }
  ];
})();
