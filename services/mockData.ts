import { Product } from '../types';

export const MOCK_INVENTORY: Product[] = [
  {
    id: "MAK-123",
    name: "Perceuse-visseuse Makita DDF484Z",
    price: 145.50,
    stock: 12,
    category: "Outillage électroportatif",
    description: "Moteur BL sans charbon : aucun entretien et consommation d'énergie réduite."
  },
  {
    id: "BOS-456",
    name: "Bosch Professional Meuleuse GWS 7-125",
    price: 59.90,
    stock: 5,
    category: "Outillage électroportatif",
    description: "720W, 125mm, protection anti-redémarrage."
  },
  {
    id: "FAC-789",
    name: "Jeu de clés mixtes Facom 440.JP14",
    price: 129.00,
    stock: 0,
    category: "Outillage à main",
    description: "Jeu de 14 clés sur étui portatif. Haute résistance."
  },
  {
    id: "MET-101",
    name: "Scie à onglet Metabo KGS 216 M",
    price: 219.00,
    stock: 3,
    category: "Machine à bois",
    description: "Avec fonction radiale pour les pièces larges. Poids léger."
  },
  {
    id: "GAR-202",
    name: "Tondeuse Robot Husqvarna Automower 305",
    price: 1199.00,
    stock: 2,
    category: "Jardin",
    description: "Pour pelouses jusqu'à 600m². Gère les pentes jusqu'à 40%."
  }
];

export const checkAvailability = (query: string): string => {
  const normalizedQuery = query.toLowerCase();
  const products = MOCK_INVENTORY.filter(p => 
    p.name.toLowerCase().includes(normalizedQuery) || 
    p.category.toLowerCase().includes(normalizedQuery) ||
    p.id.toLowerCase().includes(normalizedQuery)
  );

  if (products.length === 0) {
    return JSON.stringify({ found: false, message: "Désolé, je ne trouve pas ce produit dans notre catalogue actuel." });
  }

  return JSON.stringify({ 
    found: true, 
    products: products.map(p => ({
      name: p.name,
      price: `${p.price}€`,
      stockStatus: p.stock > 0 ? `En stock (${p.stock} unités)` : "En rupture de stock",
      description: p.description
    }))
  });
};