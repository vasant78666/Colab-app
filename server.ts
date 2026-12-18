import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  app.post('/api/explain-mistake', async (req: Request, res: Response) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured in Settings > Secrets. Use the built-in diagnostic above or add your key in Secrets.',
      });
      return;
    }

    const body = (req.body || {}) as {
      code?: string;
      ename?: string;
      evalue?: string;
      traceback?: string;
    };

    const code = typeof body.code === 'string' ? body.code.slice(0, 8000) : '';
    const ename = typeof body.ename === 'string' ? body.ename.slice(0, 120) : '';
    const evalue = typeof body.evalue === 'string' ? body.evalue.slice(0, 500) : '';
    const traceback = typeof body.traceback === 'string' ? body.traceback.slice(0, 3000) : '';

    if (!code.trim()) {
      res.status(400).json({ error: 'Code snippet is required to analyze mistakes.' });
      return;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const prompt = [
        'A student learning Python for Data Analysis on a mobile phone got an issue or asked to check their code.',
        ename ? `Error Type: ${ename}` : 'No runtime exception yet — review for syntax, logic, or Data Analysis mistakes.',
        evalue ? `Error Message: ${evalue}` : '',
        traceback ? `Traceback:\n${traceback}` : '',
        `Student Code:\n\`\`\`python\n${code}\n\`\`\``,
      ]
        .filter(Boolean)
        .join('\n\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: prompt,
        system_instruction:
          'You are a patient, clear Python for Data Analysis tutor for beginners coding on a smartphone. Explain the exact mistake in plain, friendly English, show why it happened, give a short step-by-step fix, and provide clean corrected Python code that preserves their intent.',
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              mistakeSummary: {
                type: 'string',
                description: 'One short sentence summarizing the mistake or confirming the code looks good.',
              },
              whyItHappened: {
                type: 'string',
                description: 'Plain-English explanation of why Python rejected or misbehaved on this code.',
              },
              stepByStepFix: {
                type: 'string',
                description: 'Clear 1-2 sentence instruction on how to fix and avoid this mistake.',
              },
              fixedCode: {
                type: 'string',
                description: 'Complete corrected Python code for the cell.',
              },
            },
            required: ['mistakeSummary', 'whyItHappened', 'stepByStepFix', 'fixedCode'],
          },
        },
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: 'The explanation service returned an empty response.' });
        return;
      }

      const parsed = JSON.parse(rawText) as {
        mistakeSummary: string;
        whyItHappened: string;
        stepByStepFix: string;
        fixedCode: string;
      };
      res.json(parsed);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to explain Python mistake.';
      res.status(500).json({ error: message });
    }
  });

  if (isProduction) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PyPocket Colab server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
