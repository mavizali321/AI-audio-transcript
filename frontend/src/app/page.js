"use client";
import { useState, useEffect } from "react";
import { useSession, signIn, signOut } from "next-auth/react";
import { Upload, FileVideo, FileText, Copy, Check, RefreshCw, LogOut, Menu, History } from "lucide-react";

export default function Home() {
  const { data: session, status } = useSession();
  const [history, setHistory] = useState([]);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [statusText, setStatusText] = useState("");
  const [script, setScript] = useState("");
  const [activeVideoName, setActiveVideoName] = useState("");
  const [copied, setCopied] = useState(false);

  // User History database se fetch karein jab login ho jaye
  useEffect(() => {
    if (session) {
      fetchHistory();
    }
  }, [session]);

  const fetchHistory = async () => {
    try {
      const res = await fetch("/api/chats");
      const data = await res.json();
      if (data.success) setHistory(data.chats);
    } catch (err) {
      console.error("History fetch issue:", err);
    }
  };

  const handleFileChange = (e) => {
    if (e.target.files[0]) {
      setFile(e.target.files[0]);
      setScript("");
    }
  };

  // 🚀 HELPER UTILITY: AudioBuffer ko direct standard compliant WAV layout me convert karne ke liye
  const bufferToWav = (buffer) => {
    let numOfChan = buffer.numberOfChannels,
        length = buffer.length * numOfChan * 2 + 44,
        bufferArr = new ArrayBuffer(length),
        view = new DataView(bufferArr),
        channels = [], i, sample,
        offset = 0,
        pos = 0;

    const setUint32 = (data) => { view.setUint32(pos, data, true); pos += 4; };
    const setUint16 = (data) => { view.setUint16(pos, data, true); pos += 2; };

    setUint32(0x46464952); // "RIFF"
    setUint32(length - 8); // file length - 8
    setUint32(0x45564157); // "WAVE"
    setUint32(0x20746d66); // "fmt " chunk
    setUint32(16);         // chunk length
    setUint16(1);          // sample format (raw PCM)
    setUint16(numOfChan);
    setUint32(buffer.sampleRate);
    setUint32(buffer.sampleRate * 2 * numOfChan); // byte rate
    setUint16(numOfChan * 2);                     // block align
    setUint16(16);                                // bits per sample

    setUint32(0x61746164); // "data" chunk
    setUint32(length - pos - 4);

    for (i = 0; i < buffer.numberOfChannels; i++) channels.push(buffer.getChannelData(i));

    while (pos < length) {
      for (i = 0; i < numOfChan; i++) {
        sample = Math.max(-1, Math.min(1, channels[i][offset]));
        sample = sample < 0 ? sample * 0x8000 : sample * 0x7FFF;
        view.setInt16(pos, sample, true);
        pos += 2;
      }
      offset++;
    }
    return new Blob([view], { type: 'audio/wav' });
  };

  const handleTranscribe = async () => {
  if (!file) return;

  setLoading(true);
  setStatusText("Uploading video & processing streams via server engine...");
  setScript("");

  const formData = new FormData();
  formData.append("file", file); // Direct original file upload hook

  try {
    const response = await fetch("http://localhost:8000/transcribe-video/", {
      method: "POST",
      body: formData,
    });

    const data = await response.json();

    if (response.ok && data.success) {
      setScript(data.script);
      setActiveVideoName(file.name);

      // Save database chat history context layer
      await fetch("/api/chats", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          videoTitle: file.name,
          videoUrl: "#", 
          transcriptionText: data.script
        })
      });

      fetchHistory(); 
    } else {
      alert(data.detail || "Transcription pipeline threw an error.");
    }
  } catch (error) {
    alert("FastAPI local server down hai! Run python main.py");
  } finally {
    setLoading(false);
    setStatusText("");
  }
};

  const loadPastChat = (pastChat) => {
    setScript(pastChat.transcriptionText);
    setActiveVideoName(pastChat.videoTitle);
    setFile(null); // Clear active file block
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(script);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Loading States Handle Karein
  if (status === "loading") {
    return (
      <div className="min-h-screen bg-[#0B0F19] flex items-center justify-center">
        <RefreshCw className="w-10 h-10 text-cyan-400 animate-spin" />
      </div>
    );
  }

  // GATE LAYER: Agar logged in nahi hai
  if (!session) {
    return (
      <div className="min-h-screen bg-[#070A13] flex items-center justify-center p-4">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_30%,rgba(6,182,212,0.08),transparent)] pointer-events-none" />
        <div className="bg-[#111827]/80 backdrop-blur-2xl border border-gray-800 rounded-2xl p-8 max-w-md w-full shadow-2xl text-center">
          <div className="w-16 h-16 bg-cyan-500/10 rounded-2xl flex items-center justify-center mx-auto mb-6 border border-cyan-500/20">
            <FileText className="w-8 h-8 text-cyan-400" />
          </div>
          <h2 className="text-3xl font-extrabold text-white tracking-tight mb-2">AI Video Transcriber</h2>
          <p className="text-gray-400 text-sm mb-8">Sign in with your corporate or personal Google account to unlock infinite workspace thread histories.</p>
          <button
            onClick={() => signIn("google")}
            className="w-full py-3 px-4 bg-white hover:bg-gray-100 text-gray-900 font-bold rounded-xl transition-all duration-200 active:scale-[0.98] flex items-center justify-center gap-3 shadow-lg"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.53-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.17z"/>
              <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.11 0-5.74-2.11-6.68-4.96H1.21v3.15C3.18 21.88 7.31 24 12 24z"/>
              <path fill="#FBBC05" d="M5.32 14.24A7.16 7.16 0 0 1 5 12c0-.79.13-1.57.32-2.34V6.51H1.21A11.94 11.94 0 0 0 0 12c0 1.92.45 3.79 1.21 5.49l4.11-3.25z"/>
              <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.18 2.12 1.21 5.51l4.11 3.25c.94-2.85 3.57-4.96 6.68-4.96z"/>
            </svg>
            Continue with Google
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0B0F19] text-gray-100 flex overflow-hidden font-sans">
      
      {/* SIDEBAR: Thread Histories */}
      <aside className={`${sidebarOpen ? "w-72" : "w-0"} bg-[#111625] border-r border-gray-800 flex flex-col transition-all duration-300 overflow-hidden shrink-0 relative z-20`}>
        <div className="p-4 border-b border-gray-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-bold text-cyan-400 text-sm tracking-wide uppercase">
            <History className="w-4 h-4" /> Past Logs
          </div>
          <span className="text-xs bg-gray-800 text-gray-400 px-2 py-0.5 rounded-full">{history.length}</span>
        </div>
        
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {history.length === 0 ? (
            <p className="text-xs text-gray-500 text-center mt-8">No transcripts indexed yet.</p>
          ) : (
            history.map((chat) => (
              <button
                key={chat.id}
                onClick={() => loadPastChat(chat)}
                className={`w-full text-left p-3 rounded-xl border transition-all truncate text-sm flex items-center gap-2 group ${
                  activeVideoName === chat.videoTitle 
                    ? "bg-cyan-500/10 border-cyan-500/30 text-cyan-400 font-medium" 
                    : "bg-[#171E31]/40 border-transparent hover:border-gray-700 text-gray-400 hover:text-gray-200"
                }`}
              >
                <FileVideo className="w-4 h-4 shrink-0 text-cyan-500/70 group-hover:text-cyan-400" />
                <span className="truncate">{chat.videoTitle}</span>
              </button>
            ))
          )}
        </div>

        <div className="p-4 border-t border-gray-800 bg-[#0E1321] flex items-center justify-between">
          <div className="flex items-center gap-2.5 truncate">
            <img src={session.user.image} alt="User profile" className="w-8 h-8 rounded-full ring-2 ring-cyan-500/30" />
            <div className="truncate">
              <p className="text-xs font-semibold text-gray-200 truncate">{session.user.name}</p>
              <p className="text-[10px] text-gray-500 truncate">{session.user.email}</p>
            </div>
          </div>
          <button onClick={() => signOut()} className="p-2 text-gray-500 hover:text-red-400 rounded-lg hover:bg-gray-800 transition-colors shrink-0">
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT WORKSPACE */}
      <div className="flex-1 flex flex-col overflow-hidden">
        <header className="h-16 border-b border-gray-800 bg-[#111625]/60 backdrop-blur-md px-6 flex items-center justify-between z-10">
          <button onClick={() => setSidebarOpen(!sidebarOpen)} className="p-2 text-gray-400 hover:text-white rounded-lg hover:bg-gray-800 transition-colors">
            <Menu className="w-5 h-5" />
          </button>
          <div className="text-sm font-bold bg-gradient-to-r from-cyan-400 to-indigo-400 bg-clip-text text-transparent">
            AI WORKSPACE MULTIMEDIA PLATFORM
          </div>
          <div className="w-5 h-5" />
        </header>

        <main className="flex-1 overflow-y-auto p-6 lg:p-10 max-w-4xl w-full mx-auto space-y-8">
          <div className="bg-[#161D30]/60 backdrop-blur-xl border border-gray-800 rounded-2xl p-6 shadow-2xl transition-all duration-300">
            <label className="flex flex-col items-center justify-center border-2 border-dashed border-gray-700 hover:border-cyan-500/60 rounded-xl p-8 cursor-pointer transition-colors bg-[#0D1322]/50 group">
              <input type="file" accept="video/*" onChange={handleFileChange} className="hidden" />
              <Upload className="w-10 h-10 text-gray-500 group-hover:text-cyan-400 mb-3 transition-transform group-hover:-translate-y-1 duration-300" />
              <span className="text-sm font-medium text-gray-300 mb-0.5">
                {file ? "Change pipeline source file" : "Upload source video logs"}
              </span>
              <span className="text-xs text-gray-500">FastAPI processing buffer logs up to 100MB</span>
            </label>

            {file && (
              <div className="mt-5 flex items-center justify-between p-4 bg-[#1F2942]/60 border border-gray-700/50 rounded-xl">
                <div className="flex items-center gap-3 truncate">
                  <FileVideo className="w-5 h-5 text-cyan-400 shrink-0" />
                  <div className="truncate">
                    <p className="text-xs font-semibold text-gray-200 truncate">{file.name}</p>
                    <p className="text-[10px] text-gray-400">{(file.size / (1024 * 1024)).toFixed(2)} MB</p>
                  </div>
                </div>
                <button
                  disabled={loading}
                  onClick={handleTranscribe}
                  className="px-5 py-2 bg-gradient-to-r from-cyan-500 to-teal-500 text-black font-bold text-xs rounded-lg shadow-lg hover:brightness-110 active:scale-[0.98] transition-all flex items-center gap-1.5 disabled:opacity-40 shrink-0"
                >
                  {loading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : "Transcribe"}
                </button>
              </div>
            )}

            {loading && (
              <div className="mt-5 flex flex-col items-center justify-center p-6 border border-cyan-500/20 bg-cyan-500/5 rounded-xl text-center space-y-2">
                <RefreshCw className="w-6 h-6 text-cyan-400 animate-spin" />
                <p className="text-xs font-medium text-cyan-300">{statusText}</p>
              </div>
            )}
          </div>

          {script && (
            <div className="bg-[#161D30]/60 backdrop-blur-xl border border-gray-800 rounded-2xl shadow-2xl overflow-hidden animate-fade-in">
              <div className="flex items-center justify-between border-b border-gray-800 px-5 py-3.5 bg-[#0D1322]/40">
                <div className="flex items-center gap-2 text-cyan-400 font-bold text-xs tracking-wider uppercase truncate">
                  <FileText className="w-4 h-4 shrink-0" /> Thread: {activeVideoName}
                </div>
                <button
                  onClick={handleCopy}
                  className="flex items-center gap-1.5 text-[11px] text-gray-400 hover:text-white bg-gray-800/60 border border-gray-700/60 px-3 py-1.5 rounded-md transition-all active:scale-[0.95] shrink-0"
                >
                  {copied ? (
                    <>
                      <Check className="w-3 h-3 text-green-400" /> Copied!
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" /> Copy Script
                    </>
                  )}
                </button>
              </div>
              <div className="p-6 max-h-96 overflow-y-auto bg-[#0E1322]/40">
                <p className="text-gray-300 leading-relaxed text-sm whitespace-pre-wrap selection:bg-cyan-500 selection:text-black">
                  {script}
                </p>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}