import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in Settings > Secrets.');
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

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.post('/api/news/process', async (req, res) => {
    try {
      const { originalText, originalTitle } = req.body as {
        originalText?: unknown;
        originalTitle?: unknown;
      };

      if (
        typeof originalText !== 'string' ||
        !originalText.trim() ||
        typeof originalTitle !== 'string' ||
        !originalTitle.trim()
      ) {
        res.status(400).json({
          error: 'يرجى تزويد كل من العنوان الأصلي والنص الأصلي لإعادة الصياغة.',
        });
        return;
      }

      const ai = getGeminiClient();

      const prompt = `أنت محرر صحفي محترف في منصة "مرصد الذكاء الإخباري".
أعد صياغة الخبر التالي بأسلوب صحفي عربي رصين ومهني وموضوعي، مع الحفاظ التام على دقة المعلومات والوقائع.

تعليمات صارمة للتنسيق:
- أرجع كائن JSON نقي 100% فقط.
- يُمنع منعاً باتاً كتابة أي نص خارج JSON أو إضافة علامات Markdown مثل \`\`\`json أو \`\`\`.
- يجب أن تكون جميع الحقول ممتلئة وغير فارغة باللغة العربية.

العنوان الأصلي:
${originalTitle.trim()}

النص الأصلي:
${originalText.trim()}

المفاتيح المطلوبة في كائن JSON:
- title_ar: عنوان صحفي عربي جذاب ودقيق ومختصر.
- summary_ar: ملخص تحريري مركز من جملتين إلى ثلاث جمل.
- content_ar: نص الخبر الكامل معاد صياغته بفقرات صحفية واضحة ومتماسكة باللغة العربية الفصحى المعاصرة.
- category: تصنيف الخبر (مثل: الذكاء الاصطناعي، التقنية، الأعمال، أخبار عامة).
- keywords: مصفوفة من 4 إلى 6 كلمات مفتاحية عربية ذات صلة بالخبر.`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'أنت محرر أخبار محترف. أرجع كائن JSON نقي 100% يطابق المخطط المطلوب فقط بدون أي علامات Markdown أو نصوص إضافية.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title_ar: {
                type: Type.STRING,
                description: 'العنوان الصحفي العربي للخبر.',
              },
              summary_ar: {
                type: Type.STRING,
                description: 'ملخص تحريري موجز للخبر بالعربية.',
              },
              content_ar: {
                type: Type.STRING,
                description: 'المحتوى الصحفي الكامل معاد الصياغة بالعربية.',
              },
              category: {
                type: Type.STRING,
                description: 'تصنيف الخبر بالعربية.',
              },
              keywords: {
                type: Type.ARRAY,
                items: {
                  type: Type.STRING,
                },
                description: 'الكلمات المفتاحية للخبر.',
              },
            },
            required: ['title_ar', 'summary_ar', 'content_ar', 'category', 'keywords'],
          },
        },
      });

      const responseText = response.text?.trim() ?? '';
      if (!responseText) {
        res.status(502).json({ error: 'لم يتم استلام أي رد من نموذج Gemini.' });
        return;
      }

      const cleanedText = responseText
        .replace(/```json/gi, '')
        .replace(/```/g, '')
        .trim();

      const jsonMatch = cleanedText.match(/\{[\s\S]*\}/);
      if (!jsonMatch) {
        res.status(502).json({
          error: 'لم يتم العثور على JSON في رد الذكاء الاصطناعي',
        });
        return;
      }

      const parsedData = JSON.parse(jsonMatch[0]) as Record<string, unknown>;

      const title_ar =
        typeof parsedData.title_ar === 'string'
          ? parsedData.title_ar.trim()
          : '';
      const summary_ar =
        typeof parsedData.summary_ar === 'string'
          ? parsedData.summary_ar.trim()
          : '';
      const content_ar =
        typeof parsedData.content_ar === 'string'
          ? parsedData.content_ar.trim()
          : '';
      const category =
        typeof parsedData.category === 'string' && parsedData.category.trim()
          ? parsedData.category.trim()
          : 'الذكاء الاصطناعي';
      const keywords = Array.isArray(parsedData.keywords)
        ? parsedData.keywords.filter(
            (k): k is string => typeof k === 'string' && Boolean(k.trim())
          )
        : [];

      if (!title_ar || !content_ar) {
        res.status(502).json({
          error:
            'فشل الذكاء الاصطناعي في توليد بيانات صالحة (العنوان أو المحتوى فارغ).',
        });
        return;
      }

      res.json({
        title_ar,
        summary_ar: summary_ar || content_ar.slice(0, 180),
        content_ar,
        category,
        keywords,
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'فشلت معالجة الخبر عبر خدمة الذكاء الاصطناعي.';
      console.error('Error in /api/news/process:', error);
      res.status(500).json({ error: message });
    }
  });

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
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
