# SURVIVAL WORLD: THE LAST HOPE

Browser-based 3D third-person survival-horror game starring Mbul and Lila.

## Play
- Open the published GitHub Pages URL in a modern browser.
- Internet access is required because Three.js is loaded from jsDelivr CDN.
- WebGL must be enabled.
- For the best mobile experience, rotate the phone to landscape.

## Deploy to GitHub Pages
1. Extract this ZIP.
2. Upload **the contents** of `Survival-World-main` directly into the repository root. The root must contain `index.html`, `style.css`, and `game.js` (do not leave them nested inside another folder).
3. In GitHub, open **Settings → Pages**.
4. Select **Deploy from a branch**, choose branch `main` and folder `/ (root)`, then save.
5. Wait for deployment and open the Pages URL. If an old version remains, hard-refresh or clear the site cache.

## Controls
### Laptop / PC
- WASD / Arrow keys: move
- Shift: sprint
- Mouse: rotate camera / aim
- Left click: fire (first click may lock the mouse; click again to fire)
- R: reload
- 1 / 2 / 3: switch weapon
- H: use medkit
- E: interact / activate objective / revive Lila
- Esc: pause

### Phone / tablet
- Left virtual joystick: move
- Drag the open game area on the right: rotate camera
- FIRE: shoot (hold for repeated fire)
- RUN: sprint (hold)
- RELOAD: reload
- INTERACT: collect supplies / activate objective / revive Lila
- MED: use medkit
- NEXT GUN: switch weapon
- PAUSE: pause the game

## Gameplay
- Six story objectives across Pulau Harapan.
- Mbul and Lila, with Lila following and assisting in combat.
- Walker, runner, and brute zombie types.
- Pistol, shotgun, and rifle; ammo, medkits, health, and stamina.
- Pickups, minimap, mission markers, story scenes, and game-over / completion screens.

## Performance and limitations
- Mobile devices use a lower rendering pixel ratio and disable real-time shadows to improve frame rate and reduce heat.
- Visuals are stylized low-poly 3D made from procedural geometry, not photorealistic scanned assets.
- This is a client-side browser game; it does not include online multiplayer or cloud saves.
- If the screen stays blank, check the browser console, WebGL support, and internet access to the Three.js CDN.
