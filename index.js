const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion } = require('@whiskeysockets/baileys');
const pino = require('pino');

async function startBot() {
  const { state, saveCreds } = await useMultiFileAuthState('auth');
  const { version } = await fetchLatestBaileysVersion();

  const sock = makeWASocket({
    version,
    auth: state,
    logger: pino({ level: 'silent' }),
    printQRInTerminal: false
  });

  if (!sock.authState.creds.registered) {
    const phoneNumber = process.env.PHONE_NUMBER;
    if (phoneNumber) {
      setTimeout(async () => {
        try {
          const code = await sock.requestPairingCode(phoneNumber);
          console.log('PAIRING CODE:', code);
        } catch (e) {
          console.log('Pairing error:', e.message);
        }
      }, 3000);
    } else {
      console.log('PHONE_NUMBER not set');
    }
  }

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', (update) => {
    const { connection, lastDisconnect } = update;
    if (connection === 'open') {
      console.log('BOT CONNECTED SUCCESSFULLY');
    }
    if (connection === 'close') {
      const shouldReconnect = lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut;
      console.log('Connection closed, reconnect:', shouldReconnect);
      if (shouldReconnect) startBot();
    }
  });

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return;
    const msg = messages[0];
    if (!msg.message || msg.key.fromMe) return;

    const from = msg.key.remoteJid;
    if (from.endsWith('@g.us')) return;

    const text = msg.message.conversation || msg.message.extendedTextMessage?.text || '';
    const lower = text.trim().toLowerCase();

    let reply = null;
    if (lower.includes('سلام') || lower.includes('السلام')) {
      reply = 'وعليكم السلام ورحمة الله، مرحب بيك. أنا مساعد آلي، خلي رسالتك وحيردوا ليك قريب إن شاء الله.';
    } else if (lower.includes('سعر') || lower.includes('بكم')) {
      reply = 'مرحب بيك، خلي طلبك هنا وحيردوا ليك بالسعر قريب إن شاء الله.';
    } else if (text) {
      reply = 'مرحب بيك، وصلت رسالتك. ده رد آلي، وحيردوا ليك قريب إن شاء الله.';
    }

    if (reply) {
      await sock.sendMessage(from, { text: reply });
    }
  });
}

startBot();

