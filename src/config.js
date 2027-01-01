// Everything you would want to tune lives here: bikes, rivals, roads, prizes, fighting.

export const ROAD_HALF = 6.8;            // metres from the centre line to the edge of the tarmac
export const LANES = [-5.1, -1.7, 1.7, 5.1]; // traffic keeps left: the first two go your way
export const GRAVITY = 19;               // a bit more than real, so jumps come down with a thump

// top: m/s, acc: m/s², grip: sideways m/s at full steer, tough: bike health
export const BIKES = [
  { id: 'myna', name: 'Myna 200', price: 0, top: 51, acc: 13, grip: 11.5, tough: 100, color: '#e2382b', trim: '#fff1cf', note: 'Small, honest, a little loud.' },
  { id: 'drongo', name: 'Drongo 350', price: 4000, top: 57, acc: 15, grip: 12.6, tough: 115, color: '#0d8a86', trim: '#f6a821', note: 'Turns quickly and holds on.' },
  { id: 'hornbill', name: 'Hornbill 600', price: 9500, top: 64, acc: 17.5, grip: 13.4, tough: 140, color: '#f6a821', trim: '#1f1a3d', note: 'Heavy, fast and hard to break.' },
];

// pace: share of the road's rival speed. temper: how often they pick a fight. grit: stamina.
export const RIVALS = [
  { id: 'voltage', name: 'Auntie Voltage', short: 'VOLTAGE', pace: 1.0, temper: 0.75, grit: 95, size: 1, suit: '#c9256b', helmet: '#f6a821', bike: '#5a2a82', extra: 'sari' },
  { id: 'accountant', name: 'The Accountant', short: 'ACCOUNTANT', pace: 0.975, temper: 0.6, grit: 70, size: 0.96, suit: '#f2f0e6', helmet: '#2b2b38', bike: '#55606e', extra: 'tie', umbrella: true },
  { id: 'pickle', name: 'Hot Pickle', short: 'PICKLE', pace: 0.96, temper: 0.9, grit: 75, size: 0.94, suit: '#7a9a1f', helmet: '#d8301f', bike: '#a8281c', extra: 'chilli' },
  { id: 'sunny', name: 'Sideways Sunny', short: 'SUNNY', pace: 0.99, temper: 0.35, grit: 65, size: 0.98, suit: '#f0b21e', helmet: '#fff1cf', bike: '#1e8fc2', extra: 'sun' },
  { id: 'pothole', name: 'Professor Pothole', short: 'PROFESSOR', pace: 0.935, temper: 0.45, grit: 80, size: 1, suit: '#7b5a3c', helmet: '#8d9a8b', bike: '#3b5b3a', extra: 'scarf', umbrella: true },
  { id: 'tailor', name: 'The Night Tailor', short: 'TAILOR', pace: 0.965, temper: 0.55, grit: 75, size: 1, suit: '#2c2750', helmet: '#7d3cc0', bike: '#2c2750', extra: 'cape' },
  { id: 'jackfruit', name: 'Big Jackfruit', short: 'JACKFRUIT', pace: 0.915, temper: 0.8, grit: 130, size: 1.18, suit: '#3f7d3a', helmet: '#b9a13a', bike: '#6d4b1e', extra: 'spikes' },
];

export const PLAYER_LOOK = { id: 'you', name: 'You', short: 'YOU', size: 1, suit: '#33408f', helmet: '#fff1cf', trousers: '#232a5e', extra: 'knuckles' };

// A road is a list of pieces: [length m, bend radius m (+ right, - left, 0 straight), climb m].
// humps: [distance m, length m, height m]. Ride over them fast enough and you leave the ground.
export const ROADS = [
  {
    id: 'backwater', name: 'Backwater Run', blurb: 'Canals, palms and four humpback bridges.', theme: 'backwater', seed: 11,
    rivalTop: 47.5, density: 0.85, prize: [1500, 900, 500], cows: 4, potholes: 8,
    pieces: [[320, 0, 0], [220, 260, 0], [160, 0, 0], [260, -220, 0], [200, 0, 1], [240, 200, 0], [120, 0, 0], [260, -180, 0], [300, 0, -1],
      [260, -240, 0], [180, 170, 0], [180, -170, 0], [320, 0, 0], [300, 190, 0], [160, 0, 1], [300, -200, 0], [420, 0, -1]],
    humps: [[610, 48, 2.6], [1420, 46, 2.5], [2420, 50, 2.9], [3560, 46, 2.6]],
  },
  {
    id: 'teaghat', name: 'Tea Ghat', blurb: 'Rain, mist, and bends that remember you.', theme: 'tea', seed: 23,
    rivalTop: 50.5, density: 0.75, prize: [2400, 1500, 800], cows: 3, potholes: 14,
    pieces: [[240, 0, 4], [200, 130, 6], [220, -115, 7], [140, 0, 5], [200, 105, 7], [240, -100, 8], [180, 120, 6], [120, 0, 2], [260, -130, 9],
      [230, 95, 6], [200, -110, 4], [200, 0, -4], [220, 120, -7], [240, -105, -9], [180, 0, -8], [230, 110, -8], [200, -95, -7], [260, 140, -9],
      [220, -150, -6], [420, 0, -4]],
    humps: [[1160, 44, 1.9], [2380, 46, 2.3], [3420, 44, 2.0]],
  },
  {
    id: 'harbour', name: 'Harbour After Dark', blurb: 'Wet tarmac, neon signs, last buses home.', theme: 'harbour', seed: 37,
    rivalTop: 56.5, density: 1.1, prize: [3600, 2200, 1200], cows: 2, potholes: 10,
    pieces: [[340, 0, 0], [200, 150, 0], [180, -130, 0], [260, 0, 7], [240, -190, 0], [220, 0, -7], [200, 120, 0], [200, -120, 0], [320, 0, 0],
      [260, 160, 0], [160, 0, 0], [220, -115, 0], [260, 0, 9], [260, 200, 0], [240, 0, -9], [220, -140, 0], [220, 130, 0], [200, 0, 0],
      [260, -170, 0], [460, 0, 0]],
    humps: [[300, 40, 1.9], [1980, 44, 2.2], [2300, 44, 2.2], [4050, 46, 2.4]],
  },
];

export const FIGHT = {
  punch: { damage: 24, reach: 2.15, shove: 3.5, end: 0.34 },
  kick: { damage: 14, reach: 2.35, shove: 9.5, end: 0.5 },
  umbrella: { damage: 46, reach: 2.9, shove: 5, end: 0.46 },
  playerWindup: 0.07,   // you hit almost at once
  rivalWindup: 0.34,    // they raise a fist first: hit them during this and their punch is cancelled
  rivalDamage: 0.5,    // rivals hit half as hard as you do
  umbrellaHits: 5,
};

export const REWARDS = { takedown: 250, closeShave: 40, flyover: 200 };
export const CRASH_COST = { traffic: 22, wall: 15, water: 18, knocked: 12, cow: 15 }; // bike health lost
