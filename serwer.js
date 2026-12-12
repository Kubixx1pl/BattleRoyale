


const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static("public"));

const rooms = {};
const WORLD = 2500;

function generateCode() {
  let code;
  do {
    code = "br-" + Math.floor(1000 + Math.random() * 9000) + ".game";
  } while (rooms[code]);
  return code;
}

function createEnemies() {
  const enemies = [];

  for (let i = 0; i < 15; i++) {
    enemies.push({
      id: i,
      x: 100 + Math.random() * 2300,
      y: 100 + Math.random() * 2300,
      hp: 200,
      lastAttack: 0
    });
  }

  return enemies;
}

function sendState(code) {
  const room = rooms[code];
  if (!room) return;

  io.to(code).emit("roomState", {
    players: room.players,
    enemies: room.enemies,
    bullets: room.bullets
  });
}

io.on("connection", socket => {

  socket.on("createRoom", callback => {
    const code = generateCode();

    rooms[code] = {
      players: {},
      enemies: createEnemies(),
      bullets: []
    };

    socket.join(code);
    socket.data.room = code;

    rooms[code].players[socket.id] = {
      x: 1250,
      y: 1250,
      angle: 0,
      hp: 100,
      lastShot: 0
    };

    callback({ success: true, code });
    sendState(code);
  });

  socket.on("joinRoom", (code, callback) => {
    code = String(code).toLowerCase().trim();

    if (!rooms[code]) {
      callback({ success: false, error: "Serwer nie istnieje!" });
      return;
    }

    socket.join(code);
    socket.data.room = code;

    rooms[code].players[socket.id] = {
      x: 1250,
      y: 1250,
      angle: 0,
      hp: 100,
      lastShot: 0
    };

    callback({ success: true, code });
    sendState(code);
  });

  socket.on("move", data => {
    const code = socket.data.room;
    if (!code || !rooms[code] || !data) return;

    const p = rooms[code].players[socket.id];
    if (!p || p.hp <= 0) return;

    if (Number.isFinite(data.x)) p.x = Math.max(15, Math.min(WORLD - 15, data.x));
    if (Number.isFinite(data.y)) p.y = Math.max(15, Math.min(WORLD - 15, data.y));
    if (Number.isFinite(data.angle)) p.angle = data.angle;
  });

  socket.on("shoot", () => {
    const code = socket.data.room;
    if (!code || !rooms[code]) return;

    const room = rooms[code];
    const p = room.players[socket.id];
    if (!p || p.hp <= 0) return;

    const now = Date.now();
    if (now - p.lastShot < 250) return;
    p.lastShot = now;

    room.bullets.push({
      x: p.x + Math.cos(p.angle) * 25,
      y: p.y + Math.sin(p.angle) * 25,
      dx: Math.cos(p.angle) * 13,
      dy: Math.sin(p.angle) * 13
    });
  });

  socket.on("disconnect", () => {
    const code = socket.data.room;
    if (!code || !rooms[code]) return;

    delete rooms[code].players[socket.id];

    if (Object.keys(rooms[code].players).length === 0) {
      delete rooms[code];
    } else {
      sendState(code);
    }
  });
});

// Ruch stworków, ataki i pociski
setInterval(() => {
  for (const [code, room] of Object.entries(rooms)) {
    const players = Object.values(room.players);

    room.enemies.forEach(enemy => {
      let target = null;
      let closest = Infinity;

      players.forEach(p => {
        if (p.hp <= 0) return;

        const d = Math.hypot(p.x - enemy.x, p.y - enemy.y);
        if (d < closest) {
          closest = d;
          target = p;
        }
      });

      if (!target) return;

      if (closest > 25) {
        enemy.x += (target.x - enemy.x) / closest * 0.8;
        enemy.y += (target.y - enemy.y) / closest * 0.8;
      } else if (Date.now() - enemy.lastAttack > 1000) {
        target.hp = Math.max(0, target.hp - 5);
        enemy.lastAttack = Date.now();
      }
    });

    room.bullets.forEach(b => {
      b.x += b.dx;
      b.y += b.dy;

      for (const enemy of room.enemies) {
        if (enemy.hp > 0 && Math.hypot(b.x - enemy.x, b.y - enemy.y) < 22) {
          enemy.hp -= 15;
          b.dead = true;
          break;
        }
      }
    });

    room.bullets = room.bullets.filter(b =>
      !b.dead && b.x >= 0 && b.y >= 0 && b.x <= WORLD && b.y <= WORLD
    );

    room.enemies = room.enemies.filter(e => e.hp > 0);

    sendState(code);
  }
}, 50);

const PORT = process.env.PORT || 3000;

server.listen(PORT, "0.0.0.0", () => {
  console.log("BATTLE ROYALE DZIALA!");
});
