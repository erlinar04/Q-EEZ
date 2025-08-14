const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(bodyParser.json());

// ----------------- Data -----------------
const queues = {}; // treatment => array of patients
const queueCounter = {}; // dateStr => counter
const avgDurations = { consultation: 10, xray: 15, surgery: 30 }; // in minutes

// ----------------- Helpers -----------------
function ensureQueue(treatment) {
  if (!queues[treatment]) queues[treatment] = [];
}

function updatePredictedWait(treatment) {
  let cumulativeWait = 0;
  queues[treatment].forEach(p => {
    if (p.emergency) {
      p.predictedWait = 0; // emergency patients have zero wait
      cumulativeWait += avgDurations[p.treatment] || 10;
    } else {
      cumulativeWait += avgDurations[p.treatment] || 10;
      p.predictedWait = cumulativeWait;
    }
  });
}

// ----------------- Routes -----------------

// Add new patient
app.post('/api/patient/add', (req, res) => {
  const { name, treatment = 'consultation', emergency = false } = req.body;
  ensureQueue(treatment);

  // generate ticketId DDMMYYYY-001
  const today = new Date();
  const dateStr = `${String(today.getDate()).padStart(2,'0')}${String(today.getMonth()+1).padStart(2,'0')}${today.getFullYear()}`;

  if (!queueCounter[dateStr]) queueCounter[dateStr] = 1;
  const ticketNumber = String(queueCounter[dateStr]).padStart(3,'0');
  queueCounter[dateStr]++;
  const ticketId = `${dateStr}-${ticketNumber}`;

  const patient = {  };

  if (emergency) queues[treatment].unshift(patient);
  else queues[treatment].push(patient);

  updatePredictedWait(treatment);

  res.json({ ticketId, position: queues[treatment].indexOf(patient) + 1 });
});

// Get queue for admin
app.get('/api/queue/:treatment', (req, res) => {
  const treatment = req.params.treatment;
  ensureQueue(treatment);

  const queue = queues[treatment].map((p, idx) => ({
    ...p,
    position: idx + 1
  }));

  res.json(queue);
});

// Complete a patient
app.post('/api/patient/complete', (req, res) => {
  const { treatment, id } = req.body;
  ensureQueue(treatment);

  queues[treatment] = queues[treatment].filter(p => p.id !== id);
  updatePredictedWait(treatment);

  res.json({ success: true });
});

// Get patient status
app.get('/api/patient/status/:id', (req, res) => {
  let found = null;
  for (const treatment in queues) {
    if (!Array.isArray(queues[treatment])) continue;
    const idx = queues[treatment].findIndex(p => p.id === req.params.id);
    if (idx !== -1) {
      found = { ...queues[treatment][idx], position: idx + 1 };
      break;
    }
  }
  if (!found) return res.status(404).json({ error: 'Ticket not found' });
  res.json(found);
});

// Get predicted waiting time in seconds
app.get('/api/waiting-time/:id', (req, res) => {
  let found = null;
  for (const treatment in queues) {
    if (!Array.isArray(queues[treatment])) continue;
    const idx = queues[treatment].findIndex(p => p.id === req.params.id);
    if (idx !== -1) {
      const predictedMinutes = queues[treatment][idx].predictedWait || 0;
      found = { 
        id: queues[treatment][idx].id,
        predictedSeconds: predictedMinutes * 60,
        position: idx + 1,
        treatment: treatment,
      };
      break;
    }
  }
  if (!found) return res.status(404).json({ error: 'Ticket not found' });
  res.json(found);
});

// ----------------- Server -----------------
const PORT = 4000;
app.listen(PORT, () => console.log(`backend running on port ${PORT}`));
