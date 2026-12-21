import { useMemo } from 'react';
import { demoProject } from '../data/demo-project';
import { DEMOS } from '../data/demos';
import { evaluateFit } from '../model/compat';
import { productById } from '../model/catalog';
import { ProductCard } from '../editor/ProductPanel';
import { REAL_PRODUCTS } from '../model/features';
import { getMarket } from '../model/market';
import heroImg from '../assets/hero.jpg';

/** pagina iniziale: un esempio vero (lo stendino della demo) calcolato al momento */
export default function Home() {
  const example = useMemo(() => {
    if (!REAL_PRODUCTS) return [];
    const p = demoProject();
    const slot = p.items.find((i) => i.type === 'drying-rack')!;
    // un esempio per mercato: gli stessi stendini sui negozi italiani o spagnoli
    const ids = getMarket() === 'es' ? ['az-gimi-modular3', 'lm-leifheit-420', 'lm-torre-70'] : ['az-it-b008ow48bi', 'lm-it-89892905', 'ikea-it-80512153'];
    return ids
      .map((id) => productById(id)!)
      .filter(Boolean)
      .map((prod) => ({ prod, fit: evaluateFit(p, slot, prod) }));
  }, []);
  return (
    <div className="page-in">
      <section className="hero">
        <div className="hero-txt">
          <h1>Mobili che ci stanno. Al centimetro.</h1>
          <p className="lead">
            Disegni la casa con le misure vere e la arredi in 3D con mobili da configurare: forma, vani, materiali e colori. Se uno non ci sta, te lo diciamo prima di metterlo.
          </p>
          <div className="cta">
            <a className="btn primary" href="#demo" data-testid="cta-demo">
              Prova la demo arredata
            </a>
            <a className="btn" href="#editor">
              Disegna la tua casa
            </a>
          </div>
          <p className="note">Gratis, senza registrazione. Il progetto resta nel tuo browser.</p>
        </div>
        <a className="hero-shot" href="#demo" aria-label="Apri la demo arredata">
          <img src={heroImg} width={1400} height={1005} alt="Un trilocale in 3D visto dall’alto, con divano, tavolo, letto e armadi" />
        </a>
      </section>
      <section aria-label="Case di esempio" style={{ display: 'grid', gap: 14 }}>
        <h2>Case di esempio da aprire e modificare</h2>
        <div className="steps demos">
          {DEMOS.map((d) => (
            <a key={d.id} className="step demo-card" href={`#${d.route}`} data-testid={`cta-${d.route}`}>
              <img className="demo-img" src={d.img} alt={`${d.title}: immagine 3D dall’alto`} loading="lazy" width={1600} height={900} />
              <h3>{d.title}</h3>
              <p className="note">{d.hint}</p>
            </a>
          ))}
        </div>
      </section>
      {example.length > 0 && <section className="home-ex" aria-label="Esempio reale">
        <div className="home-head">
          <h2>Lo stesso spazio, tre risposte diverse</h2>
          <p className="note">Dalla demo: uno stendino in lavanderia, con 99 × 80 cm a terra e un motore del condizionatore a 144 cm.</p>
        </div>
        <div className="home-ex-row">
          {example.map(({ prod, fit }) => (
            <ProductCard key={prod.id} p={prod} fit={fit} />
          ))}
        </div>
      </section>}
      <section className="steps" aria-label="Come funziona">
        <div className="step">
          <span className="n">1</span>
          <h3>Disegna con le misure vere</h3>
          <p className="note">Muri con lo spessore, porte, finestre, pilastri, termosifoni, prese, armadi a muro con gli interni. Oppure ricalca la planimetria dell’annuncio.</p>
        </div>
        <div className="step">
          <span className="n">2</span>
          <h3>Configura i mobili</h3>
          <p className="note">Un divano con o senza chaise, un mobile con ante, cassetti e vani a giorno dove vuoi tu. Misure, materiali e colori si cambiano in 3D.</p>
        </div>
        <div className="step">
          <span className="n">3</span>
          <h3>Guarda se ci sta</h3>
          <p className="note">Ogni mobile entra nella stanza al posto giusto, con passaggi e aperture controllati. Poi cammini dentro casa o fai un render.</p>
        </div>
      </section>
      <section style={{ display: 'grid', gap: 10 }}>
        <h2>Cosa controlla, oltre all’ingombro a terra</h2>
        <div className="cards">
          {[
            ['Fine della parete', 'Un divano non può andare oltre la parete che ha dietro, verso una porta o un passaggio.'],
            ['Passaggi', 'Minimo e comodo davanti a letti, comò, armadi e scarpiere: sotto i 40 cm non si passa.'],
            ['Aperture', 'Porte che si aprono, ante degli armadi, cassetti, divani letto aperti, sportello del frigo.'],
            ['Ostacoli in alto', 'Motore del condizionatore, pensili e mensole decidono l’altezza massima dei mobili sotto.'],
            ['Mobili spostabili', 'Se basta spostare un comodino o una sedia, te lo dice invece di scartare il mobile.'],
            ['Mentre configuri', 'Allarghi un mobile e vedi subito se in quella stanza c’è ancora posto.'],
          ].map(([t, d]) => (
            <div key={t} className="step">
              <h3>{t}</h3>
              <p className="note">{d}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
