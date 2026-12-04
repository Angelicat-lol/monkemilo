// Settings for the Mii plaza.
// Leave the Supabase fields empty to run in offline demo mode (only you see it).
// Fill them in (see README.md) to make the plaza shared with everyone.
// The anon key is meant to be public; the database rules in supabase-setup.sql
// make sure people can only edit their own Mii.
window.AVATAR_LOBBY_CONFIG = {
  supabaseUrl: 'https://ugnorimnwakstegivbrs.supabase.co',   
  supabaseAnonKey: 'sb_publishable_YH-YG92iPaB9chn8w2SPEw_YnH9EOPQ',
  title: 'Mii Plaza',   // name shown at the top
  maxInLobby: 40,       // most recently active Miis shown

  // The same editor the /mii page uses.
  editorUrl: 'https://mii-editor.nekoweb.org/',
  // Community Mii image renderer that draws a Mii from its code.
  renderUrl: 'https://mii-unsecure.ariankordi.net/miis/image.png',

  // Wii hover sound (the same file the homepage uses). Set to '' for no sound.
  clickSound: '/assets/audios/click.wav',

  // Dancing: how often Miis dance on their own, and plaza-wide dance parties.
  danceChance: 0.12,       // chance a Mii starts dancing when it stops (0 = never)
  partyEvery: [70, 160],   // seconds between dance parties ([0, 0] = no automatic parties)
  partyButton: true,       // show the "Dance!" button
};
