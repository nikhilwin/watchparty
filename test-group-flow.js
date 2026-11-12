const io = require('socket.io-client');

const SERVER_URL = 'http://localhost:3000';
const ROOM_ID = 'group-cinema-party-' + Date.now();

console.log('🧪 Starting Watch Together Multi-Party & YouTube Integration Tests...\n');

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

  // Connect 4 clients (simulating a 4-person group watch party)
  const client1 = io(SERVER_URL, { transports: ['websocket'] }); // Alice
  const client2 = io(SERVER_URL, { transports: ['websocket'] }); // Bob
  const client3 = io(SERVER_URL, { transports: ['websocket'] }); // Charlie
  const client4 = io(SERVER_URL, { transports: ['websocket'] }); // David

  await new Promise((resolve) => {
    let connected = 0;
    const check = () => {
      connected++;
      if (connected === 4) resolve();
    };
    client1.on('connect', check);
    client2.on('connect', check);
    client3.on('connect', check);
    client4.on('connect', check);
  });

  assert(true, 'All 4 clients connected to server');

  // Test 1: Alice joins as Host (1/4)
  const aliceJoin = await new Promise((resolve) => {
    client1.once('room-joined', resolve);
    client1.emit('join-room', { roomId: ROOM_ID, userName: 'Alice' });
  });
  assert(aliceJoin.usersCount === 1 && aliceJoin.isInitiator === true, 'Alice joined as Room Host (1 member)');

  // Test 2: Bob joins (2/4)
  const bobJoin = await new Promise((resolve) => {
    client2.once('room-joined', resolve);
    client2.emit('join-room', { roomId: ROOM_ID, userName: 'Bob' });
  });
  assert(bobJoin.usersCount === 2, 'Bob joined room (2 members)');

  // Test 3: Charlie joins (3/4) - Verifies >2 people works!
  const charlieJoin = await new Promise((resolve) => {
    client3.once('room-joined', resolve);
    client3.emit('join-room', { roomId: ROOM_ID, userName: 'Charlie' });
  });
  assert(charlieJoin.usersCount === 3, 'Charlie joined room without rejection! (>2 people supported: 3 members)');

  // Test 4: David joins (4/4) - 4-person party!
  const davidJoin = await new Promise((resolve) => {
    client4.once('room-joined', resolve);
    client4.emit('join-room', { roomId: ROOM_ID, userName: 'David' });
  });
  assert(davidJoin.usersCount === 4, 'David joined room! (4 members in group)');

  await sleep(150);

  // Test 5: YouTube Video Switching across whole group
  const ytUrl = 'https://www.youtube.com/watch?v=aqz-KE-bpKQ';
  const ytVideo = {
    url: ytUrl,
    title: 'Big Buck Bunny (YouTube 4K)',
    type: 'youtube'
  };

  const receiveYoutubeChange = Promise.all([
    new Promise((resolve) => client2.once('peer-video-change', resolve)),
    new Promise((resolve) => client3.once('peer-video-change', resolve)),
    new Promise((resolve) => client4.once('peer-video-change', resolve))
  ]);

  client1.emit('video-change', { roomId: ROOM_ID, video: ytVideo });
  const results = await receiveYoutubeChange;
  assert(
    results.every((r) => r.video.url === ytUrl && r.video.type === 'youtube'),
    'All 3 friends received YouTube video change to Big Buck Bunny 4K'
  );

  // Test 6: Synced Play across all 4 viewers
  const receivePlay = Promise.all([
    new Promise((resolve) => client1.once('peer-video-play', resolve)),
    new Promise((resolve) => client2.once('peer-video-play', resolve)),
    new Promise((resolve) => client4.once('peer-video-play', resolve))
  ]);

  client3.emit('video-play', { roomId: ROOM_ID, currentTime: 45.0 });
  const playResults = await receivePlay;
  assert(
    playResults.every((r) => r.currentTime === 45.0 && r.senderName === 'Charlie'),
    'Charlie played YouTube stream at 45.0s, synced across Alice, Bob, and David'
  );

  // Test 7: Synced Seek across all viewers
  const receiveSeek = Promise.all([
    new Promise((resolve) => client1.once('peer-video-seek', resolve)),
    new Promise((resolve) => client2.once('peer-video-seek', resolve)),
    new Promise((resolve) => client3.once('peer-video-seek', resolve))
  ]);

  client4.emit('video-seek', { roomId: ROOM_ID, currentTime: 130.5 });
  const seekResults = await receiveSeek;
  assert(
    seekResults.every((r) => r.currentTime === 130.5 && r.senderName === 'David'),
    'David seeked YouTube stream to 130.5s, all 3 peers synchronized'
  );

  // Test 8: Multi-Peer Group Call announcement
  const receiveCallJoin = Promise.all([
    new Promise((resolve) => client2.once('peer-call-joined', resolve)),
    new Promise((resolve) => client3.once('peer-call-joined', resolve)),
    new Promise((resolve) => client4.once('peer-call-joined', resolve))
  ]);

  client1.emit('call-join', { roomId: ROOM_ID });
  const callJoinResults = await receiveCallJoin;
  assert(
    callJoinResults.every((r) => r.peerName === 'Alice'),
    'Alice started group call, Bob, Charlie, and David received peer-call-joined notification'
  );

  // Test 9: Member leaves room, count updates for remaining 3 members
  const receiveLeave = new Promise((resolve) => client1.once('peer-left', resolve));
  client4.disconnect();
  const leaveResult = await receiveLeave;
  assert(
    leaveResult.peerName === 'David' && leaveResult.usersCount === 3,
    'David left room, Alice received peer-left with updated 3-member count'
  );

  client1.disconnect();
  client2.disconnect();
  client3.disconnect();

  console.log(`\n🎉 Multi-Party & YouTube Test Suite Completed: ${passed}/${total} checks passed!\n`);
  process.exit(passed === total ? 0 : 1);
}

runTests().catch((err) => {
  console.error('Test error:', err);
  process.exit(1);
});
