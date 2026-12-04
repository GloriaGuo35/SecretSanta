# Santa Studio 🎄

Grow a Christmas tree your friends can decorate, over your own Wi-Fi or phone hotspot.

1. **Plant a tree.** Type your name and you get your own tree, with a link and a QR code to share.
2. **Friends decorate it.** They open the link on their phone, write a card, snap a photo in a Santa hat, and drag a decoration (gingerbread man, candy cane, bauble, …) onto your tree.
3. **Open your gifts.** New decorations appear on your tree as they're hung. Tap one to open its card.
4. **Photo together.** Take your own Santa-hat photo once. Every card with a photo can then show you and your friend in one festive picture, which you can save.

## Hat camera and hand magic

The **Hat camera** (`/studio`) puts a Santa hat on every face and reacts to hand gestures. The same gestures also work when friends take the photo for their card.

| Do this | You get |
| --- | --- |
| Tap your thumb to your index finger | a sung note ("jin-gle bells…") |
| Thumb to middle finger | a ringing bell, *ding!* |
| Thumb to ring finger | a flurry of snow |
| Thumb to pinky | floating hearts |
| Heart hands (index tips and thumb tips touching) | *Merry Christmas* |
| Both palms out | *Happy Holidays* and a shower of festive emoji |
| Thumbs up | clinking glasses, *cheers!* |
| Fingertips together like a roof | a painted tree appears; tap your fingers to hang ornaments on it |
| Pucker up | blow a kiss |
| Open hand above your head | mistletoe hangs over you; lean in with someone for *caught under the mistletoe!* |
| Shake a fist | snow globe |
| Hold a ✌ peace sign | take a photo after a 3-2-1 countdown |
| Two L's, like a frame | start the photo booth |

Not sure how a gesture looks? Tap it in the list beside the camera to see its effect.

**Photo booth:** choose *Classic* (4 poses) or *Party* (6 poses), optionally sign it, and press **Photo booth** (or make a frame with your hands). Each pose has a prompt and a countdown, and you get a printable strip to download.

The finger taps are silent. The other effects make small sounds, which you can turn off with **Sound on/off**. There is no video recording.

## Run it

You need [Node.js](https://nodejs.org) 18 or newer on the laptop.

```bash
npm install
```

```bash
npm start
```

The first start needs internet so the laptop can download the face- and hand-tracking models (about 12 MB). They're cached in `data/models/`, so after that it works even if the hotspot has no internet.

The server prints two addresses:

```
On this laptop:     http://localhost:3000
On phones:          https://172.20.10.3:3443
```

* **Laptop:** open `http://localhost:3000`.
* **Phones:** connect to the same hotspot, then open the `https://…:3443` address, or plant a tree and scan its QR code.

### "Your connection is not private" on phones

Browsers only allow the camera on `localhost` or on `https://` pages. The server makes its own (self-signed) certificate so phones can use the camera, which means each phone shows a warning the first time:

* **iPhone (Safari):** tap *Show Details* → *visit this website* → *Visit Website*.
* **Android (Chrome):** tap *Advanced* → *Proceed to … (unsafe)*.

This is expected. The traffic is still encrypted, and it only travels between your devices.

### If phones can't connect

* Make sure the phone opens the **https** address with **:3443** at the end.
* **Windows:** when asked, allow Node.js on *Private networks*. **macOS:** allow incoming connections for `node`.
* Some hotspots and guest Wi-Fi networks block devices from talking to each other ("client isolation"). A phone's personal hotspot usually works.
* If the laptop's address changed (for example, you switched networks), restart `npm start` and use the new address it prints.

## Privacy

* Cards and photos are stored only on the laptop, in `data/`. Delete that folder to start fresh.
* Only the tree's owner can open its cards. Each friend can reopen the cards they wrote, on the device they used.
* The owner's private key is kept in the owner's browser. To read your cards on another device, use **Open your tree on another device** on your tree page, and don't share that link.
* Taking a photo is optional. Everything is processed in the browser, and only the photo you choose to keep is uploaded to the laptop.

## How it's built

| File | What it does |
| --- | --- |
| `server.js` | Express server: HTTP + HTTPS, JSON API, live updates (Server-Sent Events), QR codes, storage in `data/db.json` |
| `public/index.html` | Home page: plant a tree |
| `public/tree.html`, `public/js/tree.js` | The tree: sharing, writing cards, drag-and-drop decorations, opening cards |
| `public/js/hat-camera.js` | Webcam + MediaPipe face tracking + Santa hat; captures a photo and a cut-out of the person |
| `public/js/together.js` | Puts the owner and a friend in one picture |
| `public/js/decorations.js` | Tree and decoration artwork |
| `public/studio.html` | The Hat camera: gestures, snapshots and the photo booth |
| `public/js/fx/` | Gesture detection, effects, sounds and the photo booth strip |

Set `PORT` / `HTTPS_PORT` to change the ports (defaults 3000 and 3443).
