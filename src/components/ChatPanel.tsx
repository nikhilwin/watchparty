'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Socket } from 'socket.io-client';
import { Send, MessageSquare, Smile, Bell } from 'lucide-react';
import { ChatMessage } from '@/types';

interface ChatPanelProps {
  socket: Socket | null;
  roomId: string;
  userName: string;
  messages: ChatMessage[];
  onSendMessage: (text: string) => void;
}

const QUICK_REACTIONS = ['🍿', '🎬', '🔥', '😂', '❤️', '😱', '👏'];

export default function ChatPanel({
  socket,
  roomId,
  userName,
  messages,
  onSendMessage,
}: ChatPanelProps) {
  const [inputText, setInputText] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to latest message
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim()) return;
    onSendMessage(inputText);
    setInputText('');
  };

  const handleQuickReaction = (emoji: string) => {
    onSendMessage(emoji);
  };

  return (
    <div className="w-full h-full min-h-[380px] cinema-card rounded-2xl border border-slate-800 flex flex-col overflow-hidden">
      {/* Chat Header */}
      <div className="px-4 py-3 border-b border-slate-800/80 bg-slate-900/60 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
            <MessageSquare className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs font-semibold text-white">Live Theater Chat</h3>
            <p className="text-[10px] text-slate-400">Synced in real-time</p>
          </div>
        </div>

        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800/80 text-slate-400 border border-slate-700/60">
          {messages.filter((m) => !m.isSystem).length} messages
        </span>
      </div>

      {/* Messages Scroll Area */}
      <div className="flex-1 p-3.5 space-y-2.5 overflow-y-auto max-h-[340px] sm:max-h-[400px]">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-500">
            <MessageSquare className="w-8 h-8 mb-2 opacity-40" />
            <p className="text-xs">No messages yet.</p>
            <p className="text-[11px] text-slate-600 mt-0.5">
              Say hello or react with popcorn while watching!
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            if (msg.isSystem) {
              return (
                <div key={msg.id} className="flex justify-center my-2">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-900/90 border border-slate-800/90 text-[10px] text-slate-400">
                    <Bell className="w-2.5 h-2.5 text-indigo-400" />
                    <span>{msg.text}</span>
                    <span className="text-slate-600 font-mono text-[9px]">{msg.timestamp}</span>
                  </div>
                </div>
              );
            }

            const isYou = msg.senderId === socket?.id || msg.senderName === userName;

            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isYou ? 'items-end' : 'items-start'}`}
              >
                <div className="flex items-center gap-1.5 mb-0.5 px-1">
                  <span className={`text-[10px] font-semibold ${isYou ? 'text-indigo-400' : 'text-emerald-400'}`}>
                    {isYou ? 'You' : msg.senderName}
                  </span>
                  <span className="text-[9px] font-mono text-slate-500">
                    {msg.timestamp}
                  </span>
                </div>

                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed break-words shadow-sm ${
                    isYou
                      ? 'bg-gradient-to-tr from-indigo-600 to-indigo-500 text-white rounded-tr-none'
                      : 'bg-slate-800/90 text-slate-200 border border-slate-700/60 rounded-tl-none'
                  }`}
                >
                  {msg.text}
                </div>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Quick Reactions Bar */}
      <div className="px-3 py-1.5 bg-slate-950/80 border-t border-slate-800/50 flex items-center gap-1 overflow-x-auto">
        <span className="text-[10px] text-slate-500 mr-1 shrink-0">React:</span>
        {QUICK_REACTIONS.map((emoji) => (
          <button
            key={emoji}
            type="button"
            onClick={() => handleQuickReaction(emoji)}
            className="p-1 hover:scale-125 rounded hover:bg-slate-800/80 transition-all text-sm shrink-0"
            title={`React with ${emoji}`}
          >
            {emoji}
          </button>
        ))}
      </div>

      {/* Chat Input Bar */}
      <form
        onSubmit={handleSubmit}
        className="p-2.5 bg-slate-900/90 border-t border-slate-800/80 flex items-center gap-2"
      >
        <input
          type="text"
          placeholder="Send a movie reaction..."
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          className="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500"
        />
        <button
          type="submit"
          disabled={!inputText.trim()}
          className="p-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:hover:bg-indigo-600 text-white transition-colors"
          title="Send Message"
        >
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>
    </div>
  );
}
