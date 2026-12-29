# Dialogue

Dialogue is a Chrome extension for watching films in a browser tab. It turns the explosions and the music down and brings the voices up, so you can stop riding the volume button for two hours.

Films are mixed for cinemas, where a whisper and an explosion can be 30 dB apart and the room can take it. A laptop or a pair of headphones at night can't. Dialogue squeezes that gap on whatever is playing in the tab: a streaming site, a film in an embedded player, YouTube.

It comes from the same place as [Pocket](https://github.com/akintola4/pocket), [Tape](https://github.com/akintola4/tape) and [Lensir](https://github.com/akintola4/lensir): small tools that do one job and keep everything on your machine. It isn't on the Chrome Web Store yet. You clone it and load it into Chrome yourself.

<p align="center"><img src="docs/screenshots/popup-loud-light.png" width="288" alt="The Dialogue popup during a loud scene: 12 dB down in pink, a scrolling trace where the pink line dips as the loud part is squashed, Light, Normal and Night, and a Hold to compare button"></p>

## What it does

Click the icon on the tab that's playing and switch it on. From then on:

- **Loud parts come down.** Explosions, the score swelling, a door slam. The big number shows how far it's turning them down right now.
- **Voices come up.** Films put dialogue in the centre, and music and effects out wide. Dialogue lifts what's in the centre, adds a little clarity around 2.5 kHz where speech sits, and lowers what's wide.
- **Nothing clips.** A limiter at the end keeps the loudest moment under full scale.

The trace in the popup shows the last few seconds. Faint bars are the film, solid bars are what you hear, and the pink line dips each time a loud moment gets squashed.

**Light, Normal and Night** set the strength. Light stays close to the original mix. Night puts nearly everything at one level, for late nights and thin walls.

**Hold to compare** plays the original for as long as you hold it. Let go and Dialogue comes back. `Option+Shift+D` (`Alt+Shift+D` on Windows and Linux) flips between the two while you watch, without opening the popup.

The toolbar icon has a badge, so you can see it working without opening the popup:

| Badge | Meaning |
|---|---|
| `ON` | Running, nothing loud right now |
| `-12` | Turning a loud moment down by 12 dB |
| `A/B` | Playing the original |
| none | Off on this tab |

## Screenshots

| | Light | Dark |
|---|---|---|
| A loud scene | ![12 dB down, "Loud scene, turning it down", the pink line dropping where the bars get tall](docs/screenshots/popup-loud-light.png) | ![The same loud scene in dark](docs/screenshots/popup-loud-dark.png) |
| People talking | ![1 dB down, "Voices, lifting them", the solid bars taller than the faint ones](docs/screenshots/popup-talk-light.png) | ![The same talking scene in dark](docs/screenshots/popup-talk-dark.png) |
| Off | ![The switch off, a dash where the number goes, the controls faded](docs/screenshots/popup-off-light.png) | ![Off in dark](docs/screenshots/popup-off-dark.png) |

The popup follows your system's light or dark setting.

## Install

You need Chrome 116 or newer. Other Chromium browsers (Edge, Arc, Brave) should work too, but I haven't tried them.

1. Clone this repo, or download it as a zip and unzip it.
2. Open `chrome://extensions` and turn on **Developer mode** (top right).
3. Click **Load unpacked** and choose the folder.
4. Pin Dialogue from the puzzle-piece menu so the icon and its badge stay in the toolbar.

Then play something, click the icon and switch it on.

## How it works

Chrome doesn't let an extension change a video's sound directly when the player comes from another site, which is how most film sites embed their players. If you try, the audio goes silent. So Dialogue captures the whole tab's audio instead, the same way tab-sharing in a video call does, processes it and plays it back. Capturing a tab mutes the original, so you only hear the processed sound.

The chain, in [`dsp.js`](dsp.js), is built from the browser's own Web Audio nodes:

```
tab audio → mid/side split ┬ mid (centre): speech EQ at 2.5 kHz, lifted
                           └ side (wide): lowered
          → back to stereo → high-pass at 50 Hz → bass shelf down → compressor → limiter → speakers
```

The strength preset moves every stage together: how much the sides drop, how much the voice band lifts, how early and how hard the compressor works.

It runs in an offscreen document (`offscreen.js`), because a Manifest V3 service worker can't hold audio. The service worker (`sw.js`) starts and stops capture, routes messages and draws the badge.

## Limits

- **You click once per tab.** Chrome only lets an extension capture a tab after you click its icon on that tab. It can't switch itself on.
- **It reacts, it doesn't predict.** A tool that processes a whole file ahead of time can lower the volume just before an explosion. A live tab can't see ahead, so the first instant of a sudden bang still gets through, and Night can pump a little on busy scenes.
- **A small delay.** Tab capture adds a little latency. If lips look slightly out of sync on your machine, that's where it comes from.
- **Sites with strict DRM** may block tab capture. It works on the streaming site I use. I haven't tested Netflix or Disney+.

## Privacy

Dialogue has no network code. The audio is processed on your machine and goes straight to your speakers. Nothing is recorded, stored or sent anywhere. The permissions are `tabCapture` (to hear the tab you switch it on for), `offscreen` (to run the audio) and `activeTab`.

## Development

```sh
npm install          # Playwright, for the tests and screenshots
npm test             # loads the extension in Chromium and checks the audio chain, popup and badge
npm run screenshots  # rewrites docs/screenshots from the popup's simulated film
npm run icons        # renders icons/*.png from icons/mark.svg
npm run zip          # packs dist/dialogue-<version>.zip with only the extension's files
```

The audio test plays quiet talk, wide music and a loud boom through the real chain in an `OfflineAudioContext` and measures what comes out. At Normal, the 27 dB gap between the boom and the talk comes down to about 7 dB, and the talk gains about 8 dB against the music.

Open `popup.html?demo` from the extension's origin to see the popup play a simulated film on a 16-second loop: talking, a loud scene, music under talking, then silence. Add `&theme=dark` or `&off`.

After changing the code, click the reload arrow on Dialogue in `chrome://extensions`. The popup picks up changes when you reopen it, but the audio engine keeps running the old code until you reload.

## Project layout

```
manifest.json     Manifest V3: tabCapture, offscreen, the Option+Shift+D command
sw.js             service worker: starts capture, routes messages, draws the badge
offscreen.html/js the audio engine: one chain per captured tab, level meters
dsp.js            the audio chain and its strength presets (shared with the tests)
popup.html/js     the popup: switch, readout, trace, presets, hold to compare
core.js           popup state, the simulated film for ?demo, hold-to-compare
tokens.css        colours (hibiscus), type, light and dark
fonts/            Geist and Geist Mono (SIL Open Font License, see fonts/OFL.txt)
icons/            mark.svg, the simplified mark-16.svg, and the PNGs Chrome uses
tests/            node:test + Playwright
scripts/          screenshots, icons, zip
```

## Credits

These projects shaped how it works: [Dialogue Boost Player](https://github.com/tamimrijan/Dialogue-Boost-Player) (boosting the centre channel, Light/Normal/Night presets), [phmaster](https://github.com/rwrotson/phmaster) (night-mode loudness for video files) and FabFilter Pro-C's metering, which is where the trace comes from.

## License

MIT. See [LICENSE](LICENSE). The Geist fonts are under the SIL Open Font License 1.1.

Made by [DevAkintola](https://devakintola.com).
