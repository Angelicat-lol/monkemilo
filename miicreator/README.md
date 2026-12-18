# Mii Creator

`miicreator.html` runs the classic Mii Editor (`classicGUI.swf` by senocular, 2008, the same one
mii-editor.nekoweb.org uses) right on your site, with Ruffle (a Flash player written in JavaScript).

Upload `miicreator.html` to the top of the site and this `miicreator` folder next to it:

```
miicreator.html
miicreator/
  classicGUI.swf      the editor
  assets.swf          the Mii parts it draws with
  creator.js          connects the editor to the page (Save, Mii URL, loading Miis)
  ruffle/             the Flash player (if it's missing, the page loads Ruffle from the internet instead)
```

What the page adds around the untouched editor:
- The editor's own File → Save downloads a .mii file, and XML → Save downloads the .xml.
- The Mii URL bar points to miicreator.html, so opening that link brings the Mii back into the editor.
- The buttons below copy the Mii URL, download a .mii, open a .mii/.xml file, paste a Mii URL, or start a new boy/girl.
- The page always knows the Mii being edited: `MiiCreator.current()` in the console gives its code, and the page
  fires a `mii-change` event whenever it changes. That's how it will join the plaza later.
- If you leave and come back, it carries on with the Mii you were editing.

Not working (same as on mii-editor.nekoweb.org, because Ruffle doesn't support them): the editor's own
File → Load (use "Open a Mii file" below the editor instead) and Export to JPEG.
