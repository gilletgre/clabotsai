# Clabot Voice Assistant 🤖🛠️

Un assistant vocal intelligent double-interface (Avatar Web + Voicebot Téléphonique) conçu pour **Clabots Tools**.

Ce projet utilise l'API **Google Gemini Live** pour fournir une expérience conversationnelle fluide, capable de rechercher des informations réelles (prix, stocks, horaires) et de gérer une liste d'envies.

## Fonctionnalités

### 1. Mode Avatar (Web)
- **Visuel** : Un robot futuriste "Clabot-X1" animé en SVG.
- **Interactivité** : Synchronisation labiale en temps réel avec l'audio.
- **Usage** : Idéal pour les bornes interactives ou le site web.

### 2. Mode Voicebot (Téléphone)
- **Visuel** : Simulation d'interface d'appel smartphone.
- **Visualisation** : Ondes audio dynamiques.
- **Usage** : Pour les appels entrants/sortants.

### 3. Intelligence (Backend)
- **Recherche Google** : Trouve les vrais produits et horaires sur `clabots.be`.
- **Pense-bête** : Ajoute automatiquement les produits qui intéressent le client dans une barre latérale.
- **Grounding** : Affiche les sources des informations trouvées.

## Technologies

- **Frontend** : React, Tailwind CSS
- **AI** : Google Gemini Multimodal Live API (via `@google/genai`)
- **Audio** : Web Audio API (PCM 16kHz/24kHz processing)

## Installation

1. Clonez le dépôt.
2. Créez une clé API sur [Google AI Studio](https://aistudio.google.com/).
3. Configurez votre environnement (nécessite une clé API valide pour fonctionner).
