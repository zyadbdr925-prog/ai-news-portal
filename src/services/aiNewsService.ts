import { supabase } from './supabaseClient';

export interface AIProcessedNews {
  title_ar: string;
  summary_ar: string;
  content_ar: string;
  keywords: string[];
  reading_time: number;
}

export const processNewsWithAI = async (originalText: string, originalTitle: string): Promise<AIProcessedNews> => {
  // استخدام المتغير البيئي
  const apiKey = import.meta.env.VITE_GEMINI_API_KEY;
  if (!apiKey) throw new Error("مفتاح Gemini API غير موجود في إعدادات البيئة.");

  // استخدام الاتصال المباشر عبر fetch وتجاوز أي مكتبات Google
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`;

  const prompt = `
    أنت رئيس تحرير صحفي عربي محترف. 
    لدي خبر بالنص التالي:
    العنوان: ${originalTitle}
    النص: ${originalText}

    المطلوب:
    1. أعد صياغة العنوان ليكون جذاباً واحترافياً باللغة العربية.
    2. اكتب ملخصاً إخبارياً (Lead) في فقرة واحدة قوية.
    3. أعد صياغة الخبر بالكامل في 3-4 فقرات بأسلوب صحفي عربي رصين.
    4. استخرج 5 كلمات مفتاحية.
    5. احسب وقت القراءة التقريبي بالدقائق.

    أرجع النتيجة بصيغة JSON فقط بدون أي نصوص إضافية، بهذا الشكل:
    {
      "title_ar": "العنوان الجديد",
      "summary_ar": "الملخص",
      "content_ar": "النص الكامل",
      "keywords": ["كلمة1", "كلمة2", "كلمة3", "كلمة4", "كلمة5"],
      "reading_time": 3
    }
  `;

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        contents: [{
          parts: [{ text: prompt }]
        }],
        generationConfig: {
          responseMimeType: "application/json" // إجبار Gemini على إرجاع JSON
        }
      })
    });

    if (!response.ok) {
      const errorData = await response.text();
      throw new Error(`Gemini API Error: ${response.status} - ${errorData}`);
    }

    const data = await response.json();
    const responseText = data.candidates[0].content.parts[0].text;

    // تنظيف النص من أي علامات إضافية
    const jsonString = responseText.replace(/```json/g, '').replace(/```/g, '').trim();
    return JSON.parse(jsonString) as AIProcessedNews;

  } catch (error) {
    console.error("خطأ في معالجة الذكاء الاصطناعي:", error);
    throw error;
  }
};
