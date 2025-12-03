import React, { useEffect, useRef, useState } from 'react';
import { AudioVisualizerProps } from '../types';

const Visualizer: React.FC<AudioVisualizerProps> = ({ isPlaying, isListening, analyser, mode }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number>();
  
  // State for Robot Animation
  const [mouthEnergy, setMouthEnergy] = useState(0);
  const [isBlinking, setIsBlinking] = useState(false);
  const [volume, setVolume] = useState(0);

  // --- AUDIO ANALYSIS LOOP ---
  useEffect(() => {
    const update = () => {
      let currentVol = 0;
      
      if (analyser) {
        const dataArray = new Uint8Array(analyser.frequencyBinCount);
        analyser.getByteFrequencyData(dataArray);
        
        // Calculate average volume
        const speechBins = dataArray.slice(5, 60); 
        if (speechBins.length > 0) {
            const sum = speechBins.reduce((a, b) => a + b, 0);
            currentVol = sum / speechBins.length; // 0-255
        }
      }

      setVolume(currentVol);

      // Smooth mouth energy transition
      const targetEnergy = Math.min(1, Math.max(0, (currentVol - 10) / 80));
      
      if (!isPlaying) {
          setMouthEnergy(prev => prev * 0.7); 
      } else {
          setMouthEnergy(prev => prev + (targetEnergy - prev) * 0.4);
      }

      if (mode === 'phone' && canvasRef.current) {
         renderPhoneWaveform(canvasRef.current, currentVol, analyser);
      }

      animationRef.current = requestAnimationFrame(update);
    };

    update();
    return () => {
        if (animationRef.current) cancelAnimationFrame(animationRef.current);
    };
  }, [analyser, isPlaying, mode]);

  // --- BLINK LOOP ---
  useEffect(() => {
    const blinkLoop = setInterval(() => {
       setIsBlinking(true);
       setTimeout(() => setIsBlinking(false), 150);
    }, 2000 + Math.random() * 3000);
    return () => clearInterval(blinkLoop);
  }, []);


  // --- CANVAS RENDERER FOR PHONE MODE ---
  const renderPhoneWaveform = (canvas: HTMLCanvasElement, vol: number, analyser: AnalyserNode | null) => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const width = canvas.width;
    const height = canvas.height;

    ctx.clearRect(0, 0, width, height);
    const centerY = height / 2;

    // Gradient Line
    const gradient = ctx.createLinearGradient(0, 0, width, 0);
    gradient.addColorStop(0, "rgba(239, 68, 68, 0.1)");
    gradient.addColorStop(0.5, "rgba(239, 68, 68, 1)");
    gradient.addColorStop(1, "rgba(239, 68, 68, 0.1)");

    ctx.lineWidth = 3;
    ctx.strokeStyle = gradient;
    ctx.beginPath();
    
    if (analyser) {
        const dataArray = new Uint8Array(analyser.frequencyBinCount);
        analyser.getByteFrequencyData(dataArray);
        const sliceWidth = width * 1.0 / dataArray.length;
        let x = 0;
        for(let i = 0; i < dataArray.length; i++) {
            const v = dataArray[i] / 128.0; 
            const y = v * (height/3); // Amplitude
            
            if (i === 0) ctx.moveTo(x, centerY);
            else ctx.lineTo(x, centerY - y/2 + (Math.random() * 2));
            
            x += sliceWidth;
        }
    } else {
        ctx.moveTo(0, centerY);
        ctx.lineTo(width, centerY);
    }
    ctx.stroke();
  };


  // --- RENDER FUTURISTIC ROBOT (SVG) ---
  if (mode === 'avatar') {
    // Floating animation via CSS class in App or inline styles here
    // Eye Glow intensity
    const eyeGlow = isPlaying ? 0.8 : 0.4;
    
    // Digital Waveform Mouth
    // We create a few bars
    const bars = [0.4, 0.8, 1.0, 0.8, 0.4];
    
    return (
      <div className="relative w-80 h-80 flex items-center justify-center animate-hover">
         <style>{`
           @keyframes hover {
             0% { transform: translateY(0px); }
             50% { transform: translateY(-15px); }
             100% { transform: translateY(0px); }
           }
           .animate-hover {
             animation: hover 4s ease-in-out infinite;
           }
         `}</style>

         {/* Energy Field */}
         <div className={`absolute inset-0 bg-red-500/10 blur-[50px] rounded-full transition-opacity duration-300 ${isPlaying ? 'opacity-100' : 'opacity-40'}`}></div>

         <svg viewBox="0 0 400 400" className="w-full h-full drop-shadow-2xl">
            <defs>
              <linearGradient id="metalGradient" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#eef2f3" />
                <stop offset="50%" stopColor="#8e9eab" />
                <stop offset="100%" stopColor="#eef2f3" />
              </linearGradient>
              <linearGradient id="darkMetal" x1="0" y1="0" x2="1" y2="1">
                 <stop offset="0%" stopColor="#434343" />
                 <stop offset="100%" stopColor="#2c3e50" />
              </linearGradient>
              <filter id="glow">
                  <feGaussianBlur stdDeviation="3.5" result="coloredBlur"/>
                  <feMerge>
                      <feMergeNode in="coloredBlur"/>
                      <feMergeNode in="SourceGraphic"/>
                  </feMerge>
              </filter>
            </defs>

            {/* --- BODY --- */}
            <g transform="translate(0, 20)">
               {/* Torso */}
               <path d="M 160 360 Q 200 380 240 360 L 230 300 Q 200 310 170 300 Z" fill="url(#darkMetal)" stroke="#333" strokeWidth="2" />
               <circle cx="200" cy="330" r="15" fill="#111" stroke="red" strokeWidth="1" />
               <circle cx="200" cy="330" r="8" fill="red" opacity={isPlaying ? 1 : 0.5} filter="url(#glow)" />
            </g>

            {/* --- HEAD --- */}
            {/* Neck Connection (Levitating parts) */}
            <path d="M 185 280 L 185 300" stroke="#555" strokeWidth="4" />
            <path d="M 215 280 L 215 300" stroke="#555" strokeWidth="4" />

            {/* Main Head Shape */}
            <path d="M 120 150 
                     C 120 80, 280 80, 280 150 
                     L 280 230 
                     C 280 280, 120 280, 120 230 
                     Z" 
                  fill="url(#metalGradient)" 
                  stroke="#999" strokeWidth="2"
                  filter="drop-shadow(0px 10px 10px rgba(0,0,0,0.5))"
            />
            
            {/* Face Shield (Black Glass) */}
            <path d="M 140 150 
                     C 140 100, 260 100, 260 150 
                     L 260 220 
                     C 260 250, 140 250, 140 220 
                     Z" 
                  fill="#111" 
                  opacity="0.95"
            />
            
            {/* Reflection on Face Shield */}
            <path d="M 150 150 Q 200 110 250 150" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="3" />

            {/* --- EARS / ANTENNA --- */}
            <rect x="105" y="160" width="15" height="60" rx="5" fill="#333" />
            <rect x="280" y="160" width="15" height="60" rx="5" fill="#333" />
            
            <circle cx="112" cy="190" r="4" fill="red" opacity={0.8} />
            <circle cx="288" cy="190" r="4" fill="red" opacity={0.8} />

            {/* --- EYES --- */}
            <g transform="translate(0, 10)">
              {isBlinking ? (
                 <>
                   <line x1="160" y1="160" x2="190" y2="160" stroke="#444" strokeWidth="2" />
                   <line x1="210" y1="160" x2="240" y2="160" stroke="#444" strokeWidth="2" />
                 </>
              ) : (
                 <>
                   {/* Left Eye */}
                   <ellipse cx="175" cy="160" rx="12" ry="8" fill="#00e5ff" filter="url(#glow)" opacity={eyeGlow} />
                   <rect x="172" y="158" width="6" height="4" fill="white" opacity="0.8" />
                   
                   {/* Right Eye */}
                   <ellipse cx="225" cy="160" rx="12" ry="8" fill="#00e5ff" filter="url(#glow)" opacity={eyeGlow} />
                   <rect x="222" y="158" width="6" height="4" fill="white" opacity="0.8" />
                 </>
              )}
            </g>

            {/* --- DIGITAL MOUTH --- */}
            <g transform="translate(200, 210)">
                {/* Background line */}
                <line x1="-40" y1="0" x2="40" y2="0" stroke="#333" strokeWidth="2" strokeLinecap="round" />
                
                {/* Active Voice Visualization */}
                {bars.map((heightMult, i) => {
                    const h = 4 + (mouthEnergy * 25 * heightMult);
                    const x = (i - 2) * 12;
                    return (
                        <line 
                           key={i} 
                           x1={x} y1={-h/2} 
                           x2={x} y2={h/2} 
                           stroke="#ef4444" 
                           strokeWidth="6" 
                           strokeLinecap="round"
                           opacity={0.3 + (mouthEnergy * 0.7)}
                           filter="url(#glow)"
                        />
                    );
                })}
            </g>

            {/* Branding */}
            <text x="200" y="115" fill="#888" fontSize="10" textAnchor="middle" fontFamily="monospace" letterSpacing="2">CLABOT-X1</text>
         </svg>
      </div>
    );
  }

  return (
      <canvas 
        ref={canvasRef} 
        width={400} 
        height={200} 
        className="w-full h-full object-contain"
      />
  );
};

export default Visualizer;