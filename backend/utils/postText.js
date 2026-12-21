function clean(value) {
  return String(value || "").trim();
}

function normalizeHashtags(value) {
  if (!Array.isArray(value)) return "";
  return value
    .map((hashtag) => clean(hashtag))
    .filter(Boolean)
    .map((hashtag) => (hashtag.startsWith("#") ? hashtag : `#${hashtag}`))
    .join(" ");
}

export function buildPostText({ text, caption, hashtags, callToAction, content } = {}) {
  const explicitText = clean(text);
  if (explicitText) return explicitText;

  const source = content || {};
  return [
    clean(caption || source.caption),
    normalizeHashtags(hashtags || source.hashtags),
    clean(callToAction || source.callToAction),
  ].filter(Boolean).join("\n\n").trim();
}
