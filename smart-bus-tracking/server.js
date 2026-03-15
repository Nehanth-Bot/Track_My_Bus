// ================= IMPORTS =================
const express = require("express");
const http = require("http");
const socketIo = require("socket.io");

const fetch = (...args) =>
  import("node-fetch").then(({ default: fetch }) => fetch(...args));

// ================= APP SETUP =================
const app = express();
const server = http.createServer(app);
const io = socketIo(server);

app.use(express.static("public"));

// ================= SEARCH API =================
app.get("/api/search", async (req, res) => {
  try {
    const query = req.query.q;

    if (!query || query.trim().length < 2) {
      return res.json([]);
    }

    const response = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
        query
      )}&countrycodes=in&limit=5`,
      {
        headers: {
          "User-Agent": "SmartBusTrackingApp",
        },
      }
    );

    if (!response.ok) {
      throw new Error(`Nominatim failed: ${response.status}`);
    }

    const data = await response.json();
    res.json(data);
  } catch (error) {
    console.error("SEARCH API ERROR:", error.message);
    res.status(500).json({ error: "Search failed" });
  }
});

// ================= BUS DATA =================
const buses = [{ id: 1, lat: 28.6139, lng: 77.2090 }];

let dynamicRoute = [];
let routeIndex = 0;
let departureTime = null;

// ================= SOCKET =================
io.on("connection", (socket) => {
  console.log("User connected");

  socket.emit("busLocations", buses);

  socket.on("newRoute", (data) => {
    dynamicRoute = data.route || [];
    departureTime = data.departureTime || null;
    routeIndex = 0;

    console.log("Route scheduled at:", new Date(departureTime));
  });
});

// ================= BUS MOVEMENT =================
setInterval(() => {
  if (!dynamicRoute.length) return;
  if (!departureTime) return;

  const now = Date.now();

  // 🚫 Wait until departure time
  if (now < departureTime) {
    io.emit("busLocations", buses);
    return;
  }

  // Move bus
  const point = dynamicRoute[routeIndex];

  buses[0].lat = point.lat;
  buses[0].lng = point.lng;

  routeIndex++;

  // 🔁 Loop route continuously
  if (routeIndex >= dynamicRoute.length) {
    routeIndex = 0;
  }

  io.emit("busLocations", buses);
}, 800);

// ================= SERVER =================
server.listen(3000, () => {
  console.log("Server running on http://localhost:3000");
});