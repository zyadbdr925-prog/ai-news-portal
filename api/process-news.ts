export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { originalText, originalTitle } = req.body;
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    return res.status(500).json({ error: 'GEMINI_API_KEY is not set in Vercel environment' });
  }

  const prompt = `
    أنت رئيس تحرير صحفي عربي محترف. 
    العنوان: ${originalTitle}
    النص: ${originalText}
    المطلوب: أعد الصياغة وأرجع النتيجة بصيغة JSON فقط:
    {
      "title_ar": "العنوان",
      "summary_ar": "الملخص",
      "content_ar": "المحتوى",
      "keywords": ["ك1", "ك2", "ك3"],
      "reading_time": 3
    }
  `;

  try {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: "application/json" }
      })
    });

    const data = await response.json();
    if (!response.ok) throw new Error(JSON.stringify(data));
    
    const text = data.candidates[0].content.parts[0].text;
    const cleanJson = text.replace(/```json/g, '').replace(/```/g, '').trim();
    
    return res.status(200).json(JSON.parse(cleanJson));
  } catch (error: any) {
    return res.status(500).json({ error: error.message });
  }
}
