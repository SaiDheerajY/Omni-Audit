function normalizeEmbedding(values) {
  if (!Array.isArray(values) || values.length === 0) {
    throw new Error("Embedding must be a non-empty number array.");
  }

  return values.map((value) => Number(value));
}

function cosineSimilarity(leftEmbedding, rightEmbedding) {
  const left = normalizeEmbedding(leftEmbedding);
  const right = normalizeEmbedding(rightEmbedding);
  const length = Math.min(left.length, right.length);

  let dotProduct = 0;
  let leftMagnitude = 0;
  let rightMagnitude = 0;

  for (let index = 0; index < length; index += 1) {
    dotProduct += left[index] * right[index];
    leftMagnitude += left[index] * left[index];
    rightMagnitude += right[index] * right[index];
  }

  if (leftMagnitude === 0 || rightMagnitude === 0) {
    return 0;
  }

  return dotProduct / (Math.sqrt(leftMagnitude) * Math.sqrt(rightMagnitude));
}

module.exports = {
  cosineSimilarity,
  normalizeEmbedding,
};
