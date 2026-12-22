// ============================================================================
// SHARED HTML ESCAPING HELPER (BROWSER + SERVER SAFE)
// Prevents Stored/Reflected XSS in Leaflet popups, tooltips, and HTML exports
// ============================================================================

export function escapeHtml(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
