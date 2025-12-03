export interface Product {
  id: string;
  name: string;
  price: number;
  stock: number;
  category: string;
  description: string;
}

export interface Message {
  role: 'user' | 'model' | 'system';
  text: string;
  timestamp: Date;
}

export enum ConnectionState {
  DISCONNECTED = 'DISCONNECTED',
  CONNECTING = 'CONNECTING',
  CONNECTED = 'CONNECTED',
  ERROR = 'ERROR',
}

export interface AudioVisualizerProps {
  isPlaying: boolean;
  isListening: boolean;
  analyser: AnalyserNode | null;
  mode: 'avatar' | 'phone';
}

export interface MemoItem {
  name: string;
  price?: string;
  description?: string;
}

export interface GroundingSource {
  title: string;
  uri: string;
}