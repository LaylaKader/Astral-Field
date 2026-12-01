# Astral Field

[Try the live demo](https://astral-field.neighborlyfancy32.chatgpt.site/)

I wanted to see what would happen if I used my hand to move an entire swarm instead of drawing a single line. Astral Field turns that idea into a galaxy of glowing bars. I can pull the swarm across the screen, pinch it into a spiral, or open my palm and watch it bloom.

## Try it

Open the demo on a laptop, phone, or tablet. Choose **Enable camera**, allow camera access, and hold one hand where the camera can see it. Move your hand to steer the swarm.

| Gesture | Pattern |
| --- | --- |
| Point with your index finger | **Orbit** forms a tilted ring |
| Pinch your thumb and index finger | **Vortex** curls into a spiral |
| Open your palm | **Bloom** spreads into flower-like petals |
| Raise your index and middle fingers | **Wave** forms rippling bands |

You can also move your mouse or drag on the canvas and switch patterns using the buttons. Choose **Gold**, **White**, or **Ice** to change the light, or press **Pause** to stop the animation.

## How I put it together

1. **Read the hand.** I use MediaPipe Hand Landmarker to find the hand landmarks in webcam frames captured through the browser's `getUserMedia()` API.
2. **Interpret the pose.** I compare the thumb-to-index distance with the size of the palm to recognize a pinch. I use finger extension to distinguish an open palm from two raised fingers. A pose has to appear in three consecutive detections before it switches the pattern.
3. **Steer and reshape the swarm.** I mirror the camera coordinates so movement feels natural. The index fingertip steers most patterns, while the palm steers Bloom. Each bar eases toward its next position using a damped spring, so changing poses makes the field flow into the next shape.
4. **Draw the glow.** I use Canvas 2D for the star field and bars. Each bar has a sharp center and a wider soft layer. Additive blending makes overlapping bars look brighter.

The project uses vanilla JavaScript, HTML, CSS, Canvas 2D, and MediaPipe. The layout adapts to small screens, and the canvas draws fewer bars at narrow widths. The camera feed is processed in the browser and stays on the device. Camera mode downloads the MediaPipe runtime and model when first enabled.

## Run it locally

```sh
git clone https://github.com/LaylaKader/Astral-Field.git
cd Astral-Field
python3 -m http.server 3000 --directory dist
```

Open [localhost:3000](http://localhost:3000). Camera access requires HTTPS or localhost. To deploy your own copy, publish `dist/` on an HTTPS static host. There is no build command.

## Project files

- `dist/index.html` contains the canvas, camera preview, and controls.
- `dist/style.css` handles the responsive layout and visual styling.
- `dist/app.js` contains gesture recognition, input handling, and the particle simulation.
