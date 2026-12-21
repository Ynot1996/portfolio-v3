# Tony Kang: a museum you walk through

A 3D portfolio in the browser. Scroll to fly in over the Cotswolds, enter the museum and walk past
seven projects, each hung as a painting that links to its case study. Or leave the tour and walk
around freely.

**Live:** [tony-kang-museum.vercel.app](https://tony-kang-museum.vercel.app)

![The museum by a lake, with fields and a village behind it](docs/opening.jpg)

| The approach, reflected in the pool | A project on the wall | The same place in snow |
|---|---|---|
| ![Glass front of the museum reflected in a pool](docs/arrival.jpg) | ![A painting with its label](docs/work.jpg) | ![The museum in falling snow](docs/snow.jpg) |

## What it does

- **Guided tour.** Scrolling moves the visitor along a fixed route: down to the doors, along the
  ground-floor gallery, up the stairs and past the works on the upper floor.
- **Free walking.** WASD or arrow keys and mouse drag on a computer, two-thumb touch controls on a
  phone. Walls, glass and water stop you, and stairs take you up.
- **Weather and seasons.** It opens on a clear summer day. One click switches to the live weather in
  the Cotswolds, or previews fog, rain, snow and the four seasons.
- **Seven paintings, one per project.** Each takes its subject from the project it stands for.
- **Adapts to the machine.** Effects step down by themselves when the frame rate drops, and
  phones start with a lighter version.

## How it is built

No 3D models or image textures are downloaded. The architecture, landscape, trees, people,
animals, materials and paintings are all generated in about 5,000 lines of TypeScript when the
page loads. The music is the only media the page downloads.

| Area | Technology |
|---|---|
| 3D | three.js, React Three Fiber, drei, custom GLSL shaders |
| Image | ambient occlusion, bloom, ACES tone mapping, SMAA (postprocessing) |
| App | React 19, TypeScript, Vite |
| Scrolling | Lenis |
| Weather | Open-Meteo API |
| Hosting | Vercel, static build, deploys on every push to `main` |

### Problems worth solving

- **Motion sickness.** Early versions turned the camera too much and lurched at each painting. The
  route now stores position and heading as separate curves that never overshoot, so between
  paintings the visitor only sidesteps. Walking speed and turning speed are both capped, and a fast
  scroll quickens the steps far more than the turns.
- **Many objects, few draw calls.** The building is merged into one mesh per material. Grass,
  hedges, trees and animals are instanced, and the countryside is split into patches so that
  whatever is off screen is skipped.
  Shadows are drawn once and kept, because the sun and the building do not move.
- **A pool that really reflects.** The scene is drawn a second time from below the water, limited to
  the buildings, sky and nearest trees, and only while the visitor is outside.
- **Collision without a physics engine.** The boxes that draw the building also stop the visitor.
  Curved glass, pools and sculptures add simple shapes, and a step-height rule makes the stairs work.
- **Snow without extra textures.** One shared shader value whitens the upward-facing side of the
  land, trees, hedges and east wing roof, so a change of weather needs no second set of materials.

## Run it

Requires Node.js 20.19 or later.

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # type check and build to dist/
npm run lint
```

Useful addresses while developing:

| Address | Shows |
|---|---|
| `/?p=0.5` | the tour held at one point, from 0 to 1 |
| `/?sky=snow&season=winter` | a chosen sky and season |
| `/?sky=live` | the live weather |
| `/?lite` | the lighter version phones get |

## Where things are

```
src/
├── App.tsx              page overlay: title, labels, buttons, scrolling
├── WeatherCard.tsx      weather and season picker
└── museum/
    ├── layout.ts        floor plan, where works hang, the tour route
    ├── works.ts         the seven projects and their labels
    ├── Scene.tsx        camera for the tour and for free walking, effects
    ├── Building.tsx     the main building; Annex.tsx is the east wing
    ├── countryside.ts   lake, fields, hedges, animals; village.ts the houses
    ├── approach.ts      pool, planting and visitors; mirror.ts the reflection
    ├── Atmosphere.tsx   sky, clouds, light, rain and snow
    ├── weather.ts       live weather, seasons, snow on materials
    ├── paintings.ts     the seven paintings; textures.ts the materials
    └── collide.ts       what stops a visitor, and what they stand on
```

To add or change a project, edit [`works.ts`](src/museum/works.ts) and its painting in
[`paintings.ts`](src/museum/paintings.ts).

## Credits

Music: "Soft – Soft Music" by leberch, from Pixabay. Weather data by
[Open-Meteo](https://open-meteo.com).

The same projects are on the [classic site](https://portfolio-v2-eta-liard.vercel.app), a Next.js
portfolio with its own CMS.
