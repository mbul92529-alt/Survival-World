# SURVIVAL WORLD: THE LAST HOPE

A browser-based 3D third-person survival-horror prototype starring Mbul and Lila.

## Deploy to GitHub Pages
1. Extract this ZIP.
2. Upload `index.html`, `style.css`, `game.js`, and this `README.md` directly to the repository root (not inside another folder).
3. Commit the changes to the branch configured for GitHub Pages (usually `main`, folder `/ (root)`).
4. Open the Pages URL and hard-refresh (Ctrl+F5).

## Controls
- WASD / Arrow keys: move
- Shift: sprint
- Mouse: aim camera
- Left click: fire (click once to lock the mouse if needed)
- R: reload
- 1 / 2 / 3: switch weapon
- H: use medkit
- E: interact / activate objective / revive Lila
- Esc: pause

## Technical notes
- Uses Three.js 0.170.0 from jsDelivr CDN via an import map. An internet connection is required when loading the game.
- Requires a modern browser with WebGL enabled. Desktop keyboard and mouse are recommended.
- The current release is a playable 3D prototype using procedurally built low-poly 3D characters and environments. It is not yet photorealistic and does not include externally sourced motion-capture or scanned character assets.
- All game logic and original story dialogue are in `game.js`.
