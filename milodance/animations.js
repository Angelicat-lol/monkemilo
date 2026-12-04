/* =====================================================================
   MILO DANCE — ANIMATIONS
   Real animation clips Milo can dance, on top of the code-made moves.

   TO ADD ONE:
     1. Make or download the animation for Milo (Meshy "Animate", or
        Mixamo with Milo uploaded) and export it as .glb or .fbx.
     2. Put the file in the  milodance/animations/  folder.
     3. Add a line below, e.g.
          { name: "hip hop dance", file: "hip-hop.glb", genres: ["hiphop", "pop"], energy: 2.5 },

   FIELDS
     name     what it's called in the gear menu (must be unique)
     file     the file in milodance/animations/   — OR —
     clip     the name of an animation already inside milo.glb
     genres   which genres can pick it, e.g. ["hiphop", "pop"]; "all" for every genre; [] for menu only
     energy   0 calm … 3 wild (Milo matches it to the song's energy)
     speed    playback speed (1 = normal). It also follows the song's tempo a little.
     inPlace  true (default) keeps Milo on his spot even if the clip walks around
     take     (optional) if the file holds several animations, the name of the one to use

   If a file is missing or doesn't fit Milo's bones, it's skipped and the
   page carries on (the reason shows in the browser console, F12).
   Type  milo.animations  in the console to see what loaded.
   ===================================================================== */

export const ANIMATIONS = [
  // Built into milo.glb (from Meshy)
  { name: "all night dance", clip: "All_Night_Dance", genres: ["electronic", "hiphop", "pop", "latin", "rnb", "funk", "world"], energy: 2.5 },
  { name: "run",             clip: "Running",         genres: [], energy: 3, speed: 1.15 },
  { name: "walk",            clip: "Walking",         genres: ["folk", "ambient", "classical", "country", "blues"], energy: 1 },

];
