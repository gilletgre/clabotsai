import React from 'react';

interface ApiKeyModalProps {
  onSelect: () => void;
  isOpen: boolean;
}

export const ApiKeyModal: React.FC<ApiKeyModalProps> = ({ onSelect, isOpen }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
      <div className="bg-gray-900 border border-gray-700 p-8 rounded-2xl max-w-md w-full text-center shadow-2xl">
        <h2 className="text-2xl font-bold text-white mb-4">Activation Requise</h2>
        <p className="text-gray-300 mb-6">
          Pour utiliser l'avatar Clabot, vous devez sélectionner une clé API Google Gemini valide.
        </p>
        <button
          onClick={onSelect}
          className="bg-red-600 hover:bg-red-700 text-white font-bold py-3 px-6 rounded-full transition-all w-full"
        >
          Sélectionner une Clé API
        </button>
        <p className="mt-4 text-xs text-gray-500">
          Clabots utilise l'API Gemini Live pour une expérience vocale ultra-rapide.
        </p>
      </div>
    </div>
  );
};