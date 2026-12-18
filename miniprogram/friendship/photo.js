// Wikimedia's supported 500px thumbnails: keep unrelated sources untouched.
function cardPhoto(source) {
  if (typeof source !== 'string') return source;
  const thumbnail = source.match(/^https:\/\/thumb\.wikimedia\.org\/wikipedia\/commons\/thumb\/(.+)\/\d+px-([^/?]+)(?:\?.*)?$/);
  if (thumbnail) return 'https://thumb.wikimedia.org/wikipedia/commons/thumb/'+thumbnail[1]+'/500px-'+thumbnail[2];
  const original = source.match(/^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/([a-f0-9]\/[^/]+\/([^/?]+\.(?:jpe?g|png)))(?:\?.*)?$/i);
  if (original) return 'https://thumb.wikimedia.org/wikipedia/commons/thumb/'+original[1]+'/500px-'+original[2];
  return source;
}
module.exports = { cardPhoto };
