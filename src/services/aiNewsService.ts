export interface ProcessedNewsResult {
  title_ar: string;
  summary_ar: string;
  content_ar: string;
  category: string;
  keywords: string[];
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

    const responseText = await response.text();
    const cleanedText = responseText
      .replace(/```json/gi, '')
      .replace(/```/g, '')
      .trim();

    const jsonMatch = cleanedText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      throw new Error('لم يتم العثور على JSON في رد الذكاء الاصطناعي');
    }

    const parsedData = JSON.parse(jsonMatch[0]) as Record<string, unknown>;

    if (!response.ok) {
      const serverError =
        typeof parsedData.error === 'string' && parsedData.error.trim()
          ? parsedData.error.trim()
          : 'تعذرت معالجة الخبر عبر خدمة الذكاء الاصطناعي.';
      throw new Error(serverError);
    }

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
