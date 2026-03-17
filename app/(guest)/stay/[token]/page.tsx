"use client";

import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import {
  Building2,
  QrCode,
  MessageCircle,
  MapPin,
  Phone,
  Globe,
  Star,
  Send,
  Wifi,
  Clock,
  CalendarDays,
  Users,
  ChevronRight,
  Loader2,
  RefreshCw,
} from "lucide-react";
import QRCode from "qrcode";

// ─── Types ────────────────────────────────────────────────────────────────────
interface Guest       { firstName: string; lastName: string; email: string; phone: string }
interface RoomType    { name: string }
interface ResortInfo  { id: string; name: string; logoUrl: string | null; address: string | null; checkInTime: string | null; checkOutTime: string | null; phone: string | null }
interface RoomData    { roomType: RoomType }
interface Reservation { id: string; confirmationNo: string; checkInDate: string; checkOutDate: string; status: string; adults: number; children: number; guest: Guest; reservationRooms: RoomData[]; resort: ResortInfo }
interface RoomKey     { code: string; roomNumber: string | null; validUntil: string }
interface Message     { id: string; content: string; direction: "INBOUND" | "OUTBOUND"; channel: string; isRead: boolean; createdAt: string }
interface Recommendation { id: string; category: string; name: string; description: string | null; address: string | null; distance: string | null; website: string | null; phone: string | null; rating: number | null; priceRange: string | null; tags: string[] }
interface StayData    { reservation: Reservation; roomKey: RoomKey | null; messages: Message[]; recommendations: Recommendation[] }

// ─── Helpers ──────────────────────────────────────────────────────────────────
const CATEGORY_EMOJI: Record<string, string> = {
  DINING:      "🍽️",
  ACTIVITY:    "🏄",
  SHOPPING:    "🛍️",
  TRANSPORT:   "🚗",
  SIGHTSEEING: "🏛️",
  WELLNESS:    "🧘",
  NIGHTLIFE:   "🎶",
  OTHER:       "📍",
};

function fmt(d: string) {
  return new Date(d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function timeAgo(d: string) {
  const diff = (Date.now() - new Date(d).getTime()) / 1000;
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return new Date(d).toLocaleDateString();
}

// ─── Tab type ─────────────────────────────────────────────────────────────────
type Tab = "home" | "key" | "chat" | "explore";

export default function StayPortalPage() {
  const { token } = useParams<{ token: string }>();
  const [data, setData] = useState<StayData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("home");
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [msgInput, setMsgInput] = useState("");
  const [sending, setSending] = useState(false);
  const [exploreFilter, setExploreFilter] = useState<string>("ALL");
  const chatEndRef = useRef<HTMLDivElement>(null);

  // ─── Fetch data ──────────────────────────────────────────────────────────────
  useEffect(() => {
    void fetch(`/api/guest/stay/${token}`)
      .then((r) => r.json())
      .then((d: StayData & { error?: string }) => {
        if (d.error) { setError(d.error); return; }
        setData(d);
        setMessages(d.messages ?? []);
      })
      .catch(() => setError("Failed to load your stay details. Please try again."))
      .finally(() => setLoading(false));
  }, [token]);

  // ─── Generate QR for room key ────────────────────────────────────────────────
  useEffect(() => {
    if (!data?.roomKey) return;
    void QRCode.toDataURL(data.roomKey.code, { width: 280, margin: 2, color: { dark: "#1e293b", light: "#ffffff" } })
      .then(setQrDataUrl)
      .catch(() => null);
  }, [data?.roomKey]);

  // ─── Auto-scroll chat ────────────────────────────────────────────────────────
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // ─── Send message ─────────────────────────────────────────────────────────────
  async function sendMessage() {
    if (!msgInput.trim() || sending) return;
    setSending(true);
    try {
      const res = await fetch(`/api/guest/stay/${token}`, {
        method:  "POST",
        headers: { "Content-Type": "application/json" },
        body:    JSON.stringify({ content: msgInput }),
      });
      const msg = (await res.json()) as Message;
      setMessages((prev) => [...prev, msg]);
      setMsgInput("");
    } catch {
      // silently fail — message stays in input
    } finally {
      setSending(false);
    }
  }

  // ─── Loading / Error states ──────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-slate-500">
          <Loader2 className="h-8 w-8 animate-spin" />
          <p className="text-sm">Loading your stay details…</p>
        </div>
      </div>
    );
  }
  if (error || !data) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-lg p-8 max-w-sm w-full text-center">
          <div className="h-14 w-14 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-4">
            <Building2 className="h-7 w-7 text-red-500" />
          </div>
          <h2 className="font-semibold text-slate-800 mb-2">Oops!</h2>
          <p className="text-sm text-slate-500">{error ?? "Something went wrong."}</p>
        </div>
      </div>
    );
  }

  const { reservation: res, roomKey, recommendations } = data;
  const resort = res.resort;
  const room   = res.reservationRooms[0]?.roomType.name ?? "Your Room";
  const nights = Math.round((new Date(res.checkOutDate).getTime() - new Date(res.checkInDate).getTime()) / 86_400_000);

  const exploreCategories = ["ALL", ...Array.from(new Set(recommendations.map((r) => r.category)))];
  const filteredRecs = exploreFilter === "ALL"
    ? recommendations
    : recommendations.filter((r) => r.category === exploreFilter);

  // ─── Render ──────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col max-w-lg mx-auto">
      {/* Header */}
      <header className="bg-gradient-to-r from-indigo-700 to-indigo-600 text-white px-5 pt-10 pb-16 flex-shrink-0">
        {resort.logoUrl ? (
          <img src={resort.logoUrl} alt={resort.name} className="h-8 mb-4 object-contain brightness-0 invert opacity-90" />
        ) : (
          <div className="flex items-center gap-2 mb-4">
            <Building2 className="h-5 w-5 opacity-80" />
            <span className="font-semibold text-lg">{resort.name}</span>
          </div>
        )}
        <p className="text-indigo-200 text-sm">Welcome back</p>
        <h1 className="text-2xl font-bold mt-0.5">{res.guest.firstName} {res.guest.lastName}</h1>
        <div className="flex items-center gap-3 mt-3 text-sm text-indigo-200">
          <span className="flex items-center gap-1.5"><CalendarDays className="h-3.5 w-3.5" />{fmt(res.checkInDate)} – {fmt(res.checkOutDate)}</span>
          <span>·</span>
          <span>{nights}N</span>
        </div>
      </header>

      {/* Card overlay */}
      <div className="bg-white mx-4 -mt-8 rounded-2xl shadow-md p-4 flex items-center justify-between flex-shrink-0">
        <div>
          <p className="text-xs text-slate-400 font-medium uppercase tracking-wide">Room</p>
          <p className="font-semibold text-slate-800 mt-0.5">{room}</p>
        </div>
        <div className="text-right">
          <p className="text-xs text-slate-400 font-medium uppercase tracking-wide">Confirmation</p>
          <p className="font-mono font-semibold text-slate-800 mt-0.5">{res.confirmationNo}</p>
        </div>
        <div className="text-right">
          <p className="text-xs text-slate-400 font-medium uppercase tracking-wide">Guests</p>
          <p className="font-semibold text-slate-800 mt-0.5 flex items-center gap-1 justify-end"><Users className="h-3.5 w-3.5 text-slate-400" />{res.adults + res.children}</p>
        </div>
      </div>

      {/* Tab content */}
      <main className="flex-1 overflow-y-auto px-4 py-4 pb-24">
        {/* ── HOME TAB ── */}
        {tab === "home" && (
          <div className="space-y-4">
            {/* Quick actions */}
            <div className="grid grid-cols-2 gap-3">
              {[
                { icon: QrCode,         label: "Room Key",   sub: "Digital access", action: () => setTab("key") },
                { icon: MessageCircle,  label: "Front Desk", sub: "Chat with us",   action: () => setTab("chat") },
                { icon: Wifi,           label: "WiFi",       sub: "Free in-room" },
                { icon: MapPin,         label: "Explore",    sub: "Local tips",     action: () => setTab("explore") },
              ].map(({ icon: Icon, label, sub, action }) => (
                <button
                  key={label}
                  onClick={action}
                  className="bg-white rounded-xl p-4 shadow-sm text-left hover:shadow-md transition-shadow flex items-start gap-3"
                >
                  <div className="h-9 w-9 rounded-lg bg-indigo-50 flex items-center justify-center flex-shrink-0">
                    <Icon className="h-4.5 w-4.5 text-indigo-600" />
                  </div>
                  <div>
                    <p className="font-semibold text-slate-800 text-sm">{label}</p>
                    <p className="text-xs text-slate-400 mt-0.5">{sub}</p>
                  </div>
                </button>
              ))}
            </div>

            {/* Resort info */}
            <div className="bg-white rounded-xl shadow-sm p-4 space-y-3">
              <h3 className="font-semibold text-slate-700 text-sm">Resort Info</h3>
              {resort.address && (
                <div className="flex items-start gap-2 text-sm text-slate-600">
                  <MapPin className="h-4 w-4 text-slate-400 mt-0.5 flex-shrink-0" />
                  <span>{resort.address}</span>
                </div>
              )}
              {resort.phone && (
                <div className="flex items-center gap-2 text-sm">
                  <Phone className="h-4 w-4 text-slate-400 flex-shrink-0" />
                  <a href={`tel:${resort.phone}`} className="text-indigo-600 font-medium">{resort.phone}</a>
                </div>
              )}
              {resort.checkInTime && (
                <div className="flex items-center gap-2 text-sm text-slate-600">
                  <Clock className="h-4 w-4 text-slate-400 flex-shrink-0" />
                  <span>Check-in: {resort.checkInTime} · Check-out: {resort.checkOutTime}</span>
                </div>
              )}
            </div>

            {/* Recent messages preview */}
            {messages.length > 0 && (
              <div
                className="bg-white rounded-xl shadow-sm p-4 cursor-pointer"
                onClick={() => setTab("chat")}
              >
                <div className="flex items-center justify-between mb-2">
                  <h3 className="font-semibold text-slate-700 text-sm">Messages</h3>
                  <ChevronRight className="h-4 w-4 text-slate-400" />
                </div>
                <p className="text-sm text-slate-600 line-clamp-2">{messages[messages.length - 1]?.content}</p>
                <p className="text-xs text-slate-400 mt-1">{timeAgo(messages[messages.length - 1]?.createdAt ?? "")}</p>
              </div>
            )}
          </div>
        )}

        {/* ── ROOM KEY TAB ── */}
        {tab === "key" && (
          <div className="flex flex-col items-center gap-6">
            {roomKey ? (
              <>
                <div className="bg-white rounded-2xl shadow-md p-6 w-full text-center">
                  <h2 className="font-bold text-slate-800 text-lg mb-1">Digital Room Key</h2>
                  {roomKey.roomNumber && (
                    <p className="text-slate-500 text-sm mb-4">Room {roomKey.roomNumber}</p>
                  )}
                  {qrDataUrl ? (
                    <div className="flex justify-center">
                      <img src={qrDataUrl} alt="Room key QR code" className="w-56 h-56 rounded-xl" />
                    </div>
                  ) : (
                    <div className="w-56 h-56 mx-auto rounded-xl bg-slate-100 flex items-center justify-center">
                      <Loader2 className="h-8 w-8 text-slate-400 animate-spin" />
                    </div>
                  )}
                  <p className="text-xs text-slate-400 mt-4">
                    Valid until {new Date(roomKey.validUntil).toLocaleString()}
                  </p>
                </div>
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 w-full text-sm text-amber-800">
                  <p className="font-medium mb-1">How to use</p>
                  <p>Show this QR code to the door scanner or at the front desk to access your room.</p>
                </div>
              </>
            ) : (
              <div className="bg-white rounded-2xl shadow-md p-8 w-full text-center">
                <QrCode className="h-12 w-12 text-slate-300 mx-auto mb-3" />
                <h3 className="font-semibold text-slate-700">No active room key</h3>
                <p className="text-sm text-slate-400 mt-1">Please contact the front desk to activate your key.</p>
                <button
                  onClick={() => setTab("chat")}
                  className="mt-4 bg-indigo-600 text-white rounded-xl px-5 py-2 text-sm font-medium"
                >
                  Chat with Front Desk
                </button>
              </div>
            )}
          </div>
        )}

        {/* ── CHAT TAB ── */}
        {tab === "chat" && (
          <div className="flex flex-col h-[calc(100vh-18rem)]">
            <div className="flex-1 overflow-y-auto space-y-3 pb-4">
              {messages.length === 0 && (
                <div className="text-center py-12 text-slate-400 text-sm">
                  <MessageCircle className="h-10 w-10 mx-auto mb-3 opacity-30" />
                  <p>Send us a message — we&apos;re here 24/7</p>
                </div>
              )}
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex ${m.direction === "INBOUND" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-sm ${
                      m.direction === "INBOUND"
                        ? "bg-indigo-600 text-white rounded-br-sm"
                        : "bg-white text-slate-800 shadow-sm rounded-bl-sm"
                    }`}
                  >
                    <p>{m.content}</p>
                    <p className={`text-[10px] mt-1 ${m.direction === "INBOUND" ? "text-indigo-200" : "text-slate-400"}`}>
                      {timeAgo(m.createdAt)}
                    </p>
                  </div>
                </div>
              ))}
              <div ref={chatEndRef} />
            </div>

            {/* Input */}
            <div className="flex gap-2 bg-white rounded-2xl shadow-md p-2 sticky bottom-0">
              <input
                type="text"
                value={msgInput}
                onChange={(e) => setMsgInput(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && void sendMessage()}
                placeholder="Type a message…"
                className="flex-1 text-sm px-3 py-2 rounded-xl outline-none text-slate-800 placeholder-slate-400"
              />
              <button
                onClick={() => void sendMessage()}
                disabled={!msgInput.trim() || sending}
                className="h-10 w-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center disabled:opacity-50 flex-shrink-0"
              >
                {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              </button>
            </div>
          </div>
        )}

        {/* ── EXPLORE TAB ── */}
        {tab === "explore" && (
          <div className="space-y-4">
            {/* Category pills */}
            <div className="flex gap-2 overflow-x-auto pb-1 -mx-4 px-4 scrollbar-hide">
              {exploreCategories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setExploreFilter(cat)}
                  className={`flex-shrink-0 text-xs font-medium px-3.5 py-1.5 rounded-full transition-colors ${
                    exploreFilter === cat
                      ? "bg-indigo-600 text-white"
                      : "bg-white text-slate-600 shadow-sm hover:bg-slate-50"
                  }`}
                >
                  {cat === "ALL" ? "All" : `${CATEGORY_EMOJI[cat] ?? "📍"} ${cat.charAt(0) + cat.slice(1).toLowerCase()}`}
                </button>
              ))}
            </div>

            {filteredRecs.length === 0 && (
              <div className="text-center py-12 text-slate-400 text-sm">
                <MapPin className="h-10 w-10 mx-auto mb-3 opacity-30" />
                <p>No recommendations yet</p>
              </div>
            )}

            {filteredRecs.map((rec) => (
              <div key={rec.id} className="bg-white rounded-xl shadow-sm overflow-hidden">
                <div className="p-4">
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <div>
                      <span className="text-xs text-indigo-600 font-medium uppercase tracking-wide">
                        {CATEGORY_EMOJI[rec.category] ?? "📍"} {rec.category}
                      </span>
                      <h4 className="font-semibold text-slate-800 text-base mt-0.5">{rec.name}</h4>
                    </div>
                    <div className="flex items-center gap-1 flex-shrink-0">
                      {rec.rating && (
                        <span className="flex items-center gap-0.5 text-xs font-semibold text-amber-600 bg-amber-50 rounded-full px-2 py-0.5">
                          <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                          {Number(rec.rating).toFixed(1)}
                        </span>
                      )}
                      {rec.priceRange && (
                        <span className="text-xs font-medium text-slate-500 bg-slate-100 rounded-full px-2 py-0.5">
                          {rec.priceRange}
                        </span>
                      )}
                    </div>
                  </div>

                  {rec.description && (
                    <p className="text-sm text-slate-500 mt-1">{rec.description}</p>
                  )}

                  <div className="mt-3 space-y-1.5">
                    {rec.address && (
                      <div className="flex items-start gap-1.5 text-xs text-slate-500">
                        <MapPin className="h-3.5 w-3.5 mt-0.5 flex-shrink-0" />
                        <span>{rec.address}{rec.distance ? ` · ${rec.distance}` : ""}</span>
                      </div>
                    )}
                    {rec.phone && (
                      <div className="flex items-center gap-1.5 text-xs">
                        <Phone className="h-3.5 w-3.5 text-slate-400 flex-shrink-0" />
                        <a href={`tel:${rec.phone}`} className="text-indigo-600 font-medium">{rec.phone}</a>
                      </div>
                    )}
                    {rec.website && (
                      <div className="flex items-center gap-1.5 text-xs">
                        <Globe className="h-3.5 w-3.5 text-slate-400 flex-shrink-0" />
                        <a href={rec.website} target="_blank" rel="noopener noreferrer" className="text-indigo-600 truncate max-w-[200px]">
                          {rec.website.replace(/^https?:\/\//, "")}
                        </a>
                      </div>
                    )}
                  </div>

                  {rec.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-3">
                      {rec.tags.map((t) => (
                        <span key={t} className="text-[10px] bg-slate-100 text-slate-600 rounded-full px-2 py-0.5 font-medium">
                          {t}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Bottom nav */}
      <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-lg bg-white border-t border-slate-100 flex items-center justify-around px-2 py-2 z-10">
        {([
          { key: "home",    icon: Building2,    label: "Home" },
          { key: "key",     icon: QrCode,       label: "Room Key" },
          { key: "chat",    icon: MessageCircle, label: "Chat" },
          { key: "explore", icon: MapPin,        label: "Explore" },
        ] as { key: Tab; icon: React.ElementType; label: string }[]).map(({ key, icon: Icon, label }) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`flex flex-col items-center gap-1 px-3 py-1.5 rounded-xl transition-colors ${
              tab === key ? "text-indigo-600" : "text-slate-400"
            }`}
          >
            <Icon className="h-5 w-5" />
            <span className="text-[10px] font-medium">{label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}
