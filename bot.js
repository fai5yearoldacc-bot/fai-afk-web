const mineflayer = require('mineflayer');

let bot = null;
let afkInterval = null;
let chatInterval = null;
let sleepInterval = null;
let reconnectTimeout = null;
let logs = [];
let isStopping = false;
let config = null;
let spawnTimestamp = null;

const MAX_LOGS = 300;
const CHAT_MESSAGES = [
  "hi",
  "I am Afk-bot",
  "Subscribe to FaiLive2",
  "I love Minecraft"
];
let chatIndex = 0;

function log(message) {
  const timestamp = new Date().toLocaleTimeString();
  const formattedLog = `[${timestamp}] ${message}`;
  logs.push(formattedLog);
  if (logs.length > MAX_LOGS) {
    logs.shift();
  }
  console.log(formattedLog);
}

function startBot(options) {
  if (bot) {
    log('⚠️ A bot instance is already active or connecting.');
    return false;
  }

  isStopping = false;
  config = options;

  const { host, port, username, authType, password } = options;

  log(`🔌 Connecting to ${host}:${port} as "${username}"...`);

  try {
    bot = mineflayer.createBot({
      host: host,
      port: parseInt(port, 10) || 25565,
      username: username,
      version: false
    });

    setupBotEvents(authType, password);
    return true;
  } catch (err) {
    log(`❌ Connection initialization error: ${err.message}`);
    cleanup();
    return false;
  }
}

function setupBotEvents(authType, password) {
  bot.once('spawn', () => {
    spawnTimestamp = Date.now();
    log('✅ Successfully joined the server!');

    // Handle Login/Register sequence
    if (password) {
      setTimeout(() => {
        if (bot) {
          if (authType === '/register') {
            log(`🔑 Running Auth: /register [password] and /login [password]`);
            bot.chat(`/register ${password} ${password}`);
            setTimeout(() => {
              if (bot) bot.chat(`/login ${password}`);
            }, 2000);
          } else {
            log(`🔑 Running Auth: /login [password]`);
            bot.chat(`/login ${password}`);
          }
        }
      }, 3000);
    }

    startHumanAfkMovement();
    startPeriodicChat();
    startAutoSleepCheck();
  });

  // Auto Respawn on Death
  bot.on('death', () => {
    log('💀 Bot died! Automatically respawning...');
    setTimeout(() => {
      if (bot) bot.respawn();
    }, 2000);
  });

  bot.on('chat', (username, message) => {
    if (username === bot.username) return;
    log(`💬 <${username}> ${message}`);
  });

  bot.on('messagestr', (message, position) => {
    if (position === 'game_info') return;
    if (message.trim()) {
      log(`📜 [Server] ${message}`);
    }
  });

  bot.on('kicked', (reason) => {
    log(`⛔ Bot was kicked/banned: ${reason}`);
  });

  bot.on('error', (err) => {
    log(`❌ Bot Error: ${err.message}`);
    if (err.code === 'ECONNREFUSED') {
      log('ℹ️ Server appears offline or port is closed.');
    }
  });

  bot.on('end', (reason) => {
    log(`🔌 Disconnected: ${reason}`);
    cleanup();

    if (!isStopping && config) {
      log('🔄 Reconnecting automatically in 10 seconds...');
      reconnectTimeout = setTimeout(() => {
        if (!isStopping && config) {
          startBot(config);
        }
      }, 10000);
    }
  });
}

// Advanced Human-like AFK Behavior (Head turn, step, jump)
function startHumanAfkMovement() {
  stopHumanAfkMovement();
  afkInterval = setInterval(() => {
    if (!bot || !bot.entity) return;

    // Random head angle
    const yaw = (Math.random() * Math.PI * 2) - Math.PI;
    const pitch = (Math.random() * Math.PI * 0.5) - (Math.PI * 0.25);
    bot.look(yaw, pitch, true);

    // Random action (Jump or micro-step)
    const action = Math.random();
    if (action > 0.5) {
      bot.setControlState('jump', true);
      setTimeout(() => { if (bot) bot.setControlState('jump', false); }, 400);
    } else {
      bot.setControlState('forward', true);
      setTimeout(() => { if (bot) bot.setControlState('forward', false); }, 300);
    }
  }, 8000);
}

function stopHumanAfkMovement() {
  if (afkInterval) {
    clearInterval(afkInterval);
    afkInterval = null;
  }
}

// Send periodic chat every 3 minutes
function startPeriodicChat() {
  stopPeriodicChat();
  chatInterval = setInterval(() => {
    if (bot && bot.entity) {
      const msg = CHAT_MESSAGES[chatIndex % CHAT_MESSAGES.length];
      log(`🗣️ [Auto Chat] Sending: "${msg}"`);
      bot.chat(msg);
      chatIndex++;
    }
  }, 180000); // 3 minutes = 180,000ms
}

function stopPeriodicChat() {
  if (chatInterval) {
    clearInterval(chatInterval);
    chatInterval = null;
  }
}

// Auto Sleep when Night time occurs
function startAutoSleepCheck() {
  stopAutoSleepCheck();
  sleepInterval = setInterval(async () => {
    if (!bot || !bot.entity || !bot.time) return;

    const isNight = bot.time.timeOfDay >= 12541 && bot.time.timeOfDay <= 23458;
    if (isNight && !bot.isSleeping) {
      const bed = bot.findBlock({
        matching: (block) => bot.isABed(block),
        maxDistance: 5
      });

      if (bed) {
        try {
          log('🌙 Night detected! Going to sleep...');
          await bot.sleep(bed);
          log('😴 Bot is now sleeping in bed.');
        } catch (err) {
          log(`⚠️ Could not sleep: ${err.message}`);
        }
      }
    }
  }, 15000);
}

function stopAutoSleepCheck() {
  if (sleepInterval) {
    clearInterval(sleepInterval);
    sleepInterval = null;
  }
}

function sendUserChat(message) {
  if (bot && bot.entity) {
    bot.chat(message);
    log(`📤 [You]: ${message}`);
    return true;
  }
  return false;
}

function cleanup() {
  stopHumanAfkMovement();
  stopPeriodicChat();
  stopAutoSleepCheck();
  spawnTimestamp = null;
  if (bot) {
    bot.removeAllListeners();
    bot = null;
  }
}

function stopBot() {
  isStopping = true;
  config = null;

  if (reconnectTimeout) {
    clearTimeout(reconnectTimeout);
    reconnectTimeout = null;
  }

  if (bot) {
    log('🛑 Stopping bot manually...');
    try {
      bot.quit();
    } catch (e) {
      log(`⚠️ Disconnect warning: ${e.message}`);
    }
    cleanup();
    log('👋 Bot completely stopped.');
    return true;
  }
  return false;
}

function getStatus() {
  const isOnline = !!bot && !!bot.entity;
  let uptime = 0;
  if (isOnline && spawnTimestamp) {
    uptime = Math.floor((Date.now() - spawnTimestamp) / 1000);
  }

  return {
    online: isOnline,
    connecting: !!bot && !bot.entity,
    username: config ? config.username : null,
    host: config ? config.host : null,
    uptime: uptime
  };
}

function getLogs() {
  return logs;
}

module.exports = {
  startBot,
  stopBot,
  sendUserChat,
  getStatus,
  getLogs
};
