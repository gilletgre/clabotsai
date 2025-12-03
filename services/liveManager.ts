import { GoogleGenAI, LiveServerMessage, Modality, FunctionDeclaration, Type } from '@google/genai';
import { base64ToUint8Array, decodeAudioData, createPcmBlob } from './audioUtils';
import { MemoItem, GroundingSource } from '../types';

// Tool Definition for the Memo/Cart
const addToMemoTool: FunctionDeclaration = {
  name: 'addToMemo',
  description: 'Add a product to the user\'s shopping list/memo when they show interest.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      productName: {
        type: Type.STRING,
        description: 'The specific name of the tool or machine.'
      },
      price: {
        type: Type.STRING,
        description: 'The price if mentioned (e.g. "150€").'
      },
      shortDescription: {
        type: Type.STRING,
        description: 'A very brief summary of why it was recommended.'
      }
    },
    required: ['productName']
  }
};

export class LiveManager {
  private ai: GoogleGenAI;
  private inputAudioContext: AudioContext | null = null;
  private outputAudioContext: AudioContext | null = null;
  private nextStartTime = 0;
  private sources = new Set<AudioBufferSourceNode>();
  private sessionPromise: Promise<any> | null = null;
  private stream: MediaStream | null = null;
  private processor: ScriptProcessorNode | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private outputNode: GainNode | null = null;
  
  // Analyser for visualization
  public outputAnalyser: AnalyserNode | null = null;

  constructor(apiKey: string) {
    this.ai = new GoogleGenAI({ apiKey });
  }

  public async connect(
    onMessage: (text: string, isUser: boolean) => void,
    onMemoAdd: (item: MemoItem) => void,
    onGrounding: (sources: GroundingSource[]) => void,
    onError: (err: Error) => void,
    onClose: () => void
  ) {
    this.inputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 16000 });
    this.outputAudioContext = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
    
    // Setup Visualizer Analyser
    this.outputAnalyser = this.outputAudioContext.createAnalyser();
    this.outputAnalyser.fftSize = 512;
    this.outputAnalyser.smoothingTimeConstant = 0.8;
    this.outputNode = this.outputAudioContext.createGain();
    this.outputNode.connect(this.outputAnalyser);
    this.outputAnalyser.connect(this.outputAudioContext.destination);

    // Get Mic Stream
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (e) {
      onError(new Error("Microphone access denied"));
      return;
    }

    const config = {
      model: 'gemini-2.5-flash-native-audio-preview-09-2025',
      callbacks: {
        onopen: () => {
          console.log('Gemini Live Connected');
          this.startInputStream();
        },
        onmessage: async (message: LiveServerMessage) => {
          // Handle Text Transcription
          if (message.serverContent?.modelTurn?.parts) {
             const textPart = message.serverContent.modelTurn.parts.find(p => p.text);
             if (textPart && textPart.text) {
                 onMessage(textPart.text, false);
             }
          }

          // Handle Grounding (Search Sources)
          // Note: The Live API structure for grounding might differ slightly, checking generic structure
          const groundingChunks = message.serverContent?.modelTurn?.groundingMetadata?.groundingChunks;
          if (groundingChunks) {
            const sources: GroundingSource[] = [];
            groundingChunks.forEach((chunk: any) => {
              if (chunk.web?.uri && chunk.web?.title) {
                sources.push({ title: chunk.web.title, uri: chunk.web.uri });
              }
            });
            if (sources.length > 0) onGrounding(sources);
          }

          // Handle Audio
          const audioData = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
          if (audioData) {
            this.handleAudioResponse(audioData);
          }

          // Handle Interruptions
          if (message.serverContent?.interrupted) {
            this.stopAudioPlayback();
          }

          // Handle Function Calls
          if (message.toolCall) {
            this.handleToolCalls(message.toolCall, onMemoAdd);
          }
        },
        onerror: (e: ErrorEvent) => {
          console.error("Gemini Live Error:", e);
          onError(new Error("Connection error"));
        },
        onclose: (e: CloseEvent) => {
          console.log("Gemini Live Closed");
          onClose();
        },
      },
      config: {
        responseModalities: [Modality.AUDIO],
        tools: [
            { googleSearch: {} }, 
            { functionDeclarations: [addToMemoTool] }
        ],
        systemInstruction: `
          Tu es "Clabot AI", un robot assistant futuriste ultra-avancé de l'entreprise Clabots (clabots.be).
          
          TES OBJECTIFS :
          1. Chercher des informations RÉELLES sur le site clabots.be via Google Search (prix, stock, spécifications machines).
          2. Donner les vrais horaires d'ouverture (chercher "horaires clabots bruxelles").
          3. Agir comme un expert technique en outillage.
          4. Si le client est intéressé par un produit spécifique, utilise l'outil 'addToMemo' pour l'ajouter à sa liste de suggestions.

          TON STYLE :
          - Futuriste, précis, mais chaleureux.
          - Voix posée et professionnelle.
          - Si tu ne trouves pas l'info exacte sur le site, dis-le honnêtement et propose de vérifier en magasin.
        `,
        speechConfig: {
          voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } }, 
        },
      },
    };

    this.sessionPromise = this.ai.live.connect(config);
  }

  private startInputStream() {
    if (!this.inputAudioContext || !this.stream) return;

    this.sourceNode = this.inputAudioContext.createMediaStreamSource(this.stream);
    this.processor = this.inputAudioContext.createScriptProcessor(4096, 1, 1);

    this.processor.onaudioprocess = (e) => {
      const inputData = e.inputBuffer.getChannelData(0);
      const pcmBlob = createPcmBlob(inputData);
      
      this.sessionPromise?.then((session) => {
        session.sendRealtimeInput({ media: pcmBlob });
      });
    };

    this.sourceNode.connect(this.processor);
    this.processor.connect(this.inputAudioContext.destination);
  }

  private async handleAudioResponse(base64Data: string) {
    if (!this.outputAudioContext || !this.outputNode) return;

    this.nextStartTime = Math.max(this.nextStartTime, this.outputAudioContext.currentTime);

    const audioBuffer = await decodeAudioData(
      base64ToUint8Array(base64Data),
      this.outputAudioContext,
      24000,
      1
    );

    const source = this.outputAudioContext.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(this.outputNode);
    
    source.addEventListener('ended', () => {
      this.sources.delete(source);
    });

    source.start(this.nextStartTime);
    this.nextStartTime += audioBuffer.duration;
    this.sources.add(source);
  }

  private stopAudioPlayback() {
    for (const source of this.sources.values()) {
      source.stop();
    }
    this.sources.clear();
    this.nextStartTime = this.outputAudioContext?.currentTime || 0;
  }

  private async handleToolCalls(toolCall: any, onMemoAdd: (item: MemoItem) => void) {
    for (const fc of toolCall.functionCalls) {
      console.log('Function Call:', fc.name, fc.args);
      let result: Record<string, any> = { status: "ok" };
      
      if (fc.name === 'addToMemo') {
        const item: MemoItem = {
            name: fc.args.productName,
            price: fc.args.price,
            description: fc.args.shortDescription
        };
        onMemoAdd(item);
        result = { status: "added_to_memo", message: `Added ${item.name} to memo` };
      }

      this.sessionPromise?.then((session) => {
        session.sendToolResponse({
          functionResponses: [{
            id: fc.id,
            name: fc.name,
            response: { result },
          }]
        });
      });
    }
  }

  public async disconnect() {
    // Stop mic
    if (this.stream) {
      this.stream.getTracks().forEach(t => t.stop());
    }
    if (this.processor && this.sourceNode) {
        this.sourceNode.disconnect();
        this.processor.disconnect();
    }
    if (this.inputAudioContext) {
        await this.inputAudioContext.close();
    }

    // Stop playback
    this.stopAudioPlayback();
    if (this.outputAudioContext) {
        await this.outputAudioContext.close();
    }

    this.inputAudioContext = null;
    this.outputAudioContext = null;
    this.stream = null;
    this.sources.clear();
  }
}