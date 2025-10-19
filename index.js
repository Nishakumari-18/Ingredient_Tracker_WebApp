require('dotenv').config();
const cors = require('cors');
const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { GoogleGenAI } = require('@google/genai');
const { InferenceClient } = require('@huggingface/inference');
const app = express();
const PORT = process.env.PORT || 8080;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const HF_TOKEN = process.env.HF_TOKEN; 

app.use(cors());

const upload = multer({ dest: 'uploads/' });

const ai = new GoogleGenAI({ apiKey: GEMINI_API_KEY });
const hfClient = new InferenceClient(HF_TOKEN); 

async function analyzeImage(imagePath) {
  try {
    // Example Hugging Face multimodal inference
    const chatCompletion = await hfClient.chatCompletion({
      provider: "together",
      model: "meta-llama/Meta-Llama-3-8B-Instruct",
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: "Describe this image in one sentence." },
            {
              type: "image_url",
              image_url: { url: `file://${imagePath}` },
            },
          ],
        },
      ],
    });

    console.log("HF Image Analysis:", chatCompletion.choices[0].message);

    // --- Gemini pipeline (OCR + health analysis) ---
    const { data: { text } } = await Tesseract.recognize(imagePath, 'eng');
    console.log('Extracted Text:', text);

    const prompt1 = `
      Extract all possible ingredient details from the following text:
      ----------------
      ${text}
      ----------------
      Provide the ingredient list in a structured format.
    `;

    const response1 = await ai.models.generateContent({
      model: 'gemini-2.0-flash-001',
      contents: prompt1,
    });

    const ingredientDetails = response1.text;
    console.log('Ingredient Details:', ingredientDetails);

    const prompt2 = `
      Based on the following ingredient list:
      ----------------
      ${ingredientDetails}
      ----------------
      1. Identify harmful ingredients (if any) that may negatively impact health.  
      2. Provide a health rating for this product on a scale of 1–10 (1 = very harmful, 10 = very healthy).  
      3. Give a short explanation for your rating.  
    `;

    const response2 = await ai.models.generateContent({
      model: 'gemini-2.0-flash-001',
      contents: prompt2,
    });

    const healthAnalysis = response2.text;
    console.log('Health Analysis:', healthAnalysis);

    return {
      hfImageDescription: chatCompletion.choices[0].message,
      extractedText: text,
      ingredients: ingredientDetails,
      analysis: healthAnalysis,
    };
  } catch (error) {
    console.error('Error during analysis:', error.message);
    throw error;
  }
}

app.post('/analyze', upload.single('image'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No image uploaded' });
    }

    const imagePath = path.resolve(req.file.path);

    const result = await analyzeImage(imagePath);

    fs.unlinkSync(imagePath);

    res.json(result);
  } catch (error) {
     return res.status(500).json("Some Error Occured!!")
  }
});

app.listen(PORT, () => {
  console.log(`✅ Server running on http://localhost:${PORT}`);
});
