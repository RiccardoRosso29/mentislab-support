import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseCsv } from '../scripts/lib/csv';
import { awinRowToProduct } from '../scripts/import-awin';
import { classify } from '../scripts/lib/normalize';

describe('importazione dai feed', () => {
  const rows = parseCsv(fs.readFileSync('data/fixtures/awin-sample.csv', 'utf8'));

  it('legge il CSV con virgolette e virgole decimali', () => {
    expect(rows).toHaveLength(4);
    expect(rows[0].search_price).toBe('191,00');
  });

  it('riga Awin → prodotto con categoria, misure, prezzo e link tracciato', () => {
    const p = awinRowToProduct(rows[0])!;
    expect(p.category).toBe('wardrobe');
    expect([p.w, p.d, p.h]).toEqual([100, 50, 200]);
    expect(p.price).toBe(191);
    expect(p.url).toBe('https://example.com/test-001');
    expect(p.affiliateUrl).toMatch(/awin1\.com/);
  });

  it('divano letto: misure dal campo dimensions e ingombro da aperto dalla descrizione', () => {
    const p = awinRowToProduct(rows[2])!;
    expect(p.category).toBe('sofa-bed');
    expect([p.w, p.d, p.h]).toEqual([190, 88, 87]);
  });

  it('scarta i prodotti che non sono mobili verificabili', () => {
    expect(awinRowToProduct(rows[3])).toBeNull();
  });

  it('classifica titoli italiani e spagnoli', () => {
    expect(classify('Mesita de noche estrecha')).toBe('nightstand');
    expect(classify('Scarpiera slim 3 ante')).toBe('shoe-cabinet');
    expect(classify('Silla de oficina ergonómica')).toBe('office-chair');
    expect(classify('Divano letto 3 posti')).toBe('sofa-bed');
  });

  it('riconosce l’arredo da giardino prima dei mobili di casa', () => {
    expect(classify('Tavolo da giardino allungabile in alluminio')).toBe('garden-table');
    expect(classify('Set salotto da giardino in rattan 4 posti')).toBe('garden-sofa');
    expect(classify('Sedia da esterno impilabile')).toBe('garden-chair');
    expect(classify('Mesa de jardín extensible')).toBe('garden-table');
    expect(classify('Ombrellone decentrato 3x3 m')).toBe('parasol');
    expect(classify('Lettino prendisole reclinabile')).toBe('sunbed');
    expect(classify('Barbecue a gas 3 fuochi')).toBe('bbq');
    expect(classify('Gazebo 3x3 pieghevole')).toBe('gazebo');
    expect(classify('Piscina fuori terra rettangolare')).toBe('pool');
    expect(classify('Tenda da sole a bracci estensibili')).toBe('awning');
    // un lettino per bambini resta un letto, non un prendisole
    expect(classify('Lettino per bambini con sponde')).not.toBe('sunbed');
  });
});

describe('foto dei prodotti dai feed', () => {
  it('Awin: prende principale, grande e alternative, solo https e senza doppioni', async () => {
    const { awinImages, awinRowToProduct } = await import('../scripts/import-awin');
    const row = {
      aw_deep_link: 'https://www.awin1.com/pclick.php?p=9',
      product_name: 'Armadio 2 ante bianco 80 x 50 x 180 cm',
      merchant_product_id: 'X1',
      merchant_deep_link: 'https://example.com/x1',
      merchant_image_url: 'https://img.example.com/a.jpg',
      large_image: 'https://img.example.com/a-big.jpg',
      alternate_image: 'https://img.example.com/b.jpg',
      alternate_image_two: 'http://img.example.com/insicura.jpg',
      aw_image_url: 'https://img.example.com/a.jpg',
      merchant_name: 'Negozio IT',
      search_price: '199,00',
    };
    expect(awinImages(row)).toEqual(['https://img.example.com/a-big.jpg', 'https://img.example.com/a.jpg', 'https://img.example.com/b.jpg']);
    const p = awinRowToProduct(row)!;
    expect(p.images?.length).toBe(3);
    expect(p.imageSource).toBe('feed');
  });
  it('photosOf: unisce image e images, scarta ciò che non è https', async () => {
    const { photosOf } = await import('../src/model/catalog');
    expect(photosOf({ image: 'https://x/1.jpg', images: ['https://x/0.jpg', 'https://x/1.jpg', 'data:image/png;base64,AA'] })).toEqual(['https://x/0.jpg', 'https://x/1.jpg']);
    expect(photosOf({})).toEqual([]);
  });
  it('modello generato dalle foto: «da verificare» finché non è approvato', async () => {
    const { modelTrust } = await import('../src/model3d/spec');
    const spec = { family: 'bookcase', mats: {} } as never;
    expect(modelTrust({ productId: 'a', spec })).toBe('fedele');
    expect(modelTrust({ productId: 'a', spec, pipeline: { from: 'foto' } })).toBe('da-verificare');
    expect(modelTrust({ productId: 'a', spec, pipeline: { from: 'foto' }, reviewed: { by: 'R', at: '2026-12-04' } })).toBe('fedele');
  });
});

describe('modelli 3D in serie', () => {
  it('modella solo prodotti con foto, misure affidabili e senza modello', async () => {
    const { candidates } = await import('../scripts/catalog-models');
    const base = { retailer: 'X', sku: '1', title: 't', color: '', category: 'desk', w: 120, d: 60, h: 75, price: 1, currency: 'EUR' as const, url: 'https://x', fetchedAt: '2026-12-01', dimsSource: 'feed' as const, dimsConfidence: 0.9 };
    const ps = [
      { ...base, id: 'con-foto', images: ['https://x/1.jpg'] },
      { ...base, id: 'senza-foto' },
      { ...base, id: 'misure-incerte', images: ['https://x/1.jpg'], dimsConfidence: 0.5 },
      { ...base, id: 'gia-fatto', images: ['https://x/1.jpg'] },
    ];
    expect(candidates(ps, new Set(['gia-fatto'])).map((p) => p.id)).toEqual(['con-foto']);
  });
});
