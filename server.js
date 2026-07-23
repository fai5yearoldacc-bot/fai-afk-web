const express = require('express');
const path = require('path');
const { startBot, stopBot, sendUserChat, getStatus, getLogs } = require('./bot');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

let lastConfig = null;

app.post('/start', (req, res) => {
  const { host, port, username, authType, password } = req.body;

  if (!host || !username) {
    return res.status(400).json({
      success: false,
      message: 'Server IP and Bot Username are required.'
    });
  }

  const currentStatus = getStatus();
  if (currentStatus.online || currentStatus.connecting) {
    return res.status(400).json({
      success: false,
      message: 'A bot instance is already running.'
    });
  }

  lastConfig = {
    host,
    port: port || 25565,
    username,
    authType: authType || '/login',
    password: password || ''
  };

  const started = startBot(lastConfig);

  if (started) {
    return res.json({ success: true, message: 'Connecting bot to server...' });
  } else {
    return res.status(500).json({ success: false, message: 'Failed to start bot.' });
  }
});

app.post('/stop', (req, res) => {
  const stopped = stopBot();
  if (stopped) {
    return res.json({ success: true, message: 'Bot stopped successfully.' });
  } else {
    return res.status(400).json({ success: false, message: 'No active bot to stop.' });
  }
});

app.post('/rejoin', (req, res) => {
  if (!lastConfig) {
    return res.status(400).json({ success: false, message: 'No previous configuration found to rejoin.' });
  }
  stopBot();
  setTimeout(() => {
    startBot(lastConfig);
  }, 2000);
  return res.json({ success: true, message: 'Rejoining server...' });
});

app.post('/send-chat', (req, res) => {
  const { message } = req.body;
  if (!message) {
    return res.status(400).json({ success: false, message: 'Message cannot be empty.' });
  }

  const sent = sendUserChat(message);
  if (sent) {
    return res.json({ success: true, message: 'Message sent.' });
  } else {
    return res.status(400).json({ success: false, message: 'Bot is offline.' });
  }
});

app.get('/status', (req, res) => {
  res.json(getStatus());
});

app.get('/logs', (req, res) => {
  res.json({ logs: getLogs() });
});

app.listen(PORT, () => {
  console.log(`Fai AFK WEB Server running on port ${PORT}`);
});
