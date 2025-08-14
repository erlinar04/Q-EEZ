const SERVER = 'http://localhost:4000';

// ---------------- Admin Functions ----------------
async function loadQueue() {
  const queueBody = document.getElementById('queueBody');
  queueBody.innerHTML = '';

  const treatments = ['consultation', 'xray', 'surgery'];

  for (const treatment of treatments) {
    const res = await fetch(`${SERVER}/api/queue/${treatment}`);
    const data = await res.json();

    data.forEach(p => {
      const row = document.createElement('tr');
      row.classList.add('queue-row');

      // store predicted wait and added timestamp
      row.dataset.predicted = p.predictedWait || 0;
      row.dataset.addedTime = Date.now();
      row.dataset.notified = 'false';
      row.dataset.emergency = p.emergency ? 'true' : 'false';

      row.innerHTML = `
        <td>${p.id}</td>
        <td>${p.name}</td>
        <td>${p.emergency ? 'Yes' : 'No'}</td>
        <td class="wait-time">${Math.ceil(p.predictedWait)} min</td>
        <td><button onclick="completePatient('${treatment}','${p.id}')">Complete</button></td>
      `;

      // highlight emergency patients
      if (p.emergency) row.style.background = '#ffeb3b';

      queueBody.appendChild(row);
    });
  }
}

// Add new patient
async function addPatient() {
  const name = document.getElementById('nameInput').value.trim();
  const treatment = document.getElementById('treatmentSelect').value;
  const emergency = document.getElementById('emergencyInput').checked;

  if (!name) return alert('Enter patient name');

  await fetch(`${SERVER}/api/patient/add`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, treatment, emergency })
  });

  loadQueue();
}

// Complete patient
async function completePatient(treatment, id) {
  await fetch(`${SERVER}/api/patient/complete`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ treatment, id })
  });
  loadQueue();
}

// ---------------- Admin Live Timer ----------------
function startAdminTimer() {
  setInterval(() => {
    const rows = document.querySelectorAll('.queue-row');
    rows.forEach(row => {
      const predicted = parseFloat(row.dataset.predicted) || 0;
      const addedTime = parseFloat(row.dataset.addedTime) || Date.now();
      const elapsed = (Date.now() - addedTime) / 60000; // minutes
      const remaining = Math.max(predicted - elapsed, 0);
      const span = row.querySelector('.wait-time');
      if (span) span.innerText = Math.ceil(remaining) + ' min';

      // skip emergency: already yellow
      if (row.dataset.emergency === 'true') return;

      // highlight if <2 mins
      if (remaining <= 2 && row.dataset.notified === 'false') {
        row.style.background = '#fff59d'; // light yellow
      }

      // notify/green when 0
      if (remaining <= 0 && row.dataset.notified === 'false') {
        row.style.background = '#81c784'; // green
        row.dataset.notified = 'true';
      }
    });
  }, 1000);
}

// ---------------- Patient Functions ----------------
async function loadStatus() {
  const ticketId = document.getElementById('ticketInput').value.trim();
  if (!ticketId) return alert('Enter ticket ID');

  const res = await fetch(`${SERVER}/api/patient/status/${ticketId}`);
  const box = document.getElementById('statusBox');

  if (res.status === 404) {
    box.innerHTML = '<p>Ticket not found</p>';
    return;
  }

  const data = await res.json();
  const addedTime = Date.now(); // timestamp for live countdown

  box.dataset.predicted = data.predictedWait || 0;
  box.dataset.addedTime = addedTime;
  box.dataset.notified = 'false';
  box.dataset.emergency = data.emergency ? 'true' : 'false';

  box.innerHTML = `
    <p><strong>Name:</strong> ${data.name}</p>
    <p><strong>Position:</strong> ${data.position}</p>
    <p><strong>Status:</strong> ${data.status}</p>
    <p><strong>Predicted Wait:</strong> <span class="wait-time">${Math.ceil(data.predictedWait)} min</span></p>
  `;

  // emergency patient highlight
  if (data.emergency) box.style.background = '#ffeb3b';
  else box.style.background = '#fff';
}

// ---------------- Patient Live Timer ----------------
function startPatientTimer() {
  setInterval(() => {
    const box = document.getElementById('statusBox');
    if (!box.dataset.predicted || !box.dataset.addedTime) return;

    const predicted = parseFloat(box.dataset.predicted) || 0;
    const addedTime = parseFloat(box.dataset.addedTime) || Date.now();
    const elapsed = (Date.now() - addedTime) / 60000; // minutes
    const remaining = Math.max(predicted - elapsed, 0);

    const span = box.querySelector('.wait-time');
    if (span) span.innerText = Math.ceil(remaining) + ' min';

    // skip emergency: already yellow
    if (box.dataset.emergency === 'true') return;

    // highlight if <2 mins
    if (remaining <= 2 && box.dataset.notified === 'false') {
      box.style.background = '#fff59d';
    }

    // notify when 0
    if (remaining <= 0 && box.dataset.notified === 'false') {
      box.style.background = '#81c784';
      alert('Your turn is now! Please proceed.');
      box.dataset.notified = 'true';
    }
  }, 1000);
}

// ---------------- Initialize ----------------
window.onload = () => {
  if (document.getElementById('queueBody')) loadQueue();
  startAdminTimer();
  startPatientTimer();
};
