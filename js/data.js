/* ==========================================================================
   THRU THE LENS — site data (all copy pulled from the design vault)
   ========================================================================== */
(function () {
  'use strict';
  const TTL = (window.TTL = window.TTL || {});

  TTL.locations = [
    {
      id: 'waterpark', num: '01', name: 'Abandoned Water Park', scene: 'waterpark',
      tier: 'Tier 1, tutorial', status: 'Unlocked', stamp: 'clear',
      line: 'Shut after one bad season. The groundskeeper still walks the deck at dusk.',
      body: 'Cracked concrete, drained pools with faded lane paint, a deflated tube slide, and a pump room humming with nothing. Your first tape.',
      unlock: 'Free entry', tools: 'None needed',
      hazard: 'Groundskeeper on patrol, slippery tile, one weak deck panel',
      shots: ['Slide-tower wide over the dry pool', 'Tele down the pump-room stairwell', 'Lazy-river tunnel with roots through the ceiling', 'Snack-bar menu board, one light still flickering'],
      anomaly: 'A single splash and ripple in the bone-dry pool. The slide lights flick once.',
      tag: '#AbandonedWaterPark', hot: true
    },
    {
      id: 'mall', num: '02', name: 'Dead Mall', scene: 'mall',
      tier: 'Tier 1–2', status: '500 followers', stamp: 'lock',
      line: 'Two floors, one skylight, and a carousel nobody came back for.',
      body: 'Dead escalators, sun-bleached storefronts, sealed corridors behind the food court. A security caretaker sweeps the atrium with a torch.',
      unlock: '500 followers or 250 cash after your first short', tools: 'Light recommended',
      hazard: 'Torch patrol in the atrium, ceiling panels drop when bumped, shutter needs two hands',
      shots: ['Skylight shaft through drifting dust', 'Escalators leading into the dark upper floor', 'Carousel close-up: peeling horses, one bulb still on', 'Back-room corridors with staff rosters pinned up'],
      anomaly: 'The PA crackles with half a store announcement. The mannequins change pose when you look back.',
      tag: '#DeadMall', hot: false
    },
    {
      id: 'hospital', num: '03', name: 'Derelict Hospital', scene: 'hospital',
      tier: 'Tier 2', status: '2K followers', stamp: 'lock',
      line: 'Closed overnight. Some folders never got filed.',
      body: 'Dim corridors, bed frames, taped-off wards, a records room full of folders. Mold crawls out of the east wing and the old generator still has some fight in it.',
      unlock: 'Sponsor note from the mall and 2K followers', tools: 'Respirator, light',
      hazard: 'Groundskeeper checks the generator, mold zones, breakers make noise',
      shots: ['Long corridor, half the lights dead', 'Flashlight sweep through the surgical room', 'Records room: shelves, one reading lamp', 'Stairwell light shaft through a broken roof panel'],
      anomaly: 'A call-button light blinks down an empty corridor. A wheelchair rolls a foot on its own.',
      tag: '#ScaryMoments', hot: true
    },
    {
      id: 'subway', num: '04', name: 'Flooded Subway', scene: 'subway',
      tier: 'Tier 2–3', status: 'Intel and waders', stamp: 'lock',
      line: 'Black water on the platform. Dripping tile. A train that isn’t there.',
      body: 'A closed underground station with tunnel stubs on either side. Dead signage, a maintenance corridor that smells of rust and oil, and a work-lamp glowing way further down than the map says.',
      unlock: 'Hospital intel and waders owned', tools: 'Waders, light',
      hazard: 'Track-side caretaker on a timer, deep water slows and splashes, dripping hides footsteps',
      shots: ['Platform reflection: water + dead emergency lights', 'Tunnel mouth with one far work-lamp (tele)', 'Turnstile row and ticket hall from above', 'A teammate wading through the platform with a light'],
      anomaly: 'A distant train rumble and headlights far down the tunnel, where no track remains.',
      tag: '#Flooded', hot: false
    },
    {
      id: 'motel', num: '05', name: 'Motel Resort', scene: 'motel',
      tier: 'Tier 3', status: '10K followers', stamp: 'lock',
      line: 'Long sightlines, half-lit neon, and one guest who never checked out.',
      body: 'A roadside motel and small resort out past town. L-shaped guest wing, drained pool, a bar with a rusted jukebox, rooms left mid-stay. Plays best from dusk into night.',
      unlock: 'Subway intel and 10K followers', tools: 'Torch or panel light, night site',
      hazard: 'Night manager with a swinging torch, wide open lot, loose rail and a sparking sign box',
      shots: ['Neon sign half-lit over the empty lot', 'Long balcony walkway: doors receding into dark', 'Room interior: unmade bed, dead blue TV glow', 'Pool at night with one underwater light still on'],
      anomaly: 'Room 13’s TV turns on by itself. A shower runs behind a locked door.',
      tag: '#LostPlaces', hot: true
    },
    {
      id: 'quarry', num: '06', name: 'Quarry Mine', scene: 'quarry',
      tier: 'Tier 3–4, deep site', status: '25K followers', stamp: 'lock',
      line: 'The map says the shaft ends here. The map is wrong.',
      body: 'An old quarry with a mine entrance cut into the rock wall, a rusted crusher house, and a shaft that drops further than anyone wrote down. Save it for when the gear is ready.',
      unlock: 'Motel intel and 25K followers', tools: 'Rope, strong light',
      hazard: 'Site watchman around the crusher house, rope access, loose rock and deep drops, total dark',
      shots: ['Quarry wall wide from the lip, fog in the pit', 'Conveyor belts catching a torch beam', 'Mine-cart rails leading into the tunnel mouth', 'Shaft descent on rope'],
      anomaly: 'A mine-cart rolls on its own along the rails. A voice mutters up from the shaft.',
      tag: '#HiddenRooms', hot: true
    }
  ];

  TTL.loop = [
    { n: '01', name: 'Plan at the hub', text: 'Pick a site and a goal.' },
    { n: '02', name: 'Gear up', text: 'Every slot is a trade-off.' },
    { n: '03', name: 'Travel in', text: 'Slip in through the break-in.' },
    { n: '04', name: 'Explore & film', text: 'Shoot quiet. Grade on release.' },
    { n: '05', name: 'Handle heat', text: 'Stay unseen. Keep your footing.' },
    { n: '06', name: 'Extract', text: 'Leave with footage. Don’t overstay.' },
    { n: '07', name: 'Edit & post', text: 'Cut clips. Post. Or sell raw.' },
    { n: '08', name: 'Get paid & grow', text: 'Views pay. Trends bring sponsors.' },
    { n: '09', name: 'Go deeper', text: 'Better kit. Deeper sites.' }
  ];

  TTL.gearSlots = [
    {
      id: 'body', label: 'Body', items: [
        { id: 'camcorder', name: 'Camcorder Mk I', tag: 'Starter', desc: 'Capped framing and storage. It got you here.', mods: { framing: 10, storage: 12 } },
        { id: 'dslr', name: 'DSLR', tag: 'Reliable', desc: 'Cleaner frames and two card slots.', mods: { framing: 22, storage: 22 } },
        { id: 'cine', name: 'Cine Rig', tag: 'Top shelf', desc: 'Highest ceiling, best raw-footage value. Everyone hears the fan.', mods: { framing: 34, storage: 30, stealth: -6 } }
      ]
    },
    {
      id: 'lens', label: 'Lens', items: [
        { id: 'wide', name: 'Wide', tag: 'Interiors', desc: 'More room in frame. Smaller subject.', mods: { framing: 14, stealth: 6 } },
        { id: 'standard', name: 'Standard', tag: 'Balanced', desc: 'Does everything well enough.', mods: { framing: 12, stability: 8 } },
        { id: 'tele', name: 'Tele', tag: 'Detail and distance', desc: 'Tighter framing bonus. Shake hurts more.', mods: { framing: 20, stability: -8 } }
      ]
    },
    {
      id: 'support', label: 'Support', items: [
        { id: 'gimbal', name: 'Gimbal', tag: 'Moving shots', desc: 'Forgives shake while you walk.', mods: { stability: 28 } },
        { id: 'tripod', name: 'Tripod', tag: 'Static wides', desc: 'Plant it and breathe. Solo’s best friend.', mods: { stability: 34, stealth: 4 } },
        { id: 'selfie', name: 'Selfie Grip', tag: 'Solo talent', desc: 'Puts you in frame. Counts as talent present.', mods: { stability: 10, framing: 10, moment: 8 } },
        { id: 'chest', name: 'Chest Mount', tag: 'Hands free', desc: 'Both hands are yours. Wobbly.', mods: { stability: 14, framing: 4, stealth: 4 } }
      ]
    },
    {
      id: 'light', label: 'Light', items: [
        { id: 'torch', name: 'Torch', tag: 'Starter', desc: 'One cone, one battery. Quiet.', mods: { light: 16, stealth: -4 } },
        { id: 'flood', name: 'Flood Panel', tag: 'Sees far', desc: 'Lights the whole room. Gives you away from across the lot.', mods: { light: 34, stealth: -22 } },
        { id: 'spot', name: 'Spot', tag: 'Reach', desc: 'A long throw for halls and tunnels.', mods: { light: 26, stealth: -12 } }
      ]
    },
    {
      id: 'tool', label: 'Tool', items: [
        { id: 'none', name: 'Travel Light', tag: 'No tool', desc: 'Backpack slot saved for the next upgrade.', mods: { stealth: 4 } },
        { id: 'rope', name: 'Rope', tag: 'Roofs and shafts', desc: 'Angles nobody else gets. Quarry access.', mods: { framing: 8, stability: 4 } },
        { id: 'waders', name: 'Waders', tag: 'Flooded floors', desc: 'Cross the water quiet and slow.', mods: { stealth: 14, stability: 4 } },
        { id: 'respirator', name: 'Respirator', tag: 'Mold zones', desc: 'Through the bad rooms without the meter ticking.', mods: { stability: 10, stealth: 6 } },
        { id: 'gloves', name: 'Climbing Gloves', tag: 'Grip', desc: 'Ladders, ledges, and more than one close call.', mods: { stability: 10, framing: 4 } }
      ]
    },
    {
      id: 'van', label: 'Van', items: [
        { id: 'stock', name: 'Stock Van', tag: 'It starts. Usually.', desc: 'Bench seats and a radio that only gets static.', mods: {} },
        { id: 'lockbox', name: 'Footage Lockbox', tag: 'Failsafe', desc: 'Protects the reel on a failed run.', mods: { storage: 18 } },
        { id: 'tuned', name: 'Tuned Van', tag: 'Faster in, faster out', desc: 'Cuts travel time. Gets the crew out cleaner.', mods: { stealth: 12, framing: 4 } }
      ]
    }
  ];
  TTL.gearBase = { framing: 30, stability: 30, light: 22, stealth: 52, storage: 26, moment: 20 };
  TTL.gearDefault = { body: 'camcorder', lens: 'standard', support: 'tripod', light: 'torch', tool: 'none', van: 'stock' };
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
    { handle: '@dead_air.di', scene: 'subway', title: 'we walked the flooded platform at 3am', tags: ['#Flooded', '#LostPlaces'], views: 128400, grade: 'A', dur: '0:12', comment: 'bro the water moved at 0:09', hot: false },
    { handle: '@lens.crew', scene: 'hospital', title: 'something at the end of the corridor. we ran.', tags: ['#ScaryMoments', '#HiddenRooms'], views: 1240000, grade: 'S', dur: '0:08', comment: 'ANOMALY?? unconfirmed. lock the replies', hot: true },
    { handle: '@rusted.hours', scene: 'mall', title: 'the carousel still has one bulb on', tags: ['#DeadMall', '#Unfiltered'], views: 46800, grade: 'B', dur: '0:10', comment: 'the horses look different in pic 2', hot: false },
    { handle: '@static.kid', scene: 'motel', title: 'room 13 had the tv on. nobody booked 13.', tags: ['#LostPlaces', '#ScaryMoments'], views: 318200, grade: 'A', dur: '0:07', comment: 'no signal out there + tv is on = i’m out', hot: true }
  ];

  TTL.roles = [
    { id: 'cam', name: 'Camera op', line: 'Holds the camera. Frames, rolls, and decides what’s worth keeping.' },
    { id: 'spot', name: 'Spotter', line: 'Scouts ahead. Watches the patrols. Knows when to pull the crew out.' },
    { id: 'lamp', name: 'Lamp', line: 'Carries the flood light and the spare batteries. Makes the shot visible.' },
    { id: 'talent', name: 'Talent', line: 'Gets in frame. Walks into the dark room. Slips on the wet floor. Best Moment scores.' }
  ];

  TTL.anomalies = [
    { site: 'Abandoned Water Park', text: 'A single splash and ripple in the bone-dry pool; the slide lights flick once.' },
    { site: 'Dead Mall', text: 'PA system crackles with half a store announcement; mannequins change pose behind you.' },
    { site: 'Derelict Hospital', text: 'A call-button light blinks down an empty corridor; a wheelchair rolls a foot on its own.' },
    { site: 'Flooded Subway', text: 'A distant train rumble and headlights down the tunnel, where no track remains.' },
    { site: 'Motel Resort', text: 'Room 13’s TV turns on by itself; a shower runs behind a locked door.' },
    { site: 'Quarry Mine', text: 'A mine-cart rolls on its own along the rails; a voice mutters up from the shaft.' }
  ];

  TTL.grades = {
    S: { line: 'On-trend banger. Post it now.', min: 90 },
    A: { line: 'Strong short. The feed will eat it up.', min: 75 },
    B: { line: 'Usable filler. Raw-footage money.', min: 55 },
    C: { line: 'Junk. Delete from the reel.', min: 0 }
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
