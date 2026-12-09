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
    throw new Error('GEMINI_API_KEY is not configured in environment secrets.');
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

const RSS_FEED_SOURCES = [
  'https://aitnews.com/feed/',
  'https://feeds.bbci.co.uk/arabic/rss.xml',
  'https://www.skynewsarabia.com/rss',
];

function decodeXmlEntities(value: string): string {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .trim();
}

function extractTagValue(itemXml: string, tagName: string): string {
  const escaped = tagName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = itemXml.match(
    new RegExp(`<${escaped}(?:\\s+[^>]*)?>([\\s\\S]*?)<\\/${escaped}>`, 'i')
  );
  return match ? decodeXmlEntities(match[1]) : '';
}

function extractImageFromItem(itemXml: string, rawHtml: string): string | null {
  const mediaThumb =
    itemXml.match(/<media:thumbnail[^>]+url=["']([^"']+)["']/i)?.[1] ??
    itemXml.match(/<media:content[^>]+url=["']([^"']+)["']/i)?.[1] ??
    itemXml.match(/<enclosure[^>]+url=["']([^"']+)["']/i)?.[1] ??
    rawHtml.match(/<img[^>]+src=["']([^"']+)["']/i)?.[1];

  return mediaThumb ? decodeXmlEntities(mediaThumb) : null;
}

function parseRssItems(xml: string) {
  const itemMatches = xml.match(/<item[\s\S]*?<\/item>/gi) ?? [];
  return itemMatches.slice(0, 10).map((itemXml) => {
    const title = extractTagValue(itemXml, 'title');
    const description = extractTagValue(itemXml, 'description');
    const contentEncoded = extractTagValue(itemXml, 'content:encoded');
    const link = extractTagValue(itemXml, 'link');
    const pubDate = extractTagValue(itemXml, 'pubDate');
    const thumbnail = extractImageFromItem(
      itemXml,
      `${contentEncoded} ${description}`
    );

    return {
      title,
      description,
      content: contentEncoded || description,
      link,
      pubDate,
      thumbnail,
    };
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/news/rss', async (_req, res) => {
    const errors: string[] = [];

    for (const feedUrl of RSS_FEED_SOURCES) {
      try {
        const response = await fetch(feedUrl, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (compatible; MarsadNewsBot/1.0)',
            Accept: 'application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8',
          },
          signal: AbortSignal.timeout(8000),
        });

        if (!response.ok) {
          errors.push(`${feedUrl} -> HTTP ${response.status}`);
          continue;
        }

        const xml = await response.text();
        const items = parseRssItems(xml).filter((item) => Boolean(item.title));

        if (items.length === 0) {
          errors.push(`${feedUrl} -> 0 items parsed`);
          continue;
        }

        res.json({
          status: 'ok',
          source: feedUrl,
          items,
        });
        return;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        errors.push(`${feedUrl} -> ${msg}`);
      }
    }

    res.status(502).json({
      status: 'error',
      error: `تعذر جلب الأخبار من مصادر RSS المتاحة: ${errors.join(' | ')}`,
    });
  });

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
          error: 'Both originalText and originalTitle are required non-empty strings.',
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

      const rawText = response.text?.trim() ?? '';
      if (!rawText) {
        res.status(502).json({ error: 'لم يتم استلام أي رد من نموذج Gemini.' });
        return;
      }

      const cleanedText = rawText
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();

      const jsonMatch = cleanedText.match(/\{[\s\S]*\}/);
      const jsonToParse = jsonMatch ? jsonMatch[0] : cleanedText;

      let parsed: {
        title_ar?: unknown;
        summary_ar?: unknown;
        content_ar?: unknown;
        category?: unknown;
        keywords?: unknown;
      };

      try {
        parsed = JSON.parse(jsonToParse) as typeof parsed;
      } catch (parseErr) {
        console.error('JSON parse failure from Gemini output:', rawText, parseErr);
        res.status(502).json({ error: 'فشل استخراج JSON صالح من رد الذكاء الاصطناعي.' });
        return;
      }

      const titleAr = typeof parsed.title_ar === 'string' ? parsed.title_ar.trim() : '';
      const summaryAr = typeof parsed.summary_ar === 'string' ? parsed.summary_ar.trim() : '';
      const contentAr = typeof parsed.content_ar === 'string' ? parsed.content_ar.trim() : '';
      const category =
        typeof parsed.category === 'string' && parsed.category.trim()
          ? parsed.category.trim()
          : 'الذكاء الاصطناعي';
      const keywords = Array.isArray(parsed.keywords)
        ? parsed.keywords.filter((k): k is string => typeof k === 'string' && Boolean(k.trim()))
        : [];

      if (!titleAr || !contentAr) {
        res.status(502).json({
          error: 'فشل الذكاء الاصطناعي في توليد بيانات صالحة (العنوان أو المحتوى فارغ).',
        });
        return;
      }

      res.json({
        title_ar: titleAr,
        summary_ar: summaryAr || contentAr.slice(0, 180),
        content_ar: contentAr,
        category,
        keywords,
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'فشلت معالجة الخبر عبر خدمة الذكاء الاصطناعي.';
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
