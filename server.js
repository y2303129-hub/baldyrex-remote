const express = require("express");
const http = require("http");
const WebSocket = require("ws");
const path = require("path");

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

app.use(express.static(path.join(__dirname, "public")));

const rooms = new Map();

wss.on("connection", ws => {
  let room;

  ws.on("message", data => {
    let msg;
    try {
      msg = JSON.parse(data);
    } catch {
      return;
    }

    if (msg.type === "join") {
      room = msg.room;

      if (!rooms.has(room)) {
        rooms.set(room, new Set());
      }

      rooms.get(room).add(ws);
      return;
    }

    if (!room) return;

    for (const peer of rooms.get(room) || []) {
      if (peer !== ws && peer.readyState === WebSocket.OPEN) {
        peer.send(data.toString());
      }
    }
  });

  ws.on("close", () => {
    if (room && rooms.has(room)) {
      rooms.get(room).delete(ws);
    }
  });
});

server.listen(process.env.PORT || 3000);