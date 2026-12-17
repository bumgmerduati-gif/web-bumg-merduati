/**
 * Sanitasi HTML sebelum dirender dengan `dangerouslySetInnerHTML`.
 *
 * Konten berasal dari editor admin, hasil terjemahan mesin, dan GeoJSON upload.
 * Tanpa sanitasi, satu akun admin yang kompromi / input keliru dapat menyuntikkan
 * `<script>`, event handler, atau `javascript:` ke seluruh pengunjung.
 *
 * `isomorphic-dompurify` dipakai agar sanitasi berjalan di server (static
 * prerender) maupun browser dengan aturan yang sama.
 */
import DOMPurify from "isomorphic-dompurify";

const ALLOWED_TAGS = [
  "p", "br", "strong", "b", "em", "i", "u", "s", "del", "mark", "small",
  "ul", "ol", "li", "h1", "h2", "h3", "h4", "h5", "h6",
  "blockquote", "hr", "a", "img", "figure", "figcaption",
  "table", "thead", "tbody", "tfoot", "tr", "th", "td",
  "code", "pre", "span", "div", "sup", "sub",
];

const ALLOWED_ATTR = [
  "href", "title", "target", "rel", "src", "alt", "width", "height",
  "class", "colspan", "rowspan", "loading", "decoding",
];

let hookRegistered = false;

function ensureHook() {
  if (hookRegistered) return;
  hookRegistered = true;
  DOMPurify.addHook("afterSanitizeAttributes", (node) => {
    // Tautan baru tab harus aman dari tabnabbing.
    if (node.tagName === "A" && node.getAttribute("target") === "_blank") {
      node.setAttribute("rel", "noopener noreferrer");
    }
  });
}

export function sanitizeHtml(html: string | null | undefined): string {
  if (!html) return "";
  ensureHook();
  return DOMPurify.sanitize(String(html), {
    ALLOWED_TAGS,
    ALLOWED_ATTR,
    ALLOW_DATA_ATTR: false,
    ALLOW_ARIA_ATTR: false,
  });
}
