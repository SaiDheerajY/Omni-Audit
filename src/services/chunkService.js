function normalizeText(text) {
  return text.replace(/\s+/g, " ").trim();
}

function splitTextIntoChunks(text, options = {}) {
  const chunkSize = options.chunkSize || 4500;
  const overlap = options.overlap || 200;
  const normalizedText = normalizeText(text);
  const chunks = [];

  if (!normalizedText) {
    return chunks;
  }

  let start = 0;

  while (start < normalizedText.length) {
    const end = Math.min(start + chunkSize, normalizedText.length);
    const chunkText = normalizedText.slice(start, end).trim();

    if (chunkText) {
      chunks.push({
        index: chunks.length,
        text: chunkText,
      });
    }

    if (end === normalizedText.length) {
      break;
    }

    start = Math.max(end - overlap, start + 1);
  }

  return chunks;
}

module.exports = {
  splitTextIntoChunks,
};
