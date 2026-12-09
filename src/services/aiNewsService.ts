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

const GEMINI_MODELS = ['gemini-2.5-flash', 'gemini-4-hydrogen'] as const;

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

  const systemInstructionText =
    'أنت محرر صحفي محترف في منصة "مرصد الذكاء الإخباري". أعد صياغة الأخبار بأسلوب صحفي عربي رصين ومهني وموضوعي مع الالتزام التام بإرجاع كائن JSON نقي 100% بدون أي نصوص إضافية أو علامات Markdown.';

  const promptText = `أعد صياغة الخبر التالي بأسلوب صحفي عربي رصين وموضوعي، مع الحفاظ التام على دقة المعلومات والوقائع.

العنوان الأصلي:
${originalTitle.trim()}

النص الأصلي:
${originalText.trim()}

أرجع كائن JSON نقي فقط يحتوي على المفاتيح التالية باللغة العربية:
{
  "title_ar": "عنوان صحفي عربي جذاب ودقيق ومختصر",
  "summary_ar": "ملخص تحريري مركز من جملتين إلى ثلاث جمل",
  "content_ar": "نص الخبر الكامل معاد صياغته بفقرات صحفية واضحة ومتماسكة",
  "category": "تصنيف الخبر مثل: الذكاء الاصطناعي أو التقنية أو الأعمال",
  "keywords": ["كلمة مفتاحية 1", "كلمة مفتاحية 2", "كلمة مفتاحية 3", "كلمة مفتاحية 4"]
}`;

  const requestBody = {
    systemInstruction: {
      parts: [{ text: systemInstructionText }],
    },
    contents: [
      {
        parts: [{ text: promptText }],
      },
    ],
    generationConfig: {
      responseMimeType: 'application/json',
    },
  };

  try {
    let data: GeminiRestResponse | null = null;
    let lastErrorMessage = 'تعذر الاتصال بخدمة Gemini API.';

    for (const model of GEMINI_MODELS) {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;

      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestBody),
      });

      const payload = (await response.json()) as GeminiRestResponse;

      if (response.ok) {
        data = payload;
        break;
      }

      lastErrorMessage =
        payload.error?.message || `فشل طلب Gemini (رمز الحالة: ${response.status}).`;

      if (response.status === 404) {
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
