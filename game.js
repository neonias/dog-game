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
    birdbath: { x: 479, y: 400, w: 39, h: 32 },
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
  const fillTime = 3.3;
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
      dog: { x: 361, y: 354, face: 1, moving: false, dig: null, barkAt: -Infinity },
      gardener: { x: 612, y: 216, face: -1, moving: false, target: null, route: [], filling: 0 },
    };
  }

  function beginDig(round) {
    const dog = round.dog;
    if (round.finished || dog.dig) return "";
    const x = dog.x + dog.face * 13;
    const y = dog.y + 2;
    if (!walkable(x, y, 15) ||
        paving.some(([px, py]) => Math.hypot((px - x) * 0.75, py - y) < 14)) {
      return "Find a patch of grass";
    }
    if (round.holes.some((hole) => distance({ x, y }, hole) < holesApart)) {
      return "Dig a little farther away";
    }
    dog.dig = { x, y, remaining: digTime };
    dog.moving = false;
    return "";
  }

  function moveDog(round, dx, dy, dt) {
    const dog = round.dog;
    dog.moving = false;
    if (dog.dig) {
      dog.dig.remaining -= dt;
      if (dog.dig.remaining <= 0) {
        const { x, y } = dog.dig;
        round.holes.push({ x, y, born: round.elapsed });
        round.patches = round.patches.filter((patch) => distance(patch, dog.dig) > 24);
        round.dug++;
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

  function advanceGardener(round, dt) {
    const gardener = round.gardener;
    gardener.moving = false;
    if (!gardener.target) {
      let nearest = Infinity;
      for (const hole of round.holes) {
        const gap = distance(gardener, hole);
        if (gap >= nearest) continue;
        nearest = gap;
        gardener.target = hole;
      }
      if (!gardener.target) return;
      gardener.route = findRoute(gardener, gardener.target);
    }

    const hole = gardener.target;
    if (distance(gardener, hole) <= reach && clearRoute(gardener, hole)) {
      if (Math.abs(hole.x - gardener.x) > 2) gardener.face = Math.sign(hole.x - gardener.x);
      gardener.filling += dt;
      if (gardener.filling < fillTime) return;

      round.holes.splice(round.holes.indexOf(hole), 1);
      round.patches.push({ x: hole.x, y: hole.y, filled: round.elapsed });
      round.filled++;
      gardener.target = null;
      gardener.filling = 0;
      gardener.route = [];
      return;
    }

    let remaining = dt * gardenerSpeed;
    while (remaining > 0 && gardener.route.length) {
      const waypoint = gardener.route[0];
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
      if (step >= gap) gardener.route.shift();
    }
  }

  function update(round, dx, dy, dt) {
    if (round.finished) return;
    const step = Math.min(dt, duration - round.elapsed);
    round.elapsed += step;
    moveDog(round, dx, dy, step);
    advanceGardener(round, step);
    if (duration - round.elapsed < 0.000001) {
      round.elapsed = duration;
      round.finished = true;
    }
  }

  return { width, height, bounds, features, paving, duration, goal, digTime, fillTime,
    create, update, beginDig, walkable, clearRoute, findRoute };
})();

if (typeof module !== "undefined" && module.exports) module.exports = GardenGame;
