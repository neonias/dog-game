"use strict";

const GardenGame = (() => {
  const width = 960;
  const height = 560;
  const bounds = { left: 44, top: 57, right: 916, bottom: 522 };
  const features = {
    greenhouse: { x: 112, y: 82, w: 194, h: 132, roof: 34 },
    shed: { x: 680, y: 77, w: 163, h: 117, roof: 36 },
    flowers: { x: 102, y: 361, w: 154, h: 70 },
    vegetables: { x: 700, y: 389, w: 158, h: 71 },
    tree: { x: 452, y: 122, w: 48, h: 39 },
    fountain: { x: 479, y: 400, w: 39, h: 32 },
  };
  const paving = [
    [204, 227], [222, 251], [245, 271], [272, 283], [303, 289], [335, 291],
    [368, 291], [401, 292], [434, 292], [467, 291], [500, 289], [533, 285],
    [566, 280], [598, 272], [630, 260], [660, 246], [688, 229], [712, 212],
    [513, 319], [511, 349], [505, 376],
  ];
  const duration = 60;
  const goal = 5;
  const digTime = 0.47;
  const quickDigTime = 0.27;
  const fillTime = 3.3;
  const drinkAfter = 3;
  const cleanTime = 2.4;
  const fetchTime = 5;
  const flightTime = 0.85;
  const fountain = { x: 498, y: 416 };
  const posts = [
    { x: 70, y: 189, fenceX: 30, fenceY: 189 },
    { x: 70, y: 460, fenceX: 30, fenceY: 460 },
    { x: 890, y: 228, fenceX: 930, fenceY: 228 },
    { x: 890, y: 466, fenceX: 930, fenceY: 466 },
  ];
  const landingSpots = [
    [83, 305], [319, 466], [427, 369], [613, 465], [865, 330], [590, 92], [348, 153],
    [600, 330], [878, 245], [372, 255], [576, 375], [752, 310], [80, 450], [490, 483],
  ].map(([x, y]) => ({ x, y }));
  const dogSpeed = 191;
  const gardenerSpeed = 68;
  const reach = 20;
  const gridStep = 16;
  const clearance = 9;
  const holesApart = 57;
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  function walkable(x, y, margin = clearance) {
    if (x < bounds.left + margin || x > bounds.right - margin ||
        y < bounds.top + margin || y > bounds.bottom - margin) return false;
    return Object.values(features).every((item) =>
      x < item.x - margin || x > item.x + item.w + margin ||
      y < (item.roof ?? item.y) - margin || y > item.y + item.h + margin);
  }

  function clearRoute(from, to) {
    const steps = Math.ceil(distance(from, to) / 3);
    for (let n = 1; n <= steps; n++) {
      const t = n / steps;
      if (!walkable(from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t)) return false;
    }
    return true;
  }

  const nodes = [];
  const nodeAt = new Map();
  for (let y = bounds.top + gridStep; y < bounds.bottom; y += gridStep) {
    for (let x = bounds.left + gridStep; x < bounds.right; x += gridStep) {
      if (!walkable(x, y)) continue;
      const node = { x, y, neighbors: [] };
      nodes.push(node);
      nodeAt.set(x + "," + y, node);
    }
  }
  for (const node of nodes) {
    for (const [dx, dy] of [[gridStep, 0], [-gridStep, 0], [0, gridStep], [0, -gridStep]]) {
      const neighbor = nodeAt.get((node.x + dx) + "," + (node.y + dy));
      if (neighbor && clearRoute(node, neighbor)) node.neighbors.push(neighbor);
    }
  }

  function closestNode(point) {
    let best;
    let shortest = Infinity;
    for (const node of nodes) {
      const cost = Math.abs(node.x - point.x) + Math.abs(node.y - point.y);
      if (cost >= shortest || !clearRoute(point, node)) continue;
      best = node;
      shortest = cost;
    }
    return best;
  }

  function findRoute(from, to) {
    if (clearRoute(from, to)) return [to];
    const start = closestNode(from);
    const end = closestNode(to);
    if (!start || !end) return [];
    const frontier = [start];
    const previous = new Map([[start, null]]);
    for (let index = 0; index < frontier.length; index++) {
      const node = frontier[index];
      if (node === end) break;
      for (const next of node.neighbors) {
        if (previous.has(next)) continue;
        previous.set(next, node);
        frontier.push(next);
      }
    }
    if (!previous.has(end)) return [];
    const route = [to];
    for (let node = end; node; node = previous.get(node)) route.push(node);
    route.reverse();

    const waypoints = [];
    let last = from;
    for (let next = 0; next < route.length; next++) {
      while (next + 1 < route.length && clearRoute(last, route[next + 1])) next++;
      last = route[next];
      waypoints.push(last);
    }
    return waypoints;
  }

  function create(dogName) {
    return {
      dogName, elapsed: 0, holes: [], patches: [], dug: 0, filled: 0, finished: false,
      ball: null, nextToyDig: 3, fetchDog: 0, fetchGardener: 0, mark: null, notice: null,
      dog: { x: 361, y: 354, face: 1, moving: false, dig: null, action: null, barkAt: -Infinity,
        dryDigs: 0, quickDigs: 0, canMark: false },
      gardener: { x: 612, y: 216, face: -1, moving: false, job: null, lookUntil: 0, listenAt: 0 },
    };
  }

  function notice(round, text) {
    round.notice = { text, until: round.elapsed + 2.15 };
  }

  function interaction(round) {
    const dog = round.dog;
    if (distance(dog, fountain) <= 61) {
      return dog.dryDigs >= drinkAfter
        ? { kind: "drink", point: fountain, label: "Drink at the fountain" }
        : { label: "Dig " + (drinkAfter - dog.dryDigs) + " more to get thirsty" };
    }
    const post = posts.find((point) => distance(dog, point) <= 36);
    if (!post) return null;
    if (round.mark) return { label: "Gardener is cleaning a post" };
    if (!dog.canMark) return { label: "Take a drink before marking a post" };
    return { kind: "mark", point: post, label: "Mark this fence post" };
  }

  function interact(round) {
    const dog = round.dog;
    if (round.finished || dog.dig || dog.action) return false;
    const use = interaction(round);
    if (!use?.kind) return false;
    dog.action = { kind: use.kind, point: use.point, remaining: 0.6 };
    dog.moving = false;
    const facing = use.point.fenceX ?? use.point.x;
    if (Math.abs(facing - dog.x) > 2) dog.face = Math.sign(facing - dog.x);
    return true;
  }

  function bark(round) {
    const { dog, gardener, elapsed } = round;
    if (round.finished || elapsed - dog.barkAt + 1e-8 < 0.4) return false;
    dog.barkAt = elapsed;
    if (elapsed < gardener.listenAt || distance(dog, gardener) > 252) return true;
    if (gardener.job && (gardener.job.kind !== "fill" || gardener.job.progress > 0)) return true;
    gardener.lookUntil = elapsed + 1.15;
    gardener.listenAt = elapsed + 5;
    if (Math.abs(dog.x - gardener.x) > 2) gardener.face = Math.sign(dog.x - gardener.x);
    notice(round, "The gardener heard you!");
    return true;
  }

  function beginDig(round) {
    const dog = round.dog;
    if (round.finished || dog.dig || dog.action) return "";
    const x = dog.x + dog.face * 13;
    const y = dog.y + 2;
    if (!walkable(x, y, 15) ||
        paving.some(([px, py]) => Math.hypot((px - x) * 0.75, py - y) < 14)) {
      return "Find a patch of grass";
    }
    if (round.holes.some((hole) => distance({ x, y }, hole) < holesApart)) {
      return "Dig a little farther away";
    }
    const length = dog.quickDigs ? quickDigTime : digTime;
    if (dog.quickDigs) dog.quickDigs--;
    dog.dig = { x, y, length, remaining: length };
    dog.moving = false;
    return "";
  }

  function moveDog(round, dx, dy, dt) {
    const dog = round.dog;
    dog.moving = false;
    if (dog.action) {
      dog.action.remaining -= dt;
      if (dog.action.remaining > 0) return;
      if (dog.action.kind === "drink") {
        dog.dryDigs = 0;
        dog.quickDigs = 2;
        dog.canMark = true;
        notice(round, "Refreshed! Your next two digs are quicker.");
      } else {
        round.mark = dog.action.point;
        dog.canMark = false;
        notice(round, "The gardener is getting the cleaning rug.");
      }
      dog.action = null;
      return;
    }
    if (dog.dig) {
      dog.dig.remaining -= dt;
      if (dog.dig.remaining <= 0) {
        const { x, y } = dog.dig;
        round.holes.push({ x, y, born: round.elapsed });
        round.patches = round.patches.filter((patch) => distance(patch, dog.dig) > 24);
        round.dug++;
        dog.dryDigs = Math.min(drinkAfter, dog.dryDigs + 1);
        if (!round.ball && round.dug >= round.nextToyDig && round.elapsed < duration - 13) {
          round.ball = { x, y, stage: "found" };
          round.nextToyDig = round.dug + 5;
          notice(round, "Tennis ball! The gardener is coming to throw it.");
        }
        dog.dig = null;
      }
      return;
    }
    const length = Math.hypot(dx, dy);
    if (!length) return;
    if (dx) dog.face = Math.sign(dx);

    const x = dog.x + dx / length * dogSpeed * dt;
    const y = dog.y + dy / length * dogSpeed * dt;
    if (walkable(x, dog.y)) {
      dog.moving ||= x !== dog.x;
      dog.x = x;
    }
    if (walkable(dog.x, y)) {
      dog.moving ||= y !== dog.y;
      dog.y = y;
    }
  }

  function followRoute(gardener, route, dt) {
    let remaining = dt * gardenerSpeed;
    while (remaining > 0 && route.length) {
      const waypoint = route[0];
      const gap = distance(gardener, waypoint);
      const step = Math.min(remaining, gap);
      if (step > 0) {
        const x = waypoint.x - gardener.x;
        if (Math.abs(x) > 2) gardener.face = Math.sign(x);
        gardener.x += x * step / gap;
        gardener.y += (waypoint.y - gardener.y) * step / gap;
        gardener.moving = true;
        remaining -= step;
      }
      if (step >= gap) route.shift();
    }
  }

  function chooseJob(round) {
    const { gardener, ball, mark } = round;
    const active = gardener.job;
    if (active && active.kind !== "fill") return active;
    if (active?.progress > 0) return active;
    let kind = "fill";
    let point;
    if (ball?.stage === "found") {
      kind = "throw";
      point = ball;
    } else if (mark) {
      kind = "clean";
      point = mark;
    } else if (active) {
      return active;
    } else {
      let nearest = Infinity;
      for (const hole of round.holes) {
        const gap = distance(gardener, hole);
        if (gap >= nearest) continue;
        nearest = gap;
        point = hole;
      }
    }
    if (!point) return null;
    return { kind, point, progress: 0, route: findRoute(gardener, point) };
  }

  function launch(round) {
    const { gardener, dog, ball, elapsed } = round;
    const ranked = [...landingSpots].sort((a, b) => {
      const cost = (point) => Math.abs(distance(dog, point) - 320) +
        Math.abs(distance(gardener, point) - 255) * 0.6;
      return cost(a) - cost(b);
    });
    const target = ranked.find((point) => {
      const route = findRoute(dog, point);
      let total = 0;
      for (let i = 0; i < route.length; i++) total += distance(i ? route[i - 1] : dog, route[i]);
      return route.length && total < dogSpeed * 3.2;
    }) ?? ranked[0];
    gardener.face = target.x < gardener.x ? -1 : 1;
    Object.assign(ball, { stage: "flying", started: elapsed, target,
      x: gardener.x + gardener.face * 13, y: gardener.y,
    });
    gardener.throwUntil = elapsed + 0.38;
    notice(round, "Fetch! Chase the landing circle.");
  }

  function advanceGardener(round, dt) {
    const { gardener } = round;
    gardener.moving = false;
    if (round.elapsed < gardener.lookUntil || round.elapsed < (gardener.throwUntil ?? 0)) return;
    if (round.ball?.stage === "found" && round.elapsed > duration - fetchTime - 0.7) {
      round.ball = null;
      if (gardener.job?.kind === "throw") gardener.job = null;
    }
    const job = gardener.job = chooseJob(round);
    if (!job) return;
    const { point, kind } = job;
    const close = distance(gardener, point) <= (kind === "clean" ? 9 : reach);
    if (!close || !clearRoute(gardener, point)) {
      followRoute(gardener, job.route, dt);
      return;
    }
    const facing = point.fenceX ?? point.x;
    if (Math.abs(facing - gardener.x) > 2) gardener.face = Math.sign(facing - gardener.x);
    job.progress += dt;
    if (kind === "fill") {
      if (job.progress < fillTime) return;
      round.holes.splice(round.holes.indexOf(point), 1);
      round.patches.push({ x: point.x, y: point.y, filled: round.elapsed });
      round.filled++;
    } else if (kind === "clean") {
      if (job.progress < cleanTime) return;
      round.mark = null;
      notice(round, "Fence cleaned. The gardener has his spade again.");
    } else {
      if (job.progress < 0.53) return;
      launch(round);
    }
    gardener.job = null;
  }

  function ballPosition(round) {
    const { ball, elapsed } = round;
    if (ball.stage !== "flying") return ball;
    const t = Math.min(1, (elapsed - ball.started) / flightTime);
    return {
      x: ball.x + (ball.target.x - ball.x) * t,
      y: ball.y + (ball.target.y - ball.y) * t,
      height: (1 - t) * 22 + 260 * t * (1 - t),
      t,
    };
  }

  function resolveFetch(round) {
    const { elapsed, ball, dog } = round;
    if (ball?.stage !== "flying") return;
    if (elapsed - ball.started >= fetchTime - 1e-8) {
      round.fetchGardener++;
      round.ball = null;
      notice(round, "Time’s up. Point to the gardener.");
      return;
    }
    const place = ballPosition(round);
    if (place.t > 0.7 && place.height <= 27 && distance(dog, place) <= 23) {
      round.fetchDog++;
      round.ball = null;
      notice(round, "Caught it! +1 fetch point.");
    }
  }

  function update(round, dx, dy, dt) {
    if (round.finished) return;
    const step = Math.min(dt, duration - round.elapsed);
    round.elapsed += step;
    moveDog(round, dx, dy, step);
    advanceGardener(round, step);
    resolveFetch(round);
    if (duration - round.elapsed < 0.000001) {
      round.elapsed = duration;
      round.finished = true;
    }
  }

  return { width, height, bounds, features, paving, duration, goal, digTime, fillTime, drinkAfter,
    cleanTime, fetchTime, posts, create, update, beginDig, interaction, interact, bark, ballPosition,
    walkable, clearRoute, findRoute };
})();

if (typeof module !== "undefined" && module.exports) module.exports = GardenGame;
