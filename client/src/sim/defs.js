// Everything tunable lives here. All guns aim for the same ~0.8-1.2 s time-to-kill; the comedy is free.
export const HP = 100, EYE = 1.27, RADIUS = 0.34, HEIGHT = 1.5
export const MOVE = { speed: 7.4, accel: 78, friction: 9.5, airAccel: 26, airCap: 7.6, gravity: 23, jump: 8.6, slideBoost: 11.2, slideFriction: 1.5, coyote: 0.1, buffer: 0.12, water: 0.72 }
export const RESPAWN = 3, REGEN_DELAY = 5, REGEN = 16, MAX_PLAYERS = 8, BOT_FILL = 6
export const HEAD = 1.5

export const WEAPONS = {
  // ---------------------------------------------------------------- primaries
  quack: { slot: 0, name: 'Quackhammer', no: 'QK-47', desc: 'Every 10th round is a live rubber duck.', kind: 'ray', auto: true, dmg: 12.5, rate: .098, mag: 30, reload: 1.9, spread: .017, ads: .005, zoom: 1.45, kick: .011, range: 34, min: .65, snd: 'ar', shake: .25, imp: 1.0 },
  toaster: { slot: 0, name: 'Toast Master 3000', no: 'TM-3K', desc: 'Toast bounces off walls. Bank a slice off the corner.', kind: 'ray', pellets: 9, dmg: 8.6, rate: .82, mag: 5, reload: .42, shells: true, spread: .058, ads: .042, zoom: 1.2, kick: .055, range: 9, min: .22, snd: 'toaster', shake: .8, imp: 1.1, ricochet: true },
  swapper: { slot: 0, name: 'The Switcheroo', no: 'SW-AP', desc: 'Survivors swap places with you. No refunds.', kind: 'ray', dmg: 72, rate: 1.2, mag: 4, reload: 2.2, spread: .045, ads: 0, zoom: 3.4, scope: true, kick: .06, range: 200, min: 1, snd: 'sniper', shake: .8, imp: 4 },
  bass: { slot: 0, name: 'Bass Cannon', no: 'DROP-1', desc: 'Drops the bass. The bass is a fish. The fish explodes.', kind: 'proj', proj: 'bass', dmg: 54, splash: 54, rate: .88, mag: 4, reload: 2.3, spread: .006, ads: .003, zoom: 1.2, kick: .05, snd: 'bass', shake: .9, speed: 30, imp: 10 },
  gumball: { slot: 0, name: 'Gumball Gatling', no: '25¢', desc: 'Bouncy ammo. The recoil slides you backwards.', kind: 'proj', proj: 'gum', auto: true, spin: .32, dmg: 9.1, rate: .066, mag: 80, reload: 2.4, spread: .026, ads: .016, zoom: 1.2, kick: .005, snd: 'gum', shake: .14, speed: 58, push: .42, imp: .8 },
  yoinker: { slot: 0, name: 'The Yoinker', no: 'GR-4B', desc: 'Grab physics. Throw physics. Out of physics? Free gnome.', kind: 'yoink', dmg: 70, rate: .30, mag: 1, reload: 0, spread: 0, ads: 0, zoom: 1, kick: .04, snd: 'yoink_throw', shake: .6, imp: 8, noammo: true },
  // -------------------------------------------------------------- secondaries
  pistol: { slot: 1, name: '9¾ mm', no: 'P-3/4', desc: 'Recoil shoves you. Fire at the floor to fly, badly.', kind: 'ray', dmg: 21, rate: .165, mag: 12, reload: 1.35, spread: .013, ads: .004, zoom: 1.35, kick: .026, range: 24, min: .6, snd: 'pistol', shake: .35, push: 4.4, imp: 1.4 },
  banana: { slot: 1, name: 'Banana Republic', no: 'B-6', desc: 'Missed shots leave a peel. Peels leave a bruise.', kind: 'ray', dmg: 36, rate: .42, mag: 6, reload: 1.9, spread: .012, ads: .002, zoom: 1.35, kick: .05, range: 28, min: .6, snd: 'revolver', shake: .6, imp: 3, peel: true },
  bubble: { slot: 1, name: 'Bubble Trouble', no: 'POP', desc: 'Curious bubbles. Hits make people float away.', kind: 'proj', proj: 'bubble', auto: true, dmg: 13.5, rate: .15, mag: 20, reload: 1.5, spread: .03, ads: .016, zoom: 1.2, kick: .008, snd: 'bubble', shake: .12, speed: 27, imp: 0, float: true },
  bighead: { slot: 1, name: 'Big Head Ray', no: 'EGO', desc: 'Every hit inflates their head. Then aim for the head.', kind: 'ray', beam: true, dmg: 17, rate: .21, auto: true, mag: 14, reload: 1.6, spread: .008, ads: .003, zoom: 1.3, kick: .012, range: 40, min: .8, snd: 'zapray', shake: .2, imp: 1, inflate: .28 },
  potato: { slot: 1, name: 'Hot Potato', no: 'SPUD', desc: 'Sticks to people. They can pass it on by touching you.', kind: 'proj', proj: 'potato', dmg: 0, splash: 88, rate: .8, mag: 3, reload: 1.5, spread: 0, ads: 0, zoom: 1, kick: .02, snd: 'potato', shake: .2, speed: 19, imp: 10 },
  // ------------------------------------------------------------------- melee
  trout: { slot: 2, name: 'Frozen Trout', no: 'SLAP', desc: 'Sends people. RMB: helicopter trout.', kind: 'melee', dmg: 48, rate: .62, reach: 2.5, arc: .55, imp: 17, up: 5, alt: 'spin', altCd: 4, snd: 'slap' },
  mallet: { slot: 2, name: 'Squeaky Mallet', no: 'BONK', desc: 'Flattens people. RMB: bonk the floor and launch.', kind: 'melee', dmg: 52, rate: .7, reach: 2.4, arc: .6, imp: 3, up: 1, alt: 'bonk', altCd: 3, squash: true, snd: 'mallet' },
  plunger: { slot: 2, name: 'Royal Plunger', no: 'ROYAL', desc: 'RMB: fire the plunger and yank yourself to it.', kind: 'melee', dmg: 48, rate: .6, reach: 2.5, arc: .6, imp: 7, up: 2, alt: 'grapple', altCd: 4.5, snd: 'plunge' },
  pan: { slot: 2, name: 'Frying Pan', no: 'CLANG', desc: 'RMB: hold to block, and bounce bullets back.', kind: 'melee', dmg: 50, rate: .64, reach: 2.4, arc: .6, imp: 10, up: 3, alt: 'block', altCd: 0, snd: 'pan' },
  baguette: { slot: 2, name: 'Stale Baguette', no: 'CRUST', desc: 'Longest reach. RMB: eat some, heal, own less bread.', kind: 'melee', dmg: 46, rate: .6, reach: 3.3, arc: .45, imp: 6, up: 2, alt: 'eat', altCd: 1.6, bites: 3, snd: 'crunch2' },
}
export const PRIMARY = Object.keys(WEAPONS).filter(k => WEAPONS[k].slot === 0)
export const SECONDARY = Object.keys(WEAPONS).filter(k => WEAPONS[k].slot === 1)
export const MELEE = Object.keys(WEAPONS).filter(k => WEAPONS[k].slot === 2)

export const MAPS = {
  baths: { name: 'Soggy Bottom Baths', blurb: 'Est. 74 AD. Last cleaned 74 AD.' },
  garden: { name: "Gnome Man's Land", blurb: 'The gnomes were here first. They are taking notes.' },
  diner: { name: 'Greasy Spoon Street', blurb: 'Health inspection pending since 1987.' },
}
export const MODES = {
  ffa: { name: 'Free For All', blurb: 'Everyone is wrong but you.', goal: 20, time: 300, unit: 'splats' },
  tdm: { name: 'Team Battle', blurb: 'Orange vs Blue. It is not about anything.', goal: 35, time: 300, teams: true, unit: 'splats' },
  ctf: { name: 'Capture the Undies', blurb: 'Steal their pants. Bring them home.', goal: 3, time: 420, teams: true, unit: 'pants' },
}
// Same for everybody in the round, so nobody gets an edge. Just a problem.
export const MUTATORS = {
  none: { name: 'Nothing weird', blurb: 'Suspicious.' },
  moon: { name: 'Moon Rules', blurb: 'Gravity is on a coffee break.', gravity: .45 },
  heads: { name: 'Big Heads', blurb: 'Everyone is very proud of themselves.', head: 1.6 },
  soap: { name: 'Soapy Floors', blurb: 'Someone mopped.', friction: .16, accel: .42 },
  espresso: { name: 'Double Espresso', blurb: 'Everything moves a bit too fast.', speed: 1.28 },
  tiny: { name: 'Fun Size', blurb: 'Everybody shrank in the wash.', scale: .72 },
}
export const TEAMS = [{ name: 'Orange', c: '#ff8a1f' }, { name: 'Blue', c: '#3d8bff' }]
export const BOT_NAMES = ['Gary', 'Sir Honks', 'Mildred', 'Tax Fraud', 'Beans', 'Doug (Bug)', 'Crumbs', 'Uncle Kev', 'Soup Enjoyer', 'Lil Mop', 'Pickle', 'Barbara', 'Wet Sock', 'Jeffthew', 'Big Toe', 'Clive', 'Nacho Problem', 'Moist Kevin', 'Grandma', 'Spatula', 'Bort', 'Egg', 'Dr. Bees', 'Loud Greg']
export const KILL_VERBS = {
  quack: ['quacked', 'ducked up'], toaster: ['toasted', 'served breakfast to'], swapper: ['un-swapped', 'relocated'], bass: ['dropped the bass on', 'out-fished'], gumball: ['gave a cavity to', 'gumballed'], yoinker: ['threw furniture at', 'yoinked'],
  pistol: ['popped', 'rounded up'], banana: ['peeled', 'fruit-punched'], bubble: ['burst', 'laundered'], bighead: ['deflated the ego of', 'over-inflated'], potato: ['mashed', 'served hot spud to'],
  trout: ['trout-slapped', 'filleted'], mallet: ['bonked', 'flattened'], plunger: ['unclogged', 'plunged'], pan: ['fried', 'clanged'], baguette: ['breaded', 'carbed'], barrel: ['spiced', 'over-seasoned'], fall: ['fell off', 'left the map without'],
}
export const pick = (a, r = Math.random) => a[(r() * a.length) | 0]
