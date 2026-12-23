import { useEffect, useRef, useState } from "react";
import { io } from "socket.io-client";
import { useAuth } from "../../context/AuthContext";
import api, { API_ORIGIN } from "../../api/axios";
import MessageInput from "./MessageInput";
import MessageBubble from "./MessageBubble";

export interface Message {
  id: number;
  senderId: number;
  receiverId: number;
  listingId: number;
  content: string;
  timestamp: string;
}

interface ChatWindowProps {
  sellerId: number;
  listingId?: number;
  onClose: () => void;
  initialMessages: Message[];
}

const merge = (previous: Message[], incoming: Message[]) =>
  [...new Map([...previous, ...incoming].map(message => [message.id, message])).values()]
    .sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp) || a.id - b.id);

function ChatWindow({ sellerId, listingId, initialMessages }: ChatWindowProps) {
  const { currentUser, token } = useAuth();
  const userId = currentUser?.id;
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const [error, setError] = useState("");
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    if (!userId || !token || !listingId || !sellerId) return;
    let active = true;
    const matches = (m: Message) =>
      m.listingId === listingId &&
      ((m.senderId === userId && m.receiverId === sellerId) ||
       (m.senderId === sellerId && m.receiverId === userId));
    const refresh = async () => {
      try {
        const { data } = await api.get<{ messages: Message[] }[]>(`/messages/${userId}`, { params: { listingId } });
        if (active) setMessages(previous => merge(previous, data.flatMap(c => c.messages).filter(matches)));
      } catch {
        if (active) setError("Nu am putut încărca mesajele. Încearcă din nou.");
      }
    };
    const socket = io(API_ORIGIN, { auth: { token }, autoConnect: false });
    socket.on("receiveMessage", (message: Message) => {
      if (active && matches(message)) setMessages(previous => merge(previous, [message]));
    });
    socket.on("connect", () => { setError(""); void refresh(); });
    socket.on("connect_error", () => setError("Conexiunea în timp real este indisponibilă."));
    socket.connect();
    void refresh();
    // Refresh also covers missed events and admin notifications.
    const interval = window.setInterval(refresh, 15000);
    return () => { active = false; socket.disconnect(); window.clearInterval(interval); };
  }, [userId, token, listingId, sellerId]);

  const handleSend = async (content: string) => {
    try {
      const { data } = await api.post<Message>("/messages/send", { receiverId: sellerId, listingId, content });
      setMessages(previous => merge(previous, [data]));
      setError("");
    } catch (err) {
      setError("Mesajul nu a fost trimis. Încearcă din nou.");
      throw err;
    }
  };

  if (!userId) return <p className="p-4">Autentifică-te pentru a trimite mesaje.</p>;
  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-blue-50 rounded-xl">
        {messages.length === 0 ? (
          <div className="text-center text-gray-400 italic mt-8">Nu ai mesaje încă.</div>
        ) : messages.map(msg => (
          <MessageBubble key={msg.id} content={msg.content} senderId={msg.senderId}
            timestamp={msg.timestamp} isMe={msg.senderId === userId}
            senderLabel={msg.senderId === userId ? "Tu" : "Interlocutor"} />
        ))}
        <div ref={endRef} />
      </div>
      {error && <p role="alert" className="px-4 py-2 text-sm text-red-700">{error}</p>}
      <MessageInput onSend={handleSend} />
    </div>
  );
}

export default ChatWindow;
