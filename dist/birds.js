// Draw in bird-local coordinates. The beak points toward negative Y.
function wing(ctx, side, flap, profile) {
  const span = (profile ? .88 : 1.17) * (.86 + .14 * Math.cos(flap * 1.6));
  const tip = -.23 + flap * .67;
  ctx.save();
  ctx.scale(side, 1);
  ctx.beginPath();
  ctx.moveTo(.045, -.19);
  ctx.bezierCurveTo(.31, -.34 + flap * .23, .56, tip - .18, span, tip);
  ctx.quadraticCurveTo(span * .86, tip + .12, span * .69, tip + .16);
  ctx.quadraticCurveTo(span * .54, tip + .25, span * .42, tip + .24);
  ctx.bezierCurveTo(.27, .11 + flap * .13, .16, .13, .06, .19);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function body(ctx, tail, profile) {
  const head = profile ? .11 : .035;
  ctx.beginPath();
  ctx.moveTo(-.09, -.19);
  ctx.quadraticCurveTo(-.1, -.39, head, -.38);
  ctx.quadraticCurveTo(head + .07, -.38, head + .09, -.34);
  ctx.lineTo(head + .19, -.31);
  ctx.lineTo(head + .085, -.27);
  ctx.bezierCurveTo(.17, -.13, .12, .14, .075, .27);
  ctx.lineTo(.13 + tail, .48);
  ctx.quadraticCurveTo(.045 + tail, .51, tail, .44);
  ctx.quadraticCurveTo(-.06 + tail, .49, -.14 + tail, .46);
  ctx.lineTo(-.075, .25);
  ctx.quadraticCurveTo(-.18, .06, -.09, -.19);
  ctx.closePath();
  ctx.fill();
}

const sprites = new Map();
const spriteScale = 24;
const spriteWidth = 80;
const spriteHeight = 72;

function birdSprite(color, profile, flap, bank) {
  const flapStep = Math.round(flap * 9);
  const bankStep = Math.round(bank * 2);
  const key = `${color}:${profile}:${flapStep}:${bankStep}`;
  if (sprites.has(key)) return sprites.get(key);

  const image = document.createElement('canvas');
  image.width = spriteWidth;
  image.height = spriteHeight;
  const paint = image.getContext('2d');
  paint.translate(spriteWidth / 2, spriteHeight / 2);
  paint.scale(spriteScale, spriteScale);
  paint.fillStyle = color;
  paint.shadowColor = color;
  paint.shadowBlur = 9;
  const wingAngle = flapStep / 9;
  const lean = bankStep / 2;
  wing(paint, -1, wingAngle - lean * .38, profile);
  wing(paint, 1, wingAngle + lean * .38, profile);
  body(paint, wingAngle * .075 - lean * .08, profile);
  sprites.set(key, image);
  return image;
}

export function drawBird(ctx, { x, y, heading, bank, phase, beat, size, light, profile }, color) {
  const image = birdSprite(color, profile, Math.sin(phase) * beat, bank);
  const width = spriteWidth / spriteScale;
  const height = spriteHeight / spriteScale;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(heading + bank * .22);
  ctx.scale(size * (1 - Math.abs(bank) * .12), size);
  ctx.globalAlpha = light;
  ctx.drawImage(image, -width / 2, -height / 2, width, height);
  ctx.restore();
}
