# Dance Milo Dance: what's where

Upload `milodance.html` and this `milodance` folder to the top of your site, next to the
`milo-assets`, `fonts` and `assets` folders you already have:

```
milodance.html          the page (just the layout; the code lives in milodance/)
milo-assets/            the AI genre model (unchanged, keep what you uploaded)
milodance/
  settings.js           genres, which moves each genre uses, sensitivity, file paths
  animations.js         list of animation files Milo can dance
  animations/           put your animation files (.glb / .fbx) here
  style.css             colours, font, buttons, layout
  milo.glb              Milo himself (with his built-in Meshy animations)
  js/moves.js           the code-made dance moves
  js/combos.js          leg + arm + head pieces mixed into random combos
  js/genre.js           genre detection (AI model + backup guesser)
  js/audio.js           microphone / shared audio, loudness, kick drum, tempo
  js/brain.js           when Milo rests, startles or dances, and which move is next
  js/dancer.js          beat clock, swing, groove and posing
  js/rig.js             Milo's skeleton and loading animation files onto it
  js/scene.js           the 3D stage (backdrop tint, floor glow, camera)
  js/ui.js              buttons, the gear menu, EQ bars, Wii sounds
  js/main.js            starts everything
  vendor/               three.js and MediaPipe (don't edit)
```

The page has to be opened from your website or a local server. Browsers block it when
you double-click the file. To test on your computer, run `python -m http.server` in the
folder and open http://localhost:8000/milodance.html.

## Where the dances are

There are three kinds:

1. **Code-made moves** live in `js/moves.js`. Each move is a small function that
   returns a pose from the beat. The guide at the top of that file explains each pose key.
2. **Random combos** are built from the leg, arm and head pieces in `js/combos.js`, so
   Milo rarely repeats himself.
3. **Animation clips** are listed in `animations.js`. Each one comes from a file in
   `animations/` or from an animation already inside `milo.glb`.

Which genre uses which moves is set in `settings.js` (`GENRES`). Every move or animation
also shows up in the gear menu.

## Adding an animation

1. Make the animation for Milo and download it as `.glb` or `.fbx`. You can use Meshy's
   Animate tab, or upload Milo to Mixamo.
2. Put the file in `milodance/animations/`.
3. Add a line to `animations.js`, for example:
   ```js
   { name: "samba", file: "Samba Dancing.fbx", genres: ["latin", "world"], energy: 2.5 },
   ```
4. Reload the page. If a file is missing or its bones don't match Milo's, it's skipped and
   the page keeps working. Type `milo.animations` in the browser console (F12) to see what
   loaded and why anything didn't.

## Handy console commands (F12)

- `milo.setMove("floss")` plays a move.
- `milo.newCombo()` plays a fresh combo.
- `milo.moves` lists every move.
- `milo.state` shows what Milo hears and is doing.
