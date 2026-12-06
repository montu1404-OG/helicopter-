# Sky Striker — High-Resolution Helicopter Game

A crisp, HiDPI (Retina/4K-ready) HTML5 Canvas helicopter arcade game built with pure HTML, CSS, and JavaScript. Zero external dependencies or build steps required—ready to run locally or deploy straight to GitHub and Vercel.

## Features
- **High-Resolution HiDPI Rendering:** Automatically adapts to `devicePixelRatio` for razor-sharp vector graphics, metallic shading, and glowing lighting effects.
- **Dynamic Day-to-Night Cycle:** Smoothly transitions across sunset, starry midnight neon, and clear daytime skies with sweeping searchlights and 3-layer parallax scenery.
- **Fluid Physics & Animations:** Pitch-reactive helicopter flight, high-speed rotor blur, volumetric spotlight beam, particle explosions, shockwaves, and damped camera shake.
- **Combat & Power-Ups:** Pulse cannon to destroy patrol drones and aerial mines, plus Energy Cells, Hex Shields, Hull Repair, and 2x Overdrive power-ups.
- **Procedural Web Audio:** Built-in synthesizer generates dynamic helicopter rotor chop, cannon fire, pickups, and explosions without external audio files.
- **Desktop & Mobile Ready:** Keyboard, mouse, and touch controls included, plus a Graphics Quality toggle (`ULTRA` / `HIGH`).

---

## Controls
| Action | Keyboard | Mouse / Touch |
| :--- | :--- | :--- |
| **Climb / Ascend** | Hold `Space`, `W`, or `Up Arrow` | Hold Left Click / Touch screen |
| **Pulse Cannon** | `F`, `Shift`, or `Enter` | Right Click or tap `FIRE` button |
| **Pause** | `P` or `Esc` | Pause button (top-right) |
| **Mute Audio** | `M` | Speaker button (top-right) |

---

## Project Structure
```text
sky-striker-helicopter-game/
├── index.html          # Main game page & UI overlays
├── style.css           # Glassmorphism HUD & responsive layout
├── vercel.json         # Static hosting config for Vercel
├── .gitignore          # Standard Git ignore rules
├── README.md           # Documentation & deployment guide
├── assets/
│   └── favicon.svg     # Vector browser tab icon
└── js/
    ├── audio.js        # Procedural Web Audio sound engine
    ├── particles.js    # Particle effects, shockwaves & screen shake
    ├── entities.js     # Helicopter physics, obstacles, drones & collisions
    ├── renderer.js     # HiDPI Canvas graphics & parallax renderer
    └── game.js         # 60 FPS game loop, progression & controls
```

---

## Run Locally
1. Unzip `sky-striker-helicopter-game.zip`.
2. Double-click `index.html` to open it directly in Chrome, Edge, Safari, or Firefox (or open the folder in VS Code and launch **Live Server**).

---

## Upload to GitHub & Deploy to Vercel

### Option A: Easy Browser Upload (No Terminal Needed)
1. Go to [github.com/new](https://github.com/new), name your repository (e.g., `sky-striker-game`), and click **Create repository**.
2. Click **uploading an existing file** on the new repository page.
3. Unzip the downloaded `.zip` file on your computer, open the `sky-striker-helicopter-game` folder, and drag **all files and folders inside it** (`index.html`, `style.css`, `vercel.json`, `js/`, `assets/`, etc.) into GitHub.
4. Click **Commit changes**.
5. Go to [vercel.com](https://vercel.com), sign in with GitHub, click **Add New → Project**, select your `sky-striker-game` repository, and click **Deploy** (leave Framework Preset as **Other**).

### Option B: Using Git Command Line
```bash
cd sky-striker-helicopter-game
git init
git add .
git commit -m "Initial commit: Sky Striker helicopter game"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/sky-striker-game.git
git push -u origin main
```
Then import the repository in [Vercel](https://vercel.com/new) and click **Deploy**.

---

## Beginner Customization Ideas
- **Change flight feel:** Open `js/entities.js` and tweak `this.gravity` or `this.liftAccel` inside `Helicopter`.
- **Change helicopter colors:** Open `js/renderer.js` and edit the `bodyGrad` color stops in `_drawHelicopter()`.
- **Adjust difficulty speeds:** Open `js/game.js` and modify the `DIFFICULTIES` object at the top of the file.
