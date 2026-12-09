export interface ProcessedNewsResult {
  title_ar: string;
  summary_ar: string;
  content_ar: string;
  category: string;
  keywords: string[];
}

interface GeminiRestResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{
        text?: string;
      }>;
    };
  }>;
  error?: {
    code?: number;
    message?: string;
    status?: string;
  };
}

const GEMINI_MODELS = ['gemini-3.8-flash', 'gemini-2.5-flash-lite'] as const;

export async function processNewsWithAI(
  originalText: string,
  originalTitle: string
): Promise<ProcessedNewsResult> {
  if (!originalText.trim() || !originalTitle.trim()) {
    throw new Error('يرجى تزويد كل من العنوان الأصلي والنص الأصلي لإعادة الصياغة.');
  }

  const apiKey = import.meta.env.VITE_GEMINI_API_KEY?.trim() ?? '';
  if (!apiKey) {
    throw new Error(
      'مفتاح Gemini غير مضبوط. يرجى إضافة VITE_GEMINI_API_KEY في إعدادات البيئة.'
    );
  }

  const promptText = `أنت محرر صحفي محترف في منصة "مرصد الذكاء الإخباري".
أعد صياغة الخبر التالي بأسلوب صحفي عربي رصين ومهني وموضوعي، مع الحفاظ التام على دقة المعلومات والوقائع.

تعليمات صارمة للتنسيق:
- أرجع كائن JSON نقي 100% فقط بدون أي نص خارجي أو علامات Markdown مثل \`\`\`json أو \`\`\`.
- يجب أن تكون جميع الحقول ممتلئة وغير فارغة باللغة العربية.

العنوان الأصلي:
${originalTitle.trim()}

النص الأصلي:
${originalText.trim()}

أرجع كائن JSON نقي فقط بهذا الشكل:
{
  "title_ar": "عنوان صحفي عربي جذاب ودقيق ومختصر",
  "summary_ar": "ملخص تحريري مركز من جملتين إلى ثلاث جمل",
  "content_ar": "نص الخبر الكامل معاد صياغته بفقرات صحفية واضحة ومتماسكة",
  "category": "تصنيف الخبر مثل: الذكاء الاصطناعي أو التقنية أو الأعمال",
  "keywords": ["كلمة مفتاحية 1", "كلمة مفتاحية 2", "كلمة مفتاحية 3", "كلمة مفتاحية 4"]
}`;

  try {
    let data: GeminiRestResponse | null = null;
    let lastErrorMessage = 'تعذر الاتصال بخدمة Gemini API.';

    for (let i = 0; i < GEMINI_MODELS.length; i++) {
      const model = GEMINI_MODELS[i];
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [{ text: promptText }],
            },
          ],
        }),
      });

      const rawResponse = await response.text();
      let payload: GeminiRestResponse = {};
      try {
        payload = JSON.parse(rawResponse) as GeminiRestResponse;
      } catch {
        payload = { error: { message: rawResponse || `HTTP ${response.status}` } };
      }

      if (response.ok) {
        data = payload;
        break;
      }

      lastErrorMessage =
        payload.error?.message || `فشل طلب Gemini (رمز الحالة: ${response.status}).`;

      // Retry with fallback model if another model remains in GEMINI_MODELS
      if (i < GEMINI_MODELS.length - 1) {
        continue;
      }

      throw new Error(lastErrorMessage);
    }

    if (!data) {
      throw new Error(lastErrorMessage);
    }

    const responseText =
      data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? '';

    if (!responseText) {
      throw new Error('لم يتم استلام نص استجابة من نموذج Gemini.');
    }

    const cleanJson = responseText
      .replace(/```json/gi, '')
      .replace(/```/g, '')
      .trim();

    const jsonMatch = cleanJson.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error('لم يتم العثور على JSON في رد الذكاء الاصطناعي.');
    }

    const parsedData = JSON.parse(jsonMatch[0]) as Record<string, unknown>;

    const title_ar =
      typeof parsedData.title_ar === 'string'
        ? parsedData.title_ar.trim()
        : typeof parsedData.title === 'string'
          ? parsedData.title.trim()
          : '';

    const summary_ar =
      typeof parsedData.summary_ar === 'string'
        ? parsedData.summary_ar.trim()
        : typeof parsedData.summary === 'string'
          ? parsedData.summary.trim()
          : '';

    const content_ar =
      typeof parsedData.content_ar === 'string'
        ? parsedData.content_ar.trim()
        : typeof parsedData.content === 'string'
          ? parsedData.content.trim()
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
      throw new Error(
        'فشل الذكاء الاصطناعي في توليد بيانات صالحة (العنوان أو المحتوى فارغ).'
      );
    }

    return {
      title_ar,
      summary_ar: summary_ar || content_ar.slice(0, 180),
      content_ar,
      category,
      keywords,
    };
  } catch (error) {
    console.error('processNewsWithAI error:', error);
    if (error instanceof Error) {
      throw error;
    }
    throw new Error('فشل استخراج بيانات JSON صالحة من استجابة الذكاء الاصطناعي.');
  }
}
