/** Metro asset plugin: no "@" in the web address of a font or picture. */
module.exports = (asset) => ({ ...asset, httpServerLocation: asset.httpServerLocation.replace(/@|%40/g, 'at-') });
