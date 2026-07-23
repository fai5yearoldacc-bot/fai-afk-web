const botForm = document.getElementById('botForm');
const startBtn = document.getElementById('startBtn');
const rejoinBtn = document.getElementById('rejoinBtn');
const stopBtn = document.getElementById('stopBtn');
const statusBadge = document.getElementById('statusBadge');
const statusText = document.getElementById('statusText');
const alertBox = document.getElementById('alertBox');
const consoleLogs = document.getElementById('consoleLogs');
const clearLogsBtn = document.getElementById('clearLogsBtn');
const uptimeText = document.getElementById('uptimeText');
const chatForm = document.getElementById('chatForm');
const chatInput = document.getElementById('chatInput');
const sendChatBtn = document.getElementById('sendChatBtn');

let lastLogCount = 0;

function formatUptime(seconds) {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  return [hrs, mins, secs].map(v => v < 10 ? '0' + v : v).join(':');
}

function showAlert(message) {
  alertBox.textContent = message;
  alertBox.classList.remove('hidden');
}

function hideAlert() {
  alertBox.classList.add('hidden');
  alertBox.textContent = '';
}

function updateUIStatus(status) {
  if (status.online) {
    statusBadge.className = 'status-badge online';
    statusText.textContent = `Online (${status.username})`;
    startBtn.disabled = true;
    rejoinBtn.disabled = false;
    stopBtn.disabled = false;
    chatInput.disabled = false;
    sendChatBtn.disabled = false;
    uptimeText.textContent = formatUptime(status.uptime || 0);
  } else if (status.connecting) {
    statusBadge.className = 'status-badge connecting';
    statusText.textContent = 'Connecting...';
    startBtn.disabled = true;
    rejoinBtn.disabled = true;
    stopBtn.disabled = true;
    chatInput.disabled = true;
    sendChatBtn.disabled = true;
    uptimeText.textContent = '00:00:00';
  } else {
    statusBadge.className = 'status-badge';
    statusText.textContent = 'Offline';
    startBtn.disabled = false;
    rejoinBtn.disabled = true;
    stopBtn.disabled = true;
    chatInput.disabled = true;
    sendChatBtn.disabled = true;
    uptimeText.textContent = '00:00:00';
  }
}

async function fetchStatus() {
  try {
    const res = await fetch('/status');
    const data = await res.json();
    updateUIStatus(data);
  } catch (err) {
    console.error('Failed to fetch status:', err);
  }
}

async function fetchLogs() {
  try {
    const res = await fetch('/logs');
    const data = await res.json();
    
    if (data.logs && data.logs.length !== lastLogCount) {
      consoleLogs.innerHTML = '';
      data.logs.forEach(log => {
        const div = document.createElement('div');
        div.className = 'log-entry';
        div.textContent = log;
        consoleLogs.appendChild(div);
      });
      consoleLogs.scrollTop = consoleLogs.scrollHeight;
      lastLogCount = data.logs.length;
    }
  } catch (err) {
    console.error('Failed to fetch logs:', err);
  }
}

botForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  hideAlert();

  const payload = {
    username: document.getElementById('username').value.trim(),
    host: document.getElementById('host').value.trim(),
    port: document.getElementById('port').value.trim() || 25565,
    authType: document.getElementById('authType').value,
    password: document.getElementById('password').value
  };

  startBtn.disabled = true;

  try {
    const res = await fetch('/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    const data = await res.json();
    if (!data.success) {
      showAlert(data.message);
      startBtn.disabled = false;
    }
  } catch (err) {
    showAlert('Error starting bot.');
    startBtn.disabled = false;
  }
});

rejoinBtn.addEventListener('click', async () => {
  hideAlert();
  try {
    const res = await fetch('/rejoin', { method: 'POST' });
    const data = await res.json();
    if (!data.success) showAlert(data.message);
  } catch (err) {
    showAlert('Error rejoining.');
  }
});

stopBtn.addEventListener('click', async () => {
  hideAlert();
  stopBtn.disabled = true;

  try {
    const res = await fetch('/stop', { method: 'POST' });
    const data = await res.json();
    if (!data.success) showAlert(data.message);
  } catch (err) {
    showAlert('Error stopping bot.');
  }
});

chatForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const message = chatInput.value.trim();
  if (!message) return;

  chatInput.value = '';

  try {
    const res = await fetch('/send-chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message })
    });
    const data = await res.json();
    if (!data.success) showAlert(data.message);
  } catch (err) {
    showAlert('Failed to send chat.');
  }
});

clearLogsBtn.addEventListener('click', () => {
  consoleLogs.innerHTML = '';
  lastLogCount = 0;
});

setInterval(fetchStatus, 1000);
setInterval(fetchLogs, 1500);

fetchStatus();
fetchLogs();
