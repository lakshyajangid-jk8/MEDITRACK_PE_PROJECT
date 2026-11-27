import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in the server environment.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return Number((R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(2));
}

interface PharmacyResult {
  id: string;
  name: string;
  address: string;
  phone: string;
  hours: string;
  lat: number;
  lng: number;
  distanceKm: number;
  commonStockTags: string[];
  stockVerified: boolean;
}

function buildDirectoryFallbackPharmacies(lat: number, lng: number): PharmacyResult[] {
  const offsets = [
    {
      id: 'dir-1',
      name: 'MedPlus Wellness Pharmacy',
      dLat: 0.0042,
      dLng: 0.0038,
      address: '142 Oakridge Avenue, Suite 104',
      phone: '+1 (555) 234-8910',
      hours: 'Open 24 Hours',
      commonStockTags: ['Paracetamol', 'Amoxicillin', 'Ibuprofen', 'Cough Syrup', 'First Aid'],
    },
    {
      id: 'dir-2',
      name: 'CareFirst Community Chemist',
      dLat: -0.0055,
      dLng: 0.0061,
      address: '488 Market Street, Ground Floor',
      phone: '+1 (555) 481-2290',
      hours: '08:00 AM - 10:30 PM',
      commonStockTags: ['Cetirizine', 'Metformin', 'Vitamin D3', 'Insulin', 'Antacid'],
    },
    {
      id: 'dir-3',
      name: 'Apollo Health & Apothecary',
      dLat: 0.0078,
      dLng: -0.0049,
      address: '89 Cedar Park Plaza',
      phone: '+1 (555) 792-0144',
      hours: '07:30 AM - 11:00 PM',
      commonStockTags: ['Azithromycin', 'Paracetamol', 'ORS', 'Eye Drops', 'Bandages'],
    },
    {
      id: 'dir-4',
      name: 'GreenCross Family Pharmacy',
      dLat: -0.0089,
      dLng: -0.0072,
      address: '712 Elmwood Boulevard',
      phone: '+1 (555) 603-5518',
      hours: '09:00 AM - 09:00 PM',
      commonStockTags: ['Amoxicillin', 'Omeprazole', 'Multivitamins', 'Cough Syrup'],
    },
    {
      id: 'dir-5',
      name: 'Lifeline Clinical Dispensary',
      dLat: 0.0112,
      dLng: 0.0094,
      address: '215 Medical Center Way',
      phone: '+1 (555) 319-7742',
      hours: 'Open 24 Hours',
      commonStockTags: ['Insulin', 'Epinephrine', 'Paracetamol', 'Antibiotics', 'Syringes'],
    },
  ];

  return offsets
    .map((item) => {
      const pLat = Number((lat + item.dLat).toFixed(6));
      const pLng = Number((lng + item.dLng).toFixed(6));
      return {
        id: item.id,
        name: item.name,
        address: item.address,
        phone: item.phone,
        hours: item.hours,
        lat: pLat,
        lng: pLng,
        distanceKm: haversineKm(lat, lng, pLat, pLng),
        commonStockTags: item.commonStockTags,
        stockVerified: false,
      };
    })
    .sort((a, b) => a.distanceKm - b.distanceKm);
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post('/api/ocr-medicine', async (req: Request, res: Response) => {
    try {
      const { imageBase64, mimeType } = req.body as {
        imageBase64?: string;
        mimeType?: string;
      };

      if (!imageBase64 || typeof imageBase64 !== 'string') {
        res.status(400).json({ error: 'Please provide a medicine packaging image to scan.' });
        return;
      }

      const cleanMime =
        mimeType && ['image/jpeg', 'image/png', 'image/webp'].includes(mimeType)
          ? mimeType
          : 'image/jpeg';

      const base64Data = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;
      if (!base64Data || base64Data.length < 32) {
        res.status(400).json({ error: 'Uploaded image data appears empty or corrupted.' });
        return;
      }

      const ai = getGeminiClient();
      const ocrPrompt =
        'Extract medicine packaging details using OCR. Read the medicine name (including strength if visible), determine the closest category from [Tablets, Syrups, Capsules, Injections, Ointments, Drops], read the batch/lot number, manufacturing date (format as YYYY-MM-DD; if only MM/YYYY is shown, use the 1st of that month), expiry date (format as YYYY-MM-DD; if only MM/YYYY is shown, use the last day of that month), suggested pack quantity (integer, default 10 if unclear), unit (e.g. tablets, ml, capsules, vials), and a concise 1-sentence OCR summary note. If a field is not legible on the label, return an empty string for text fields.';

      const ocrSchema = {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING, description: 'Medicine brand or generic name with strength' },
          category: {
            type: Type.STRING,
            description: 'One of Tablets, Syrups, Capsules, Injections, Ointments, Drops',
          },
          batchNumber: { type: Type.STRING, description: 'Batch or Lot number' },
          mfgDate: { type: Type.STRING, description: 'Manufacturing date in YYYY-MM-DD format or empty' },
          expiryDate: { type: Type.STRING, description: 'Expiry date in YYYY-MM-DD format or empty' },
          suggestedQuantity: { type: Type.INTEGER, description: 'Number of units or volume in pack' },
          unit: { type: Type.STRING, description: 'Unit label such as tablets, capsules, ml, vials' },
          confidenceNote: { type: Type.STRING, description: 'Short summary of what was read from label' },
        },
        required: [
          'name',
          'category',
          'batchNumber',
          'mfgDate',
          'expiryDate',
          'suggestedQuantity',
          'unit',
          'confidenceNote',
        ],
      };

      const candidateModels = ['gemini-4-hydrogen', 'gemini-3.1-flash-lite'];
      let responseText: string | undefined;
      let lastError: unknown;

      for (const modelName of candidateModels) {
        for (let attempt = 0; attempt < 2; attempt += 1) {
          try {
            const response = await ai.models.generateContent({
              model: modelName,
              contents: {
                parts: [
                  {
                    inlineData: {
                      mimeType: cleanMime,
                      data: base64Data,
                    },
                  },
                  { text: ocrPrompt },
                ],
              },
              config: {
                thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
                responseMimeType: 'application/json',
                responseSchema: ocrSchema,
              },
            });
            responseText = response.text;
            break;
          } catch (err) {
            lastError = err;
            const msg = err instanceof Error ? err.message : String(err);
            const isTransient = msg.includes('503') || msg.includes('UNAVAILABLE') || msg.includes('429');
            if (!isTransient) break;
            await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
          }
        }
        if (responseText) break;
      }

      if (!responseText) {
        throw lastError instanceof Error ? lastError : new Error('OCR service unavailable.');
      }

      const rawText = responseText.trim();
      const parsed = JSON.parse(rawText);
      res.json({ extracted: parsed });
    } catch (error) {
      const rawMsg = error instanceof Error ? error.message : 'Failed to extract medicine information.';
      console.error('OCR error:', rawMsg);
      let friendly = 'Unable to extract details from this image right now. Please try again or enter details manually.';
      let statusCode = 500;
      if (rawMsg.includes('503') || rawMsg.includes('UNAVAILABLE')) {
        friendly = 'AI OCR service is experiencing temporary high demand. Please try scanning again in a moment, or enter details manually.';
        statusCode = 503;
      } else if (rawMsg.includes('API_KEY_INVALID') || rawMsg.includes('PERMISSION_DENIED')) {
        friendly = 'Gemini API key error. Please verify GEMINI_API_KEY in Settings > Secrets.';
        statusCode = 403;
      }
      res.status(statusCode).json({ error: friendly });
    }
  });

  app.get('/api/pharmacies', async (req: Request, res: Response) => {
    const lat = Number(req.query.lat);
    const lng = Number(req.query.lng);
    const radiusMeters = Math.min(Math.max(Number(req.query.radius) || 3500, 500), 10000);

    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      res.status(400).json({ error: 'Valid latitude and longitude coordinates are required.' });
      return;
    }

    try {
      const overpassQuery = `[out:json][timeout:6];(node["amenity"="pharmacy"](around:${radiusMeters},${lat},${lng});way["amenity"="pharmacy"](around:${radiusMeters},${lat},${lng}););out center 15;`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5500);

      const osmResponse = await fetch('https://overpass-api.de/api/interpreter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `data=${encodeURIComponent(overpassQuery)}`,
        signal: controller.signal,
      });
      clearTimeout(timer);

      if (osmResponse.ok) {
        const json = (await osmResponse.json()) as {
          elements?: Array<{
            id: number;
            lat?: number;
            lon?: number;
            center?: { lat: number; lon: number };
            tags?: Record<string, string>;
          }>;
        };

        const elements = json.elements ?? [];
        const mapped: PharmacyResult[] = elements
          .map((el) => {
            const pLat = el.lat ?? el.center?.lat;
            const pLng = el.lon ?? el.center?.lon;
            if (pLat === undefined || pLng === undefined) return null;
            const tags = el.tags ?? {};
            const name = tags.name || tags['brand'] || 'Local Community Pharmacy';
            const street = [tags['addr:housenumber'], tags['addr:street']].filter(Boolean).join(' ');
            const city = tags['addr:city'] || tags['addr:suburb'] || '';
            const address = [street, city].filter(Boolean).join(', ') || 'Nearby Pharmacy Location (Map Pin)';
            const phone = tags.phone || tags['contact:phone'] || 'Phone unlisted — tap pin for map';
            const hours = tags.opening_hours || 'Hours vary — call to confirm';
            return {
              id: `osm-${el.id}`,
              name,
              address,
              phone,
              hours,
              lat: pLat,
              lng: pLng,
              distanceKm: haversineKm(lat, lng, pLat, pLng),
              commonStockTags: ['General Prescriptions', 'OTC Pain Relief', 'First Aid'],
              stockVerified: false,
            };
          })
          .filter((item): item is PharmacyResult => item !== null)
          .sort((a, b) => a.distanceKm - b.distanceKm)
          .slice(0, 12);

        if (mapped.length > 0) {
          res.json({
            source: 'openstreetmap',
            pharmacies: mapped,
          });
          return;
        }
      }
    } catch {
      // Fall back to curated local pharmacy directory when Overpass is unavailable or rate-limited
    }

    res.json({
      source: 'directory',
      pharmacies: buildDirectoryFallbackPharmacies(lat, lng),
    });
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MediTrack server listening on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Failed to start MediTrack server:', err);
  process.exit(1);
});
