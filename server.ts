import 'dotenv/config';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { GoogleGenAI, Type } from '@google/genai';

const PORT = Number(process.env.PORT) || 3000;
const ROOT_DIR = process.cwd();

interface FirebaseClientConfig {
  apiKey?: string;
  projectId?: string;
}

function loadFirebaseConfig(): FirebaseClientConfig {
  try {
    const configPath = path.resolve(ROOT_DIR, 'firebase-applet-config.json');
    const raw = fs.readFileSync(configPath, 'utf-8');
    return JSON.parse(raw) as FirebaseClientConfig;
  } catch {
    return {};
  }
}

const firebaseConfig = loadFirebaseConfig();

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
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

interface VerifiedUser {
  uid: string;
  email: string;
}

async function verifyFirebaseAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken || idToken.length > 4096) {
    res.status(401).json({ error: 'Invalid authentication token.' });
    return;
  }
  if (!firebaseConfig.apiKey) {
    res.status(500).json({ error: 'Firebase configuration missing on server.' });
    return;
  }

  try {
    const verifyRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseConfig.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!verifyRes.ok) {
      res.status(401).json({ error: 'Session expired or unauthorized. Please sign in again.' });
      return;
    }
    const payload = (await verifyRes.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const user = payload.users?.[0];
    if (!user?.localId || !user.emailVerified) {
      res.status(403).json({ error: 'Verified campus account required.' });
      return;
    }
    (req as Request & { authUser?: VerifiedUser }).authUser = {
      uid: user.localId,
      email: user.email ?? '',
    };
    next();
  } catch {
    res.status(401).json({ error: 'Unable to verify authentication session.' });
  }
}

function computePeerOverlap(target: string, peers: string[]): number {
  const tokenize = (text: string) =>
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2);

  const targetWords = tokenize(target);
  if (targetWords.length < 5 || peers.length === 0) return 0;

  const targetShingles = new Set<string>();
  for (let i = 0; i <= targetWords.length - 4; i++) {
    targetShingles.add(targetWords.slice(i, i + 4).join(' '));
  }
  if (targetShingles.size === 0) return 0;

  let maxOverlap = 0;
  for (const peer of peers) {
    const peerWords = tokenize(peer);
    if (peerWords.length < 5) continue;
    let matches = 0;
    const peerShingles = new Set<string>();
    for (let i = 0; i <= peerWords.length - 4; i++) {
      peerShingles.add(peerWords.slice(i, i + 4).join(' '));
    }
    for (const s of targetShingles) {
      if (peerShingles.has(s)) matches++;
    }
    const ratio = Math.round((matches / targetShingles.size) * 100);
    if (ratio > maxOverlap) maxOverlap = ratio;
  }
  return maxOverlap;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, service: 'CampusConnect' });
  });

  app.post('/api/ai/study-assistant', verifyFirebaseAuth, async (req, res) => {
    try {
      const { prompt, courseCode, courseTitle, mode, history } = req.body ?? {};
      if (typeof prompt !== 'string' || prompt.trim().length < 2 || prompt.length > 4000) {
        res.status(400).json({ error: 'Prompt must be between 2 and 4000 characters.' });
        return;
      }

      const validModes = ['explain', 'quiz', 'study-plan', 'summarize'];
      const safeMode = typeof mode === 'string' && validModes.includes(mode) ? mode : 'explain';
      const safeCourse =
        typeof courseCode === 'string' && typeof courseTitle === 'string'
          ? `${courseCode.slice(0, 20)} - ${courseTitle.slice(0, 120)}`
          : 'General College Curriculum';

      const modeInstructions: Record<string, string> = {
        explain: 'Provide a clear, structured university-level explanation with worked examples and key takeaways.',
        quiz: 'Generate 5 multiple-choice practice questions with answers and brief explanations at the bottom.',
        'study-plan': 'Create a practical, time-boxed 5-day revision plan with concrete daily study milestones.',
        summarize: 'Produce concise, exam-ready bulleted revision notes highlighting formulas, definitions, and edge cases.',
      };

      const historyText = Array.isArray(history)
        ? history
            .slice(-6)
            .map((m: { role?: unknown; text?: unknown }) => {
              const r = m?.role === 'assistant' ? 'Assistant' : 'Student';
              const t = typeof m?.text === 'string' ? m.text.slice(0, 800) : '';
              return `${r}: ${t}`;
            })
            .join('\n')
        : '';

      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: historyText
          ? `Previous conversation:\n${historyText}\n\nCurrent student request:\n${prompt.trim()}`
          : prompt.trim(),
        config: {
          systemInstruction: `You are the CampusConnect Academic Study Assistant helping a college student in ${safeCourse}. ${modeInstructions[safeMode]} Keep responses accurate, pedagogical, and neatly structured with clear headings or numbered steps. Never invent citations.`,
        },
      });

      res.json({ reply: response.text ?? 'Unable to generate study response.' });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'AI study assistant request failed.';
      const status = message.includes('GEMINI_API_KEY') ? 500 : 502;
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/ai/plagiarism-check', verifyFirebaseAuth, async (req, res) => {
    try {
      const { submissionText, assignmentTitle, courseTitle, peerTexts } = req.body ?? {};
      if (typeof submissionText !== 'string' || submissionText.trim().length < 20 || submissionText.length > 8000) {
        res.status(400).json({ error: 'Submission text must be between 20 and 8000 characters.' });
        return;
      }

      const safePeers = Array.isArray(peerTexts)
        ? peerTexts.filter((p): p is string => typeof p === 'string').slice(0, 10).map((p) => p.slice(0, 2000))
        : [];
      const peerOverlap = computePeerOverlap(submissionText, safePeers);

      const safeTitle = typeof assignmentTitle === 'string' ? assignmentTitle.slice(0, 150) : 'Assignment';
      const safeCourse = typeof courseTitle === 'string' ? courseTitle.slice(0, 150) : 'Coursework';

      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Evaluate the following student submission for "${safeTitle}" (${safeCourse}).
Peer corpus 4-gram overlap measured: ${peerOverlap}%.

Submission Text:
"""
${submissionText.trim()}
"""

Peer Reference Snippets (for cross-check):
${safePeers.length > 0 ? safePeers.map((p, idx) => `[Peer ${idx + 1}]: ${p.slice(0, 600)}`).join('\n') : 'None provided.'}`,
        config: {
          systemInstruction:
            'You are an academic integrity analyzer for CampusConnect. Assess originality, style consistency, boilerplate/template reuse, and overlap with provided peer snippets. Return an objective JSON report.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              similarityScore: {
                type: Type.INTEGER,
                description: 'Estimated similarity/plagiarism risk percentage from 0 to 100.',
              },
              originalityStatus: {
                type: Type.STRING,
                description: 'One of: Original, Moderate Overlap, High Risk.',
              },
              verdict: {
                type: Type.STRING,
                description: 'Concise 1-2 sentence faculty summary of originality findings.',
              },
              flaggedSegments: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Specific phrases or structural patterns flagged for review, or empty if clean.',
              },
              recommendations: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Actionable citation or academic review notes.',
              },
            },
            required: ['similarityScore', 'originalityStatus', 'verdict', 'flaggedSegments', 'recommendations'],
          },
        },
      });

      const rawText = (response.text ?? '{}')
        .trim()
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/, '');
      const parsed = JSON.parse(rawText) as {
        similarityScore?: number;
        originalityStatus?: string;
        verdict?: string;
        flaggedSegments?: string[];
        recommendations?: string[];
      };

      const finalScore = Math.max(
        peerOverlap,
        Math.min(100, Math.max(0, Math.round(Number(parsed.similarityScore ?? 0))))
      );

      res.json({
        similarityScore: finalScore,
        peerOverlapScore: peerOverlap,
        originalityStatus:
          finalScore >= 45 ? 'High Risk' : finalScore >= 20 ? 'Moderate Overlap' : parsed.originalityStatus || 'Original',
        verdict: parsed.verdict || 'Analysis completed.',
        flaggedSegments: Array.isArray(parsed.flaggedSegments) ? parsed.flaggedSegments.slice(0, 5) : [],
        recommendations: Array.isArray(parsed.recommendations) ? parsed.recommendations.slice(0, 4) : [],
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Plagiarism analysis failed.';
      const status = message.includes('GEMINI_API_KEY') ? 500 : 502;
      res.status(status).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CampusConnect server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
