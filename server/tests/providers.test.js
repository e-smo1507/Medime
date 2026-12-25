import test from 'node:test';
import assert from 'node:assert/strict';
import { getNearbyCare, haversineKm, buildSearchLinks } from '../src/services/providers/nearby.js';

const realFetch = global.fetch;

test('haversineKm returns a sensible distance', () => {
  const km = haversineKm(28.6139, 77.209, 28.6328, 77.2197);
  assert.ok(km > 2 && km < 3, `expected about 2.3 km, got ${km}`);
});

test('buildSearchLinks includes a specialist search when asked', () => {
  const links = buildSearchLinks(28.6, 77.2, 'Cardiologist');
  assert.ok(links.some((link) => link.label === 'Cardiologist near me'));
  assert.ok(links.every((link) => link.url.startsWith('https://www.google.com/maps/search/')));
});

test('getNearbyCare normalizes Overpass results and sorts by distance', async () => {
  global.fetch = async () => ({
    ok: true,
    status: 200,
    async json() {
      return {
        elements: [
          {
            type: 'node',
            id: 2,
            lat: 28.64,
            lon: 77.22,
            tags: { amenity: 'pharmacy', name: 'Far Pharmacy', 'addr:street': 'Main Road', phone: '+91 11111 22222', opening_hours: 'Mo-Sa 09:00-21:00' },
          },
          {
            type: 'way',
            id: 1,
            center: { lat: 28.615, lon: 77.21 },
            tags: { amenity: 'hospital', name: 'Near Hospital', 'addr:full': '1 Ring Road, Delhi' },
          },
        ],
      };
    },
  });

  try {
    const data = await getNearbyCare({ lat: 28.6139, lng: 77.209, radius: 5000, type: 'all' });
    assert.equal(data.source, 'openstreetmap');
    assert.equal(data.places.length, 2);
    assert.equal(data.places[0].name, 'Near Hospital');
    assert.equal(data.places[0].kind, 'hospital');
    assert.equal(data.places[0].kindLabel, 'Hospital');
    assert.ok(data.places[0].distanceKm < data.places[1].distanceKm);
    assert.equal(data.places[1].kind, 'pharmacy');
    assert.match(data.places[1].phone, /11111/);
    assert.ok(data.searchLinks.length >= 2);
  } finally {
    global.fetch = realFetch;
  }
});

test('getNearbyCare falls back to Google Maps links when live search fails', async () => {
  global.fetch = async () => {
    throw new Error('network down');
  };
  try {
    const data = await getNearbyCare({ lat: 28.6139, lng: 77.209, radius: 5000, type: 'hospital' });
    assert.equal(data.source, 'links');
    assert.equal(data.places.length, 0);
    assert.match(data.notice, /unavailable/i);
    assert.ok(data.searchLinks.some((link) => link.label === 'Hospitals near me'));
  } finally {
    global.fetch = realFetch;
  }
});

test('getNearbyCare rejects invalid coordinates', async () => {
  await assert.rejects(() => getNearbyCare({ lat: 200, lng: 77 }), /Latitude/);
  await assert.rejects(() => getNearbyCare({ lat: 28, lng: 'abc' }), /Longitude/);
});
