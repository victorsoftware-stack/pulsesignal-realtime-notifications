/**
 * Strips control characters and neutralizes raw HTML angle brackets
 * to prevent stored XSS when rendering notification titles, bodies, or variables.
 */
export function sanitizeText(input: string): string {
  return input
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .replace(/[<>]/g, (ch) => (ch === "<" ? "&lt;" : "&gt;"))
    .trim();
}

/**
 * Interpolates {{variable}} placeholders in a template string using
 * sanitized values from the provided variables map.
 */
export function renderTemplateString(
  template: string,
  variables: Record<string, string | number | boolean | undefined>
): string {
  return template.replace(/\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g, (_match, key) => {
    const val = variables[key];
    if (val === undefined || val === null) {
      return `{{${key}}}`;
    }
    return sanitizeText(String(val));
  });
}
