const { createServer } = require('http');
const { parse } = require('url');
const { createHmac } = require('crypto');
const next = require('next');
const { Server } = require('socket.io');

const dev = process.env.NODE_ENV !== 'production';
const hostname = process.env.HOSTNAME || '0.0.0.0';
const port = parseInt(process.env.PORT || '3000', 10);

const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

// Default initial video (Blender open movie on YouTube)
const DEFAULT_VIDEO = {
  url: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
  title: 'Big Buck Bunny (YouTube 4K)',
  type: 'youtube',
  currentTime: 0,
  isPlaying: false,
  timestamp: Date.now(),
};

// In-memory room state: roomId => { users, callParticipants, videoState, userProfiles, hostId }
const rooms = new Map();
const STUN_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
];
const configuredTurnUrls = (process.env.TURN_URLS || '')
  .split(',')
  .map((url) => url.trim())
  .filter(Boolean);
const turnUrls = configuredTurnUrls.filter((url) => /^turns?:/i.test(url));
const turnSharedSecret = process.env.TURN_SHARED_SECRET;

if (turnUrls.length !== configuredTurnUrls.length) {
  console.warn('Ignoring TURN_URLS entries that do not use the turn: or turns: scheme.');
}

if (turnUrls.length && !turnSharedSecret) {
  console.warn('TURN_URLS is set but TURN_SHARED_SECRET is missing; calls will use STUN only.');
}

const getIceServers = (socketId) => {
  if (!turnUrls.length || !turnSharedSecret) {
    return { iceServers: STUN_SERVERS, turnAvailable: false };
  }

  const username = `${Math.floor(Date.now() / 1000) + 3600}:${socketId}`;
  const credential = createHmac('sha1', turnSharedSecret).update(username).digest('base64');

  return {
    iceServers: [
      ...STUN_SERVERS,
      { urls: turnUrls, username, credential },
    ],
    turnAvailable: true,
  };
};

const normalizeRoomId = (roomId) => {
  if (typeof roomId !== 'string') return null;
  const normalized = roomId.trim().toLowerCase();
  return /^[a-z0-9_-]{1,80}$/.test(normalized) ? normalized : null;
};

const normalizeName = (userName) => {
  if (typeof userName !== 'string') return '';
  return userName.trim().replace(/\s+/g, ' ').slice(0, 24);
};

app.prepare().then(() => {
  const server = createServer(async (req, res) => {
    try {
      const parsedUrl = parse(req.url, true);
      await handle(req, res, parsedUrl);
    } catch (err) {
      console.error('Error handling request:', req.url, err);
      res.statusCode = 500;
      res.end('Internal Server Error');
    }
  });

  const io = new Server(server, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST']
    }
  });

  io.on('connection', (socket) => {
    let currentRoomId = null;

    socket.on('join-room', ({ roomId, userName }) => {
      roomId = normalizeRoomId(roomId);
      if (!roomId) {
        socket.emit('room-error', { message: 'Invalid room code.' });
        return;
      }

      let room = rooms.get(roomId);
      if (!room) {
        room = {
          users: new Set(),
          videoState: { ...DEFAULT_VIDEO },
          userProfiles: new Map(),
          callParticipants: new Set(),
          hostId: null
        };
        rooms.set(roomId, room);
      }

      currentRoomId = roomId;
      room.users.add(socket.id);

      if (!room.hostId) room.hostId = socket.id;
      const isHost = room.hostId === socket.id;
      const assignedName = normalizeName(userName) || `Viewer ${room.users.size}`;
      
      const userProfile = {
        id: socket.id,
        name: assignedName,
        isHost,
        joinedAt: Date.now()
      };
      room.userProfiles.set(socket.id, userProfile);

      socket.join(roomId);

      // Collect existing participants (excluding this new user)
      const existingParticipants = [];
      for (const [id, profile] of room.userProfiles.entries()) {
        if (id !== socket.id) {
          existingParticipants.push(profile);
        }
      }

      // Send join acknowledgment with all room state and members
      socket.emit('room-joined', {
        roomId,
        user: userProfile,
        isInitiator: isHost,
        usersCount: room.users.size,
        participants: Array.from(room.userProfiles.values()),
        existingUsers: existingParticipants,
        videoState: room.videoState
      });

      // Notify other room participants
      socket.to(roomId).emit('peer-joined', {
        peerId: socket.id,
        peerName: assignedName,
        isHost,
        usersCount: room.users.size,
        participants: Array.from(room.userProfiles.values())
      });

      // Announce join in room chat
      io.to(roomId).emit('chat-message', {
        id: 'sys-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7),
        senderId: 'system',
        senderName: 'System',
        text: `${assignedName} joined the watch party! 🎉`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        isSystem: true
      });
    });

    // Video synchronization
    socket.on('video-play', (payload = {}) => {
      const { roomId: requestedRoomId, currentTime } = payload || {};
      const roomId = normalizeRoomId(requestedRoomId);
      const room = roomId && roomId === currentRoomId ? rooms.get(roomId) : null;
      if (!room?.users.has(socket.id) || !Number.isFinite(currentTime) || currentTime < 0) return;

      const timestamp = Date.now();
      room.videoState = { ...room.videoState, isPlaying: true, currentTime, timestamp };
      const senderName = room.userProfiles.get(socket.id)?.name || 'Someone';
      socket.to(roomId).emit('peer-video-play', {
        currentTime,
        timestamp,
        senderId: socket.id,
        senderName,
      });
    });

    socket.on('video-pause', (payload = {}) => {
      const { roomId: requestedRoomId, currentTime } = payload || {};
      const roomId = normalizeRoomId(requestedRoomId);
      const room = roomId && roomId === currentRoomId ? rooms.get(roomId) : null;
      if (!room?.users.has(socket.id) || !Number.isFinite(currentTime) || currentTime < 0) return;

      const timestamp = Date.now();
      room.videoState = { ...room.videoState, isPlaying: false, currentTime, timestamp };
      const senderName = room.userProfiles.get(socket.id)?.name || 'Someone';
      socket.to(roomId).emit('peer-video-pause', {
        currentTime,
        timestamp,
        senderId: socket.id,
        senderName,
      });
    });

    socket.on('video-seek', (payload = {}) => {
      const { roomId: requestedRoomId, currentTime } = payload || {};
      const roomId = normalizeRoomId(requestedRoomId);
      const room = roomId && roomId === currentRoomId ? rooms.get(roomId) : null;
      if (!room?.users.has(socket.id) || !Number.isFinite(currentTime) || currentTime < 0) return;

      const timestamp = Date.now();
      room.videoState = { ...room.videoState, currentTime, timestamp };
      const senderName = room.userProfiles.get(socket.id)?.name || 'Someone';
      socket.to(roomId).emit('peer-video-seek', {
        currentTime,
        timestamp,
        isPlaying: room.videoState.isPlaying,
        senderId: socket.id,
        senderName,
      });
    });

    socket.on('video-change', ({ roomId, video }) => {
      roomId = normalizeRoomId(roomId);
      if (!roomId) return;
      const room = rooms.get(roomId);
      if (!room || !video || typeof video.url !== 'string') return;
      const url = video.url.trim();
      if (!/^https?:\/\//i.test(url) || url.length > 2048) return;
      const cleanVideo = {
        ...video,
        url,
        title: typeof video.title === 'string' ? video.title.trim().slice(0, 120) || 'Online Video' : 'Online Video',
        type: video.type || 'youtube',
      };
      room.videoState = {
        ...room.videoState,
        ...cleanVideo,
        currentTime: 0,
        isPlaying: false,
        timestamp: Date.now()
      };
      const senderName = room?.userProfiles.get(socket.id)?.name || 'Someone';
      socket.to(roomId).emit('peer-video-change', { video: cleanVideo, senderId: socket.id, senderName });

      io.to(roomId).emit('chat-message', {
        id: 'sys-' + Date.now(),
        senderId: 'system',
        senderName: 'System',
        text: `${senderName} changed video to: "${cleanVideo.title}"`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        isSystem: true
      });
    });

    socket.on('sync-request', (payload = {}) => {
      const { roomId: requestedRoomId } = payload || {};
      const roomId = normalizeRoomId(requestedRoomId);
      const room = roomId && roomId === currentRoomId ? rooms.get(roomId) : null;
      if (!room?.users.has(socket.id)) return;

      const timestamp = Date.now();
      const elapsed = room.videoState.isPlaying
        ? Math.max(0, timestamp - room.videoState.timestamp) / 1000
        : 0;
      socket.emit('peer-sync-response', {
        videoState: {
          ...room.videoState,
          currentTime: room.videoState.currentTime + elapsed,
          timestamp,
        },
      });
    });

    // Chat messages
    socket.on('send-message', ({ roomId, text, senderName }) => {
      if (typeof text !== 'string') return;
      const cleanText = text.trim().slice(0, 500);
      if (!cleanText) return;
      const room = rooms.get(roomId);
      const name = normalizeName(senderName) || room?.userProfiles.get(socket.id)?.name || 'Viewer';
      const message = {
        id: 'msg-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7),
        senderId: socket.id,
        senderName: name,
        text: cleanText,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        isSystem: false
      };
      io.to(roomId).emit('chat-message', message);
    });

    // Socket.IO carries signaling only; WebRTC sends encrypted media peer-to-peer or via TURN.
    const getCurrentRoom = (requestedRoomId) => {
      const roomId = normalizeRoomId(requestedRoomId);
      if (!roomId || roomId !== currentRoomId) return null;
      const room = rooms.get(roomId);
      return room?.users.has(socket.id) ? room : null;
    };

    const notifyCallLeft = (room) => {
      room.callParticipants.delete(socket.id);
      for (const peerId of room.callParticipants) {
        io.to(peerId).emit('peer-call-left', { peerId: socket.id });
        io.to(peerId).emit('peer-call-state', {
          peerId: socket.id,
          inCall: false,
          isAudioMuted: false,
          isVideoOff: false,
        });
      }
    };

    socket.on('call-join', (payload = {}) => {
      const { roomId } = payload || {};
      const room = getCurrentRoom(roomId);
      if (!room) return;

      const alreadyInCall = room.callParticipants.has(socket.id);
      const senderName = room.userProfiles.get(socket.id)?.name || 'Viewer';
      socket.emit('call-ice-servers', getIceServers(socket.id));
      room.callParticipants.add(socket.id);

      if (!alreadyInCall) {
        for (const peerId of room.callParticipants) {
          if (peerId !== socket.id) {
            io.to(peerId).emit('peer-call-joined', {
              peerId: socket.id,
              peerName: senderName,
            });
          }
        }
      }
    });

    socket.on('call-leave', (payload = {}) => {
      const { roomId } = payload || {};
      const room = getCurrentRoom(roomId);
      if (room?.callParticipants.has(socket.id)) notifyCallLeft(room);
    });

    socket.on('webrtc-offer', (payload = {}) => {
      const { roomId, targetId, sdp } = payload || {};
      const room = getCurrentRoom(roomId);
      if (
        !room?.callParticipants.has(socket.id) ||
        typeof targetId !== 'string' ||
        !room.callParticipants.has(targetId) ||
        !sdp ||
        sdp.type !== 'offer' ||
        typeof sdp.sdp !== 'string' ||
        sdp.sdp.length > 100_000
      ) return;

      io.to(targetId).emit('webrtc-offer', {
        sdp,
        senderId: socket.id,
        senderName: room.userProfiles.get(socket.id)?.name || 'Viewer',
      });
    });

    socket.on('webrtc-answer', (payload = {}) => {
      const { roomId, targetId, sdp } = payload || {};
      const room = getCurrentRoom(roomId);
      if (
        !room?.callParticipants.has(socket.id) ||
        typeof targetId !== 'string' ||
        !room.callParticipants.has(targetId) ||
        !sdp ||
        sdp.type !== 'answer' ||
        typeof sdp.sdp !== 'string' ||
        sdp.sdp.length > 100_000
      ) return;

      io.to(targetId).emit('webrtc-answer', { sdp, senderId: socket.id });
    });

    socket.on('webrtc-ice-candidate', (payload = {}) => {
      const { roomId, targetId, candidate } = payload || {};
      const room = getCurrentRoom(roomId);
      if (
        !room?.callParticipants.has(socket.id) ||
        typeof targetId !== 'string' ||
        !room.callParticipants.has(targetId) ||
        !candidate ||
        typeof candidate.candidate !== 'string' ||
        candidate.candidate.length > 2048
      ) return;

      io.to(targetId).emit('webrtc-ice-candidate', {
        candidate,
        senderId: socket.id,
      });
    });

    socket.on('call-state', (payload = {}) => {
      const { roomId, inCall, isAudioMuted, isVideoOff } = payload || {};
      const room = getCurrentRoom(roomId);
      if (!room?.callParticipants.has(socket.id)) return;
      if (
        typeof inCall !== 'boolean' ||
        typeof isAudioMuted !== 'boolean' ||
        typeof isVideoOff !== 'boolean'
      ) return;

      for (const peerId of room.callParticipants) {
        if (peerId !== socket.id) {
          io.to(peerId).emit('peer-call-state', {
            peerId: socket.id,
            inCall,
            isAudioMuted,
            isVideoOff,
          });
        }
      }
    });

    // Disconnect cleanup
    const handleLeave = () => {
      if (!currentRoomId) return;
      const room = rooms.get(currentRoomId);
      if (room) {
        const profile = room.userProfiles.get(socket.id);
        const leavingName = profile?.name || 'A participant';
        const wasHost = room.hostId === socket.id;
        const wasInCall = room.callParticipants.has(socket.id);

        if (wasInCall) notifyCallLeft(room);
        room.users.delete(socket.id);
        room.userProfiles.delete(socket.id);

        if (wasHost) {
          room.hostId = room.userProfiles.keys().next().value || null;
          if (room.hostId) {
            const nextHost = room.userProfiles.get(room.hostId);
            if (nextHost) nextHost.isHost = true;
            socket.to(currentRoomId).emit('host-changed', {
              hostId: room.hostId,
              hostName: nextHost?.name || 'Viewer',
              participants: Array.from(room.userProfiles.values()),
            });
          }
        }

        // Notify remaining participants
        socket.to(currentRoomId).emit('peer-left', {
          peerId: socket.id,
          peerName: leavingName,
          usersCount: room.users.size,
          participants: Array.from(room.userProfiles.values())
        });

        io.to(currentRoomId).emit('chat-message', {
          id: 'sys-' + Date.now(),
          senderId: 'system',
          senderName: 'System',
          text: `${leavingName} left the room.`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          isSystem: true
        });

        socket.leave(currentRoomId);
        if (room.users.size === 0) {
          rooms.delete(currentRoomId);
        }
      }
      currentRoomId = null;
    };

    socket.on('leave-room', handleLeave);
    socket.on('disconnect', handleLeave);
  });

  server.listen(port, (err) => {
    if (err) throw err;
    console.log(`> Ready on http://${hostname}:${port}`);
  });
});
