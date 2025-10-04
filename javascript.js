const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

let gameStarted = false;
let gameOver = false;
let paused = false;
let score = 0;
let startTime = null;
let totalPausedTime = 0;
let pauseStart = null;
let frozenTimeLeft = null;

// Player with animation
const player = {
  x: 50,
  y: canvas.height - 80,
  w: 32,
  h: 32,
  color: "#0ff",
  attackRange: 60,
  attacking: false,
  attackCooldown: 0,
  attackFrame: 0, // 0-3 for attack anim
  idleFrame: 0, // Bobbing idle
  health: 3,
  maxHealth: 3
};

// Enemies
let enemies = [];
let enemySpeed = 2;
let enemySpawnInterval = null;

// Particles
let particles = [];

// Parallax background layers
const bgLayers = [
  { speed: 0.1, stars: [] }, // Distant
  { speed: 0.3, stars: [] }  // Near
];
for (let layer of bgLayers) {
  for (let i = 0; i < 50; i++) {
    layer.stars.push({
      x: Math.random() * canvas.width,
      y: Math.random() * (canvas.height - 32),
      size: Math.random() * 2 + (layer.speed * 2),
      color: layer.speed > 0.2 ? "#fff" : "#aaa"
    });
  }
}

// Spawn enemy
function spawnEnemy() {
  enemies.push({
    x: canvas.width,
    y: canvas.height - 64 + (Math.random() * 16 - 8),
    w: 24,
    h: 24,
    color: "#f00",
    alive: true,
    hit: false,
    hitTimer: 0,
    opacity: 1,
    scale: 1,
    type: Math.random() < 0.7 ? 'grunt' : 'brute',
    walkFrame: 0 // 0-3 for walking anim
  });
  const enemy = enemies[enemies.length - 1];
  if (enemy.type === 'brute') {
    enemy.w = 32;
    enemy.h = 32;
    enemy.y = canvas.height - 72;
    enemy.color = "#900";
  }
}

// Create particles
function createParticles(x, y, color, count = 8, spread = 20, speed = 6) {
  for (let i = 0; i < count; i++) {
    particles.push({
      x: x + Math.random() * spread - (spread / 2),
      y: y + Math.random() * spread - (spread / 2),
      vx: (Math.random() - 0.5) * speed,
      vy: (Math.random() - 0.5) * speed,
      life: Math.random() * 20 + 10,
      maxLife: 30,
      color: color,
      size: Math.random() * 3 + 1
    });
  }
}

// Input
document.addEventListener("keydown", (e) => {
  if (e.code === "Space" && !player.attacking && player.attackCooldown === 0) {
    player.attacking = true;
    player.attackFrame = 3; // Start attack anim
    player.attackCooldown = 25;
    createParticles(player.x + player.w + 10, player.y + player.h / 2, "#ff0", 6, 10, 4);
  }
  if (e.code === "Enter" && !gameStarted) {
    startGame();
  }
});

// Buttons
document.getElementById("pauseBtn").addEventListener("click", () => {
  paused = !paused;
  document.getElementById("pauseBtn").innerText = paused ? "▶ Resume" : "⏸ Pause";
});
document.getElementById("restartBtn").addEventListener("click", () => {
  restartGame();
});

// Draw custom player
function drawPlayer() {
  const { x, y, w, h } = player;
  const bobOffset = Math.sin(player.idleFrame / 10) * 2;

  // Shadow
  ctx.fillStyle = "rgba(0,0,0,0.3)";
  ctx.beginPath();
  ctx.ellipse(x + w / 2, y + h + bobOffset, w / 2 - 4, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Player body (torso)
  ctx.fillStyle = player.color;
  const bodyY = y + (player.attacking ? 0 : bobOffset);
  ctx.fillRect(x + 6, bodyY + 6, 20, 20);

  // Head
  ctx.fillStyle = "#ccc";
  ctx.fillRect(x + 10, bodyY + 2, 12, 8);

  // Eyes
  ctx.fillStyle = "#000";
  ctx.fillRect(x + 12, bodyY + 4, 3, 3);
  ctx.fillRect(x + 17, bodyY + 4, 3, 3);

  // Arms (with swing animation)
  ctx.save();
  ctx.translate(x + 4, bodyY + 12);
  ctx.rotate(player.attacking ? (player.attackFrame / 3) * (Math.PI / 4) : Math.sin(player.idleFrame / 10) * (Math.PI / 8));
  ctx.fillStyle = "#0aa";
  ctx.fillRect(-4, -2, 8, 4);
  ctx.restore();
  ctx.save();
  ctx.translate(x + 28, bodyY + 12);
  ctx.rotate(player.attacking ? -(player.attackFrame / 3) * (Math.PI / 4) : -Math.sin(player.idleFrame / 10) * (Math.PI / 8));
  ctx.fillStyle = "#0aa";
  ctx.fillRect(-4, -2, 8, 4);
  ctx.restore();

  // Legs
  ctx.fillStyle = "#0aa";
  ctx.fillRect(x + 8, bodyY + 26 + Math.abs(Math.sin(player.idleFrame / 10)) * 2, 6, 8);
  ctx.fillRect(x + 18, bodyY + 26 + Math.abs(Math.cos(player.idleFrame / 10)) * 2, 6, 8);

  // Attack slash effect
  if (player.attacking) {
    ctx.strokeStyle = "rgba(255,255,0,0.8)";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x + w, bodyY + 8);
    ctx.quadraticCurveTo(x + w + 30, bodyY + 16, x + w + 50, bodyY + 24);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,255,255,0.5)";
    ctx.lineWidth = 2;
    ctx.stroke(); // Inner glow
  }
}

// Draw enhanced enemy
function drawEnemy(enemy) {
  const { x, y, w, h, type } = enemy;
  ctx.save();
  ctx.globalAlpha = enemy.opacity;
  ctx.translate(x + w / 2, y + h / 2);
  ctx.scale(enemy.scale, enemy.scale);
  ctx.translate(-x - w / 2, -y - h / 2);
  
  // Shadow
  ctx.fillStyle = "rgba(0,0,0,0.3)";
  ctx.beginPath();
  ctx.ellipse(x + w / 2, y + h, w / 2 - 4, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = enemy.hit ? "#ff0" : enemy.color;
  if (type === 'grunt') {
    // Zombie torso bob
    ctx.fillRect(x + 6, y + 6 + Math.sin(enemy.walkFrame / 5) * 2, 12, 12);
    // Head
    ctx.fillStyle = "#ccc";
    ctx.fillRect(x + 8, y + 2 + Math.sin(enemy.walkFrame / 5) * 2, 8, 6);
    // Eyes glow
    ctx.fillStyle = "#f00";
    ctx.fillRect(x + 10, y + 4 + Math.sin(enemy.walkFrame / 5) * 2, 2, 2);
    ctx.fillRect(x + 18, y + 4 + Math.sin(enemy.walkFrame / 5) * 2, 2, 2);
    // Arms swing
    ctx.save();
    ctx.translate(x + 4, y + 10);
    ctx.rotate(Math.sin(enemy.walkFrame / 5) * (Math.PI / 6));
    ctx.fillStyle = "#900";
    ctx.fillRect(-4, -2, 8, 4);
    ctx.restore();
    ctx.save();
    ctx.translate(x + 20, y + 10);
    ctx.rotate(-Math.sin(enemy.walkFrame / 5) * (Math.PI / 6));
    ctx.fillStyle = "#900";
    ctx.fillRect(-4, -2, 8, 4);
    ctx.restore();
    // Legs
    ctx.fillRect(x + 4, y + 18 + Math.abs(Math.sin(enemy.walkFrame / 5)) * 2, 4, 6);
    ctx.fillRect(x + 20, y + 18 + Math.abs(Math.cos(enemy.walkFrame / 5)) * 2, 4, 6);
  } else {
    // Brute orc
    ctx.fillRect(x + 4, y + 4 + Math.sin(enemy.walkFrame / 6) * 3, 16, 20);
    ctx.fillStyle = "#aaa";
    ctx.fillRect(x + 6, y + Math.sin(enemy.walkFrame / 6) * 3, 12, 6);
    ctx.fillStyle = "#f00";
    ctx.fillRect(x + 9, y + 2 + Math.sin(enemy.walkFrame / 6) * 3, 3, 2);
    ctx.fillRect(x + 18, y + 2 + Math.sin(enemy.walkFrame / 6) * 3, 3, 2);
    ctx.fillStyle = "#fff";
    ctx.fillRect(x + 8, y + 4 + Math.sin(enemy.walkFrame / 6) * 3, 2, 2);
    ctx.fillRect(x + 20, y + 4 + Math.sin(enemy.walkFrame / 6) * 3, 2, 2);
    // Arms
    ctx.save();
    ctx.translate(x + 2, y + 12);
    ctx.rotate(Math.sin(enemy.walkFrame / 6) * (Math.PI / 4));
    ctx.fillStyle = "#900";
    ctx.fillRect(-4, -3, 10, 6);
    ctx.restore();
    ctx.save();
    ctx.translate(x + 22, y + 12);
    ctx.rotate(-Math.sin(enemy.walkFrame / 6) * (Math.PI / 4));
    ctx.fillStyle = "#900";
    ctx.fillRect(-6, -3, 10, 6);
    ctx.restore();
    // Legs
    ctx.fillRect(x + 2, y + 24 + Math.abs(Math.sin(enemy.walkFrame / 6)) * 3, 6, 8);
    ctx.fillRect(x + 22, y + 24 + Math.abs(Math.cos(enemy.walkFrame / 6)) * 3, 6, 8);
  }
  ctx.restore();
}

// Draw particles
function drawParticles() {
  particles.forEach(p => {
    ctx.globalAlpha = p.life / p.maxLife;
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x, p.y, p.size, p.size);
  });
  ctx.globalAlpha = 1;
}

// Update particles
function updateParticles() {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.1;
    p.life--;
    p.size *= 0.98; // Shrink fade
    if (p.life <= 0) particles.splice(i, 1);
  }
}

// Get elapsed time
function getElapsedTime() {
  if (gameOver) return 300 - frozenTimeLeft;
  let currentTime = Date.now();
  if (paused && pauseStart === null) pauseStart = currentTime;
  else if (!paused && pauseStart !== null) {
    totalPausedTime += currentTime - pauseStart;
    pauseStart = null;
  }
  return (currentTime - startTime - totalPausedTime) / 1000;
}

// Update
function update() {
  if (!gameStarted || gameOver || paused) return;

  if (player.attackCooldown > 0) player.attackCooldown--;
  if (player.attacking) {
    if (player.attackFrame > 0) player.attackFrame--;
    else player.attacking = false;
  } else {
    player.idleFrame = (player.idleFrame + 1) % 628; // Full cycle for sin
  }

  // Update enemies
  for (let i = enemies.length - 1; i >= 0; i--) {
    const enemy = enemies[i];
    if (!enemy.alive) {
      enemy.opacity -= 0.03;
      enemy.scale -= 0.03;
      if (enemy.opacity <= 0) {
        createParticles(enemy.x + enemy.w / 2, enemy.y + enemy.h / 2, "#f00", 15, 30, 8); // Blood burst
        enemies.splice(i, 1);
      }
      continue;
    }

    enemy.x -= enemy.type === 'brute' ? enemySpeed * 0.7 : enemySpeed;
    enemy.walkFrame = (enemy.walkFrame + 1) % 628;
    if (enemy.x + enemy.w < 0) {
      enemies.splice(i, 1);
      continue;
    }

    if (enemy.hitTimer > 0) {
      enemy.hitTimer--;
      if (enemy.hitTimer === 0) {
        enemy.hit = false;
        enemy.color = enemy.type === 'brute' ? "#900" : "#f00";
      }
    }

    // Collision
    if (enemy.alive && enemy.x < player.x + player.w && enemy.x + enemy.w > player.x && Math.abs(enemy.y - player.y) < 20) {
      player.health--;
      createParticles(player.x + player.w / 2, player.y + player.h / 2, "#f00", 10, 20, 6);
      enemies.splice(i, 1);
      if (player.health <= 0) {
        gameOver = true;
        frozenTimeLeft = Math.max(0, 300 - getElapsedTime());
      }
      return;
    }

    // Attack
    if (player.attacking && enemy.alive && enemy.x < player.x + player.attackRange && enemy.x + enemy.w > player.x) {
      enemy.hit = true;
      enemy.hitTimer = 12;
      createParticles(enemy.x + enemy.w / 2, enemy.y + enemy.h / 2, "#ff0", 8, 15, 5);
      setTimeout(() => {
        if (enemy.alive) {
          enemy.alive = false;
          score += enemy.type === 'brute' ? 25 : 10;
        }
      }, 100);
    }
  }

  updateParticles();

  const elapsed = getElapsedTime();
  enemySpeed = Math.min(2 + Math.floor(elapsed / 20), 8);

  if (elapsed >= 300) {
    gameOver = true;
    frozenTimeLeft = 0;
  }
}

// Draw parallax background
function drawBackground() {
  bgLayers.forEach(layer => {
    layer.stars.forEach(star => {
      ctx.globalAlpha = star.size / 4;
      ctx.fillStyle = star.color;
      ctx.fillRect(star.x, star.y, star.size, star.size);
      star.x -= layer.speed;
      if (star.x < 0) star.x = canvas.width;
    });
  });
  ctx.globalAlpha = 1;

  // Ground with pattern
  ctx.fillStyle = "#444";
  for (let x = 0; x < canvas.width; x += 32) {
    ctx.fillRect(x, canvas.height - 32, 32, 32);
    ctx.fillStyle = "#333";
    ctx.fillRect(x + 4, canvas.height - 28, 24, 24); // Inner tile
    ctx.fillStyle = "#222";
    ctx.fillRect(x + 8, canvas.height - 24, 16, 2); // Crack
    ctx.fillStyle = "#444";
  }
}

// Draw UI
function drawUI() {
  ctx.fillStyle = "#fff";
  ctx.font = "12px 'Press Start 2P'";
  ctx.fillText(`Score: ${score}`, 20, 25);
  const elapsed = getElapsedTime();
  const timeLeft = Math.max(0, 300 - elapsed);
  ctx.fillText(`Time: ${timeLeft}s`, canvas.width - 140, 25);

  // Health bar with glow
  const barX = 20;
  const barY = 40;
  const barW = 100;
  const barH = 8;
  ctx.shadowColor = "#f00";
  ctx.shadowBlur = 5;
  ctx.fillStyle = "#333";
  ctx.fillRect(barX, barY, barW, barH);
  ctx.fillStyle = "#f00";
  ctx.fillRect(barX, barY, (barW / player.maxHealth) * player.health, barH);
  ctx.shadowBlur = 0;
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 1;
  ctx.strokeRect(barX, barY, barW, barH);
  ctx.fillStyle = "#fff";
  ctx.font = "10px 'Press Start 2P'";
  ctx.fillText("HP", barX - 15, barY + 6);

  if (paused) {
    ctx.fillStyle = "rgba(0, 0, 0, 0.7)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#0ff";
    ctx.font = "24px 'Press Start 2P'";
    ctx.textAlign = "center";
    ctx.fillText("PAUSED", canvas.width / 2, canvas.height / 2);
    ctx.textAlign = "left";
  }

  if (gameOver) {
    ctx.fillStyle = "rgba(0, 0, 0, 0.8)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const finalTimeLeft = frozenTimeLeft !== null ? frozenTimeLeft : timeLeft;
    ctx.fillStyle = player.health <= 0 ? "#f00" : "#0f0";
    ctx.font = "28px 'Press Start 2P'";
    ctx.textAlign = "center";
    ctx.fillText(player.health <= 0 ? "DEFEAT" : "VICTORY!", canvas.width / 2, canvas.height / 2 - 20);
    ctx.font = "16px 'Press Start 2P'";
    ctx.fillStyle = "#fff";
    ctx.fillText(`Score: ${score}`, canvas.width / 2, canvas.height / 2 + 20);
    ctx.textAlign = "left";
  }
}

// Draw
function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  drawBackground();
  if (!gameStarted) {
    ctx.fillStyle = "#0ff";
    ctx.font = "36px 'Press Start 2P'";
    ctx.textAlign = "center";
    ctx.fillText("HORDE SURVIVAL", canvas.width / 2, 150);
    ctx.font = "18px 'Press Start 2P'";
    ctx.fillStyle = "#fff";
    ctx.fillText("Survive the endless wave for 5 minutes!", canvas.width / 2, 190);
    ctx.fillText("SPACE to slash | ENTER to start", canvas.width / 2, 230);
    ctx.textAlign = "left";
    drawUI();
    return;
  }

  drawPlayer();
  enemies.forEach(drawEnemy);
  drawParticles();
  drawUI();
}

// Game loop
function gameLoop() {
  update();
  draw();
  requestAnimationFrame(gameLoop);
}

// Start & Restart
function startGame() {
  gameStarted = true;
  gameOver = false;
  paused = false;
  score = 0;
  startTime = Date.now();
  totalPausedTime = 0;
  pauseStart = null;
  frozenTimeLeft = null;
  player.health = player.maxHealth;
  enemies = [];
  particles = [];
  enemySpeed = 2;
  if (enemySpawnInterval) clearInterval(enemySpawnInterval);
  enemySpawnInterval = setInterval(spawnEnemy, 1800);
  document.getElementById("pauseBtn").innerText = "⏸ Pause";
  document.body.classList.add('game-started');
}

function restartGame() {
  gameStarted = false;
  gameOver = false;
  paused = false;
  score = 0;
  enemies = [];
  particles = [];
  player.health = player.maxHealth;
  totalPausedTime = 0;
  pauseStart = null;
  frozenTimeLeft = null;
  if (enemySpawnInterval) clearInterval(enemySpawnInterval);
  document.body.classList.remove('game-started');
}

// Start game loop immediately
gameLoop();