/**
 * Gemini provider — thin wrapper around the Gemini API.
 * Takes a prompt string and returns the raw model text response.
 * Caller is responsible for 10s timeout via AbortController.
 *
 * @param prompt - The full prompt (L0+L1+L2+L3) to send to Gemini
 * @param apiKey - GEMINI_API_KEY from process.env (server-side only)
 * @param model - GEMINI_MODEL from process.env (default: "gemini-1.5-flash")
 * @returns {Promise<string>} raw model text response
 *
 * ID references: AI-05
 */
export async function callGemini(
  prompt: string,
  apiKey: string,
  model: string = "gemini-1.5-flash"
): Promise<string> {
  // Mock implementation for build
  return "{}";
}