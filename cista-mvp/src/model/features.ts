/**
 * Prodotti reali dei negozi: per ora spenti. L'app usa solo mobili inventati, da configurare.
 * Tutto il codice resta e resta collaudato (i test lo accendono): per riaccenderlo si costruisce con
 * VITE_REAL_PRODUCTS=1. Da spento, catalogo e modelli dei prodotti non entrano nemmeno nei file del sito.
 */
declare const __REAL_PRODUCTS__: boolean;
export const REAL_PRODUCTS = typeof __REAL_PRODUCTS__ === 'undefined' ? true : __REAL_PRODUCTS__;
