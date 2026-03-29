(() => {
  const config = {
    width: 960,
    height: 600,
    targetScore: 900,
    initialFuel: 100,
    initialLives: 3,
    missionTime: 70,
    ringScore: 100,
    ringFuel: 8,
    collisionFuelLoss: 18,
    baseFuelDrain: 0.34,
    thrustFuelDrain: 0.5,
    shipRadius: 16,
    shipAcceleration: 780,
    shipDrag: 4.4,
    shipMaxSpeed: 340,
    invulnerability: 1.1
  };

  const root = document.getElementById("game-root");
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");
  const startScreen = document.getElementById("start-screen");
  const endScreen = document.getElementById("end-screen");
  const startButton = document.getElementById("start-button");
  const restartButton = document.getElementById("restart-button");
  const touchButtons = [...document.querySelectorAll(".touch-button")];
  const hud = {
    score: document.getElementById("score-value"),
    target: document.getElementById("target-value"),
    fuel: document.getElementById("fuel-value"),
    lives: document.getElementById("lives-value"),
    timer: document.getElementById("timer-value"),
    endKicker: document.getElementById("end-kicker"),
    endTitle: document.getElementById("end-title"),
    endCopy: document.getElementById("end-copy"),
    finalScore: document.getElementById("final-score"),
    finalRings: document.getElementById("final-rings"),
    finalFuel: document.getElementById("final-fuel")
  };

  const controls = {
    up: false,
    down: false,
    left: false,
    right: false
  };

  const stars = Array.from({ length: 110 }, () => ({
    x: Math.random() * config.width,
    y: Math.random() * config.height,
    z: Math.random() * 1 + 0.2
  }));

  const game = {
    mode: "start",
    score: 0,
    fuel: config.initialFuel,
    lives: config.initialLives,
    timeLeft: config.missionTime,
    ringsCollected: 0,
    elapsed: 0,
    autospawn: true,
    ringSpawnTimer: 0.8,
    debrisSpawnTimer: 0.4,
    ship: createShip(),
    rings: [],
    debris: [],
    particles: [],
    result: "lose",
    endReason: ""
  };

  let lastTime = 0;

  function createShip() {
    return {
      x: 180,
      y: config.height * 0.5,
      vx: 0,
      vy: 0,
      radius: config.shipRadius,
      invulnerable: 0
    };
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function randomRange(min, max) {
    return min + Math.random() * (max - min);
  }

  function resetRun() {
    game.mode = "playing";
    game.score = 0;
    game.fuel = config.initialFuel;
    game.lives = config.initialLives;
    game.timeLeft = config.missionTime;
    game.ringsCollected = 0;
    game.elapsed = 0;
    game.ringSpawnTimer = 0.65;
    game.debrisSpawnTimer = 0.35;
    game.ship = createShip();
    game.rings = [];
    game.debris = [];
    game.particles = [];
    game.result = "lose";
    game.endReason = "";
    clearControls();
    root.dataset.state = "playing";
    startScreen.hidden = true;
    endScreen.hidden = true;
    updateHud();
  }

  function showStart() {
    game.mode = "start";
    root.dataset.state = "start";
    startScreen.hidden = false;
    endScreen.hidden = true;
    updateHud();
  }

  function finishRun(result, message) {
    if (game.mode !== "playing") {
      return;
    }

    game.mode = "end";
    game.result = result;
    game.endReason = message;
    root.dataset.state = "end";
    endScreen.hidden = false;

    hud.endKicker.textContent = result === "win" ? "Route Stable" : "Run Over";
    hud.endTitle.textContent = result === "win" ? "Drift Secured" : "Drift Lost";
    hud.endCopy.textContent = message;
    hud.finalScore.textContent = String(game.score);
    hud.finalRings.textContent = String(game.ringsCollected);
    hud.finalFuel.textContent = String(Math.max(0, Math.round(game.fuel)));

    clearControls();
    updateHud();
  }

  function updateHud() {
    hud.score.textContent = String(game.score);
    hud.target.textContent = String(config.targetScore);
    hud.fuel.textContent = String(Math.max(0, Math.round(game.fuel)));
    hud.lives.textContent = String(game.lives);
    hud.timer.textContent = game.timeLeft.toFixed(1);
  }

  function clearControls() {
    Object.keys(controls).forEach((key) => {
      controls[key] = false;
    });
    touchButtons.forEach((button) => button.classList.remove("is-active"));
  }

  function spawnRing(options = {}) {
    game.rings.push({
      x: options.x ?? config.width + 50,
      y: options.y ?? randomRange(88, config.height - 88),
      radius: options.radius ?? randomRange(18, 24),
      speed: options.speed ?? randomRange(220, 320),
      phase: Math.random() * Math.PI * 2,
      phaseSpeed: randomRange(2, 4)
    });
  }

  function spawnDebris(options = {}) {
    const radius = options.radius ?? randomRange(16, 32);
    const pointCount = Math.floor(randomRange(5, 8));
    const points = Array.from({ length: pointCount }, (_, index) => {
      const angle = (Math.PI * 2 * index) / pointCount;
      return {
        angle,
        distance: randomRange(radius * 0.68, radius * 1.12)
      };
    });

    game.debris.push({
      x: options.x ?? config.width + radius + 24,
      y: options.y ?? randomRange(radius + 20, config.height - radius - 20),
      radius,
      speed: options.speed ?? randomRange(260, 420),
      driftY: options.driftY ?? randomRange(-60, 60),
      rotation: Math.random() * Math.PI * 2,
      spin: randomRange(-2.5, 2.5),
      points
    });
  }

  function spawnParticles(x, y, color, count) {
    for (let i = 0; i < count; i += 1) {
      game.particles.push({
        x,
        y,
        vx: randomRange(-140, 140),
        vy: randomRange(-140, 140),
        life: randomRange(0.2, 0.5),
        color
      });
    }
  }

  function applyInput(dt) {
    const intentX = (controls.right ? 1 : 0) - (controls.left ? 1 : 0);
    const intentY = (controls.down ? 1 : 0) - (controls.up ? 1 : 0);
    const moving = intentX !== 0 || intentY !== 0;

    if (moving) {
      const length = Math.hypot(intentX, intentY);
      const nx = intentX / length;
      const ny = intentY / length;
      game.ship.vx += nx * config.shipAcceleration * dt;
      game.ship.vy += ny * config.shipAcceleration * dt;
      game.fuel -= config.thrustFuelDrain * dt;

      if (Math.random() < 0.55) {
        spawnParticles(game.ship.x - 10, game.ship.y, "#6ce5ff", 1);
      }
    }

    const drag = Math.exp(-config.shipDrag * dt);
    game.ship.vx *= drag;
    game.ship.vy *= drag;

    const speed = Math.hypot(game.ship.vx, game.ship.vy);
    if (speed > config.shipMaxSpeed) {
      const ratio = config.shipMaxSpeed / speed;
      game.ship.vx *= ratio;
      game.ship.vy *= ratio;
    }

    game.ship.x = clamp(game.ship.x + game.ship.vx * dt, 56, config.width - 56);
    game.ship.y = clamp(game.ship.y + game.ship.vy * dt, 56, config.height - 56);
  }

  function updateSpawns(dt) {
    if (!game.autospawn) {
      return;
    }

    const intensity = clamp(game.elapsed / config.missionTime, 0, 1);
    game.ringSpawnTimer -= dt;
    game.debrisSpawnTimer -= dt;

    if (game.ringSpawnTimer <= 0) {
      spawnRing();
      game.ringSpawnTimer = randomRange(0.95, 1.55) - intensity * 0.18;
    }

    if (game.debrisSpawnTimer <= 0) {
      spawnDebris();
      game.debrisSpawnTimer = Math.max(0.22, randomRange(0.42, 0.8) - intensity * 0.16);
    }
  }

  function updateEntities(dt) {
    game.rings = game.rings.filter((ring) => {
      ring.x -= ring.speed * dt;
      ring.y += Math.sin(game.elapsed * ring.phaseSpeed + ring.phase) * 18 * dt;
      return ring.x > -60;
    });

    game.debris = game.debris.filter((debris) => {
      debris.x -= debris.speed * dt;
      debris.y = clamp(debris.y + debris.driftY * dt, debris.radius, config.height - debris.radius);
      debris.rotation += debris.spin * dt;
      return debris.x > -70;
    });

    game.particles = game.particles.filter((particle) => {
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.life -= dt;
      return particle.life > 0;
    });
  }

  function handleCollisions() {
    for (let i = game.rings.length - 1; i >= 0; i -= 1) {
      const ring = game.rings[i];
      const distance = Math.hypot(game.ship.x - ring.x, game.ship.y - ring.y);

      if (distance < game.ship.radius + ring.radius * 0.72) {
        game.rings.splice(i, 1);
        game.score += config.ringScore;
        game.ringsCollected += 1;
        game.fuel = clamp(game.fuel + config.ringFuel, 0, config.initialFuel);
        spawnParticles(ring.x, ring.y, "#5bf2c7", 16);

        if (game.score >= config.targetScore) {
          finishRun("win", "You banked enough rings to stabilize the lane before the window closed.");
          return;
        }
      }
    }

    if (game.ship.invulnerable > 0) {
      return;
    }

    for (let i = game.debris.length - 1; i >= 0; i -= 1) {
      const debris = game.debris[i];
      const distance = Math.hypot(game.ship.x - debris.x, game.ship.y - debris.y);

      if (distance < game.ship.radius + debris.radius * 0.84) {
        game.debris.splice(i, 1);
        game.lives -= 1;
        game.fuel = clamp(game.fuel - config.collisionFuelLoss, 0, config.initialFuel);
        game.ship.invulnerable = config.invulnerability;
        game.ship.vx = -200;
        spawnParticles(game.ship.x, game.ship.y, "#ff6b87", 18);

        if (game.lives <= 0) {
          finishRun("lose", "Your hull broke apart in the debris stream.");
          return;
        }

        if (game.fuel <= 0) {
          finishRun("lose", "The tanks ran dry after that impact.");
          return;
        }

        break;
      }
    }
  }

  function updateGame(dt) {
    game.elapsed += dt;
    game.timeLeft = Math.max(0, game.timeLeft - dt);
    game.fuel = Math.max(0, game.fuel - config.baseFuelDrain * dt);
    game.ship.invulnerable = Math.max(0, game.ship.invulnerable - dt);

    applyInput(dt);
    updateSpawns(dt);
    updateEntities(dt);
    handleCollisions();

    if (game.mode !== "playing") {
      return;
    }

    if (game.fuel <= 0) {
      finishRun("lose", "Fuel exhausted before you could secure the route.");
      return;
    }

    if (game.timeLeft <= 0) {
      finishRun("lose", "Mission time expired before the lane was stabilized.");
      return;
    }

    updateHud();
  }

  function updateStars(dt, pace) {
    stars.forEach((star) => {
      star.x -= pace * star.z * dt;
      if (star.x < -4) {
        star.x = config.width + 4;
        star.y = Math.random() * config.height;
        star.z = Math.random() * 1 + 0.2;
      }
    });
  }

  function drawBackground() {
    const gradient = ctx.createLinearGradient(0, 0, 0, config.height);
    gradient.addColorStop(0, "#0a1130");
    gradient.addColorStop(0.55, "#071224");
    gradient.addColorStop(1, "#02050d");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, config.width, config.height);

    const glow = ctx.createRadialGradient(config.width * 0.2, config.height * 0.5, 80, config.width * 0.2, config.height * 0.5, 420);
    glow.addColorStop(0, "rgba(40, 95, 224, 0.18)");
    glow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, config.width, config.height);

    stars.forEach((star) => {
      ctx.fillStyle = `rgba(236, 246, 255, ${0.35 + star.z * 0.5})`;
      ctx.fillRect(star.x, star.y, star.z * 2.2, star.z * 2.2);
    });

    ctx.strokeStyle = "rgba(108, 229, 255, 0.12)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, config.height * 0.18);
    ctx.bezierCurveTo(config.width * 0.24, config.height * 0.25, config.width * 0.6, config.height * 0.12, config.width, config.height * 0.28);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, config.height * 0.84);
    ctx.bezierCurveTo(config.width * 0.28, config.height * 0.74, config.width * 0.68, config.height * 0.9, config.width, config.height * 0.76);
    ctx.stroke();
  }

  function drawShip() {
    const flashing = game.ship.invulnerable > 0 && Math.sin(game.elapsed * 22) > 0;
    ctx.save();
    ctx.translate(game.ship.x, game.ship.y);
    ctx.rotate(Math.atan2(game.ship.vy, Math.max(game.ship.vx, 120)) * 0.2);
    ctx.globalAlpha = flashing ? 0.35 : 1;

    ctx.fillStyle = "#09162a";
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-14, -12);
    ctx.lineTo(-8, 0);
    ctx.lineTo(-14, 12);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = "#ecf6ff";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#6ce5ff";
    ctx.beginPath();
    ctx.moveTo(-12, -7);
    ctx.lineTo(-22 - Math.random() * 3, 0);
    ctx.lineTo(-12, 7);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#ffd36c";
    ctx.beginPath();
    ctx.arc(2, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawRings() {
    game.rings.forEach((ring) => {
      const pulse = 0.75 + Math.sin(game.elapsed * 6 + ring.phase) * 0.15;
      ctx.save();
      ctx.translate(ring.x, ring.y);
      ctx.strokeStyle = `rgba(91, 242, 199, ${0.55 * pulse})`;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(0, 0, ring.radius + 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = "rgba(108, 229, 255, 0.95)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, ring.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    });
  }

  function drawDebris() {
    game.debris.forEach((debris) => {
      ctx.save();
      ctx.translate(debris.x, debris.y);
      ctx.rotate(debris.rotation);
      ctx.fillStyle = "#49586f";
      ctx.strokeStyle = "rgba(255, 255, 255, 0.2)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      debris.points.forEach((point, index) => {
        const px = Math.cos(point.angle) * point.distance;
        const py = Math.sin(point.angle) * point.distance;
        if (index === 0) {
          ctx.moveTo(px, py);
        } else {
          ctx.lineTo(px, py);
        }
      });
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    });
  }

  function drawParticles() {
    game.particles.forEach((particle) => {
      ctx.fillStyle = particle.color;
      ctx.globalAlpha = clamp(particle.life * 2.2, 0, 1);
      ctx.fillRect(particle.x, particle.y, 3, 3);
    });
    ctx.globalAlpha = 1;
  }

  function drawGuidance() {
    ctx.save();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.06)";
    ctx.lineWidth = 1;
    ctx.setLineDash([10, 14]);
    ctx.beginPath();
    ctx.moveTo(0, config.height * 0.5);
    ctx.lineTo(config.width, config.height * 0.5);
    ctx.stroke();
    ctx.restore();
  }

  function render() {
    drawBackground();
    drawGuidance();
    drawRings();
    drawDebris();
    drawParticles();
    drawShip();
  }

  function setControl(control, active) {
    if (!(control in controls)) {
      return;
    }
    controls[control] = active;
    const button = touchButtons.find((item) => item.dataset.control === control);
    if (button) {
      button.classList.toggle("is-active", active);
    }
  }

  function keyToControl(key) {
    const mapping = {
      ArrowUp: "up",
      ArrowDown: "down",
      ArrowLeft: "left",
      ArrowRight: "right",
      w: "up",
      W: "up",
      s: "down",
      S: "down",
      a: "left",
      A: "left",
      d: "right",
      D: "right"
    };

    return mapping[key] ?? null;
  }

  function handleLaunchKey(event) {
    if (event.key !== "Enter" && event.key !== " ") {
      return false;
    }

    event.preventDefault();
    if (game.mode === "start") {
      resetRun();
    } else if (game.mode === "end") {
      resetRun();
    }
    return true;
  }

  window.addEventListener("keydown", (event) => {
    if (handleLaunchKey(event)) {
      return;
    }

    const control = keyToControl(event.key);
    if (control) {
      event.preventDefault();
      setControl(control, true);
    }
  });

  window.addEventListener("keyup", (event) => {
    const control = keyToControl(event.key);
    if (control) {
      event.preventDefault();
      setControl(control, false);
    }
  });

  touchButtons.forEach((button) => {
    const control = button.dataset.control;
    const press = (event) => {
      event.preventDefault();
      setControl(control, true);
    };
    const release = (event) => {
      event.preventDefault();
      setControl(control, false);
    };

    button.addEventListener("pointerdown", press);
    button.addEventListener("pointerup", release);
    button.addEventListener("pointerleave", release);
    button.addEventListener("pointercancel", release);
  });

  startButton.addEventListener("click", resetRun);
  restartButton.addEventListener("click", resetRun);

  function tick(timestamp) {
    if (!lastTime) {
      lastTime = timestamp;
    }

    const dt = Math.min(0.05, (timestamp - lastTime) / 1000);
    lastTime = timestamp;

    updateStars(dt, game.mode === "playing" ? 220 : 90);
    if (game.mode === "playing") {
      updateGame(dt);
    }
    render();

    window.requestAnimationFrame(tick);
  }

  function updateMutableState(mutator) {
    mutator();
    updateHud();
  }

  window.__COMET_DRIFT__ = {
    getState() {
      return {
        mode: game.mode,
        score: game.score,
        fuel: Number(game.fuel.toFixed(2)),
        lives: game.lives,
        timeLeft: Number(game.timeLeft.toFixed(2)),
        ringsCollected: game.ringsCollected,
        targetScore: config.targetScore,
        ship: {
          x: Number(game.ship.x.toFixed(2)),
          y: Number(game.ship.y.toFixed(2))
        }
      };
    },
    clearEntities() {
      game.rings = [];
      game.debris = [];
      game.particles = [];
    },
    setAutospawn(enabled) {
      game.autospawn = Boolean(enabled);
    },
    spawnRing(options) {
      spawnRing(options);
    },
    spawnDebris(options) {
      spawnDebris(options);
    },
    setScore(value) {
      updateMutableState(() => {
        game.score = clamp(Number(value) || 0, 0, 9999);
        game.ringsCollected = Math.floor(game.score / config.ringScore);
      });
    },
    setFuel(value) {
      updateMutableState(() => {
        game.fuel = clamp(Number(value) || 0, 0, config.initialFuel);
      });
    },
    setLives(value) {
      updateMutableState(() => {
        game.lives = clamp(Math.round(Number(value) || 0), 0, config.initialLives);
      });
    },
    setTimeLeft(value) {
      updateMutableState(() => {
        game.timeLeft = clamp(Number(value) || 0, 0, config.missionTime);
      });
    }
  };

  updateHud();
  showStart();
  startButton.focus();
  window.requestAnimationFrame(tick);
})();
