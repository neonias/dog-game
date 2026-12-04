"use strict";

(() => {
  const view = Object.fromEntries(
    ["garden", "pause", "pause-label", "sound", "player-pic", "player-name", "hole-count", "time",
      "overlay", "overlay-title", "overlay-instructions", "dog-picker", "start", "change-dog",
      "feedback", "touch-dig", "touch-bark"].map((id) => [id, document.getElementById(id)]),
  );
  const dogChoices = [...view["dog-picker"].querySelectorAll("[data-dog]")];
  const indicators = [...document.querySelectorAll(".holes i")];
  const directionKeys = new Set(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]);
  const keys = new Set();
  const pointers = new Map();
  const names = { ela: "Ela", penny: "Penny" };
  let dog = "ela";
  let round = GardenGame.create(dog);
  let mode = "select";
  let messageUntil = 0;
  let previousTime;
  let carry = 0;
  let lastCount;
  let lastSeconds;

  function choose(name) {
    dog = name;
    round = GardenGame.create(dog);
    for (const button of dogChoices) {
      button.setAttribute("aria-pressed", String(button.dataset.dog === dog));
    }
    view["player-name"].textContent = names[dog];
    view["player-pic"].src = "assets/" + dog + "-portrait.png";
    updateScore();
  }

  function updateScore() {
    const count = round.holes.length;
    const seconds = Math.ceil(GardenGame.duration - round.elapsed);
    if (count !== lastCount) {
      view["hole-count"].textContent = count + " / " + GardenGame.goal;
      indicators.forEach((indicator, i) => indicator.classList.toggle("open", i < count));
      lastCount = count;
    }
    if (seconds !== lastSeconds) {
      view.time.textContent = Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
      view.time.classList.toggle("urgent", seconds <= 10);
      lastSeconds = seconds;
    }
  }

  function setMode(nextMode, focus = false) {
    mode = nextMode;
    keys.clear();
    pointers.clear();
    carry = 0;
    view.feedback.hidden = true;
    const playing = mode === "play";
    GardenAudio.setPlaying(playing);
    const paused = mode === "paused";
    const selecting = mode === "select";
    view.pause.disabled = !(playing || paused);
    view.pause.classList.toggle("resume", paused);
    view["pause-label"].textContent = paused ? "Resume" : "Pause";
    view.overlay.hidden = playing;
    view["dog-picker"].hidden = !selecting;
    view["change-dog"].hidden = mode !== "finished";

    if (selecting) {
      view["overlay-title"].textContent = "Choose your dog";
      view["overlay-instructions"].textContent = "Keep five holes open when the minute is up.";
      view.start.textContent = "Start digging";
    } else if (paused) {
      view["overlay-title"].textContent = "Paused";
      view["overlay-instructions"].textContent = "Take a breather. Your holes will wait.";
      view.start.textContent = "Resume";
    } else if (mode === "finished") {
      const won = round.holes.length >= GardenGame.goal;
      view["overlay-title"].textContent = won ? names[dog] + " wins!" : "The gardener wins";
      const count = round.holes.length;
      const holes = count === 1 ? " hole" : " holes";
      view["overlay-instructions"].textContent =
        names[dog] + " dug " + round.dug + " and kept " + count + holes + " open.";
      view.start.textContent = "Play again";
    }
    if (focus) {
      if (playing) {
        view.garden.tabIndex = -1;
        view.garden.focus({ preventScroll: true });
      } else {
        view.start.focus({ preventScroll: true });
      }
    }
  }

  function togglePause() {
    if (mode === "play") setMode("paused", true);
    else if (mode === "paused") setMode("play", true);
  }

  function dig() {
    if (mode !== "play" || round.dog.dig) return;
    const message = GardenGame.beginDig(round);
    if (!message) {
      view.feedback.hidden = true;
      GardenAudio.dig();
      return;
    }
    view.feedback.textContent = message;
    view.feedback.hidden = false;
    messageUntil = round.elapsed + 1.65;
  }

  function bark() {
    if (mode !== "play" || round.elapsed - round.dog.barkAt < 0.4) return;
    round.dog.barkAt = round.elapsed;
    GardenAudio.bark(round.dogName);
  }

  for (const button of dogChoices) {
    button.addEventListener("click", () => choose(button.dataset.dog));
  }
  view.start.addEventListener("click", () => {
    if (mode !== "paused") {
      choose(dog);
      GardenAudio.rewind();
    }
    setMode("play", true);
  });
  view["change-dog"].addEventListener("click", () => {
    choose(dog);
    setMode("select");
    dogChoices.find((button) => button.dataset.dog === dog).focus({ preventScroll: true });
  });
  view.pause.addEventListener("click", togglePause);
  view.sound.hidden = !GardenAudio.available;
  view.sound.addEventListener("click", () => {
    const enabled = GardenAudio.toggle();
    view.sound.setAttribute("aria-pressed", String(enabled));
    view.sound.title = enabled ? "Mute sound" : "Unmute sound";
  });

  window.addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === "Escape" && (mode === "play" || mode === "paused")) {
      event.preventDefault();
      if (!event.repeat) togglePause();
      return;
    }
    if (mode !== "play") return;
    if (directionKeys.has(event.key)) {
      event.preventDefault();
      keys.add(event.key);
    } else if (event.key.toLowerCase() === "d") {
      event.preventDefault();
      if (!event.repeat) dig();
    } else if (event.key.toLowerCase() === "b") {
      event.preventDefault();
      if (!event.repeat) bark();
    }
  });
  window.addEventListener("keyup", (event) => keys.delete(event.key));
  window.addEventListener("blur", () => {
    if (mode === "play") setMode("paused");
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && mode === "play") setMode("paused");
  });

  for (const button of document.querySelectorAll("[data-key]")) {
    button.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      if (mode !== "play") return;
      button.setPointerCapture(event.pointerId);
      pointers.set(event.pointerId, button.dataset.key);
    });
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
      button.addEventListener(type, (event) => pointers.delete(event.pointerId));
    }
  }
  view["touch-dig"].addEventListener("click", dig);
  view["touch-bark"].addEventListener("click", bark);

  function isDown(key) {
    return keys.has(key) || [...pointers.values()].includes(key);
  }

  const timeStep = 1 / 120;
  function paint(time) {
    if (previousTime === undefined) previousTime = time;
    const dt = Math.min(.25, (time - previousTime) / 1000);
    previousTime = time;
    if (mode === "play") {
      const dx = Number(isDown("ArrowRight")) - Number(isDown("ArrowLeft"));
      const dy = Number(isDown("ArrowDown")) - Number(isDown("ArrowUp"));
      carry += dt;
      while (carry >= timeStep && !round.finished) {
        GardenGame.update(round, dx, dy, timeStep);
        carry -= timeStep;
      }
      if (!view.feedback.hidden && round.elapsed >= messageUntil) view.feedback.hidden = true;
      updateScore();
      if (round.finished) setMode("finished", true);
      GardenAudio.tick();
    }
    GardenArt.draw(round);
    window.requestAnimationFrame(paint);
  }
  updateScore();
  window.requestAnimationFrame(paint);
})();
