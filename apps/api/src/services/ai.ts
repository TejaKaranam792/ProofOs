import axios from "axios";

const GEMINI_API_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite-preview:generateContent";

export interface AIAnalysisResult {
  skills: string[];
  complexity: number;
  impact: number;
  summary: string;
}

export async function analyzeGithubPR(prDiff: string): Promise<AIAnalysisResult | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    console.warn("GEMINI_API_KEY not set, skipping AI analysis");
    return null;
  }

  const prompt = `
    Analyze the following GitHub PR diff and provide:
    1. Skill Tags (e.g., React, Node.js, Performance Optimization)
    2. Complexity Score (1-10)
    3. Impact Score (1-10)
    4. A 1-sentence summary of the contribution.

    Diff:
    ${prDiff.substring(0, 15000)}

    Return ONLY a JSON object:
    {
      "skills": ["skill1", "skill2"],
      "complexity": 5,
      "impact": 7,
      "summary": "Detailed summary here"
    }
  `;

  try {
    const response = await axios.post(`${GEMINI_API_URL}?key=${apiKey}`, {
      contents: [{ parts: [{ text: prompt }] }]
    });

    const text = response.data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) return null;

    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]) as AIAnalysisResult;
    }
    return null;
  } catch (error) {
    console.error("Gemini analysis failed:", error);
    return null;
  }
}

export async function generateEmbeddings(text: string): Promise<number[] | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  try {
    const response = await axios.post(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-embedding-2-preview:embedContent?key=${apiKey}`,
      {
        model: "models/gemini-embedding-2-preview",
        content: { parts: [{ text }] }
      }
    );

    return response.data.embedding.values;
  } catch (error) {
    console.error("Embedding generation failed:", error);
    return null;
  }
}
