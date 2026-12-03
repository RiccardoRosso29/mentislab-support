// Rigenera public/favicon.svg dal componente Mark: npx tsx scripts/favicon.tsx > public/favicon.svg
import { renderToStaticMarkup } from 'react-dom/server';
import { createElement } from 'react';
import { Mark } from '../src/brand/Logo';
let s = renderToStaticMarkup(createElement(Mark, { size: 64 }));
s = s.replace(/ width="64" height="64"/, '').replace(/ aria-hidden="true" class="mark"/, '').replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
process.stdout.write(s + '\n');
