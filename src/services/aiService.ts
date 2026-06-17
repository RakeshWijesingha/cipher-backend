import { GoogleGenAI } from "@google/genai";

let ai: GoogleGenAI | null = null;

const getAIClient = (): GoogleGenAI | null => {
  if (ai) return ai;
  // Prevent system GOOGLE_API_KEY from overriding GEMINI_API_KEY
  delete process.env.GOOGLE_API_KEY;
  const apiKey = process.env.GEMINI_API_KEY || '';
  if (apiKey) {
    ai = new GoogleGenAI({ apiKey });
    return ai;
  }
  return null;
};

const analyzeSafetyLocally = (text: string): { label: 'Safe' | 'Suspicious' | 'Spam', reason: string } => {
  const lowerText = text.toLowerCase();
  
  // High confidence spam/scam signals (Spam)
  if (
    (lowerText.includes('win') && lowerText.includes('free') && lowerText.includes('iphone')) ||
    lowerText.includes('free bitcoin') ||
    lowerText.includes('claim your free') ||
    lowerText.includes('fake-scam-link.com') ||
    lowerText.includes('scam.com') ||
    (lowerText.includes('giveaway') && lowerText.includes('click')) ||
    (lowerText.includes('earn') && lowerText.includes('money') && lowerText.includes('easy'))
  ) {
    return { label: 'Spam', reason: 'Spam/Scam pattern detected locally' };
  }

  // Suspicious signals (Suspicious)
  if (
    lowerText.includes('http://') || 
    lowerText.includes('https://') || 
    lowerText.includes('click here') || 
    lowerText.includes('transfer money') || 
    lowerText.includes('urgent') ||
    lowerText.includes('password') ||
    lowerText.includes('private key') ||
    lowerText.includes('seed phrase')
  ) {
    return { label: 'Suspicious', reason: 'Suspicious keyword or URL detected' };
  }

  return { label: 'Safe', reason: 'Local check: Safe' };
};

export const analyzeMessageSafety = async (text: string): Promise<{ label: 'Safe' | 'Suspicious' | 'Spam', reason: string }> => {
  const client = getAIClient();
  if (!client) {
    console.warn("No Gemini API Key. Using local safety scanner.");
    return analyzeSafetyLocally(text);
  }

  try {
    const response = await client.models.generateContent({
      model: 'gemini-2.0-flash',
      contents: `You are a chat message safety analyzer. Analyze this message for spam, scam, phishing, or malicious intent.
      Message: "${text}"
      
      Respond ONLY with a valid JSON object (no markdown, no code fences):
      {"label": "Safe" or "Suspicious" or "Spam", "reason": "short explanation max 10 words"}`,
    });

    if (response.text) {
      let cleaned = response.text.trim();
      if (cleaned.startsWith('```')) {
        cleaned = cleaned.replace(/```json?\n?/g, '').replace(/```/g, '').trim();
      }
      const result = JSON.parse(cleaned);
      if (['Safe', 'Suspicious', 'Spam'].includes(result.label)) {
        return result;
      }
    }
    return analyzeSafetyLocally(text);

  } catch (error) {
    console.error("Gemini analysis failed, falling back to local safety scanner:", error);
    return analyzeSafetyLocally(text);
  }
};
