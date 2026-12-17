import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MODEL_NAME = 'gemini-4-hydrogen';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

// Sliding-window rate limiter for AI endpoints (30 requests / minute per IP)
const rateBuckets = new Map<string, number[]>();
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 30;

function checkRateLimit(req: express.Request, res: express.Response, next: express.NextFunction): void {
  const ip = (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const timestamps = (rateBuckets.get(ip) || []).filter((t) => now - t < RATE_LIMIT_WINDOW_MS);
  if (timestamps.length >= RATE_LIMIT_MAX) {
    res.status(429).json({ error: 'Too many AI requests. Please wait a minute before trying again.' });
    return;
  }
  timestamps.push(now);
  rateBuckets.set(ip, timestamps);
  next();
}

const ALLOWED_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/pdf',
  'text/plain',
]);

const AI_MODE_PROMPTS: Record<string, string> = {
  ask: 'Answer the student question clearly, accurately, and encouragingly with structured headings and bullet points.',
  doubt: 'Act as a patient Indian school doubt solver. Identify the core concept, explain step by step, point out common mistakes, and conclude with a quick self-check question.',
  simple: 'Explain this concept simply for a young learner using relatable everyday Indian examples, clear analogies, and short sentences.',
  detail: 'Provide a comprehensive, board-exam-ready explanation with definitions, key points, real-life applications, and structured takeaways.',
  advanced: 'Provide an advanced conceptual explanation suitable for Classes 11-12 or competitive foundation learners, including formal reasoning and edge cases.',
  notes: 'Generate original, well-structured study notes with: 1) Overview, 2) Key Definitions, 3) Core Concepts, 4) Formulas/Rules (if applicable), 5) Quick Revision Points.',
  summary: 'Summarize the topic into concise, exam-oriented revision bullet points and a 3-sentence big-picture recap.',
  flashcards: 'Create 6 high-yield study flashcards formatted cleanly as **Card N — Front (Question):** and **Back (Answer):**.',
  math: 'Solve the mathematics problem step by step. State given values, formula used, every algebraic step clearly, final boxed answer, and a quick verification check.',
  language: 'Act as a multilingual Indian education assistant. Explain the concept clearly in the requested language while preserving exact mathematical and scientific notation.',
  textbook: 'Help the student understand the uploaded or pasted textbook passage using original explanations without reproducing copyrighted content verbatim.',
  recommend: 'Create a practical, motivating 7-day study recommendation plan tailored to the student class, board, and goals.',
  teacher_prep: 'Assist the teacher with a structured lesson plan, classroom activity ideas, formative assessment questions, and differentiated guidance.',
};

async function createServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'gyansetu-backend', timestamp: new Date().toISOString() });
  });

  // 1. GyanSetu AI Learning Assistant (Text + Multimodal Image/PDF)
  app.post('/api/ai/assist', checkRateLimit, async (req, res) => {
    try {
      const {
        prompt,
        mode = 'ask',
        board = 'NCERT / CBSE',
        classLevel = 'Class 10',
        subject = 'General',
        language = 'English',
        fileData,
        mimeType,
      } = req.body ?? {};

      if (typeof prompt !== 'string' || prompt.trim().length < 2 || prompt.trim().length > 6000) {
        res.status(400).json({ error: 'Please enter a valid question or topic (2 to 6000 characters).' });
        return;
      }

      if (!process.env.GEMINI_API_KEY) {
        res.status(503).json({ error: 'GyanSetu AI service is not configured on the server.' });
        return;
      }

      const modeInstruction = AI_MODE_PROMPTS[String(mode)] || AI_MODE_PROMPTS.ask;
      const systemInstruction = [
        'You are GyanSetu AI, a safe, accurate, encouraging academic tutor for Indian K-12 students (Classes 1-12) and teachers.',
        `Curriculum context: Board=${String(board).slice(0, 40)}, Class=${String(classLevel).slice(0, 30)}, Subject=${String(subject).slice(0, 60)}.`,
        `Respond primarily in ${String(language).slice(0, 40)}. Always preserve exact mathematical formulas, SI units, chemical symbols, and scientific notation.`,
        modeInstruction,
        'Always align with NCERT/CBSE/CISCE academic standards where applicable, mention official reference portals (such as NCERT or CBSE Academic) when helpful, and remain strictly age-appropriate and child-safe.',
        'Do not fabricate textbook page numbers or claim 100% infallibility.',
      ].join(' ');

      let inputPayload: unknown = prompt.trim();

      if (fileData && mimeType) {
        const cleanMime = String(mimeType);
        if (!ALLOWED_MIME_TYPES.has(cleanMime)) {
          res.status(400).json({ error: 'Unsupported file type. Upload PNG, JPG, WEBP, PDF, or TXT.' });
          return;
        }
        const base64Data = String(fileData).replace(/^data:[^;]+;base64,/, '');
        if (base64Data.length > 8_000_000) {
          res.status(400).json({ error: 'File is too large. Maximum supported attachment size is 6 MB.' });
          return;
        }
        const blockType = cleanMime.startsWith('image/') ? 'image' : 'document';
        inputPayload = [
          {
            type: blockType,
            mime_type: cleanMime,
            data: base64Data,
          },
          {
            type: 'text',
            text: prompt.trim(),
          },
        ];
      }

      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        input: inputPayload as Parameters<typeof ai.interactions.create>[0]['input'],
        system_instruction: systemInstruction,
        store: false,
      });

      const answer = interaction.output_text?.trim();
      if (!answer) {
        res.status(502).json({ error: 'No response text was returned by the AI model. Please try rephrasing.' });
        return;
      }

      res.json({
        answer,
        aiGenerated: true,
        disclaimer: 'AI-generated explanation for learning support. Please cross-check critical facts with official NCERT/Board textbooks or your teacher.',
        context: { board, classLevel, subject, language, mode },
      });
    } catch (error: unknown) {
      console.error('GyanSetu AI /assist error:', error);
      const status = (error as { status?: number })?.status || 500;
      res.status(status >= 400 && status < 600 ? status : 500).json({
        error: 'Unable to reach GyanSetu AI right now. Please try again in a moment.',
      });
    }
  });

  // 2. GyanSetu AI Quiz Generator (Structured JSON)
  app.post('/api/ai/quiz', checkRateLimit, async (req, res) => {
    try {
      const {
        topic,
        board = 'CBSE',
        classLevel = 'Class 10',
        subject = 'Science',
        language = 'English',
        count = 5,
      } = req.body ?? {};

      if (typeof topic !== 'string' || topic.trim().length < 2 || topic.trim().length > 200) {
        res.status(400).json({ error: 'Please specify a valid chapter or topic (2 to 200 characters).' });
        return;
      }

      const safeCount = Math.min(Math.max(Number(count) || 5, 3), 10);

      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        input: `Generate ${safeCount} original syllabus-aligned practice questions on "${topic.trim()}" for ${board} ${classLevel} ${subject} in ${language}. Include a balanced mix of MCQ, True/False, and Numerical or Fill-in-the-blank questions with clear step-by-step explanations.`,
        system_instruction: 'You are an expert Indian school assessment designer. Produce original, accurate, unambiguous questions with clear explanations. Preserve mathematical and scientific notation.',
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              questions: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    id: { type: 'string' },
                    type: { type: 'string', enum: ['mcq', 'true_false', 'fill_blank'] },
                    topic: { type: 'string' },
                    question: { type: 'string' },
                    options: { type: 'array', items: { type: 'string' } },
                    correctAnswer: { type: 'string' },
                    explanation: { type: 'string' },
                    marks: { type: 'integer' },
                  },
                  required: ['id', 'type', 'topic', 'question', 'correctAnswer', 'explanation', 'marks'],
                },
              },
            },
            required: ['title', 'questions'],
          },
        },
      });

      const raw = interaction.output_text?.trim() || '{}';
      const parsed = JSON.parse(raw);
      res.json({
        ...parsed,
        aiGenerated: true,
      });
    } catch (error) {
      console.error('GyanSetu AI /quiz error:', error);
      res.status(500).json({ error: 'Could not generate AI practice quiz. Please try again.' });
    }
  });

  // 3. GyanSetu Multilingual Translation (Preserving Math/Science Notation)
  app.post('/api/ai/translate', checkRateLimit, async (req, res) => {
    try {
      const { text, targetLanguage = 'Hindi', subject = 'General' } = req.body ?? {};
      if (typeof text !== 'string' || text.trim().length < 2 || text.trim().length > 6000) {
        res.status(400).json({ error: 'Please provide text between 2 and 6000 characters to translate.' });
        return;
      }

      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        input: `Translate the following ${subject} educational content into natural, student-friendly ${targetLanguage}. Strictly preserve all mathematical equations, variables, chemical formulas, SI units, and scientific symbols unchanged:\n\n${text.trim()}`,
        system_instruction: 'You are a multilingual Indian academic translator for K-12 education. Keep scientific and mathematical notation intact.',
        store: false,
      });

      res.json({
        translatedText: interaction.output_text?.trim() || '',
        targetLanguage,
        machineTranslated: true,
        notice: 'Machine-translated by GyanSetu AI. Mathematical and scientific notation is preserved; please verify subtle nuances with your teacher.',
      });
    } catch (error) {
      console.error('GyanSetu AI /translate error:', error);
      res.status(500).json({ error: 'Translation failed. Please try again shortly.' });
    }
  });

  // 4. AI-Assisted Descriptive Answer Evaluation
  app.post('/api/ai/evaluate', checkRateLimit, async (req, res) => {
    try {
      const { question, expectedAnswer, studentAnswer, maxMarks = 5 } = req.body ?? {};
      if (typeof question !== 'string' || typeof studentAnswer !== 'string' || !studentAnswer.trim()) {
        res.status(400).json({ error: 'Question and student answer are required.' });
        return;
      }

      const interaction = await ai.interactions.create({
        model: MODEL_NAME,
        input: `Question: ${question}\nReference Key Points: ${expectedAnswer || 'Standard NCERT/CBSE concepts'}\nStudent Answer: ${studentAnswer}\nMax Marks: ${maxMarks}\nEvaluate constructively with suggested marks, strengths, missing points, and improvement tips.`,
        system_instruction: 'You are a supportive Indian board exam teacher providing clearly labeled AI-assisted formative feedback.',
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              suggestedMarks: { type: 'number' },
              maxMarks: { type: 'number' },
              feedback: { type: 'string' },
              strengths: { type: 'array', items: { type: 'string' } },
              improvements: { type: 'array', items: { type: 'string' } },
            },
            required: ['suggestedMarks', 'maxMarks', 'feedback', 'strengths', 'improvements'],
          },
        },
      });

      const parsed = JSON.parse(interaction.output_text?.trim() || '{}');
      res.json({
        ...parsed,
        aiAssisted: true,
        disclaimer: 'AI-assisted formative review. Final academic grading is determined by your teacher.',
      });
    } catch (error) {
      console.error('GyanSetu AI /evaluate error:', error);
      res.status(500).json({ error: 'Unable to evaluate descriptive answer right now.' });
    }
  });

  // Mount Vite in dev, or serve static dist/ in production
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`GYANSETU server listening on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
