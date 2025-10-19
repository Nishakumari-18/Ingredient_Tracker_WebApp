const {TextServiceClient} = require('google-genai');
import dotenv from 'dotenv';
dotenv.config();

const client = new TextServiceClient({ apiKey: process.env.GEMINI_API_KEY });

export async function callGemini(ingredientsText) {
  if (!ingredientsText) {
    return { verdict: 'Unknown', explanation: 'No ingredients found.' };
  }

  const prompt = `
You are a helpful nutrition analyst. Given this ingredients list, answer in JSON:
1) verdict: one of "Good", "Moderate", "Poor"
2) explanation: 2-3 sentence reasoning focusing on health impacts
3) flags: list of ingredients of concern (sugar, trans fat, artificial sweeteners, high sodium, certain preservatives), if any.

Ingredients:
${ingredientsText}

Return ONLY valid JSON.
`;

  const resp = await client.generate({
    model: 'gemini-large', 
    prompt
  });
  const text = resp.outputText || resp[0]?.text || '';
  try {
    const parsed = JSON.parse(text);
    return {
      verdict: parsed.verdict,
      explanation: parsed.explanation,
      flags: parsed.flags || []
    };
  } catch (e) {
    return { verdict: 'Unknown', explanation: text };
  }
}
