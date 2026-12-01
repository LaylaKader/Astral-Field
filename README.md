# Astral Field

[Try the live demo](https://astral-field.neighborlyfancy32.chatgpt.site/)

I wanted to see if I could steer a flock through a night sky with my hand. I started with glowing bars, then turned them into birds inspired by two reference sheets: birds seen from the side mid-flap, and gliders with long, outstretched wings. Each bird has its own wingbeat, so the flock keeps moving even when I hold my hand still.

## Try it

Open the demo on a laptop, phone, or tablet. Choose **Enable camera**, allow camera access, and hold one or both hands where the camera can see them. With two hands, the flock splits in two and each hand can steer a different formation. Move your whole hand up, down, or side to side to steer the flock. Change your finger pose to switch formations.

| Gesture | Pattern |
| --- | --- |
| Point with your index finger | **Orbit** forms a tilted ring |
| Pinch your thumb and index finger | **Vortex** curls into a spiral |
| Open your palm | **Bloom** spreads into flower-like petals |
| Raise your index and middle fingers | **Wave** forms rippling bands |

You can also move your mouse or drag on the canvas and switch patterns using the buttons. Choose **Gold** or **White** to change the light, or press **Pause** to stop the animation.

## How I put it together

1. **Read the hand.** I use MediaPipe Hand Landmarker to find the hand landmarks in webcam frames captured through the browser's `getUserMedia()` API.
2. **Interpret the pose.** I compare the thumb-to-index distance with the size of the palm to recognize a pinch. I use finger extension to distinguish an open palm from two raised fingers. A pose has to appear in three consecutive detections before it switches the pattern.
3. **Steer and reshape the swarm.** I mirror the camera coordinates so movement feels natural. I track the center of each palm for every pattern so changing a finger pose does not move the anchor. Small changes are filtered to keep a still hand steady. The center follows directly while damped springs move the individual birds into formation. Its heading follows its motion, and its body banks as it turns.
4. **Animate the silhouettes.** I draw the body, wings, and tail with Canvas 2D curves and give every bird a different flap phase. The birds alternate deeper and shallower wingbeats in every formation, even when I hold my hand still. A soft halo lights up the silhouette in gold or white. The renderer caches wing poses so phones can reuse the glow instead of redrawing its blur every frame.

The project uses vanilla JavaScript, HTML, CSS, Canvas 2D, and MediaPipe. The layout adapts to small screens, and the canvas uses fewer birds and fewer pixels on touch displays. The camera feed is processed in the browser and stays on the device. Camera mode downloads the MediaPipe runtime and model when first enabled.

## Run it locally

```sh
git clone https://github.com/LaylaKader/Astral-Field.git
cd Astral-Field
python3 -m http.server 3000 --directory dist
```

Open [localhost:3000](http://localhost:3000). Camera access requires HTTPS or localhost. To deploy your own copy, publish `dist/` on an HTTPS static host. The generated page is checked in. After editing the app locally, run `node scripts/build.mjs` to regenerate `dist/index.html`. The page bundles its styles and animation so the basic demo loads in one request.

## Project files

- `src/index.html` contains the canvas, camera preview, and controls.
- `scripts/build.mjs` embeds the styles and scripts in the published page.
- `dist/style.css` handles the responsive layout and visual styling.
- `dist/app.js` contains gesture recognition, input handling, and the particle simulation.
- `dist/birds.js` draws the animated wings, body, tail, and glow.
