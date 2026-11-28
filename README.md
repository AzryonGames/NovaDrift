# NOVA DRIFT

A futuristic 3D arcade racing game on a floating highway in deep space, built with React, TypeScript and Three.js.

## Features

- Race against 7 AI drivers over 3 laps
- Easy, Normal and Hard difficulty
- Single race or 3-race championship
- 3 tracks: Meridian Spiral, Solaris Apex, Eclipse Gauntlet
- 3 cars (Valkyrie-X, Apex-R, Nova-GT) and 6 colours
- Drifting, nitro, power-ups and space hazards
- Keyboard and touch controls

## Controls

| Action | Key |
| --- | --- |
| Accelerate | W / Up |
| Brake | S / Down |
| Steer | A, D / Left, Right |
| Drift | Space |
| Nitro | Shift |
| Power-up | E |
| Camera | C |
| Reset car | R |
| Pause | P / Esc |

## Run locally

Requires Node.js 22.12 or newer.

```bash
npm install
npm run dev
```

Then open http://localhost:3000

## Build

```bash
npm run build
```

The output is written to `dist/`.

## Deploy

Pushing to the `main` branch builds and publishes the game with GitHub Pages.
In the repository, set **Settings > Pages > Source** to **GitHub Actions**.
