

const express = require("express");
const http = require("http");
const { Server } = require("socket.io");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static("public"));

const rooms = {};

function generateCode() {
  let code;
  do {
    code = "br-" + Math.floor(1000 + Math.random() * 9000) + ".game";
  } while (rooms[code]);
  return code;
}

function sendPlayers(code) {
  if (rooms[code]) {
    io.to(code).emit("players", rooms[code].players);
  }
}

io.on("connection", socket => {
  socket.on("createRoom", callback => {
    const code = generateCode();
    rooms[code] = { players: {} };

    socket.join(code);
    socket.data.room = code;

    rooms[code].players[socket.id] = {
      x: 1250,
      y: 1250,
      angle: 0
    };

    callback({ success: true, code });
    sendPlayers(code);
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
      angle: 0
    };

    callback({ success: true, code });
    sendPlayers(code);
  });

  socket.on("move", data => {
    const code = socket.data.room;
    if (!code || !rooms[code] || !data) return;

    const p = rooms[code].players[socket.id];
    if (!p) return;

    if (Number.isFinite(data.x)) p.x = Math.max(0, Math.min(2500, data.x));
    if (Number.isFinite(data.y)) p.y = Math.max(0, Math.min(2500, data.y));
    if (Number.isFinite(data.angle)) p.angle = data.angle;

    sendPlayers(code);
  });

  socket.on("shoot", data => {
    const code = socket.data.room;
    if (!code || !rooms[code] || !data) return;

    const p = rooms[code].players[socket.id];
    if (!p) return;

    io.to(code).emit("shot", {
      id: socket.id,
      x: p.x,
      y: p.y,
      angle: p.angle
    });
  });

  socket.on("disconnect", () => {
    const code = socket.data.room;
    if (!code || !rooms[code]) return;

    delete rooms[code].players[socket.id];

    if (Object.keys(rooms[code].players).length === 0) {
      delete rooms[code];
    } else {
      sendPlayers(code);
    }
  });
});

server.listen(3000, "0.0.0.0", () => {
  console.log("BATTLE ROYALE DZIALA!");
  console.log("http://localhost:3000");
});
