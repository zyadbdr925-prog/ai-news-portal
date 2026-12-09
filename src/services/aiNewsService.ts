export interface ProcessedNewsResult {
  title_ar: string;
  summary_ar: string;
  content_ar: string;
  category: string;
  keywords: string[];
}

function cleanAndParseJsonResponse(rawBody: string): Record<string, unknown> {
  const cleaned = rawBody
    .replace(/```json/gi, '')
    .replace(/```/g, '')
    .trim();

  const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
  const candidate = jsonMatch ? jsonMatch[0] : cleaned;

  return JSON.parse(candidate) as Record<string, unknown>;
}

export async function processNewsWithAI(
  originalText: string,
  originalTitle: string
): Promise<ProcessedNewsResult> {
  if (!originalText.trim() || !originalTitle.trim()) {
    throw new Error('يرجى تزويد كل من العنوان الأصلي والنص الأصلي لإعادة الصياغة.');
  }

  try {
    const response = await fetch('/api/news/process', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        originalText: originalText.trim(),
        originalTitle: originalTitle.trim(),
      }),
    });

    const rawText = await response.text();
    let parsed: Record<string, unknown>;

    try {
      parsed = cleanAndParseJsonResponse(rawText);
    } catch (parseError) {
      console.error('Failed to parse AI service JSON response:', rawText, parseError);
      throw new Error('فشل استخراج بيانات JSON صالحة من استجابة الذكاء الاصطناعي.');
    }

    if (!response.ok) {
      const serverError =
        typeof parsed.error === 'string' && parsed.error.trim()
          ? parsed.error.trim()
          : 'تعذرت معالجة الخبر عبر خدمة الذكاء الاصطناعي.';
      throw new Error(serverError);
    }

    const title_ar =
      typeof parsed.title_ar === 'string'
        ? parsed.title_ar.trim()
        : typeof parsed.title === 'string'
          ? parsed.title.trim()
          : '';

    const summary_ar =
      typeof parsed.summary_ar === 'string'
        ? parsed.summary_ar.trim()
        : typeof parsed.summary === 'string'
          ? parsed.summary.trim()
          : '';

    const content_ar =
      typeof parsed.content_ar === 'string'
        ? parsed.content_ar.trim()
        : typeof parsed.content === 'string'
          ? parsed.content.trim()
          : '';

    const category =
      typeof parsed.category === 'string' && parsed.category.trim()
        ? parsed.category.trim()
        : 'الذكاء الاصطناعي';

    const keywords = Array.isArray(parsed.keywords)
      ? parsed.keywords.filter((k): k is string => typeof k === 'string' && Boolean(k.trim()))
      : [];

    if (!title_ar || !content_ar) {
      throw new Error('فشل الذكاء الاصطناعي في توليد بيانات صالحة (العنوان أو المحتوى فارغ).');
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
    throw new Error('حدث خطأ غير متوقع أثناء معالجة الخبر بالذكاء الاصطناعي.');
  }
}
