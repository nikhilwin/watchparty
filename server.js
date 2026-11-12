const { createServer } = require('http');
const { parse } = require('url');
const next = require('next');
const { Server } = require('socket.io');

const dev = process.env.NODE_ENV !== 'production';
const hostname = 'localhost';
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

// In-memory room state: roomId => { users: Set<socketId>, videoState: {...}, userProfiles: Map<socketId, { id, name, isHost }> }
const rooms = new Map();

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
      if (!roomId) return;
      roomId = roomId.trim().toLowerCase();

      let room = rooms.get(roomId);
      if (!room) {
        room = {
          users: new Set(),
          videoState: { ...DEFAULT_VIDEO },
          userProfiles: new Map()
        };
        rooms.set(roomId, room);
      }

      currentRoomId = roomId;
      room.users.add(socket.id);

      const isHost = room.users.size === 1;
      const assignedName = userName?.trim() || `Viewer ${room.users.size}`;
      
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
    socket.on('video-play', ({ roomId, currentTime }) => {
      const room = rooms.get(roomId);
      if (room) {
        room.videoState.isPlaying = true;
        room.videoState.currentTime = currentTime;
        room.videoState.timestamp = Date.now();
      }
      const senderName = room?.userProfiles.get(socket.id)?.name || 'Someone';
      socket.to(roomId).emit('peer-video-play', { currentTime, senderId: socket.id, senderName });
    });

    socket.on('video-pause', ({ roomId, currentTime }) => {
      const room = rooms.get(roomId);
      if (room) {
        room.videoState.isPlaying = false;
        room.videoState.currentTime = currentTime;
        room.videoState.timestamp = Date.now();
      }
      const senderName = room?.userProfiles.get(socket.id)?.name || 'Someone';
      socket.to(roomId).emit('peer-video-pause', { currentTime, senderId: socket.id, senderName });
    });

    socket.on('video-seek', ({ roomId, currentTime }) => {
      const room = rooms.get(roomId);
      if (room) {
        room.videoState.currentTime = currentTime;
        room.videoState.timestamp = Date.now();
      }
      const senderName = room?.userProfiles.get(socket.id)?.name || 'Someone';
      socket.to(roomId).emit('peer-video-seek', { currentTime, senderId: socket.id, senderName });
    });

    socket.on('video-change', ({ roomId, video }) => {
      const room = rooms.get(roomId);
      if (room && video) {
        room.videoState = {
          ...room.videoState,
          url: video.url,
          title: video.title || 'Online Video',
          type: video.type || 'youtube',
          currentTime: 0,
          isPlaying: false,
          timestamp: Date.now()
        };
      }
      const senderName = room?.userProfiles.get(socket.id)?.name || 'Someone';
      socket.to(roomId).emit('peer-video-change', { video, senderId: socket.id, senderName });

      io.to(roomId).emit('chat-message', {
        id: 'sys-' + Date.now(),
        senderId: 'system',
        senderName: 'System',
        text: `${senderName} changed video to: "${video.title || 'new video'}"`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        isSystem: true
      });
    });

    socket.on('sync-request', ({ roomId }) => {
      socket.to(roomId).emit('peer-sync-request', { requesterId: socket.id });
    });

    socket.on('sync-response', ({ roomId, videoState, targetId }) => {
      if (targetId) {
        io.to(targetId).emit('peer-sync-response', { videoState });
      } else {
        socket.to(roomId).emit('peer-sync-response', { videoState });
      }
    });

    // Chat messages
    socket.on('send-message', ({ roomId, text, senderName }) => {
      if (!text || !text.trim()) return;
      const room = rooms.get(roomId);
      const name = senderName || room?.userProfiles.get(socket.id)?.name || 'Viewer';
      const message = {
        id: 'msg-' + Date.now() + '-' + Math.random().toString(36).substring(2, 7),
        senderId: socket.id,
        senderName: name,
        text: text.trim(),
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        isSystem: false
      };
      io.to(roomId).emit('chat-message', message);
    });

    // Multi-Peer WebRTC Voice & Video Signaling (Mesh)
    socket.on('call-join', ({ roomId }) => {
      const room = rooms.get(roomId);
      const senderName = room?.userProfiles.get(socket.id)?.name || 'Viewer';
      // Broadcast to all other room members that this user entered the voice/video call
      socket.to(roomId).emit('peer-call-joined', {
        peerId: socket.id,
        peerName: senderName
      });
    });

    socket.on('call-leave', ({ roomId }) => {
      socket.to(roomId).emit('peer-call-left', {
        peerId: socket.id
      });
    });

    socket.on('webrtc-offer', ({ roomId, targetId, sdp }) => {
      const room = rooms.get(roomId);
      const senderName = room?.userProfiles.get(socket.id)?.name || 'Viewer';
      if (targetId) {
        io.to(targetId).emit('webrtc-offer', { sdp, senderId: socket.id, senderName });
      } else {
        socket.to(roomId).emit('webrtc-offer', { sdp, senderId: socket.id, senderName });
      }
    });

    socket.on('webrtc-answer', ({ roomId, targetId, sdp }) => {
      if (targetId) {
        io.to(targetId).emit('webrtc-answer', { sdp, senderId: socket.id });
      } else {
        socket.to(roomId).emit('webrtc-answer', { sdp, senderId: socket.id });
      }
    });

    socket.on('webrtc-ice-candidate', ({ roomId, targetId, candidate }) => {
      if (targetId) {
        io.to(targetId).emit('webrtc-ice-candidate', { candidate, senderId: socket.id });
      } else {
        socket.to(roomId).emit('webrtc-ice-candidate', { candidate, senderId: socket.id });
      }
    });

    socket.on('call-state', ({ roomId, inCall, isAudioMuted, isVideoOff }) => {
      socket.to(roomId).emit('peer-call-state', {
        peerId: socket.id,
        inCall,
        isAudioMuted,
        isVideoOff
      });
    });

    // Disconnect cleanup
    const handleLeave = () => {
      if (!currentRoomId) return;
      const room = rooms.get(currentRoomId);
      if (room) {
        const profile = room.userProfiles.get(socket.id);
        const leavingName = profile?.name || 'A participant';

        room.users.delete(socket.id);
        room.userProfiles.delete(socket.id);

        // Notify remaining participants
        socket.to(currentRoomId).emit('peer-left', {
          peerId: socket.id,
          peerName: leavingName,
          usersCount: room.users.size,
          participants: Array.from(room.userProfiles.values())
        });

        socket.to(currentRoomId).emit('peer-call-left', {
          peerId: socket.id
        });

        io.to(currentRoomId).emit('chat-message', {
          id: 'sys-' + Date.now(),
          senderId: 'system',
          senderName: 'System',
          text: `${leavingName} left the room.`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          isSystem: true
        });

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
