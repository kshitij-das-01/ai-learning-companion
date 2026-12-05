/**
 * OpenRouter provider — thin wrapper around the OpenRouter API.
 * Takes a prompt string and returns the raw model text response.
 * Caller is responsible for 10s timeout via AbortController.
 *
 * @param prompt - The full prompt (L0+L1+L2+L3) to send to OpenRouter
 * @param apiKey - OPENROUTER_API_KEY from process.env (server-side only)
 * @param model - OPENROUTER_MODEL from process.env (default: "openrouter/mistral")
 * @returns {Promise<string>} raw model text response
 *
 * ID references: AI-06
 */
export async function callOpenRouter(
  prompt: string,
  apiKey: string,
  model: string = "openrouter/mistral"
): Promise<string> {
  // Mock implementation for build
  return "{}";
}