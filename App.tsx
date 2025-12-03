import React, { useState, useEffect, useRef } from 'react';
import { ConnectionState, MemoItem, GroundingSource } from './types';
import { LiveManager } from './services/liveManager';
import Visualizer from './components/Visualizer';
import { ApiKeyModal } from './components/ApiKeyModal';

const App: React.FC = () => {
  const [connectionState, setConnectionState] = useState<ConnectionState>(ConnectionState.DISCONNECTED);
  const [liveManager, setLiveManager] = useState<LiveManager | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [hasApiKey, setHasApiKey] = useState(false);
  const [activeTab, setActiveTab] = useState<'avatar' | 'phone'>('avatar');
  const [callDuration, setCallDuration] = useState(0);
  
  // New States for Features
  const [memoItems, setMemoItems] = useState<MemoItem[]>([]);
  const [groundingSources, setGroundingSources] = useState<GroundingSource[]>([]);
  
  const analyserRef = useRef<AnalyserNode | null>(null);
  const callTimerRef = useRef<number>();

  // Initialize key check
  useEffect(() => {
    const checkKey = async () => {
      const win = window as any;
      if (win.aistudio && typeof win.aistudio.hasSelectedApiKey === 'function') {
        const hasKey = await win.aistudio.hasSelectedApiKey();
        setHasApiKey(hasKey);
      } else {
        if(process.env.API_KEY) setHasApiKey(true);
      }
    };
    checkKey();
  }, []);

  const handleSelectKey = async () => {
    const win = window as any;
    if (win.aistudio && typeof win.aistudio.openSelectKey === 'function') {
      await win.aistudio.openSelectKey();
    }
    setHasApiKey(true);
  };

  const handleToggleConnection = async () => {
    if (connectionState === ConnectionState.CONNECTED) {
      await liveManager?.disconnect();
      setConnectionState(ConnectionState.DISCONNECTED);
      setLiveManager(null);
      setIsPlaying(false);
      setCallDuration(0);
      return;
    }

    const apiKey = process.env.API_KEY || "";
    setConnectionState(ConnectionState.CONNECTING);
    setMemoItems([]); // Reset memo on new call
    setGroundingSources([]); // Reset sources
    
    const manager = new LiveManager(apiKey);
    
    try {
      await manager.connect(
        (text, isUser) => {
          // console.log(isUser ? "User:" : "Agent:", text);
        },
        (item) => {
           setMemoItems(prev => [...prev, item]);
        },
        (sources) => {
           setGroundingSources(sources);
        },
        (err) => {
            console.error("Connection failed:", err);
            setConnectionState(ConnectionState.ERROR);
            setLiveManager(null);
        },
        () => {
            setConnectionState(ConnectionState.DISCONNECTED);
            setLiveManager(null);
        }
      );

      analyserRef.current = manager.outputAnalyser;
      setLiveManager(manager);
      setConnectionState(ConnectionState.CONNECTED);
    } catch (e) {
        console.error(e);
        setConnectionState(ConnectionState.ERROR);
        setLiveManager(null);
    }
  };

  useEffect(() => {
      if (!liveManager || connectionState !== ConnectionState.CONNECTED) {
          setIsPlaying(false);
          return;
      }
      const interval = setInterval(() => {
         if (liveManager.outputAnalyser) {
             const dataArray = new Uint8Array(liveManager.outputAnalyser.frequencyBinCount);
             liveManager.outputAnalyser.getByteFrequencyData(dataArray);
             const sum = dataArray.reduce((a, b) => a + b, 0);
             const avg = sum / dataArray.length;
             setIsPlaying(avg > 5); 
         }
      }, 50);
      return () => clearInterval(interval);
  }, [liveManager, connectionState]);

  useEffect(() => {
      if (connectionState === ConnectionState.CONNECTED && activeTab === 'phone') {
          callTimerRef.current = window.setInterval(() => {
              setCallDuration(prev => prev + 1);
          }, 1000);
      } else {
          clearInterval(callTimerRef.current);
          setCallDuration(0);
      }
      return () => clearInterval(callTimerRef.current);
  }, [connectionState, activeTab]);

  const formatTime = (seconds: number) => {
      const mins = Math.floor(seconds / 60);
      const secs = seconds % 60;
      return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#0f0f0f] text-white overflow-hidden font-sans">
      <ApiKeyModal isOpen={!hasApiKey} onSelect={handleSelectKey} />

      {/* Header */}
      <header className="flex items-center justify-between px-6 py-4 bg-[#1a1a1a] border-b border-[#333] z-20 shadow-lg relative">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 bg-red-600 rounded-lg flex items-center justify-center font-bold text-xl italic shadow-red-900/50 shadow-lg">
            C
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight">CLABOTS AI</h1>
            <p className="text-[10px] text-gray-400 uppercase tracking-widest font-semibold">Future of Tools</p>
          </div>
        </div>
        <div className="flex space-x-1 bg-black p-1 rounded-lg border border-[#333]">
           <button 
             onClick={() => { if(connectionState !== ConnectionState.CONNECTED) setActiveTab('avatar'); }}
             className={`px-4 py-2 rounded-md text-sm font-medium transition-all ${activeTab === 'avatar' ? 'bg-gray-800 text-white shadow-md' : 'text-gray-500 hover:text-gray-300'}`}
             disabled={connectionState === ConnectionState.CONNECTED}
           >
             Avatar
           </button>
           <button 
             onClick={() => { if(connectionState !== ConnectionState.CONNECTED) setActiveTab('phone'); }}
             className={`px-4 py-2 rounded-md text-sm font-medium transition-all ${activeTab === 'phone' ? 'bg-gray-800 text-white shadow-md' : 'text-gray-500 hover:text-gray-300'}`}
             disabled={connectionState === ConnectionState.CONNECTED}
           >
             Voicebot
           </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex relative w-full h-full overflow-hidden">
        
        {/* Memo/Cart Sidebar (Visible in both modes when items exist) */}
        <div className={`absolute left-0 top-0 bottom-0 w-80 bg-[#161616]/90 backdrop-blur-md border-r border-[#333] p-6 transform transition-transform duration-500 z-30 overflow-y-auto ${memoItems.length > 0 ? 'translate-x-0' : '-translate-x-full'}`}>
            <h3 className="text-red-500 font-bold tracking-widest text-sm mb-6 flex items-center">
                <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" /></svg>
                PENSE-BÊTE
            </h3>
            <div className="space-y-4">
                {memoItems.map((item, idx) => (
                    <div key={idx} className="bg-[#222] p-4 rounded-lg border-l-2 border-red-500 shadow-lg animate-fade-in">
                        <div className="flex justify-between items-start">
                            <h4 className="font-bold text-white text-sm">{item.name}</h4>
                            {item.price && <span className="bg-red-900/50 text-red-300 text-xs px-2 py-1 rounded">{item.price}</span>}
                        </div>
                        {item.description && <p className="text-gray-400 text-xs mt-2">{item.description}</p>}
                    </div>
                ))}
            </div>
        </div>

        {/* Center Stage */}
        <div className="flex-1 flex flex-col items-center justify-center relative">
            
            {/* Grounding Sources Overlay (Bottom Right) */}
            {groundingSources.length > 0 && (
                <div className="absolute bottom-6 right-6 max-w-xs z-40 bg-black/80 p-4 rounded-lg border border-gray-700 backdrop-blur text-xs">
                    <h5 className="text-gray-400 mb-2 font-semibold">Sources Vérifiées :</h5>
                    <ul className="space-y-1">
                        {groundingSources.slice(0,3).map((src, i) => (
                            <li key={i}>
                                <a href={src.uri} target="_blank" rel="noopener noreferrer" className="text-blue-400 hover:text-blue-300 truncate block">
                                    {src.title}
                                </a>
                            </li>
                        ))}
                    </ul>
                </div>
            )}

            {/* AVATAR MODE */}
            {activeTab === 'avatar' && (
                <div className="flex flex-col items-center justify-center w-full h-full space-y-12 animate-fade-in relative z-10">
                    <div className="relative w-80 h-80 md:w-[500px] md:h-[500px] flex items-center justify-center">
                        <Visualizer 
                            isPlaying={isPlaying} 
                            isListening={connectionState === ConnectionState.CONNECTED} 
                            analyser={analyserRef.current}
                            mode="avatar"
                        />
                    </div>

                    <div className="flex flex-col items-center space-y-6">
                        {connectionState === ConnectionState.CONNECTED && (
                            <div className="flex items-center space-x-2 text-cyan-400 bg-cyan-950/30 px-6 py-2 rounded-full text-xs border border-cyan-900 shadow-[0_0_20px_rgba(34,211,238,0.2)]">
                                <span className="w-2 h-2 bg-cyan-400 rounded-full animate-pulse"></span>
                                <span className="font-mono tracking-widest">CLABOT AI ACTIVE</span>
                            </div>
                        )}
                        
                        <button
                            onClick={handleToggleConnection}
                            disabled={connectionState === ConnectionState.CONNECTING}
                            className={`
                                group relative flex items-center justify-center w-20 h-20 rounded-full border-2 transition-all duration-300 transform hover:scale-105 active:scale-95
                                ${connectionState === ConnectionState.CONNECTED 
                                    ? 'bg-red-600/20 border-red-500 text-red-500 hover:bg-red-600 hover:text-white' 
                                    : 'bg-white/5 border-white/20 text-white hover:border-white/50 hover:bg-white/10'
                                }
                            `}
                        >
                            {connectionState === ConnectionState.CONNECTED ? (
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                </svg>
                            ) : connectionState === ConnectionState.CONNECTING ? (
                                <div className="w-6 h-6 border-t-2 border-white rounded-full animate-spin"></div>
                            ) : (
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                                </svg>
                            )}
                        </button>
                    </div>
                </div>
            )}

            {/* PHONE VOICEBOT MODE */}
            {activeTab === 'phone' && (
                <div className="flex flex-col items-center justify-center w-full h-full animate-fade-in p-4">
                    <div className="bg-black w-full max-w-[380px] h-[700px] rounded-[3rem] border-8 border-gray-800 shadow-2xl relative overflow-hidden flex flex-col">
                        <div className="absolute top-0 left-1/2 transform -translate-x-1/2 w-40 h-6 bg-black rounded-b-xl z-30"></div>
                        <div className="flex justify-between px-6 pt-3 text-[10px] text-gray-400 z-20">
                            <span>12:45</span>
                            <div className="flex space-x-1">
                                <span>5G</span>
                                <span>100%</span>
                            </div>
                        </div>

                        <div className="flex-1 flex flex-col items-center pt-16 pb-12 px-6 relative z-10">
                            
                            <div className="flex flex-col items-center mb-auto">
                                <div className="w-24 h-24 bg-gray-900 rounded-full flex items-center justify-center mb-6 border border-gray-800 shadow-inner">
                                    <span className="text-3xl font-bold text-gray-500">C</span>
                                </div>
                                <h2 className="text-2xl font-semibold text-white mb-1">Clabots Voicebot</h2>
                                {connectionState === ConnectionState.CONNECTED ? (
                                    <span className="text-green-500 text-sm font-mono">{formatTime(callDuration)}</span>
                                ) : (
                                    <span className="text-gray-500 text-sm">Mobile</span>
                                )}
                            </div>

                            <div className="w-full h-32 mb-8 flex items-center justify-center opacity-80">
                                {connectionState === ConnectionState.CONNECTED && (
                                    <Visualizer 
                                        isPlaying={isPlaying} 
                                        isListening={true} 
                                        analyser={analyserRef.current}
                                        mode="phone"
                                    />
                                )}
                            </div>

                            <div className="w-full grid grid-cols-3 gap-6 mb-8">
                                {[
                                    {icon: "M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z", label: "Mute"},
                                    {icon: "M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4", label: "Clavier"},
                                    {icon: "M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z", label: "Haut-parleur"}
                                ].map((btn, i) => (
                                    <div key={i} className="flex flex-col items-center space-y-2 opacity-50">
                                        <div className="w-14 h-14 rounded-full bg-gray-800 flex items-center justify-center border border-gray-700">
                                            <svg className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d={btn.icon} />
                                            </svg>
                                        </div>
                                        <span className="text-[10px] text-gray-400">{btn.label}</span>
                                    </div>
                                ))}
                            </div>

                            <button 
                                onClick={handleToggleConnection}
                                disabled={connectionState === ConnectionState.CONNECTING}
                                className={`w-16 h-16 rounded-full flex items-center justify-center shadow-xl transition-transform transform active:scale-95 ${
                                    connectionState === ConnectionState.CONNECTED ? 'bg-red-600 animate-pulse-slow' : 'bg-green-500'
                                }`}
                            >
                                {connectionState === ConnectionState.CONNECTED ? (
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 8l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2M5 3a2 2 0 00-2 2v1c0 8.284 6.716 15 15 15h1a2 2 0 002-2v-3.28a1 1 0 00-.684-.948l-4.493-1.498a1 1 0 00-1.21.502l-1.13 2.257a11.042 11.042 0 01-5.516-5.517l2.257-1.128a1 1 0 00.502-1.21L9.228 3.683A1 1 0 008.279 3H5z" />
                                    </svg>
                                ) : connectionState === ConnectionState.CONNECTING ? (
                                    <div className="w-6 h-6 border-t-2 border-white rounded-full animate-spin"></div>
                                ) : (
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                                    </svg>
                                )}
                            </button>
                        </div>
                        
                        <div className="absolute inset-0 bg-gradient-to-b from-gray-800 to-black opacity-90 -z-10"></div>
                    </div>
                </div>
            )}
      </main>

      {/* Decorative Background Elements */}
      <div className="fixed top-0 left-0 w-full h-full pointer-events-none overflow-hidden z-0">
          <div className="absolute top-[-20%] left-[-10%] w-[50%] h-[50%] bg-blue-900/10 rounded-full blur-[120px]"></div>
          <div className="absolute bottom-[-20%] right-[-10%] w-[40%] h-[40%] bg-red-900/10 rounded-full blur-[100px]"></div>
      </div>
    </div>
  );
};

export default App;