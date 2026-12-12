/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { coordsFromMapsLink, googleMapsUrl, isMapsLink } from '../mapsLink';

test('accepts Google Maps links only', () => {
  assert.equal(isMapsLink('https://maps.app.goo.gl/AbC123xyz'), true);
  assert.equal(isMapsLink('https://www.google.com/maps/place/Gaviotta/@33.89,35.50,17z'), true);
  assert.equal(isMapsLink('https://maps.google.com/?q=33.89,35.50'), true);
  assert.equal(isMapsLink('http://maps.app.goo.gl/AbC'), false);
  assert.equal(isMapsLink('https://evil.com/maps.app.goo.gl'), false);
  assert.equal(isMapsLink('https://www.google.com.evil.com/maps'), false);
});

test('reads the spot from full links, not from short ones', () => {
  assert.deepEqual(coordsFromMapsLink('https://www.google.com/maps/place/X/@33.8938,35.5018,17z'), { latitude: 33.8938, longitude: 35.5018 });
  assert.deepEqual(coordsFromMapsLink('https://www.google.com/maps/place/X/@33.1,35.1,17z/data=!3d33.8938!4d35.5018'), { latitude: 33.8938, longitude: 35.5018 });
  assert.deepEqual(coordsFromMapsLink('https://maps.google.com/?q=34.25,35.66'), { latitude: 34.25, longitude: 35.66 });
  assert.equal(coordsFromMapsLink('https://maps.app.goo.gl/AbC123xyz'), null);
  assert.equal(coordsFromMapsLink('https://www.google.com/maps/@48.85,2.35,12z'), null);
});

test('Open in Google Maps prefers the link, then the pin, then the address', () => {
  assert.equal(googleMapsUrl({ name: 'S', mapsUrl: 'https://maps.app.goo.gl/x' }), 'https://maps.app.goo.gl/x');
  assert.match(googleMapsUrl({ name: 'S', pinSet: true, coords: { latitude: 33.9, longitude: 35.5 } }), /query=33\.9,35\.5$/);
  assert.match(googleMapsUrl({ name: 'S', address: 'Hamra', coords: { latitude: 33.9, longitude: 35.5 } }), /query=S%2C%20Hamra%2C%20Lebanon$/);
});
