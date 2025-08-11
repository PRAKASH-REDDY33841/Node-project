const express = require('express');
const bodyParser = require('body-parser');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const app = express();
app.use(bodyParser.json());

// Connect to SQLite (creates file if not exists)
const db = new sqlite3.Database(path.join(__dirname, 'schools.db'), (err) => {
  if (err) {
    console.error('Error connecting to SQLite:', err.message);
  } else {
    console.log('Connected to SQLite database.');
  }
});

// Create table if not exists
db.run(`
  CREATE TABLE IF NOT EXISTS schools (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    address TEXT NOT NULL,
    latitude REAL NOT NULL,
    longitude REAL NOT NULL
  )
`);

// Add School API
app.post('/addSchool', (req, res) => {
  const { name, address, latitude, longitude } = req.body;

  if (!name || !address || latitude === undefined || longitude === undefined) {
    return res.status(400).json({ error: 'All fields are required.' });
  }

  const stmt = db.prepare(`INSERT INTO schools (name, address, latitude, longitude) VALUES (?, ?, ?, ?)`);
  stmt.run([name, address, latitude, longitude], function (err) {
    if (err) {
      return res.status(500).json({ error: 'Failed to add school.' });
    }
    res.status(201).json({ message: 'School added successfully.', id: this.lastID });
  });
  stmt.finalize();
});

// List Schools API - sorted by proximity
app.get('/listSchools', (req, res) => {
  const { latitude, longitude } = req.query;

  if (latitude === undefined || longitude === undefined) {
    return res.status(400).json({ error: 'Latitude and longitude are required.' });
  }

  db.all(`SELECT * FROM schools`, [], (err, rows) => {
    if (err) {
      return res.status(500).json({ error: 'Failed to retrieve schools.' });
    }

    const userLat = parseFloat(latitude);
    const userLon = parseFloat(longitude);

    // Calculate distance using Haversine formula
    const sorted = rows.map(school => {
      const dist = haversineDistance(userLat, userLon, school.latitude, school.longitude);
      return { ...school, distance: dist };
    }).sort((a, b) => a.distance - b.distance);

    res.json(sorted);
  });
});

// Haversine distance in km
function haversineDistance(lat1, lon1, lat2, lon2) {
  const toRad = (value) => (value * Math.PI) / 180;
  const R = 6371; // Earth radius in km
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLon / 2) ** 2;
  return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

const PORT = 3000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
