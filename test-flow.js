const io = require('socket.io-client');

const SERVER_URL = 'http://localhost:3000';
const ROOM_ID = 'test-screening-room-' + Date.now();

console.log('🧪 Starting Watch Together integration test...\n');

async function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function runTests() {
  let passed = 0;
  let total = 0;

  function assert(condition, message) {
    total++;
    if (condition) {
      console.log(`✅ [PASS] ${message}`);
      passed++;
    } else {
      console.error(`❌ [FAIL] ${message}`);
    }
  }

  // Client 1 (Alice)
  const client1 = io(SERVER_URL, { transports: ['websocket'] });
  // Client 2 (Bob)
  const client2 = io(SERVER_URL, { transports: ['websocket'] });

  await new Promise((resolve) => {
    let connected = 0;
    const check = () => {
      connected++;
      if (connected === 2) resolve();
    };
    client1.on('connect', check);
    client2.on('connect', check);
  });

  assert(client1.connected && client2.connected, 'Both Socket clients connected to server');

  // Test 1: Alice joins room
  const aliceJoined = await new Promise((resolve) => {
    client1.once('room-joined', (data) => resolve(data));
    client1.emit('join-room', { roomId: ROOM_ID, userName: 'Alice' });
  });

  assert(aliceJoined.roomId === ROOM_ID && aliceJoined.isInitiator === true, 'Alice joined as room initiator (1/2)');

  // Test 2: Bob joins room
  const bobJoined = await new Promise((resolve) => {
    let peerNotification = false;
    let selfJoined = false;

    client1.once('peer-joined', (data) => {
      peerNotification = data.peerName === 'Bob';
      if (peerNotification && selfJoined) resolve(true);
    });

    client2.once('room-joined', (data) => {
      selfJoined = data.roomId === ROOM_ID && data.isInitiator === false;
      if (peerNotification && selfJoined) resolve(true);
    });

    client2.emit('join-room', { roomId: ROOM_ID, userName: 'Bob' });
  });

  assert(bobJoined, 'Bob joined and Alice received peer-joined notification (2/2)');

  await sleep(100);

  // Test 3: Chat message test (filter out system messages)
  const chatReceived = await new Promise((resolve) => {
    const handler = (msg) => {
      if (!msg.isSystem && msg.senderName === 'Alice' && msg.text === 'Popcorn is ready! 🍿') {
        client2.off('chat-message', handler);
        resolve(msg);
      }
    };
    client2.on('chat-message', handler);
    client1.emit('send-message', { roomId: ROOM_ID, text: 'Popcorn is ready! 🍿', senderName: 'Alice' });
  });

  assert(chatReceived && chatReceived.timestamp, `Chat received with timestamp (${chatReceived.timestamp}) and sender`);

  // Test 4: Video Play Sync
  const playReceived = await new Promise((resolve) => {
    client2.once('peer-video-play', (data) => resolve(data));
    client1.emit('video-play', { roomId: ROOM_ID, currentTime: 15.5 });
  });

  assert(playReceived && playReceived.currentTime === 15.5, 'Bob received video-play at 15.5s from Alice');

  // Test 5: Video Pause Sync
  const pauseReceived = await new Promise((resolve) => {
    client1.once('peer-video-pause', (data) => resolve(data));
    client2.emit('video-pause', { roomId: ROOM_ID, currentTime: 20.0 });
  });

  assert(pauseReceived && pauseReceived.currentTime === 20.0, 'Alice received video-pause at 20.0s from Bob');

  // Test 6: Video Seek Sync
  const seekReceived = await new Promise((resolve) => {
    client2.once('peer-video-seek', (data) => resolve(data));
    client1.emit('video-seek', { roomId: ROOM_ID, currentTime: 64.2 });
  });

  assert(seekReceived && seekReceived.currentTime === 64.2, 'Bob received video-seek at 64.2s from Alice');

  // Test 7: Video Change
  const changeReceived = await new Promise((resolve) => {
    client2.once('peer-video-change', (data) => resolve(data));
    client1.emit('video-change', {
      roomId: ROOM_ID,
      video: {
        url: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4',
        title: 'Sintel (Fantasy Adventure)'
      }
    });
  });

  assert(changeReceived && changeReceived.video.title === 'Sintel (Fantasy Adventure)', 'Bob received video change to Sintel');

  // Test 8: Room Limit (Max 2 people) - Client 3 tries to join
  const client3 = io(SERVER_URL, { transports: ['websocket'] });
  await new Promise((resolve) => client3.once('connect', resolve));

  const roomFullResult = await new Promise((resolve) => {
    client3.once('room-full', (data) => resolve(data));
    client3.emit('join-room', { roomId: ROOM_ID, userName: 'Eve' });
  });

  assert(roomFullResult && roomFullResult.message.includes('2 participants'), 'Client 3 was rejected: Room is full (max 2 enforced)');

  // Test 9: Peer leaves room
  const peerLeftResult = await new Promise((resolve) => {
    client1.once('peer-left', (data) => resolve(data));
    client2.disconnect();
  });

  assert(peerLeftResult && peerLeftResult.peerName === 'Bob', 'Alice received peer-left when Bob disconnected');

  client1.disconnect();
  client3.disconnect();

  console.log(`\n🎉 Test Suite Completed: ${passed}/${total} checks passed!\n`);

  process.exit(passed === total ? 0 : 1);
}

runTests().catch((err) => {
  console.error('Test error:', err);
  process.exit(1);
});
+