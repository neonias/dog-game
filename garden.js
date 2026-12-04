"use strict";

const GardenArt = (() => {
  const { width, height, features, paving, fillTime, drinkAfter, posts, ballPosition } = GardenGame;
  const canvas = document.getElementById("garden");
  const ctx = canvas.getContext("2d");
  const background = document.createElement("canvas");
  background.width = width;
  background.height = height;
  const earth = background.getContext("2d");
  const sprites = {};
  for (const name of ["ela", "penny", "gardener", "gardener-actions"]) {
    sprites[name] = new Image();
    sprites[name].src = "assets/" + name + "-sprites.png";
  }

  function ellipse(c, x, y, rx, ry, fill, stroke, weight = 1.5, tilt = 0) {
    c.beginPath();
    c.ellipse(x, y, rx, ry, tilt, 0, Math.PI * 2);
    c.fillStyle = fill;
    c.fill();
    if (stroke) {
      c.lineWidth = weight;
      c.strokeStyle = stroke;
      c.stroke();
    }
  }

  function shape(c, points, fill, stroke, weight = 2) {
    c.beginPath();
    c.moveTo(...points[0]);
    for (const point of points.slice(1)) c.lineTo(...point);
    c.closePath();
    c.lineJoin = "round";
    c.fillStyle = fill;
    c.fill();
    if (stroke) {
      c.lineWidth = weight;
      c.strokeStyle = stroke;
      c.stroke();
    }
  }

  function line(c, points, color, size = 1) {
    c.beginPath();
    c.moveTo(...points[0]);
    for (const point of points.slice(1)) c.lineTo(...point);
    c.lineWidth = size;
    c.lineCap = "round";
    c.lineJoin = "round";
    c.strokeStyle = color;
    c.stroke();
  }

  function box(c, x, y, w, h, color, outline, radius = 4) {
    c.beginPath();
    c.roundRect(x, y, w, h, radius);
    c.fillStyle = color;
    c.fill();
    if (outline) {
      c.lineWidth = 2;
      c.strokeStyle = outline;
      c.stroke();
    }
  }

  function seeded(seed) {
    return () => {
      seed = (1664525 * seed + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

  const random = seeded(31);
  const deeper = "#3e653e";
  const trim = "#385348";

  function flower(c, x, y, color, scale = 1) {
    line(c, [[x, y + 5 * scale], [x, y]], "#537743", 1.2 * scale);
    for (let i = 0; i < 5; i++) {
      const t = i * Math.PI * 0.4;
      ellipse(c, x + Math.cos(t) * 2.5 * scale, y + Math.sin(t) * 2.4 * scale,
        2.05 * scale, 2 * scale, color);
    }
    ellipse(c, x, y, 1.5 * scale, 1.4 * scale, "#ffcb75");
  }

  function grass() {
    const field = earth.createLinearGradient(0, 0, width * .7, height);
    field.addColorStop(0, "#8da968");
    field.addColorStop(.52, "#b0c479");
    field.addColorStop(1, "#8dad64");
    earth.fillStyle = field;
    earth.fillRect(0, 0, width, height);

    const stripes = ["#eff6aa18", "#e7f09c15", "#55774713"];
    for (let y = -140; y < height + 110; y += 84) {
      shape(earth, [[0, y + 169], [width, y - 64], [width, y - 24], [0, y + 209]],
        stripes[Math.floor(random() * stripes.length)]);
    }
    for (let i = 0; i < 1450; i++) {
      const x = random() * width;
      const y = random() * height;
      const size = .5 + random() * 2;
      ellipse(earth, x, y, size, size * .5, random() > .5 ? "#537c481f" : "#fcfbc636");
    }
    for (let i = 0; i < 210; i++) {
      const x = 26 + random() * (width - 52);
      const y = 33 + random() * (height - 66);
      const high = 2 + random() * 4;
      line(earth, [[x - 3, y - 2], [x, y], [x + 1, y - high], [x + 3, y - 2]],
        random() > .25 ? "#567b4944" : "#f7edaa86");
    }
    for (let i = 0; i < 68; i++) {
      const x = 28 + random() * (width - 56);
      const y = 36 + random() * (height - 66);
      if (random() > .22 && x > 90 && x < 874 && y > 108 && y < 483) continue;
      flower(earth, x, y, random() > .35 ? "#f8edc2" : "#d99599", .5);
    }
  }

  function bush(c, x, y, scale, variant) {
    c.save();
    c.translate(x, y);
    c.scale(scale, scale);
    ellipse(c, 4, 9, 27, 11, "#41654335");
    const palette = variant ? ["#52794c", "#719054", "#93ac64"] : ["#426e4d", "#608750", "#87a45b"];
    ellipse(c, -14, 0, 14, 13, palette[0], deeper);
    ellipse(c, 11, -1, 17, 15, palette[0], deeper);
    ellipse(c, -4, -10, 15, 15, palette[1], deeper);
    ellipse(c, 9, -9, 9, 9, palette[1]);
    line(c, [[-19, 0], [-16, -4], [-13, -3]], palette[2], 2.2);
    line(c, [[-9, -13], [-5, -17], [-1, -17]], palette[2], 2.2);
    line(c, [[10, -5], [14, -8], [17, -7]], palette[2], 2.2);
    c.restore();
  }

  function fence(c, y, front) {
    line(c, [[29, y + 10], [931, y + 10]], "#44694445", 13);
    for (const rail of [-8, 3]) {
      line(c, [[29, y + rail], [931, y + rail]], "#6e784d", 6);
      line(c, [[29, y + rail - 1], [931, y + rail - 1]], front ? "#b9a375" : "#d9c596", 4);
    }
    for (let x = 29; x <= 934; x += 24) {
      shape(c, [[x - 4, y + 12], [x - 4, y - 14], [x, y - 18], [x + 4, y - 14], [x + 4, y + 12]],
        front ? "#dfc390" : "#d7c097", "#80805b", 1.25);
      line(c, [[x - 1, y - 12], [x - 1, y + 7]], "#f5dcb044");
    }
  }

  function border() {
    for (const x of [18, 55, 96, 142, 192, 220, 277, 316, 368, 412, 460, 504, 550,
      593, 640, 690, 741, 784, 832, 878, 922, 952]) {
      bush(earth, x, 20 + random() * 18, .79 + random() * .52, x % 2);
      bush(earth, x + random() * 12 - 6, 552 + random() * 12, .72 + random() * .33, x % 2);
    }
    for (let y = 53; y < 560; y += 37) {
      bush(earth, 11 + random() * 11, y, .65 + random() * .38, y % 2);
      bush(earth, 950 - random() * 13, y, .65 + random() * .30, y % 2);
    }
    fence(earth, 36, false);
    fence(earth, 541, true);
    for (const [x, y, scale] of [[40, 107, .77], [32, 235, .62], [37, 476, .75],
      [928, 100, .75], [931, 325, .60], [923, 487, .78]]) bush(earth, x, y, scale, 1);
    for (const x of [30, 930]) {
      line(earth, [[x, 43], [x, 535]], "#7c7954", 9);
      line(earth, [[x, 43], [x, 535]], "#cbb887", 4);
    }
  }

  function stones() {
    paving.forEach(([x, y], index) => {
      const lean = (random() - .5) * 4;
      const points = [[x - 14, y - 2], [x - 8 + lean, y - 8], [x + 7, y - 8 + lean],
        [x + 14, y - 3], [x + 12, y + 5], [x - 5, y + 8], [x - 13, y + 4]];
      shape(earth, points.map(([px, py]) => [px + 1, py + 2]), "#5d73574c");
      shape(earth, points, index % 3 === 0 ? "#d7cba0" : "#c6c3a0", "#8e926c", 1.2);
      line(earth, [[x - 9, y - 2], [x - 5 + lean, y - 5], [x + 5, y - 5 + lean]], "#ede5bc");
    });
  }

  function pots(c, x, y, scale = 1) {
    c.save();
    c.translate(x, y);
    c.scale(scale, scale);
    ellipse(c, 1, 4, 11, 5, "#4563494f");
    shape(c, [[-10,-9], [10,-9], [7,6], [-7,6]], "#b96e50", "#795641", 1.5);
    ellipse(c, 0, -9, 11, 4, "#d98e61", "#795641", 1.2);
    ellipse(c, 0, -9, 7, 2.4, "#5e5438");
    line(c, [[-1,-9], [1,-21]], deeper, 2.3);
    ellipse(c, -4, -15, 5, 2.7, "#6d9454", null, 0, .56);
    ellipse(c, 5, -17, 5, 2.5, "#608947", null, 0, -.54);
    flower(c, 1, -22, "#f7d888", .8);
    c.restore();
  }

  function greenhouse(c) {
    const { x, y, w, h } = features.greenhouse;
    const floor = y + h;
    const frontX = x + 24;
    const right = x + w - 4;
    ellipse(c, x + 111, floor + 1, 114, 18, "#445f474f");
    shape(c, [[x + 2, floor - 18], [frontX, floor + 2], [right + 12, floor + 2],
      [right + 12, y + 16], [x + 2, y + 16]], "#c7c394", "#6b7853");
    box(c, x + 14, y + 16, w - 21, h - 23, "#568371", trim, 3);
    shape(c, [[x + 10, y + 20], [frontX + 4, y + 17], [right, y + 38],
      [right, floor], [frontX, floor], [x + 10, floor - 18]], "#9dc4a5", trim, 3);

    for (let i = 0; i < 6; i++) {
      const px = frontX + 9 + i * 27;
      ellipse(c, px, floor - 17, 14, 7, "#507e63");
      line(c, [[px, floor - 10], [px - 2, floor - 30 + (i % 2) * 6]], "#4d765f", 2);
      ellipse(c, px - 6, floor - 23, 6, 3.2, "#5e9066", null, 0, .32);
      ellipse(c, px + 3, floor - 27, 6, 3.1, "#59845d", null, 0, -.62);
    }
    const ridge = y - 40;
    const eave = y + 35;
    shape(c, [[x + 9, y + 13], [x + 51, ridge], [right - 32, ridge],
      [right, eave], [frontX, eave]], "#beddd0", trim, 2.6);
    shape(c, [[x + 51, ridge], [right - 32, ridge], [right, eave], [frontX, eave]],
      "#a6cebe", trim, 2.4);
    shape(c, [[right - 32, ridge], [right + 8, y + 15], [right, eave]], "#7fac9b", trim, 2);
    for (let i = 0; i <= 5; i++) {
      const t = i / 5;
      const r = x + 51 + t * (w - 87);
      const f = frontX + t * (right - frontX);
      line(c, [[r, ridge + 2], [f, eave], [f, floor]], "#eff1c7", 3.5);
      if (i !== 5) line(c, [[f + 5, eave + 34], [f + 16, eave + 21]], "#e1eee0a1", 2.3);
    }
    line(c, [[x + 11, y + 14], [frontX, eave], [right, eave]], "#edf1ca", 5);
    line(c, [[frontX, floor - 3], [right, floor - 3]], "#e3e7bc", 5);
    line(c, [[x + 12, y + 16], [x + 12, floor - 19]], "#e5ecc9", 3);
    box(c, x + 86, eave + 7, 36, floor - eave - 6, "#abcaba", "#548477", 1);
    line(c, [[x + 90, eave + 10], [x + 90, floor - 4]], "#e8ead1", 3);
    line(c, [[x + 113, eave + 38], [x + 113, eave + 44]], "#587862", 3);
    pots(c, x + 26, floor + 2, .79);
    pots(c, x + 144, floor + 2, .70);
  }

  function shed(c) {
    const { x, y, w, h } = features.shed;
    const floor = y + h;
    ellipse(c, x + 86, floor + 2, 95, 18, "#49634150");
    shape(c, [[x, y + 18], [x + w - 27, y + 18], [x + w, y + 6], [x + w, floor - 15],
      [x + w - 27, floor], [x, floor]], "#a16b4d", "#6b553b", 2.2);
    box(c, x + 1, y + 19, w - 29, h - 20, "#cb9767", "#77583f", 1);
    for (let i = 0; i < 9; i++) {
      const px = x + 7 + i * 14;
      line(c, [[px, y + 24], [px, floor - 3]], "#9e714f", 1.4);
      line(c, [[px + 2, y + 24], [px + 2, floor - 3]], "#e6b987", 1.2);
    }
    line(c, [[x + 1, floor - 3], [x + w - 29, floor - 3]], "#8a6044", 5);
    box(c, x + 19, y + 50, 37, 31, "#83a99b", "#674c37", 1);
    line(c, [[x + 37, y + 51], [x + 37, y + 81]], "#eee0b6", 3);
    line(c, [[x + 20, y + 64], [x + 55, y + 64]], "#eee0b6", 3);
    box(c, x + 18, y + 82, 39, 5, "#8e6045");
    box(c, x + 77, y + 47, 42, h - 48, "#7b9270", "#5a6248", 2);
    line(c, [[x + 85,y + 53],[x + 85,floor - 5]], "#a0a879", 2);
    line(c, [[x + 97,y + 53],[x + 97,floor - 5]], "#627958", 1);
    ellipse(c, x + 110, y + 79, 2.7, 2.7, "#f7cb81");

    const ridge = y - 38;
    shape(c, [[x - 13, y + 35], [x + 35, ridge], [x + w - 29, ridge], [x + w + 9, y + 4],
      [x + w - 13, y + 35]], "#b76e51", "#754f3d", 3);
    shape(c, [[x + w - 29, ridge], [x + w + 9, y + 4], [x + w - 13, y + 35]],
      "#a05b46", "#744e3d", 2);
    for (let i = 1; i < 6; i++) {
      const t = i / 6;
      line(c, [[x + 35 - 48*t, ridge + 73*t], [x + w - 29 + 16*t, ridge + 73*t]],
        i % 2 === 0 ? "#db8a64" : "#97573e", 2);
    }
    line(c, [[x - 12, y + 36], [x + w - 13, y + 36]], "#e7b384", 5);
    pots(c, x + 14, floor + 3, .88);
    pots(c, x + 145, floor + 2, .72);
  }

  function bed(c, type) {
    const { x, y, w, h } = features[type];
    const flowers = type === "flowers";
    const palette = ["#e6a19c", "#d894ae", "#ffda8b", "#faedc1"];
    const bedRandom = seeded(x);
    ellipse(c, x + w / 2 + 5, y + h - 5, w * .55, 16, "#4e694637");
    box(c, x, y + 6, w, h - 5, "#946544", "#6d5f3b", 7);
    box(c, x, y, w, h - 6, "#d4a675", "#805f43", 7);
    box(c, x + 7, y + 7, w - 14, h - 20, "#77553c", "#a67451");
    line(c, [[x + 10, y + h - 10], [x + w - 10, y + h - 10]], "#edc495", 2);
    for (let row = 0; row < 3; row++) {
      const py = y + 17 + row * 15;
      line(c, [[x + 13, py + 2], [x + w - 12, py + 2]], "#9d704d", 1.5);
      for (let i = 0; i < 7; i++) {
        const px = x + 16 + i * 20 + bedRandom() * 5;
        const cy = py + bedRandom() * 4;
        if (flowers) {
          line(c, [[px - 4, cy + 1], [px, cy + 5], [px + 5, cy + 1]], "#80a254", 2.5);
          flower(c, px, cy, palette[Math.floor(bedRandom() * palette.length)], .95);
        } else {
          ellipse(c, px, cy, 5, 4.3, "#527345");
          ellipse(c, px - 2, cy - 2, 4, 3, "#8fa65b");
          ellipse(c, px + 2, cy + 1, 4, 3, "#79984d");
          if (row === 0 || i % 3 === 1) ellipse(c, px + 2, cy + 1, 2.3, 2.4, "#d78358");
        }
      }
    }
  }

  function tree(c) {
    const { x, y, w, h } = features.tree;
    const cx = x + w / 2;
    const base = y + h - 4;
    ellipse(c, cx + 9, base - 6, 49, 18, "#5170484a");
    shape(c, [[cx - 9, base], [cx - 5, base - 40], [cx - 13, base - 59], [cx - 6, base - 61],
      [cx + 4, base - 48], [cx + 10, base - 65], [cx + 17, base - 62],
      [cx + 9, base - 40], [cx + 11, base]], "#946749", "#6a583b", 2);
    line(c, [[cx - 4, base - 5], [cx + 1, base - 36]], "#ca9966", 2);
    const canopy = [[-46,-65,23],[-36,-84,26],[-18,-99,27],[12,-98,31],[38,-85,24],
      [46,-63,22],[22,-55,24],[-6,-55,28],[-29,-58,22],[-13,-78,31],[16,-77,28]];
    for (const [dx, dy, radius] of canopy) {
      const color = dy < -88 ? "#86a05e" : dy < -70 ? "#769651" : "#6a884e";
      ellipse(c, cx + dx, base + dy, radius, radius * .85, color, "#53794b", 1.4);
    }
    for (const [dx, dy] of [[-29,-87],[-9,-100],[15,-96],[37,-83],[-44,-67],[-23,-73],[4,-72],[25,-66]]) {
      line(c, [[cx + dx - 4, base + dy], [cx + dx, base + dy - 4], [cx + dx + 5, base + dy - 3]], "#aabc71", 2.5);
    }
    for (const [dx, dy] of [[-39,-74],[-15,-87],[-4,-61],[12,-83],[38,-67],[24,-95],[32,-53]]) {
      ellipse(c, cx + dx, base + dy, 3.7, 3.6, "#bc7057", "#8b6044", .8);
      ellipse(c, cx + dx - 1, base + dy - 1, 1.4, 1.3, "#e9a47e");
    }
  }

  function fountain(c) {
    const { x, y, w, h } = features.fountain;
    const cx = x + w / 2, floor = y + h;
    ellipse(c, cx + 3, floor + 1, 25, 9, "#536f4c51");
    ellipse(c, cx, floor - 2, 25, 9, "#b2b699", "#777c62");
    ellipse(c, cx, floor - 9, 25, 12, "#d4d0b4", "#878d72");
    ellipse(c, cx, floor - 11, 20, 8, "#77b7b1", "#658f89", 1.5);
    ellipse(c, cx + 1, floor - 12, 10, 4, "#99cec5", "#c5e1d3", 1);
    line(c, [[cx, floor - 12], [cx, floor - 21], [cx - 3, floor - 25], [cx - 6, floor - 23]],
      "#c9e6d5", 2);
    line(c, [[cx + 4, floor - 13], [cx + 6, floor - 16]], "#e1eee0", 1.9);
  }

  grass();
  stones();
  border();

  function sceneryLayer(y, left, top, w, h, draw) {
    const tile = document.createElement("canvas");
    tile.width = w;
    tile.height = h;
    const paint = tile.getContext("2d");
    paint.translate(-left, -top);
    draw(paint);
    return { y, draw: (c) => c.drawImage(tile, left, top) };
  }

  const scenery = [
    sceneryLayer(170, 395, 26, 160, 155, tree),
    sceneryLayer(195, 660, 30, 218, 198, shed),
    sceneryLayer(216, 92, 33, 248, 212, greenhouse),
    sceneryLayer(432, 88, 352, 185, 101, (c) => bed(c, "flowers")),
    sceneryLayer(434, 467, 390, 68, 61, fountain),
    sceneryLayer(462, 685, 379, 195, 104, (c) => bed(c, "vegetables")),
  ];

  function hole(c, x, y, age, progress) {
    c.save();
    c.translate(x, y);
    const scale = Math.min(1, .66 + age * 3);
    c.scale(scale, scale);
    ellipse(c, 1, 4, 23, 13, "#55784474");
    ellipse(c, 0, 0, 22, 13, "#c2945a", "#8b6a45", 1.8);
    ellipse(c, 0, 1, 15.5, 8.6, "#69462f", "#9d7046", 2);
    ellipse(c, 0, 2, 12 * (1 - progress * .72), 5.2 * (1 - progress * .7), "#493729");
    for (const [dx, dy, size] of [[-18,-1,2.4],[-11,-8,2],[-12,8,2.3],[13,7,2.5],[17,-4,2.8],[5,-10,1.8]]) {
      ellipse(c, dx, dy, size, size * .68, "#e1ae6d");
    }
    c.restore();
  }

  function patch(c, spot, elapsed) {
    const age = elapsed - spot.filled;
    if (age >= 7) return;
    c.save();
    c.globalAlpha = Math.min(1, (7 - age) / 3);
    ellipse(c, spot.x, spot.y, 19, 10, "#9d7e50", "#947348");
    line(c, [[spot.x - 12, spot.y + 2], [spot.x - 2, spot.y + 4], [spot.x + 12, spot.y + 1]], "#b7955f", 2);
    c.restore();
  }

  function dirt(c, x, y, time, direction, count) {
    for (let i = 0; i < count; i++) {
      const t = (time * 2.25 + i / count) % 1;
      const px = x + direction * (6 + i * 2.1) * t;
      const py = y - Math.sin(t * Math.PI) * (8 + 4 * (i % 3)) + t * (i % 5 - 2);
      ellipse(c, px, py, 1 + (i % 3) * .63, 1 + (i % 2) * .68, i % 2 ? "#9a633d" : "#d19d62");
    }
  }

  function figure(c, who, actor, frame, lean = 0) {
    const image = sprites[who];
    const human = who.startsWith("gardener");
    ellipse(c, actor.x + 2, actor.y + 1, human ? 16 : 20, human ? 5.5 : 6, "#354a3655");
    c.save();
    c.translate(actor.x, actor.y);
    c.scale(actor.face, 1);
    c.rotate(lean);
    const size = human ? 100 : 75;
    if (image.complete && image.naturalWidth) {
      c.drawImage(image, (frame % 3) * 192, Math.floor(frame / 3) * 192, 192, 192,
        -size / 2, -size * 179 / 192, size, size);
    }
    c.restore();
  }

  function player(round) {
    const dog = round.dog;
    let frame = dog.moving ? (Math.floor(round.elapsed * 16) % 2 + 1) : 0;
    let lean = 0;
    if (dog.dig) {
      const phase = dog.dig.length - dog.dig.remaining;
      frame = 3 + Math.floor(phase * 16) % 3;
      dirt(ctx, dog.dig.x + dog.face * 3, dog.dig.y, phase, -dog.face, 7);
    } else if (dog.action?.kind === "drink") {
      frame = 3;
      lean = .08 + Math.sin(round.elapsed * 29) * .075;
      const { x, y } = dog.action.point;
      for (let i = 0; i < 4; i++) {
        const phase = (round.elapsed * 3 + i * .25) % 1;
        ellipse(ctx, x + Math.sin(i * 2) * phase * 14, y - 10 - Math.sin(Math.PI * phase) * 9,
          1.6, 1.4, "#d1f3db");
      }
    } else if (dog.action?.kind === "mark") {
      lean = -.09;
      const post = dog.action.point;
      for (let i = 0; i < 3; i++) {
        const phase = (round.elapsed * 4 + i / 3) % 1;
        ellipse(ctx, dog.x + (post.fenceX - dog.x) * phase,
          dog.y + (post.fenceY - 12 - dog.y) * phase - Math.sin(Math.PI * phase) * 5,
          1.6, 1.9, "#edd88a");
      }
    }
    figure(ctx, round.dogName, dog, frame, lean);
    const barkAge = round.elapsed - dog.barkAt;
    if (barkAge < .31) {
      ctx.save();
      ctx.translate(dog.x, dog.y - (dog.dig ? 14 : 27));
      ctx.scale(dog.face, 1);
      ctx.globalAlpha = 1 - barkAge / .31;
      const shift = barkAge * 35;
      line(ctx, [[28 + shift,-5], [34 + shift,-12]], "#fff4d0", 2.4);
      line(ctx, [[32 + shift,2], [40 + shift,0]], "#fff4d0", 2.4);
      ctx.restore();
    }
  }

  function worker(round) {
    const person = round.gardener;
    const job = person.job;
    let who = "gardener";
    let frame = person.moving ? (Math.floor(round.elapsed * 9) % 2 + 1) : 0;
    if (job?.kind === "clean") {
      who = "gardener-actions";
      frame = job.progress > 0 ? 2 + Math.floor(job.progress * 7) % 2 :
        Math.floor(round.elapsed * 9) % 2;
    } else if (job?.kind === "throw" && job.progress > 0) {
      who = "gardener-actions";
      frame = 4;
    } else if (round.elapsed < (person.throwUntil ?? 0)) {
      who = "gardener-actions";
      frame = 5;
    } else if (job?.kind === "fill" && job.progress > 0) {
      const cycle = job.progress * 2.2;
      frame = 3 + Math.floor(cycle * 3) % 3;
      if (frame === 5) dirt(ctx, job.point.x, job.point.y, job.progress, person.face, 6);
    }
    figure(ctx, who, person, frame);
    if (round.elapsed < person.lookUntil) {
      line(ctx, [[person.x + 5, person.y - 101], [person.x + 4, person.y - 92]], "#fff4d0", 3);
      ellipse(ctx, person.x + 4, person.y - 87, 1.8, 1.8, "#fff4d0");
    }
  }

  function fenceMarks(round) {
    const clean = round.gardener.job;
    for (const post of posts) {
      const wet = round.mark === post;
      const ready = round.dog.canMark && !round.mark;
      const { fenceX: x, fenceY: y } = post;
      ellipse(ctx, x + 3, y + 3, 10, 5, "#4e644b49");
      shape(ctx, [[x - 6, y], [x - 6, y - 58], [x, y - 64], [x + 6, y - 58], [x + 6, y]],
        "#e1c393", "#7c7954", 1.8);
      line(ctx, [[x - 2, y - 55], [x - 2, y - 5]], "#f2dbac", 1.4);
      box(ctx, x - 6, y - 39, 12, 9,
        wet ? "#c39a4c" : "#b9a375", ready ? "#f8e2a2" : "#806d4d", 3);
      if (!wet) continue;
      const remaining = clean?.kind === "clean" ? 1 - clean.progress / GardenGame.cleanTime : 1;
      ellipse(ctx, x, y - 12, 4, 12 * remaining + 2, "#9d743da6");
      if (clean?.kind === "clean" && clean.progress > 0) {
        const sparkle = y - 50 + Math.sin(round.elapsed * 14) * 9;
        line(ctx, [[x - 4, sparkle], [x + 4, sparkle]], "#e3efc9", 2);
        line(ctx, [[x, sparkle - 4], [x, sparkle + 4]], "#e3efc9", 2);
      }
    }
  }

  function tennisBall(round, shadowOnly = false) {
    const ball = round.ball;
    if (!ball) return;
    if (shadowOnly) {
      if (!ball.target) return;
      const { x, y } = ball.target;
      const pulse = (Math.sin(round.elapsed * 11) + 1) * 2.4;
      ellipse(ctx, x, y, 18 + pulse, 10 + pulse * .6, "#f5f69b38", "#fff4b7", 2.2);
      return;
    }
    if (ball.stage === "found" && round.gardener.job?.kind === "throw" && round.gardener.job.progress > .12) return;
    const { x, y, height = 0 } = ballPosition(round);
    const lift = height || (ball.stage === "found" ? 5 + Math.sin(round.elapsed * 8) * 2 : 5);
    ellipse(ctx, x + 1, y + 2, 7, 3.5, "#47573865");
    ellipse(ctx, x, y - lift, 7, 7, "#c3db63", "#657240", 1.5);
    ctx.beginPath();
    ctx.arc(x - 1, y - lift - 2, 4, .45, 2.37);
    ctx.strokeStyle = "#f4f4c4";
    ctx.lineWidth = 1.3;
    ctx.stroke();
  }

  function draw(round) {
    ctx.drawImage(background, 0, 0);
    fenceMarks(round);
    for (const spot of round.patches) patch(ctx, spot, round.elapsed);
    for (const spot of round.holes) {
      const job = round.gardener.job;
      const progress = job?.point === spot ? job.progress / fillTime : 0;
      hole(ctx, spot.x, spot.y, round.elapsed - spot.born, progress);
    }
    tennisBall(round, true);
    const layers = [...scenery, { y: round.dog.y, draw: () => player(round) },
      { y: round.gardener.y, draw: () => worker(round) }];
    layers.sort((a, b) => a.y - b.y);
    for (const layer of layers) layer.draw(ctx);
    if (round.dog.dryDigs >= drinkAfter && !round.dog.action) {
      const x = features.fountain.x + features.fountain.w / 2;
      const y = features.fountain.y - 10 + Math.sin(round.elapsed * 5) * 3;
      shape(ctx, [[x, y - 10], [x - 6, y - 1], [x - 4, y + 4],
        [x, y + 6], [x + 4, y + 4], [x + 6, y - 1]], "#a3dde3", "#345d66", 1.8);
      line(ctx, [[x - 2, y + 1], [x - 1, y + 3]], "#e8fafa", 1.6);
    }
    tennisBall(round);
  }

  return { draw };
})();
