# Monsoon Knuckles

An original motorbike combat racer for the browser. Three roads, seven rivals, fists, boots and umbrellas.
Plain JavaScript modules and one canvas: no build step, no libraries, no image, font or sound files.

## Run it

    npm start        # python3 -m http.server 8080, then open http://localhost:8080
    npm test         # plays races and menus from Node, about a minute and a half

Opening index.html straight from the disk won't work, because browsers block modules there.

## Controls

| | Keyboard | Touch |
|---|---|---|
| Throttle / brake | Up or W / Down or S | holds itself / Brake |
| Steer | Left and Right, or A and D | drag the left thumb |
| Punch / kick | J or Z / K or X | Punch / Kick |
| Pause / sound | P or Esc / M | the button at the top right |

## Where things are

| File | What it does |
|---|---|
| `src/config.js` | Everything to tune: bikes, rivals, roads, prizes, damage |
| `src/race.js` | The rules: riding, rivals, traffic, fights, crashes, finish. No drawing |
| `src/track.js` | Turns a road definition into bends, hills and edges |
| `src/scene.js`, `camera.js` | Draws one frame, far things first |
| `src/themes.js` | Sky, ground and scenery for each place |
| `src/rig.js` | Bikes and riders as jointed puppets |
| `src/sprites.js`, `lettering.js` | Trees, signs, vehicles, and the hand-made alphabet |
| `src/ui.js` | Menus and the race display |
| `src/audio.js` | Engine, hits and music, made from oscillators and noise |
| `src/input.js`, `save.js`, `main.js`, `boot.js` | Controls, progress, game flow, page wiring |

## Add a road

Add an entry to `ROADS` in `src/config.js`. Each piece is `[length, bend radius, climb]` in metres, with a
negative radius for a left bend. `humps` are jumps. Pick one of the three themes, or write a new one in `src/themes.js`.
