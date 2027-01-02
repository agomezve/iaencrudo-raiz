// Ruta: scripts/informes.mjs
// Informes mensuales de iaencrudo.es con datos oficiales ya recogidos por las webs del proyecto:
//   /informes/                                 índice
//   /informes/gasolina-noviembre-2026          medias diarias del Ministerio (RepostaBarato, datos/historico.csv)
//   /informes/luz-noviembre-2026               PVPC por meses de REE (AhorroLuz, src/data/luz-mensual.json)
//   /informes/participacion-29n-provincias     escrutinio provisional de Interior (Elecciones al Día)
// Son informes cerrados de un mes: se generan una vez, a mano, con los repositorios hermanos en el Escritorio:
//   node scripts/informes.mjs
// Después: node scripts/paginas.mjs (sitemap) y node scripts/seo-check.mjs.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { execSync } from 'node:child_process';
import { pagina, faqHtml, faqLd, esc } from './comun.mjs';

// SALIDA (opcional): carpeta donde escribir, para probar sin tocar los informes publicados.
const RAIZ = process.env.SALIDA ? new URL(`file://${process.env.SALIDA.replace(/\/?$/, '/')}`) : new URL('..', import.meta.url);
// Informes cerrados: ya publicados, no se rehacen (los datos de origen pueden cambiar después). Para rehacer uno, bórralo de aquí.
const CERRADOS = {
  'informes/gasolina-noviembre-2026.html': 'La gasolina 95 bajó 23,2 céntimos (de 1,724 € a 1,492 €) y el diésel 17,3. Provincias más baratas y más caras.',
  'informes/luz-noviembre-2026.html': 'PVPC medio de 0,2682 €/kWh con impuestos, un 56 % más que hace un año. Horas y días más baratos.',
  'informes/participacion-29n-provincias.html': 'Participación del 79,52 %, 9,1 puntos más que la noche de 2023. Ranking de las 52 provincias.',
};
const escribir = (archivo, html) => {
  if (CERRADOS[archivo] && !process.env.SALIDA) return;
  const url = new URL(archivo, RAIZ);
  mkdirSync(new URL('.', url), { recursive: true });
  writeFileSync(url, html);
};
const H = homedir();
const REPOSTA = process.env.REPOSTA ?? `${H}/Desktop/repostabarato`;
const AHORRO = process.env.AHORRO ?? `${H}/Desktop/webs/ahorro-web`;
const ELECCIONES = process.env.ELECCIONES ?? `${H}/Desktop/webs/elecciones-web`;
const VACACIONABLE = process.env.VACACIONABLE ?? `${H}/Desktop/webs/puentes-web`;
const VIVIENDA = process.env.VIVIENDA ?? `${H}/Desktop/webs/vivienda-web`;
const FINANZAS = process.env.FINANZAS ?? `${H}/Desktop/webs/finanzas-web`;
// El histórico se lee de origin/main de RepostaBarato (el workflow diario lo actualiza allí, no en la copia local).
const HISTORICO = process.env.HISTORICO;
const leerHistorico = () => HISTORICO ? readFileSync(HISTORICO, 'utf8')
  : execSync('git fetch -q origin && git show origin/main:datos/historico.csv', { cwd: REPOSTA, encoding: 'utf8', maxBuffer: 1 << 26 });

const PUBLICADO = '1 de diciembre de 2026';
const nf = (n, d = 1) => n.toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d });
const eur = (n, d = 3) => `${nf(n, d)} €`;
const cent = (n) => nf(Math.abs(n) * 100, 1);
const fechaLarga = (iso) => new Date(`${iso}T12:00:00`).toLocaleDateString('es-ES', { day: 'numeric', month: 'long' });
const ext = (url, texto) => `<a href="${url}" rel="noopener">${texto}</a>`;
const tabla = (cab, filas) => `<div class="tabla"><table><thead><tr>${cab.map((c) => `<th>${c}</th>`).join('')}</tr></thead><tbody>${filas.map((f) => `<tr>${f.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
const articulo = (titulo, url, descripcion, fecha) => ({
  '@type': 'Article', headline: titulo, description: descripcion, datePublished: fecha, dateModified: fecha, inLanguage: 'es',
  url, author: { '@type': 'Person', name: 'Aarón Gómez Vera', url: 'https://iaencrudo.es/sobre-mi' }, publisher: { '@id': 'https://iaencrudo.es/#organizacion' },
});

const INFORMES = [];

// ---------------------------------------------------------------- 1. Gasolina y diésel
{
  const { PROVINCIAS, slug } = await import(`${REPOSTA}/src/data/lugares.mjs`);
  const nombreProv = Object.fromEntries(PROVINCIAS.map((p) => [slug(p.nombre), p.nombre]));
  const filas = leerHistorico().trim().split('\n').slice(1).map((l) => {
    const [fecha, tipo, s, g95, gsa] = l.split(',');
    return { fecha, tipo, slug: s, g95: Number(g95), gsa: Number(gsa) };
  });
  const nov = filas.filter((f) => f.fecha.startsWith('2026-11'));
  const dias = [...new Set(nov.map((f) => f.fecha))].sort();
  const primero = dias[0];
  const ultimo = dias.at(-1);
  const oct = filas.filter((f) => f.fecha.startsWith('2026-10'));
  const media = (arr, k) => arr.reduce((a, f) => a + f[k], 0) / arr.length;
  const es = (arr) => arr.filter((f) => f.tipo === 'es');
  const esNov = es(nov);
  const ini = esNov.find((f) => f.fecha === primero);
  const fin = esNov.find((f) => f.fecha === ultimo);
  const medNov95 = media(esNov, 'g95');
  const medNovGsa = media(esNov, 'gsa');
  const medOct95 = media(es(oct), 'g95');
  const medOctGsa = media(es(oct), 'gsa');
  // Mayor bajada en un día (gasolina 95, España)
  let maxBajada = { dif: 0 };
  for (let i = 1; i < esNov.length; i++) {
    const d = esNov[i].g95 - esNov[i - 1].g95;
    if (d < maxBajada.dif) maxBajada = { dif: d, fecha: esNov[i].fecha };
  }
  let diasBaja = 0;
  for (let i = 1; i < esNov.length; i++) if (esNov[i].g95 < esNov[i - 1].g95) diasBaja++;
  const serieEs = es(filas);
  const desde = serieEs[0].fecha;
  const minimoSerie = serieEs.every((f) => f.g95 >= fin.g95);
  const provs = [...new Set(nov.filter((f) => f.tipo === 'provincia').map((f) => f.slug))].map((s) => {
    const p = nov.filter((f) => f.tipo === 'provincia' && f.slug === s);
    const a = p.find((f) => f.fecha === primero);
    const b = p.find((f) => f.fecha === ultimo);
    return { slug: s, nombre: nombreProv[s] ?? s, m95: media(p, 'g95'), mGsa: media(p, 'gsa'), b95: b.g95, bGsa: b.gsa, d95: b.g95 - a.g95, dGsa: b.gsa - a.gsa };
  });
  const por = (k, asc = true) => [...provs].sort((x, y) => (asc ? x[k] - y[k] : y[k] - x[k]));
  const baratas95 = por('m95');
  const baratasGsa = por('mGsa');
  const masBaja = por('d95');
  const deposito = 50;
  const ahorroDeposito = (fin.g95 - ini.g95) * -deposito;
  const difProv = baratas95.at(-1).m95 - baratas95[0].m95;

  const ruta = '/informes/gasolina-noviembre-2026';
  const titulo = 'Gasolina en noviembre de 2026: bajó ' + cent(fin.g95 - ini.g95) + ' céntimos el litro';
  const h1 = 'La gasolina y el diésel en noviembre de 2026';
  const descripcion = `La gasolina 95 pasó de ${eur(ini.g95)} a ${eur(fin.g95)} el litro en noviembre de 2026 (−${cent(fin.g95 - ini.g95)} céntimos). Media por provincia con datos del Ministerio.`;
  const preguntas = [
    { q: '¿Cuánto bajó la gasolina en noviembre de 2026?', a: `La media de España de la gasolina 95 pasó de ${eur(ini.g95)} el litro el ${fechaLarga(primero)} a ${eur(fin.g95)} el ${fechaLarga(ultimo)}: ${cent(fin.g95 - ini.g95)} céntimos menos. El diésel bajó de ${eur(ini.gsa)} a ${eur(fin.gsa)} (${cent(fin.gsa - ini.gsa)} céntimos).` },
    { q: '¿En qué provincia fue más barata la gasolina en noviembre de 2026?', a: `Con la media del mes, en ${baratas95[0].nombre} (${eur(baratas95[0].m95)} el litro de gasolina 95), seguida de ${baratas95[1].nombre} y ${baratas95[2].nombre}. La más cara fue ${baratas95.at(-1).nombre} (${eur(baratas95.at(-1).m95)}).` },
    { q: '¿Cuánto me ahorro al llenar el depósito?', a: `Un depósito de ${deposito} litros de gasolina 95 costaba de media ${nf(ini.g95 * deposito, 2)} € el ${fechaLarga(primero)} y ${nf(fin.g95 * deposito, 2)} € el ${fechaLarga(ultimo)}: ${nf(ahorroDeposito, 2)} € menos con la media de España.` },
    { q: '¿De dónde salen estos datos?', a: 'Del listado de precios de las gasolineras que publica cada día el Ministerio para la Transición Ecológica (Geoportal de Hidrocarburos). RepostaBarato guarda cada mañana la media de España, de cada provincia y de 50 ciudades; aquí se hacen las medias del mes.' },
  ];
  const cuerpo = `<p class="fecha">Publicado el ${PUBLICADO} · datos del ${fechaLarga(primero)} al ${fechaLarga(ultimo)} de 2026</p>
<p><strong>La gasolina 95 bajó ${cent(fin.g95 - ini.g95)} céntimos por litro en noviembre de 2026:</strong> de ${eur(ini.g95)} el ${fechaLarga(primero)} a ${eur(fin.g95)} el ${fechaLarga(ultimo)}, con la media de las gasolineras de España. El diésel bajó ${cent(fin.gsa - ini.gsa)} céntimos, de ${eur(ini.gsa)} a ${eur(fin.gsa)}. Llenar un depósito de ${deposito} litros de gasolina cuesta ${nf(ahorroDeposito, 2)} € menos que a principios de mes.</p>

<h2>Las cifras del mes</h2>
${tabla(['', 'Gasolina 95', 'Diésel'], [
  [`${fechaLarga(primero)}`, eur(ini.g95), eur(ini.gsa)],
  [`${fechaLarga(ultimo)}`, eur(fin.g95), eur(fin.gsa)],
  ['Diferencia', `−${cent(fin.g95 - ini.g95)} cént.`, `−${cent(fin.gsa - ini.gsa)} cént.`],
  ['Media de noviembre', eur(medNov95), eur(medNovGsa)],
  ['Media de octubre', eur(medOct95), eur(medOctGsa)],
])}
<p>${diasBaja === esNov.length - 1 ? 'El precio medio de la gasolina 95 bajó todos los días del mes.' : `El precio medio de la gasolina 95 bajó ${diasBaja} de los ${esNov.length - 1} días del mes.`} El mayor descenso en un solo día fue el ${fechaLarga(maxBajada.fecha)}, con ${cent(maxBajada.dif)} céntimos menos. ${minimoSerie ? `El ${fechaLarga(ultimo)} marcó el precio más bajo desde que guardamos datos (${fechaLarga(desde)} de 2026).` : ''}</p>

<h2>Dónde fue más barato repostar</h2>
<p>Entre la provincia más barata y la más cara hubo <strong>${cent(difProv)} céntimos por litro</strong> de diferencia en la media del mes de la gasolina 95: unos ${nf(difProv * deposito, 2)} € en un depósito de ${deposito} litros.</p>
${tabla(['', 'Gasolina 95 (media del mes)', 'Diésel (media del mes)'], [0, 1, 2].map((i) => [`${i + 1}.ª más barata`, `${baratas95[i].nombre}: ${eur(baratas95[i].m95)}`, `${baratasGsa[i].nombre}: ${eur(baratasGsa[i].mGsa)}`]).concat([0, 1, 2].map((i) => [`${i + 1}.ª más cara`, `${baratas95.at(-1 - i).nombre}: ${eur(baratas95.at(-1 - i).m95)}`, `${baratasGsa.at(-1 - i).nombre}: ${eur(baratasGsa.at(-1 - i).mGsa)}`])))}
<p>Donde más bajó la gasolina 95 durante el mes fue en ${masBaja[0].nombre} (${cent(masBaja[0].d95)} céntimos), ${masBaja[1].nombre} (${cent(masBaja[1].d95)}) y ${masBaja[2].nombre} (${cent(masBaja[2].d95)}); donde menos, en ${masBaja.at(-1).nombre} (${cent(masBaja.at(-1).d95)}).</p>
<p>Para ver la gasolinera más barata de tu zona hoy, con su dirección y precio, usa ${ext('https://repostabarato.iaencrudo.es/', 'RepostaBarato')}.</p>

<h2>Las 52 provincias</h2>
${tabla(['Provincia', 'Gasolina 95, media', `Gasolina 95, ${fechaLarga(ultimo)}`, 'Diésel, media', 'Bajada de la gasolina en el mes'], baratas95.map((p) => [esc(p.nombre), eur(p.m95), eur(p.b95), eur(p.mGsa), `${cent(p.d95)} cént.`]))}

<h2>Cómo se ha calculado</h2>
<p>Cada mañana, RepostaBarato descarga el listado oficial de precios de todas las gasolineras de España que publica el Ministerio para la Transición Ecológica y el Reto Demográfico y guarda la media simple de las estaciones de cada provincia y de España. La «media del mes» es la media de esos valores diarios del ${fechaLarga(primero)} al ${fechaLarga(ultimo)}. Es una media por gasolinera, no por litro vendido: no tiene en cuenta cuánto vende cada estación. Los precios incluyen impuestos.</p>
<p>Fuente: ${ext('https://geoportalgasolineras.es/', 'Geoportal de Hidrocarburos, Ministerio para la Transición Ecológica')}. Más detalles en <a href="/como-hacemos-este-contenido">cómo hacemos este contenido</a>.</p>
${faqHtml(preguntas)}`;
  escribir('informes/gasolina-noviembre-2026.html', pagina({
    ruta, titulo, h1, descripcion, ogDescripcion: descripcion, tipo: 'Article', cuerpo,
    ld: [articulo(h1, `https://iaencrudo.es${ruta}`, descripcion, '2026-12-01'), faqLd(preguntas)],
  }));
  INFORMES.push({ ruta, h1, resumen: `La gasolina 95 bajó ${cent(fin.g95 - ini.g95)} céntimos (de ${eur(ini.g95)} a ${eur(fin.g95)}) y el diésel ${cent(fin.gsa - ini.gsa)}. Provincias más baratas y más caras.` });
}

// ---------------------------------------------------------------- 2. Luz (PVPC)
{
  const luz = JSON.parse(readFileSync(`${AHORRO}/src/data/luz-mensual.json`, 'utf8'));
  const IMP = 1.0511269632 * 1.21; // Impuesto Especial sobre la Electricidad e IVA del 21 %
  const m = (id) => luz.meses.find((x) => x.mes === id);
  const nov = m('2026-11');
  const oct = m('2026-10');
  const nov25 = m('2025-11');
  const nov24 = m('2024-11');
  const pct = (a, b) => `${a >= b ? '+' : '−'}${nf(Math.abs((a / b - 1) * 100), 0)} %`;
  const kwh = (x) => `${nf(x * IMP, 4)} €/kWh`;
  const hora = (h) => `${String(h).padStart(2, '0')}:00`;
  const consumo = 270; // kWh al mes, hogar medio orientativo
  const ultimos = luz.meses.slice(-13);
  const ruta = '/informes/luz-noviembre-2026';
  const h1 = 'El precio de la luz en noviembre de 2026';
  const titulo = `Precio de la luz en noviembre de 2026: ${pct(nov.media, nov25.media)} que hace un año`;
  const descripcion = `El PVPC costó de media ${kwh(nov.media)} con impuestos en noviembre de 2026, un ${pct(nov.media, nov25.media).replace('+', '')} más que en noviembre de 2025. Horas y días más baratos, con datos de REE.`;
  const preguntas = [
    { q: '¿Cuánto costó la luz en noviembre de 2026?', a: `El término de energía del PVPC costó de media ${kwh(nov.media)} con impuestos (${nf(nov.media, 4)} €/kWh sin impuestos), según los precios por horas de Red Eléctrica${nov.completo ? '' : ` de los ${nov.dias} días con datos`}.` },
    { q: '¿Es más cara la luz que hace un año?', a: `Sí: noviembre de 2026 fue un ${pct(nov.media, nov25.media).replace('+', '')} más caro que noviembre de 2025 (${kwh(nov25.media)}) y un ${pct(nov.media, nov24.media).replace('+', '')} más que noviembre de 2024 (${kwh(nov24.media)}).` },
    { q: '¿A qué hora fue más barata la luz en noviembre?', a: `A las ${hora(nov.horaBarata)}, con una media de ${kwh(nov.precioHoraBarata)}. La más cara, a las ${hora(nov.horaCara)}: ${kwh(nov.precioHoraCara)}.` },
  ];
  const cuerpo = `<p class="fecha">Publicado el ${PUBLICADO} · ${nov.dias} días con datos de noviembre</p>
<p><strong>La luz del PVPC (la tarifa regulada) costó de media ${kwh(nov.media)} con impuestos en noviembre de 2026:</strong> un ${pct(nov.media, nov25.media).replace('+', '')} más que en noviembre de 2025 y un ${pct(nov.media, oct.media).replace('+', '')} ${nov.media >= oct.media ? 'más' : 'menos'} que en octubre. Para un hogar que gasta unos ${consumo} kWh al mes, solo la energía sale por unos ${nf(nov.media * IMP * consumo, 2)} €, frente a ${nf(nov25.media * IMP * consumo, 2)} € hace un año.</p>

<h2>Noviembre en cifras</h2>
${tabla(['', 'Sin impuestos', 'Con impuestos'], [
  ['Media del mes', `${nf(nov.media, 4)} €/kWh`, kwh(nov.media)],
  [`Hora más barata (${hora(nov.horaBarata)})`, `${nf(nov.precioHoraBarata, 4)} €/kWh`, kwh(nov.precioHoraBarata)],
  [`Hora más cara (${hora(nov.horaCara)})`, `${nf(nov.precioHoraCara, 4)} €/kWh`, kwh(nov.precioHoraCara)],
  [`Día más barato (${fechaLarga(nov.diaBarato.fecha)})`, `${nf(nov.diaBarato.media, 4)} €/kWh`, kwh(nov.diaBarato.media)],
  [`Día más caro (${fechaLarga(nov.diaCaro.fecha)})`, `${nf(nov.diaCaro.media, 4)} €/kWh`, kwh(nov.diaCaro.media)],
])}
<p>Entre la hora más barata y la más cara hubo una diferencia de ${nf((nov.precioHoraCara / nov.precioHoraBarata - 1) * 100, 0)} %. Poner la lavadora o el lavavajillas a las ${hora(nov.horaBarata)} en lugar de a las ${hora(nov.horaCara)} es lo que más baja la factura con el PVPC.</p>

<h2>Los últimos 13 meses</h2>
${tabla(['Mes', 'Media con impuestos', 'Hora más barata', 'Hora más cara'], ultimos.map((x) => [new Date(`${x.mes}-15T12:00:00`).toLocaleDateString('es-ES', { month: 'long', year: 'numeric' }), kwh(x.media), hora(x.horaBarata), hora(x.horaCara)]))}

<h2>Cómo se ha calculado</h2>
<p>Se usa el término de energía del PVPC 2.0TD (con peajes y cargos) que publica Red Eléctrica para cada hora. La media del mes es la media de todas sus horas. «Con impuestos» suma el Impuesto Especial sobre la Electricidad (5,11269632 %) y el IVA del 21 %. No incluye el término de potencia ni el alquiler del contador, que se pagan igual consumas o no. El precio de cada hora de hoy está en ${ext('https://ahorroluz.iaencrudo.es/precio-luz-hoy', 'AhorroLuz')} y la serie completa desde 2024, en ${ext('https://ahorroluz.iaencrudo.es/precio-luz-por-meses', 'el precio de la luz por meses')}.</p>
<p>Fuente: ${ext(luz.url, 'Red Eléctrica de España (REE)')}.</p>
${faqHtml(preguntas)}`;
  escribir('informes/luz-noviembre-2026.html', pagina({
    ruta, titulo, h1, descripcion, ogDescripcion: descripcion, tipo: 'Article', cuerpo,
    ld: [articulo(h1, `https://iaencrudo.es${ruta}`, descripcion, '2026-12-01'), faqLd(preguntas)],
  }));
  INFORMES.push({ ruta, h1, resumen: `PVPC medio de ${kwh(nov.media)} con impuestos, un ${pct(nov.media, nov25.media).replace('+', '')} más que hace un año. Horas y días más baratos.` });
}

// ---------------------------------------------------------------- 3. Participación del 29-N
{
  const esc29 = JSON.parse(readFileSync(`${ELECCIONES}/public/escrutinio.json`, 'utf8'));
  const p23 = JSON.parse(readFileSync(`${ELECCIONES}/src/data/participacion-noche-2023.json`, 'utf8'));
  const provs = JSON.parse(readFileSync(`${ELECCIONES}/src/data/provincias.json`, 'utf8'));
  const filas = provs.map((p) => {
    const d = esc29.provincias[p.slug];
    const antes = p23.provincias[p.slug];
    return d && antes != null ? { slug: p.slug, nombre: p.nombre, hoy: d.participacion, antes, dif: d.participacion - antes } : null;
  }).filter(Boolean).sort((a, b) => b.hoy - a.hoy);
  const subida = [...filas].sort((a, b) => b.dif - a.dif);
  const total = esc29.participacion;
  const ruta = '/informes/participacion-29n-provincias';
  const h1 = 'La participación del 29-N, provincia a provincia';
  const titulo = `Participación del 29-N por provincia: ${nf(total, 2)} %`;
  const descripcion = `La participación del 29-N fue del ${nf(total, 2)} %, ${nf(total - p23.espana, 1)} puntos más que la noche de 2023. Ranking de las 52 provincias con datos de Interior.`;
  const preguntas = [
    { q: '¿Cuál fue la participación en las elecciones del 29-N?', a: `Un ${nf(total, 2)} % en el escrutinio provisional del Ministerio del Interior (${nf(esc29.escrutado, 2)} % escrutado), frente al ${nf(p23.espana, 2)} % de la noche electoral de 2023. Son ${nf(esc29.total.votantes, 0)} votantes.` },
    { q: '¿Qué provincia votó más el 29-N?', a: `${filas[0].nombre}, con un ${nf(filas[0].hoy, 2)} %. La que menos, ${filas.at(-1).nombre}, con un ${nf(filas.at(-1).hoy, 2)} %.` },
    { q: '¿Por qué se compara con la noche de 2023 y no con el resultado final?', a: 'Porque el escrutinio de la noche electoral no incluye el voto de los españoles residentes en el extranjero (CERA), que se suma después. Para comparar lo mismo, se usa el provisional de la noche de 2023.' },
  ];
  const cuerpo = `<p class="fecha">Publicado el ${PUBLICADO} · escrutinio provisional del Ministerio del Interior, ${nf(esc29.escrutado, 2)} % escrutado</p>
<p><strong>La participación en las elecciones generales del 29 de noviembre de 2026 fue del ${nf(total, 2)} %</strong>, ${nf(total - p23.espana, 1)} puntos más que en la noche electoral del 23 de julio de 2023 (${nf(p23.espana, 2)} %). Votaron ${nf(esc29.total.votantes, 0)} personas; ${nf(esc29.total.blancos, 0)} votaron en blanco y ${nf(esc29.total.nulos, 0)} emitieron un voto nulo.</p>

<h2>Dónde se votó más y dónde menos</h2>
${tabla(['', 'Provincia', 'Participación', 'Noche de 2023'], [0, 1, 2].map((i) => [`${i + 1}.ª que más`, esc(filas[i].nombre), `${nf(filas[i].hoy, 2)} %`, `${nf(filas[i].antes, 2)} %`]).concat([0, 1, 2].map((i) => [`${i + 1}.ª que menos`, esc(filas.at(-1 - i).nombre), `${nf(filas.at(-1 - i).hoy, 2)} %`, `${nf(filas.at(-1 - i).antes, 2)} %`])))}
<p>La participación subió en ${filas.filter((f) => f.dif > 0).length} de las ${filas.length} provincias. Donde más creció fue en ${subida[0].nombre} (+${nf(subida[0].dif, 1)} puntos), ${subida[1].nombre} (+${nf(subida[1].dif, 1)}) y ${subida[2].nombre} (+${nf(subida[2].dif, 1)}); donde menos, en ${subida.at(-1).nombre} (${subida.at(-1).dif >= 0 ? '+' : '−'}${nf(Math.abs(subida.at(-1).dif), 1)}). Las elecciones de 2023 se celebraron el 23 de julio, en plenas vacaciones; las de 2026, en noviembre.</p>
<p>Los escaños, los votos y los diputados elegidos en cada provincia están en ${ext('https://elecciones.iaencrudo.es/resultados-29n', 'los resultados del 29-N de Elecciones al Día')}.</p>

<h2>Las 52 provincias</h2>
${tabla(['Provincia', 'Participación 29-N', 'Noche de 2023', 'Diferencia'], filas.map((f) => [`<a href="https://elecciones.iaencrudo.es/resultados-29n/${f.slug}">${esc(f.nombre)}</a>`, `${nf(f.hoy, 2)} %`, `${nf(f.antes, 2)} %`, `${f.dif >= 0 ? '+' : '−'}${nf(Math.abs(f.dif), 1)} p.`]))}

<h2>Cómo se ha calculado</h2>
<p>La participación es la que da el Ministerio del Interior sobre el censo escrutado de cada provincia en el escrutinio provisional de la noche electoral, recogido por Elecciones al Día de la web oficial de resultados. Los datos de 2023 salen de la misma fuente para la noche del 23-J. Son resultados provisionales, sin validez jurídica: los oficiales salen del escrutinio general de las juntas electorales, que añade el voto desde el extranjero.</p>
<p>Fuente: ${ext('https://resultados.29neleccionesgenerales.es/', 'Ministerio del Interior, resultados provisionales')}.</p>
${faqHtml(preguntas)}`;
  escribir('informes/participacion-29n-provincias.html', pagina({
    ruta, titulo, h1, descripcion, ogDescripcion: descripcion, tipo: 'Article', cuerpo,
    ld: [articulo(h1, `https://iaencrudo.es${ruta}`, descripcion, '2026-12-01'), faqLd(preguntas)],
  }));
  INFORMES.push({ ruta, h1, resumen: `Participación del ${nf(total, 2)} %, ${nf(total - p23.espana, 1)} puntos más que la noche de 2023. Ranking de las 52 provincias.` });
}

// ---------------------------------------------------------------- 4. Festivos de 2027 por comunidad
// Se calcula con la misma librería que usa Vacacionable (src/lib/festivos.ts), cargada con scripts/ts-hooks.mjs.
{
  await import('./ts-hooks.mjs');
  const F = await import(`${VACACIONABLE}/src/lib/festivos.ts`);
  const PUB = '17 de diciembre de 2026';
  const comunes = new Set(F.festivosComunes(2027).map((f) => f.fecha));
  const filas = F.COMUNIDADES.map((c) => {
    const lista = F.festivos(c.slug, 2027);
    const r = F.resumenFestivos(lista);
    const plan = F.optimizar(F.calendario(2027, lista), 22);
    const propios = lista.filter((f) => !comunes.has(f.fecha));
    return { slug: c.slug, nombre: c.nombre, total: lista.length, enLaborable: lista.length - r.enFinde.length, enFinde: r.enFinde.length,
      laborables: F.laborables(2027, lista).total, puentes: F.puentes(2027, lista).filter((x) => x.gratis || x.opciones.length).length, libres: plan.libres, propios };
  });
  const porLibres = [...filas].sort((a, b) => b.libres - a.libres || a.laborables - b.laborables);
  const maxL = porLibres[0].libres, minL = porLibres.at(-1).libres;
  const conMax = porLibres.filter((f) => f.libres === maxL).map((f) => f.nombre);
  const conMin = porLibres.filter((f) => f.libres === minL).map((f) => f.nombre);
  const lab = [...filas].sort((a, b) => a.laborables - b.laborables);
  const juevesSanto = filas.filter((f) => f.propios.some((p) => p.fecha === '2027-03-25')).length;
  const lunesPascua = filas.filter((f) => f.propios.some((p) => p.fecha === '2027-03-29')).map((f) => f.nombre);
  const lunes16 = filas.filter((f) => f.propios.some((p) => p.fecha === '2027-08-16')).map((f) => f.nombre);
  const lista = (a) => a.length > 1 ? `${a.slice(0, -1).join(', ')} y ${a.at(-1)}` : a[0];
  const enFindeComunes = F.resumenFestivos(F.festivosComunes(2027)).enFinde.map((f) => `${f.nombre} (${F.fmtCorto(f.fecha)})`);
  const ruta = '/informes/festivos-2027-comunidades';
  const h1 = 'Festivos de 2027: qué comunidad libra más días';
  const titulo = `Festivos 2027 por comunidad: de ${minL} a ${maxL} días libres`;
  const descripcion = `Festivos de 2027 en las 19 comunidades (BOE): días laborables, festivos en fin de semana, puentes y cuántos días libras con 22 de vacaciones.`;
  const preguntas = [
    { q: '¿Qué comunidad tiene más días libres en 2027?', a: `Si se reparten bien 22 días de vacaciones alrededor de los festivos, ${lista(conMax)} ${conMax.length > 1 ? 'llegan' : 'llega'} a ${maxL} días libres seguidos o en bloques, contando fines de semana. En ${lista(conMin)} salen ${minL}. Son los festivos del BOE, sin las dos fiestas locales de cada municipio.` },
    { q: '¿Cuántos días laborables hay en 2027?', a: `Entre ${lab[0].laborables} y ${lab.at(-1).laborables} días de lunes a viernes, según la comunidad, antes de restar las dos fiestas locales de cada municipio (que dejan entre ${lab[0].laborables - 2} y ${lab.at(-1).laborables - 2}).` },
    { q: '¿Qué festivos de 2027 caen en fin de semana en toda España?', a: `${lista(enFindeComunes)}. Algunas comunidades trasladan algún festivo al lunes; por eso no todas tienen los mismos.` },
  ];
  const cuerpo = `<p class="fecha">Publicado el ${PUB} · festivos de la resolución del BOE ${esc(F.FUENTE_BOE[2027].id)}</p>
<p><strong>Con los mismos 22 días de vacaciones, en 2027 no se libra lo mismo en todas las comunidades:</strong> según dónde caigan sus festivos, el mejor reparto da ${maxL} días libres en ${lista(conMax)} y ${minL} en ${lista(conMin)}, contando fines de semana. Todas tienen 12 festivos en el BOE (Canarias, 11 más la fiesta de cada isla), pero no todos caen en día laborable ni todos dejan puente.</p>

<h2>Las 19 comunidades y ciudades autónomas</h2>
${tabla(['Comunidad', 'Festivos en laborable', 'En fin de semana', 'Días laborables', 'Puentes', 'Días libres con 22 de vacaciones'], porLibres.map((f) => [`<a href="https://vacacionable.iaencrudo.es/calendario-laboral-2027/${f.slug}">${esc(f.nombre)}</a>`, f.enLaborable, f.enFinde, f.laborables, f.puentes, f.libres]))}
<p>«Días laborables» son los de lunes a viernes que no son festivo autonómico ni nacional: hay que restar las dos fiestas locales de cada municipio. «Puentes» cuenta los festivos (o grupos de festivos cercanos, como Jueves y Viernes Santo) que dan un fin de semana de tres días o más sin pedir nada, o que compensan pidiendo hasta cuatro días: cada día pedido añade al menos dos libres. «Días libres con 22 de vacaciones» es el mejor reparto que encuentra el calculador de Vacacionable: los días pedidos más los fines de semana y festivos que quedan pegados a ellos.</p>

<h2>Lo que cambia de una comunidad a otra</h2>
<p>Los festivos comunes a toda España en 2027 son los mismos para todos, pero cada comunidad elige otros tres. El <strong>Jueves Santo (25 de marzo)</strong> es festivo en ${juevesSanto} de las 19; el <strong>Lunes de Pascua (29 de marzo)</strong>, en ${lista(lunesPascua)}. Como el 15 de agosto cae en domingo, ${lista(lunes16)} ${lunes16.length > 1 ? 'pasan' : 'pasa'} la fiesta al <strong>lunes 16 de agosto</strong>, lo que da un fin de semana de tres días en pleno verano.</p>
<p>La comunidad con menos días laborables es ${lab[0].nombre} (${lab[0].laborables}) y la que más, ${lab.at(-1).nombre} (${lab.at(-1).laborables}). La diferencia sale de cuántos festivos caen en sábado o domingo: en ${lista(filas.filter((f) => f.enFinde === 3).map((f) => f.nombre))} son tres; en el resto, dos.</p>

<h2>Los festivos propios de cada comunidad</h2>
${tabla(['Comunidad', 'Festivos que no son comunes a toda España'], filas.map((f) => [esc(f.nombre), esc(f.propios.map((p) => `${p.nombre} (${F.fmtCorto(p.fecha)})`).join(' · '))]))}
<p>El calendario completo de tu comunidad, con las fiestas locales de tu ciudad, en PDF y para añadir al móvil, está en ${ext('https://vacacionable.iaencrudo.es/calendario-laboral-2027', 'el calendario laboral 2027 de Vacacionable')}. Para repartir tus días, usa ${ext('https://vacacionable.iaencrudo.es/vacaciones', 'el calculador de vacaciones')}.</p>

<h2>Cómo se ha calculado</h2>
<p>Los festivos son los de la resolución de la Dirección General de Trabajo publicada en el ${ext(F.FUENTE_BOE[2027].url, 'Boletín Oficial del Estado')}, con los traslados que decide cada comunidad. Se cuentan las jornadas de lunes a viernes. No se incluyen las dos fiestas locales de cada municipio, porque cambian de un pueblo a otro, ni los convenios que dan días extra (24 y 31 de diciembre, por ejemplo). El reparto de vacaciones busca, con 22 días laborables, la combinación que deja más días libres seguidos alrededor de festivos; en la práctica depende de lo que acepte tu empresa.</p>
${faqHtml(preguntas)}`;
  escribir('informes/festivos-2027-comunidades.html', pagina({
    ruta, titulo, h1, descripcion, ogDescripcion: descripcion, tipo: 'Article', cuerpo,
    ld: [articulo(h1, `https://iaencrudo.es${ruta}`, descripcion, '2026-12-17'), faqLd(preguntas)],
  }));
  INFORMES.push({ ruta, h1, grupo: 'Diciembre de 2026', resumen: `Con 22 días de vacaciones, de ${minL} a ${maxL} días libres según la comunidad. Días laborables, puentes y festivos propios de las 19.` });
}

// ---------------------------------------------------------------- 5. Vivienda por provincia
{
  const V = (f) => JSON.parse(readFileSync(`${VIVIENDA}/src/data/${f}`, 'utf8'));
  const provs = V('provincias.json').filter((p) => p.compra?.m2);
  const fu = V('fuentes.json');
  const PUB = '17 de diciembre de 2026';
  const nac = fu.compra.nacional;
  const T = fu.compra.ultimoTrimestre;
  const T1 = `${Number(T.slice(0, 4)) - 1}${T.slice(4)}`;
  const trim = (t) => `${t.slice(-1)}.º trimestre de ${t.slice(0, 4)}`;
  const eu = (n) => `${nf(n, 0)} €`;
  const caras = [...provs].sort((a, b) => b.compra.m2 - a.compra.m2);
  const suben = [...provs].sort((a, b) => b.compra.variacionAnual - a.compra.variacionAnual);
  const bajan = provs.filter((p) => p.compra.variacionAnual < 0);
  const m2piso = 80;
  const alq = provs.filter((p) => p.alquiler?.mes);
  const caroAlq = [...alq].sort((a, b) => b.alquiler.mes - a.alquiler.mes);
  const ruta = '/informes/vivienda-provincias-2026';
  const h1 = 'Cuánto cuesta una vivienda en cada provincia';
  const titulo = `Precio de la vivienda por provincia: +${nf(nac.variacionAnual, 1)} % en un año`;
  const descripcion = `El valor tasado de la vivienda subió un ${nf(nac.variacionAnual, 1)} % en un año, hasta ${eu(nac.m2)} el m² (Ministerio de Vivienda). Ranking de las 52 provincias.`;
  const preguntas = [
    { q: '¿Cuánto ha subido la vivienda en el último año?', a: `El valor tasado medio de la vivienda libre en España pasó de ${eu(nac.serie[T1])} a ${eu(nac.m2)} el metro cuadrado entre el ${trim(T1)} y el ${trim(T)}: un ${nf(nac.variacionAnual, 1)} % más, según el Ministerio de Vivienda y Agenda Urbana.` },
    { q: '¿Dónde es más cara la vivienda?', a: `En ${caras[0].nombre} (${eu(caras[0].compra.m2)} el m²), ${caras[1].nombre} (${eu(caras[1].compra.m2)}) y ${caras[2].nombre} (${eu(caras[2].compra.m2)}). La más barata es ${caras.at(-1).nombre}, con ${eu(caras.at(-1).compra.m2)}.` },
    { q: '¿Qué es el valor tasado?', a: 'Es lo que dicen las tasaciones que se hacen para conceder hipotecas, no el precio que se pide en los anuncios ni el de la escritura. Suele quedar algo por debajo de los precios de los portales.' },
  ];
  const cuerpo = `<p class="fecha">Publicado el ${PUB} · valor tasado del ${trim(T)} y alquiler de ${esc(fu.alquiler.periodo)}</p>
<p><strong>Comprar una vivienda en España cuesta de media ${eu(nac.m2)} el metro cuadrado</strong>, un ${nf(nac.variacionAnual, 1)} % más que un año antes, según el valor tasado que publica el Ministerio de Vivienda y Agenda Urbana para el ${trim(T)}. Un piso de ${m2piso} m² sale por unos ${eu(nac.m2 * m2piso)}, frente a ${eu(nac.serie[T1] * m2piso)} hace un año: ${eu((nac.m2 - nac.serie[T1]) * m2piso)} más.</p>

<h2>Dónde es más cara y dónde más barata</h2>
${tabla(['', 'Provincia', '€/m²', `Piso de ${m2piso} m²`, 'En un año'], [0, 1, 2, 3, 4].map((i) => [`${i + 1}.ª más cara`, esc(caras[i].nombre), eu(caras[i].compra.m2), eu(caras[i].compra.m2 * m2piso), `${caras[i].compra.variacionAnual >= 0 ? '+' : '−'}${nf(Math.abs(caras[i].compra.variacionAnual), 1)} %`]).concat([0, 1, 2, 3, 4].map((i) => { const p = caras.at(-1 - i); return [`${i + 1}.ª más barata`, esc(p.nombre), eu(p.compra.m2), eu(p.compra.m2 * m2piso), `${p.compra.variacionAnual >= 0 ? '+' : '−'}${nf(Math.abs(p.compra.variacionAnual), 1)} %`]; })))}
<p>Entre la provincia más cara y la más barata, el mismo piso de ${m2piso} m² cuesta ${eu((caras[0].compra.m2 - caras.at(-1).compra.m2) * m2piso)} más: ${nf(caras[0].compra.m2 / caras.at(-1).compra.m2, 1)} veces lo que cuesta en ${caras.at(-1).nombre}.</p>

<h2>Dónde más ha subido</h2>
<p>La vivienda subió en ${provs.length - bajan.length} de las ${provs.length} provincias. Donde más, en ${suben[0].nombre} (+${nf(suben[0].compra.variacionAnual, 1)} %), ${suben[1].nombre} (+${nf(suben[1].compra.variacionAnual, 1)} %) y ${suben[2].nombre} (+${nf(suben[2].compra.variacionAnual, 1)} %).${bajan.length ? ` Bajó en ${bajan.map((p) => `${p.nombre} (−${nf(Math.abs(p.compra.variacionAnual), 1)} %)`).join(', ')}.` : ''} Donde menos subió fue ${suben.at(-1).nombre} (${suben.at(-1).compra.variacionAnual >= 0 ? '+' : '−'}${nf(Math.abs(suben.at(-1).compra.variacionAnual), 1)} %).</p>

<h2>El alquiler</h2>
<p>Los contratos de alquiler de pisos declarados a Hacienda en ${esc(fu.alquiler.periodo)} (la última estadística oficial, el SERPAVI) tenían una renta mediana más alta en ${caroAlq[0].nombre} (${eu(caroAlq[0].alquiler.mes)} al mes), ${caroAlq[1].nombre} (${eu(caroAlq[1].alquiler.mes)}) y ${caroAlq[2].nombre} (${eu(caroAlq[2].alquiler.mes)}), y más baja en ${caroAlq.at(-1).nombre} (${eu(caroAlq.at(-1).alquiler.mes)}). Incluye contratos firmados años atrás, así que queda por debajo de lo que se pide hoy en los anuncios de un piso nuevo.</p>

<h2>Las 52 provincias</h2>
${tabla(['Provincia', 'Compra €/m²', 'En un año', 'Alquiler mediano al mes'], caras.map((p) => [esc(p.nombre), eu(p.compra.m2), `${p.compra.variacionAnual >= 0 ? '+' : '−'}${nf(Math.abs(p.compra.variacionAnual), 1)} %`, p.alquiler?.mes ? eu(p.alquiler.mes) : '—']))}
<p>Los precios de tu municipio, la calculadora de hipoteca y si te llega el sueldo están en ${ext('https://viviendaclara.iaencrudo.es/precios', 'ViviendaClara')}.</p>

<h2>Cómo se ha calculado</h2>
<p>La compra es el valor tasado medio de la vivienda libre por metro cuadrado de cada provincia que publica trimestralmente el ${ext(fu.compra.url, 'Ministerio de Vivienda y Agenda Urbana')}, y la variación compara con el mismo trimestre del año anterior. El alquiler es la mediana de la renta mensual de los contratos de pisos del ${ext(fu.alquiler.url, 'SERPAVI')}, que elabora el Ministerio con las declaraciones de Hacienda; se basa en las declaraciones de la renta, así que no recoge los contratos que no se declaran. El «piso de ${m2piso} m²» es una multiplicación orientativa: cada vivienda vale según su estado, su planta y su barrio.</p>
${faqHtml(preguntas)}`;
  escribir('informes/vivienda-provincias-2026.html', pagina({
    ruta, titulo, h1, descripcion, ogDescripcion: descripcion, tipo: 'Article', cuerpo,
    ld: [articulo(h1, `https://iaencrudo.es${ruta}`, descripcion, '2026-12-17'), faqLd(preguntas)],
  }));
  INFORMES.push({ ruta, h1, grupo: 'Diciembre de 2026', resumen: `El valor tasado subió un ${nf(nac.variacionAnual, 1)} % en un año, hasta ${eu(nac.m2)} el m². Las provincias más caras, las que más suben y el alquiler.` });
}

// ---------------------------------------------------------------- 6. El bolsillo en cada comunidad (cruza los datos de todas las webs)
{
  await import('./ts-hooks.mjs');
  const F = await import(`${VACACIONABLE}/src/lib/festivos.ts`);
  const { PROVINCIAS, slug } = await import(`${REPOSTA}/src/data/lugares.mjs`);
  const J = (r) => JSON.parse(readFileSync(r, 'utf8'));
  const ipc = J(`${FINANZAS}/src/data/ipc-ccaa.json`);
  const paro = J(`${FINANZAS}/src/data/paro.json`);
  const vComu = J(`${VIVIENDA}/src/data/comunidades.json`);
  const vProv = J(`${VIVIENDA}/src/data/provincias.json`);
  const vFu = J(`${VIVIENDA}/src/data/fuentes.json`);
  const MES = ipc.mes; // último mes del IPC (y del paro)
  if (paro.mes !== MES) throw new Error(`El paro (${paro.mes}) y el IPC (${MES}) no son del mismo mes`);
  const nombreMes = new Date(`${MES}-15T12:00:00`).toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
  const SLUG_VAC = { '01': 'andalucia', '02': 'aragon', '03': 'asturias', '04': 'baleares', '05': 'canarias', '06': 'cantabria', '07': 'castilla-y-leon', '08': 'castilla-la-mancha', '09': 'cataluna', '10': 'comunitat-valenciana', '11': 'extremadura', '12': 'galicia', '13': 'madrid', '14': 'murcia', '15': 'navarra', '16': 'pais-vasco', '17': 'la-rioja', '18': 'ceuta', '19': 'melilla' };
  // Gasolina 95 y diésel: media del mes de cada provincia (RepostaBarato) y media simple de sus provincias.
  const hist = leerHistorico().trim().split('\n').slice(1).map((l) => l.split(',')).filter(([f, t]) => f.startsWith(MES) && t === 'provincia');
  const ccaaDeProv = Object.fromEntries(vProv.map((p) => [p.codigo, p.ccaa]));
  const provSlugCcaa = Object.fromEntries(PROVINCIAS.map((p) => [slug(p.nombre), ccaaDeProv[p.id]]));
  const gas = {};
  for (const [, , s, g95, gsa] of hist) {
    const c = provSlugCcaa[s];
    if (!c) continue;
    ((gas[c] ??= {})[s] ??= []).push([Number(g95), Number(gsa)]);
  }
  const mediaGas = (c, k) => {
    const provs = Object.values(gas[c] ?? {});
    if (!provs.length) return null;
    return provs.map((d) => d.reduce((a, x) => a + x[k], 0) / d.length).reduce((a, x) => a + x, 0) / provs.length;
  };
  const ART = { 'Comunidad de Madrid': 'la Comunidad de Madrid', 'Región de Murcia': 'la Región de Murcia', 'Comunitat Valenciana': 'la Comunitat Valenciana' };
  const filas = vComu.map((c) => {
    const t = ipc.territorios.find((x) => x.codigo === c.codigo);
    const pa = paro.comunidades.find((x) => x.codigo === Number(c.codigo));
    const lista = F.festivos(SLUG_VAC[c.codigo], 2027);
    return {
      codigo: c.codigo, nombre: c.nombre, nom: ART[c.nombre] ?? c.nombre, slugVac: SLUG_VAC[c.codigo],
      ipc: t.anual[MES], ipcVivienda: t.grupos.find((g) => g.nombre.startsWith('Vivienda'))?.anual,
      g95: mediaGas(c.codigo, 0), gsa: mediaGas(c.codigo, 1),
      m2: c.compra?.m2, varM2: c.compra?.variacionAnual, alq: c.alquiler?.mes,
      paro: pa?.total, paroVar: pa ? (pa.total / pa.anterior - 1) * 100 : null,
      laborables: F.laborables(2027, lista).total,
    };
  });
  const nac = ipc.territorios.find((x) => x.codigo === '00');
  const ord = (k, asc = true) => filas.filter((f) => f[k] != null).sort((a, b) => (asc ? a[k] - b[k] : b[k] - a[k]));
  const pc = (n, d = 1) => (Math.abs(n) < 0.05 ? '0,0 %' : `${n >= 0 ? '+' : '−'}${nf(Math.abs(n), d)} %`);
  const y = (a) => (a.length > 1 ? `${a.slice(0, -1).join(', ')} y ${a.at(-1)}` : a[0]);
  const grupoMax = [...nac.grupos].sort((a, b) => b.anual - a.anual)[0];
  const ipcAlto = ord('ipc', false), g95 = ord('g95'), m2 = ord('m2', false), subeM2 = ord('varM2', false), alq = ord('alq', false), paroBaja = ord('paroVar');
  const PUB = '17 de diciembre de 2026';
  const ruta = '/informes/bolsillo-por-comunidad-noviembre-2026';
  const h1 = `El bolsillo en cada comunidad: ${nombreMes}`;
  const titulo = `Precios, vivienda y paro por comunidad (${nombreMes})`;
  const descripcion = `Inflación, gasolina, vivienda, alquiler, paro y días laborables de 2027 en las 19 comunidades, con datos del INE, el SEPE, el Ministerio y el BOE.`;
  const preguntas = [
    { q: `¿En qué comunidad subieron más los precios en ${nombreMes}?`, a: `En ${ipcAlto[0].nom}, con una inflación anual del ${nf(ipcAlto[0].ipc, 1)} % según el INE, frente al ${nf(nac.anual[MES], 1)} % de España. Donde menos, en ${ipcAlto.at(-1).nom} (${nf(ipcAlto.at(-1).ipc, 1)} %).` },
    { q: '¿Dónde es más barata la gasolina?', a: `Con la media de ${nombreMes}, en ${g95[0].nom} (${eur(g95[0].g95)} el litro de gasolina 95). La más cara, ${g95.at(-1).nom} (${eur(g95.at(-1).g95)}).` },
    { q: '¿Dónde es más cara la vivienda?', a: `En ${m2[0].nom}, con ${nf(m2[0].m2, 0)} € el metro cuadrado de valor tasado. Donde más ha subido en un año es ${subeM2[0].nom} (${pc(subeM2[0].varM2)}).` },
  ];
  const cuerpo = `<p class="fecha">Publicado el ${PUB} · IPC y paro de ${nombreMes}, vivienda del ${vFu.compra.periodo}</p>
<p><strong>Los precios subieron un ${nf(nac.anual[MES], 1)} % en España en el último año, pero no igual en todas partes:</strong> en ${ipcAlto[0].nom} la inflación fue del ${nf(ipcAlto[0].ipc, 1)} % y en ${ipcAlto.at(-1).nom}, del ${nf(ipcAlto.at(-1).ipc, 1)} %. Este informe junta en una sola tabla lo que miden por separado nuestras webs: precios, gasolina, vivienda, alquiler, paro y días de trabajo de 2027, comunidad por comunidad.</p>

<h2>Las 19 comunidades en una tabla</h2>
${tabla(['Comunidad', `Inflación anual (${nombreMes})`, 'Gasolina 95 (media del mes)', 'Vivienda €/m²', 'Vivienda en un año', 'Alquiler mediano', 'Paro en el mes', 'Días laborables 2027'], filas.map((f) => [esc(f.nombre), `${nf(f.ipc, 1)} %`, f.g95 ? eur(f.g95) : '—', f.m2 ? `${nf(f.m2, 0)} €` : '—', f.varM2 != null ? pc(f.varM2) : '—', f.alq ? `${nf(f.alq, 0)} €` : '—', f.paroVar != null ? pc(f.paroVar) : '—', `<a href="https://vacacionable.iaencrudo.es/calendario-laboral-2027/${f.slugVac}">${f.laborables}</a>`]))}

<h2>Precios: dónde ha subido más la vida</h2>
<p>La inflación anual de ${nombreMes} fue más alta en ${y(ipcAlto.slice(0, 3).map((f) => `${f.nom} (${nf(f.ipc, 1)} %)`))} y más baja en ${y(ipcAlto.slice(-3).reverse().map((f) => `${f.nom} (${nf(f.ipc, 1)} %)`))}. ${grupoMax.nombre.startsWith('Vivienda') ? `El grupo de gasto que más se encareció en España fue el de vivienda, agua, electricidad y gas (+${nf(grupoMax.anual, 1)} %), y donde más, en ${ord('ipcVivienda', false)[0].nom} (+${nf(ord('ipcVivienda', false)[0].ipcVivienda, 1)} %).` : `El grupo de gasto que más se encareció en España fue «${esc(grupoMax.nombre.toLowerCase())}» (+${nf(grupoMax.anual, 1)} %). El de vivienda, agua, electricidad y gas subió un ${nf(nac.grupos.find((g) => g.nombre.startsWith('Vivienda')).anual, 1)} %, y donde más, en ${ord('ipcVivienda', false)[0].nom} (${nf(ord('ipcVivienda', false)[0].ipcVivienda, 1)} %).`} La evolución mes a mes está en ${ext('https://capitalpractico.iaencrudo.es/ipc-por-comunidades', 'el IPC por comunidades de CapitalPráctico')}.</p>

<h2>Gasolina: hasta ${cent(g95.at(-1).g95 - g95[0].g95)} céntimos de diferencia</h2>
<p>Con la media de ${nombreMes}, la gasolina 95 fue más barata en ${y(g95.slice(0, 3).map((f) => `${f.nom} (${eur(f.g95)})`))} y más cara en ${y(g95.slice(-3).reverse().map((f) => `${f.nom} (${eur(f.g95)})`))}. En un depósito de 50 litros son ${nf((g95.at(-1).g95 - g95[0].g95) * 50, 2)} € entre la comunidad más barata y la más cara. La gasolinera más barata de tu zona, hoy, en ${ext('https://repostabarato.iaencrudo.es/', 'RepostaBarato')}.</p>

<h2>Vivienda y alquiler</h2>
<p>El metro cuadrado de valor tasado va de ${nf(m2[0].m2, 0)} € en ${m2[0].nom} a ${nf(m2.at(-1).m2, 0)} € en ${m2.at(-1).nom}. En un año ha subido más en ${y(subeM2.slice(0, 3).map((f) => `${f.nom} (${pc(f.varM2)})`))}. El alquiler mediano de los contratos declarados es más alto en ${y(alq.slice(0, 2).map((f) => `${f.nom} (${nf(f.alq, 0)} € al mes)`))}, y más bajo en ${alq.at(-1).nom} (${nf(alq.at(-1).alq, 0)} €). Las provincias, en <a href="/informes/vivienda-provincias-2026">el informe de vivienda por provincia</a>, y tu municipio, en ${ext('https://viviendaclara.iaencrudo.es/precios', 'ViviendaClara')}.</p>

<h2>Paro registrado</h2>
<p>En ${nombreMes} el paro registrado ${paro.nacional.total < paro.nacional.anterior ? 'bajó' : 'subió'} en España en ${nf(Math.abs(paro.nacional.total - paro.nacional.anterior), 0)} personas, hasta ${nf(paro.nacional.total, 0)}. Por comunidades, donde más bajó fue ${y(paroBaja.slice(0, 3).map((f) => `${f.nom} (${pc(f.paroVar)})`))}; donde más subió, ${y(paroBaja.slice(-2).reverse().map((f) => `${f.nom} (${pc(f.paroVar)})`))}. El detalle por provincia, en ${ext('https://capitalpractico.iaencrudo.es/paro-por-provincia', 'el paro por provincia de CapitalPráctico')}.</p>

<h2>Cómo se ha calculado</h2>
<p>Cada columna sale de una fuente oficial distinta, que recoge una de nuestras webs: la inflación anual y la del grupo de vivienda, del ${ext(ipc.url, 'IPC del INE')}; la gasolina, de los precios diarios del Ministerio para la Transición Ecológica (media del mes de cada provincia y media simple de las provincias de cada comunidad, no ponderada por ventas); la vivienda, del ${ext(vFu.compra.url, 'valor tasado del Ministerio de Vivienda y Agenda Urbana')} (${vFu.compra.periodo}); el alquiler, del ${ext(vFu.alquiler.url, 'SERPAVI')} (contratos de ${vFu.alquiler.periodo}); el paro registrado, del ${ext(paro.url, 'SEPE')}, comparado con el mes anterior; y los días laborables de 2027 (de lunes a viernes, sin las dos fiestas locales), de la resolución de festivos del BOE. Los periodos no son los mismos en todas las columnas: cada una usa el último dato publicado.</p>
${faqHtml(preguntas)}`;
  escribir('informes/bolsillo-por-comunidad-noviembre-2026.html', pagina({
    ruta, titulo, h1, descripcion, ogDescripcion: descripcion, tipo: 'Article', cuerpo,
    ld: [articulo(h1, `https://iaencrudo.es${ruta}`, descripcion, '2026-12-17'), faqLd(preguntas)],
  }));
  INFORMES.push({ ruta, h1, grupo: 'Diciembre de 2026', resumen: `Inflación del ${nf(nac.anual[MES], 1)} % en España, de ${nf(ipcAlto.at(-1).ipc, 1)} a ${nf(ipcAlto[0].ipc, 1)} % según la comunidad. Gasolina, vivienda, alquiler, paro y días laborables de las 19, en una tabla.` });
}

// ---------------------------------------------------------------- 7. Gasolina y luz de cada mes cerrado (desde diciembre de 2026)
// Se generan solos cuando el mes tiene datos completos: basta con ejecutar este script el día 1 o 2 del mes siguiente.
// Noviembre de 2026 tiene sus propios bloques (1 y 2) y está en CERRADOS.
{
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const nomMes = (m) => `${MESES[Number(m.slice(5, 7)) - 1]} de ${m.slice(0, 4)}`;
  const mesAnt = (m, n = 1) => { const d = new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5, 7)) - 1 - n, 1)); return d.toISOString().slice(0, 7); };
  const ultimoDia = (m) => new Date(Date.UTC(Number(m.slice(0, 4)), Number(m.slice(5, 7)), 0)).toISOString().slice(0, 10);
  const sig = (m) => mesAnt(m, -1);
  const fechaPub = (m) => `${sig(m)}-01`;
  const grupoDe = (m) => { const n = nomMes(sig(m)); return n[0].toUpperCase() + n.slice(1); };
  const hoy = new Date().toISOString().slice(0, 10);
  const DESDE = process.env.INFORMES_DESDE ?? '2026-12'; // solo para pruebas
  const verbo = (d) => (d < 0 ? 'bajó' : 'subió');
  const signo = (d) => (d < 0 ? '−' : '+');

  // Gasolina
  const filas = leerHistorico().trim().split('\n').slice(1).map((l) => {
    const [fecha, tipo, s, g95, gsa] = l.split(',');
    return { fecha, tipo, slug: s, g95: Number(g95), gsa: Number(gsa) };
  });
  const { PROVINCIAS, slug } = await import(`${REPOSTA}/src/data/lugares.mjs`);
  const nombreProv = Object.fromEntries(PROVINCIAS.map((p) => [slug(p.nombre), p.nombre]));
  const mesesG = [...new Set(filas.map((f) => f.fecha.slice(0, 7)))].filter((m) => m >= DESDE && hoy > ultimoDia(m) && filas.some((f) => f.fecha === ultimoDia(m) && f.tipo === 'es'));
  for (const MES of mesesG) {
    const delMes = filas.filter((f) => f.fecha.startsWith(MES));
    const esM = delMes.filter((f) => f.tipo === 'es').sort((a, b) => a.fecha.localeCompare(b.fecha));
    const ini = esM[0], fin = esM.at(-1);
    const media = (arr, k) => arr.reduce((a, f) => a + f[k], 0) / arr.length;
    const ant = filas.filter((f) => f.fecha.startsWith(mesAnt(MES)) && f.tipo === 'es');
    const d95 = fin.g95 - ini.g95, dGsa = fin.gsa - ini.gsa;
    const provs = [...new Set(delMes.filter((f) => f.tipo === 'provincia').map((f) => f.slug))].map((s) => {
      const p = delMes.filter((f) => f.tipo === 'provincia' && f.slug === s).sort((a, b) => a.fecha.localeCompare(b.fecha));
      return { nombre: nombreProv[s] ?? s, m95: media(p, 'g95'), mGsa: media(p, 'gsa'), b95: p.at(-1).g95, d95: p.at(-1).g95 - p[0].g95 };
    });
    const b95 = [...provs].sort((a, b) => a.m95 - b.m95), bGsa = [...provs].sort((a, b) => a.mGsa - b.mGsa);
    const dif = b95.at(-1).m95 - b95[0].m95;
    let diasBaja = 0; for (let i = 1; i < esM.length; i++) if (esM[i].g95 < esM[i - 1].g95) diasBaja++;
    const n = nomMes(MES), ruta = `/informes/gasolina-${n.replace(' de ', '-')}`;
    const h1 = `La gasolina y el diésel en ${n}`;
    const titulo = `Gasolina en ${n}: ${verbo(d95)} ${cent(d95)} céntimos el litro`;
    const descripcion = `La gasolina 95 pasó de ${eur(ini.g95)} a ${eur(fin.g95)} el litro en ${n} (${signo(d95)}${cent(d95)} céntimos). Media por provincia con datos del Ministerio.`;
    const preguntas = [
      { q: `¿Cuánto ${verbo(d95)} la gasolina en ${n}?`, a: `La media de España de la gasolina 95 pasó de ${eur(ini.g95)} el litro el ${fechaLarga(ini.fecha)} a ${eur(fin.g95)} el ${fechaLarga(fin.fecha)}: ${cent(d95)} céntimos ${d95 < 0 ? 'menos' : 'más'}. El diésel pasó de ${eur(ini.gsa)} a ${eur(fin.gsa)}.` },
      { q: `¿En qué provincia fue más barata la gasolina en ${n}?`, a: `Con la media del mes, en ${b95[0].nombre} (${eur(b95[0].m95)}), seguida de ${b95[1].nombre} y ${b95[2].nombre}. La más cara fue ${b95.at(-1).nombre} (${eur(b95.at(-1).m95)}).` },
      { q: '¿De dónde salen estos datos?', a: 'Del listado de precios de las gasolineras que publica cada día el Ministerio para la Transición Ecológica (Geoportal de Hidrocarburos). RepostaBarato guarda cada mañana la media de España, de cada provincia y de 50 ciudades; aquí se hacen las medias del mes.' },
    ];
    const cuerpo = `<p class="fecha">Publicado el ${fechaLarga(fechaPub(MES))} de ${fechaPub(MES).slice(0, 4)} · datos del ${fechaLarga(ini.fecha)} al ${fechaLarga(fin.fecha)}</p>
<p><strong>La gasolina 95 ${verbo(d95)} ${cent(d95)} céntimos por litro en ${n}:</strong> de ${eur(ini.g95)} el ${fechaLarga(ini.fecha)} a ${eur(fin.g95)} el ${fechaLarga(fin.fecha)}, con la media de las gasolineras de España. El diésel ${verbo(dGsa)} ${cent(dGsa)} céntimos, de ${eur(ini.gsa)} a ${eur(fin.gsa)}. Un depósito de 50 litros de gasolina cuesta ${nf(Math.abs(d95) * 50, 2)} € ${d95 < 0 ? 'menos' : 'más'} que a principios de mes.</p>
<h2>Las cifras del mes</h2>
${tabla(['', 'Gasolina 95', 'Diésel'], [
  [fechaLarga(ini.fecha), eur(ini.g95), eur(ini.gsa)],
  [fechaLarga(fin.fecha), eur(fin.g95), eur(fin.gsa)],
  ['Diferencia', `${signo(d95)}${cent(d95)} cént.`, `${signo(dGsa)}${cent(dGsa)} cént.`],
  [`Media de ${MESES[Number(MES.slice(5)) - 1]}`, eur(media(esM, 'g95')), eur(media(esM, 'gsa'))],
  ...(ant.length ? [[`Media de ${MESES[Number(mesAnt(MES).slice(5)) - 1]}`, eur(media(ant, 'g95')), eur(media(ant, 'gsa'))]] : []),
])}
<p>El precio medio de la gasolina 95 bajó respecto al día anterior en ${diasBaja} de los ${esM.length - 1} días con dato del mes.</p>
<h2>Dónde fue más barato repostar</h2>
<p>Entre la provincia más barata y la más cara hubo <strong>${cent(dif)} céntimos por litro</strong> de diferencia en la media del mes: unos ${nf(dif * 50, 2)} € en un depósito de 50 litros.</p>
${tabla(['', 'Gasolina 95 (media del mes)', 'Diésel (media del mes)'], [0, 1, 2].map((i) => [`${i + 1}.ª más barata`, `${b95[i].nombre}: ${eur(b95[i].m95)}`, `${bGsa[i].nombre}: ${eur(bGsa[i].mGsa)}`]).concat([0, 1, 2].map((i) => [`${i + 1}.ª más cara`, `${b95.at(-1 - i).nombre}: ${eur(b95.at(-1 - i).m95)}`, `${bGsa.at(-1 - i).nombre}: ${eur(bGsa.at(-1 - i).mGsa)}`])))}
<p>La gasolinera más barata de tu zona hoy, con su dirección y precio, en ${ext('https://repostabarato.iaencrudo.es/', 'RepostaBarato')}.</p>
<h2>Las 52 provincias</h2>
${tabla(['Provincia', 'Gasolina 95, media', `Gasolina 95, ${fechaLarga(fin.fecha)}`, 'Diésel, media', 'Cambio de la gasolina en el mes'], b95.map((p) => [esc(p.nombre), eur(p.m95), eur(p.b95), eur(p.mGsa), `${signo(p.d95)}${cent(p.d95)} cént.`]))}
<h2>Cómo se ha calculado</h2>
<p>Cada mañana, RepostaBarato descarga el listado oficial de precios de todas las gasolineras de España que publica el Ministerio para la Transición Ecológica y el Reto Demográfico y guarda la media simple de las estaciones de cada provincia y de España. La «media del mes» es la media de esos valores diarios. Es una media por gasolinera, no por litro vendido. Los precios incluyen impuestos. Si algún día no se pudo descargar el listado, ese día no cuenta.</p>
<p>Fuente: ${ext('https://geoportalgasolineras.es/', 'Geoportal de Hidrocarburos, Ministerio para la Transición Ecológica')}. Más detalles en <a href="/como-hacemos-este-contenido">cómo hacemos este contenido</a>.</p>
${faqHtml(preguntas)}`;
    escribir(`informes${ruta.slice(9)}.html`, pagina({ ruta, titulo, h1, descripcion, ogDescripcion: descripcion, tipo: 'Article', cuerpo, ld: [articulo(h1, `https://iaencrudo.es${ruta}`, descripcion, fechaPub(MES)), faqLd(preguntas)] }));
    INFORMES.push({ ruta, h1, grupo: grupoDe(MES), resumen: `La gasolina 95 ${verbo(d95)} ${cent(d95)} céntimos (de ${eur(ini.g95)} a ${eur(fin.g95)}) y el diésel ${cent(dGsa)}. Provincias más baratas y más caras.` });
  }

  // Luz
  const luz = JSON.parse(readFileSync(`${AHORRO}/src/data/luz-mensual.json`, 'utf8'));
  const IMP = 1.0511269632 * 1.21;
  const kwh = (x) => `${nf(x * IMP, 4)} €/kWh`;
  const hora = (h) => `${String(h).padStart(2, '0')}:00`;
  const m = (id) => luz.meses.find((x) => x.mes === id);
  for (const L of luz.meses.filter((x) => x.mes >= DESDE && x.completo)) {
    const MES = L.mes, n = nomMes(MES), prev = m(mesAnt(MES)), haceAnio = m(mesAnt(MES, 12));
    const varA = haceAnio ? (L.media / haceAnio.media - 1) * 100 : null;
    const ruta = `/informes/luz-${n.replace(' de ', '-')}`;
    const h1 = `El precio de la luz en ${n}`;
    const titulo = varA != null ? `Precio de la luz en ${n}: ${signo(varA)}${nf(Math.abs(varA), 0)} % que hace un año` : `Precio de la luz en ${n}`;
    const descripcion = `El PVPC costó de media ${kwh(L.media)} con impuestos en ${n}${varA != null ? `, un ${nf(Math.abs(varA), 0)} % ${varA >= 0 ? 'más' : 'menos'} que un año antes` : ''}. Horas y días más baratos, con datos de REE.`;
    const preguntas = [
      { q: `¿Cuánto costó la luz en ${n}?`, a: `El término de energía del PVPC costó de media ${kwh(L.media)} con impuestos (${nf(L.media, 4)} €/kWh sin impuestos), según los precios por horas de Red Eléctrica.` },
      ...(varA != null ? [{ q: '¿Es más cara la luz que hace un año?', a: `${varA >= 0 ? 'Sí' : 'No'}: ${n} fue un ${nf(Math.abs(varA), 0)} % ${varA >= 0 ? 'más caro' : 'más barato'} que ${nomMes(haceAnio.mes)} (${kwh(haceAnio.media)}).` }] : []),
      { q: `¿A qué hora fue más barata la luz en ${n}?`, a: `A las ${hora(L.horaBarata)}, con una media de ${kwh(L.precioHoraBarata)}. La más cara, a las ${hora(L.horaCara)}: ${kwh(L.precioHoraCara)}.` },
    ];
    const cuerpo = `<p class="fecha">Publicado el ${fechaLarga(fechaPub(MES))} de ${fechaPub(MES).slice(0, 4)} · ${L.dias} días con datos</p>
<p><strong>La luz del PVPC (la tarifa regulada) costó de media ${kwh(L.media)} con impuestos en ${n}</strong>${varA != null ? `, un ${nf(Math.abs(varA), 0)} % ${varA >= 0 ? 'más' : 'menos'} que un año antes` : ''}${prev ? ` y un ${nf(Math.abs((L.media / prev.media - 1) * 100), 0)} % ${L.media >= prev.media ? 'más' : 'menos'} que el mes anterior` : ''}. Para un hogar que gasta unos 270 kWh al mes, solo la energía sale por unos ${nf(L.media * IMP * 270, 2)} €.</p>
<h2>El mes en cifras</h2>
${tabla(['', 'Sin impuestos', 'Con impuestos'], [
  ['Media del mes', `${nf(L.media, 4)} €/kWh`, kwh(L.media)],
  [`Hora más barata (${hora(L.horaBarata)})`, `${nf(L.precioHoraBarata, 4)} €/kWh`, kwh(L.precioHoraBarata)],
  [`Hora más cara (${hora(L.horaCara)})`, `${nf(L.precioHoraCara, 4)} €/kWh`, kwh(L.precioHoraCara)],
  [`Día más barato (${fechaLarga(L.diaBarato.fecha)})`, `${nf(L.diaBarato.media, 4)} €/kWh`, kwh(L.diaBarato.media)],
  [`Día más caro (${fechaLarga(L.diaCaro.fecha)})`, `${nf(L.diaCaro.media, 4)} €/kWh`, kwh(L.diaCaro.media)],
])}
<p>Entre la hora más barata y la más cara hubo una diferencia del ${nf((L.precioHoraCara / L.precioHoraBarata - 1) * 100, 0)} %. Poner la lavadora o el lavavajillas a las ${hora(L.horaBarata)} en lugar de a las ${hora(L.horaCara)} es lo que más baja la factura con el PVPC.</p>
<h2>Los últimos 13 meses</h2>
${tabla(['Mes', 'Media con impuestos', 'Hora más barata', 'Hora más cara'], luz.meses.filter((x) => x.mes <= MES).slice(-13).map((x) => [nomMes(x.mes), kwh(x.media), hora(x.horaBarata), hora(x.horaCara)]))}
<h2>Cómo se ha calculado</h2>
<p>Se usa el término de energía del PVPC 2.0TD (con peajes y cargos) que publica Red Eléctrica para cada hora. La media del mes es la media de todas sus horas. «Con impuestos» suma el Impuesto Especial sobre la Electricidad (5,11269632 %) y el IVA del 21 %. No incluye el término de potencia ni el alquiler del contador. El precio de cada hora de hoy está en ${ext('https://ahorroluz.iaencrudo.es/precio-luz-hoy', 'AhorroLuz')}.</p>
<p>Fuente: ${ext(luz.url, 'Red Eléctrica de España (REE)')}.</p>
${faqHtml(preguntas)}`;
    escribir(`informes${ruta.slice(9)}.html`, pagina({ ruta, titulo, h1, descripcion, ogDescripcion: descripcion, tipo: 'Article', cuerpo, ld: [articulo(h1, `https://iaencrudo.es${ruta}`, descripcion, fechaPub(MES)), faqLd(preguntas)] }));
    INFORMES.push({ ruta, h1, grupo: grupoDe(MES), resumen: `PVPC medio de ${kwh(L.media)} con impuestos${varA != null ? `, un ${nf(Math.abs(varA), 0)} % ${varA >= 0 ? 'más' : 'menos'} que hace un año` : ''}. Horas y días más baratos.` });
  }
}

// ---------------------------------------------------------------- 8. Estudio: ¿qué día de la semana es más barata la gasolina? (se actualiza en cada ejecución)
{
  const { PROVINCIAS, slug } = await import(`${REPOSTA}/src/data/lugares.mjs`);
  const nombreProv = Object.fromEntries(PROVINCIAS.map((p) => [slug(p.nombre), p.nombre]));
  const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
  const filas = leerHistorico().trim().split('\n').slice(1).map((l) => { const [fecha, tipo, s, g95, gsa] = l.split(','); return { fecha, tipo, slug: s, g95: Number(g95), gsa: Number(gsa) }; });
  const dow = (f) => (new Date(`${f}T12:00:00Z`).getUTCDay() + 6) % 7;
  // Desviación de cada día frente a la media de los 7 días centrados en él (quita la tendencia del mes).
  // Se descartan las ventanas con un salto de más de 5 céntimos de un día a otro (dato oficial anómalo, como el 1-oct-2026).
  const analiza = (serie, k) => {
    const fs = Object.keys(serie).sort();
    const res = DIAS.map(() => []);
    for (let i = 3; i < fs.length - 3; i++) {
      const w = fs.slice(i - 3, i + 4).map((f) => serie[f][k]);
      if (w.some((v, j) => j && Math.abs(v - w[j - 1]) > 0.05)) continue;
      res[dow(fs[i])].push((serie[fs[i]][k] - w.reduce((a, x) => a + x, 0) / 7) * 100);
    }
    return res.map((v) => ({ media: v.reduce((a, x) => a + x, 0) / v.length, bajo: v.filter((x) => x < 0).length, n: v.length }));
  };
  const serieDe = (tipo, sl) => Object.fromEntries(filas.filter((f) => f.tipo === tipo && (!sl || f.slug === sl)).map((f) => [f.fecha, f]));
  const es = serieDe('es');
  const fechas = Object.keys(es).sort();
  const a95 = analiza(es, 'g95'), aGsa = analiza(es, 'gsa');
  const orden = (a) => a.map((x, i) => ({ ...x, i })).sort((x, y) => x.media - y.media);
  const o95 = orden(a95), oGsa = orden(aGsa);
  const mejor = o95[0], peor = o95.at(-1);
  const difDep = (peor.media - mejor.media) / 100 * 50;
  const provs = [...new Set(filas.filter((f) => f.tipo === 'provincia').map((f) => f.slug))];
  const cuenta = DIAS.map(() => 0);
  for (const sl of provs) { const a = analiza(serieDe('provincia', sl), 'g95'); cuenta[orden(a)[0].i]++; }
  const ultimo = fechas.at(-1);
  const hoyProv = filas.filter((f) => f.tipo === 'provincia' && f.fecha === ultimo).sort((a, b) => a.g95 - b.g95);
  const difProv = (hoyProv.at(-1).g95 - hoyProv[0].g95) * 50;
  const semanas = Math.round(fechas.length / 7);
  const ruta = '/informes/dia-mas-barato-gasolina';
  const h1 = '¿Qué día de la semana es más barata la gasolina?';
  const titulo = `Qué día es más barata la gasolina: el ${DIAS[mejor.i]}`;
  const descripcion = `Con ${fechas.length} días de precios oficiales, el ${DIAS[mejor.i]} es el día más barato para repostar, pero solo ahorras ${nf(difDep, 2)} € por depósito. Lo que de verdad cuenta.`;
  const preguntas = [
    { q: '¿Qué día es más barato echar gasolina?', a: `Con los precios oficiales de cada mañana desde el ${fechaLarga(fechas[0])} de ${fechas[0].slice(0, 4)}, el ${DIAS[mejor.i]}: la gasolina 95 está de media ${nf(Math.abs(mejor.media), 2)} céntimos por debajo de la media de su semana. Es el día más barato en ${cuenta[mejor.i]} de las ${provs.length} provincias.` },
    { q: '¿Cuánto se ahorra repostando el día más barato?', a: `Poco: entre el ${DIAS[mejor.i]} y el ${DIAS[peor.i]} hay unos ${nf(peor.media - mejor.media, 2)} céntimos por litro, ${nf(difDep, 2)} € en un depósito de 50 litros. Elegir bien la gasolinera ahorra mucho más.` },
    { q: '¿Es verdad que los lunes la gasolina es más barata?', a: `Con nuestros datos, no: el lunes la gasolina 95 está ${a95[0].media >= 0 ? `${nf(a95[0].media, 2)} céntimos por encima` : `${nf(-a95[0].media, 2)} céntimos por debajo`} de la media de su semana. Los precios de los lunes son los que usa la Unión Europea para su boletín semanal, y por eso a veces se dice que las gasolineras los bajan ese día.` },
  ];
  const cuerpo = `<p class="fecha">Publicado el 17 de diciembre de 2026 · actualizado con datos hasta el ${fechaLarga(ultimo)} de ${ultimo.slice(0, 4)} (${fechas.length} días)</p>
<p><strong>El día más barato para echar gasolina es el ${DIAS[mejor.i]}, pero la diferencia es tan pequeña que casi no importa:</strong> ${nf(peor.media - mejor.media, 2)} céntimos por litro frente al día más caro (el ${DIAS[peor.i]}), unos ${nf(difDep, 2)} € en un depósito de 50 litros. En cambio, entre la provincia más barata y la más cara hay hoy ${nf(difProv, 2)} € por depósito, y dentro de una misma ciudad la diferencia entre gasolineras suele ser todavía mayor.</p>
<h2>El resultado, día a día</h2>
<p>Cada cifra es cuánto se separa, de media, el precio de ese día de la media de los 7 días que lo rodean. Así no cuenta si el precio general estaba subiendo o bajando esas semanas. Negativo = más barato que su semana.</p>
${tabla(['Día', 'Gasolina 95', 'Semanas por debajo de su media', 'Diésel', 'Provincias donde es el día más barato (gasolina 95)'], DIAS.map((d, i) => [d[0].toUpperCase() + d.slice(1), `${a95[i].media < 0 ? '−' : '+'}${nf(Math.abs(a95[i].media), 2)} cént.`, `${a95[i].bajo} de ${a95[i].n}`, `${aGsa[i].media < 0 ? '−' : '+'}${nf(Math.abs(aGsa[i].media), 2)} cént.`, String(cuenta[i])]))}
<p>El ${DIAS[mejor.i]} salió por debajo de la media de su semana en ${mejor.bajo} de ${mejor.n} semanas, y es el día más barato en ${cuenta[mejor.i]} de las ${provs.length} provincias, así que no es casualidad de una semana concreta. En el diésel pasa algo parecido: el más barato es el ${DIAS[oGsa[0].i]} y el más caro, el ${DIAS[oGsa.at(-1).i]}, con ${nf(oGsa.at(-1).media - oGsa[0].media, 2)} céntimos de diferencia.</p>
<h2>Entonces, ¿qué ahorra de verdad?</h2>
${tabla(['Qué haces', 'Ahorro en 50 litros de gasolina 95'], [
  [`Repostar el ${DIAS[mejor.i]} en vez del ${DIAS[peor.i]}`, `${nf(difDep, 2)} €`],
  [`Repostar en ${nombreProv[hoyProv[0].slug] ?? hoyProv[0].slug} en vez de en ${nombreProv[hoyProv.at(-1).slug] ?? hoyProv.at(-1).slug} (media de la provincia, ${fechaLarga(ultimo)})`, `${nf(difProv, 2)} €`],
])}
<p>La diferencia entre gasolineras de una misma ciudad la puedes ver con su dirección y su precio de hoy en ${ext('https://repostabarato.iaencrudo.es/', 'RepostaBarato')}. Cómo ha cambiado el precio mes a mes, en los informes de <a href="/informes/gasolina-noviembre-2026">gasolina de noviembre</a> y siguientes.</p>
<h2>Cómo se ha calculado</h2>
<p>Cada mañana, RepostaBarato guarda la media de los precios de todas las gasolineras de España y de cada provincia que publica el ${ext('https://geoportalgasolineras.es/', 'Ministerio para la Transición Ecológica')}. Para cada día se calcula la diferencia con la media de los 7 días centrados en él (3 antes y 3 después) y se hace la media por día de la semana. Se descartan las semanas con un salto de más de 5 céntimos de un día para otro, como la bajada de 11 céntimos del 1 de octubre de 2026 en el dato oficial, que no tiene explicación conocida.</p>
<p>Límites: son precios de primera hora de la mañana, así que no recogen cambios a lo largo del día; es una media por gasolinera, no por litro vendido; y con ${semanas} semanas de datos el resultado puede cambiar. Esta página se actualiza con los datos nuevos.</p>
${faqHtml(preguntas)}`;
  escribir('informes/dia-mas-barato-gasolina.html', pagina({ ruta, titulo, h1, descripcion, ogDescripcion: descripcion, tipo: 'Article', cuerpo, ld: [{ ...articulo(h1, `https://iaencrudo.es${ruta}`, descripcion, '2026-12-17'), dateModified: ultimo }, faqLd(preguntas)] }));
  INFORMES.push({ ruta, h1, grupo: 'Estudios', resumen: `El ${DIAS[mejor.i]} es el más barato en ${cuenta[mejor.i]} de ${provs.length} provincias, pero solo ahorra ${nf(difDep, 2)} € por depósito. Lo que de verdad cuenta.` });
}

// ---------------------------------------------------------------- 9. Estudio: ¿a qué hora es más barata la luz? (36 meses)
{
  const luz = JSON.parse(readFileSync(`${AHORRO}/src/data/luz-mensual.json`, 'utf8'));
  const IMP = 1.0511269632 * 1.21;
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const nom = (m) => `${MESES[Number(m.slice(5)) - 1]} de ${m.slice(0, 4)}`;
  const hora = (h) => `${String(h).padStart(2, '0')}:00`;
  const ms = luz.meses.filter((m) => m.completo);
  const porMes = MESES.map((_, i) => ms.filter((m) => Number(m.mes.slice(5)) === i + 1));
  // Hora que más veces salió; si empatan, la del año más reciente.
  const moda = (arr) => { const c = {}; arr.forEach((x) => (c[x] = (c[x] ?? 0) + 1)); const max = Math.max(...Object.values(c)); return [...arr].reverse().find((x) => c[x] === max); };
  const resumen = porMes.map((v, i) => ({ mes: MESES[i], barata: moda(v.map((m) => m.horaBarata)), cara: moda(v.map((m) => m.horaCara)), n: v.length, noche: v.reduce((a, m) => a + m.noche, 0) / v.length, tarde: v.reduce((a, m) => a + m.tarde, 0) / v.length }));
  const deMadrugada = resumen.filter((r) => r.barata < 8).map((r) => r.mes);
  const aMediodia = resumen.filter((r) => r.barata >= 12 && r.barata <= 16).map((r) => r.mes);
  const ult = ms.at(-1);
  const ahorroLav = (ult.tarde - ult.noche) * IMP; // €/kWh
  const y = (a) => (a.length > 1 ? `${a.slice(0, -1).join(', ')} y ${a.at(-1)}` : a[0]);
  const ruta = '/informes/hora-mas-barata-luz';
  const h1 = '¿A qué hora es más barata la luz? Depende del mes';
  const titulo = `Hora más barata de la luz: ${ms.length} meses de datos del PVPC`;
  const descripcion = `En ${y(deMadrugada)} la hora más barata del PVPC suele ser de madrugada; el resto del año, a mediodía, por la solar. ${ms.length} meses de precios de REE.`;
  const preguntas = [
    { q: '¿Cuál es la hora más barata de la luz?', a: `Depende del mes. Con ${ms.length} meses de precios del PVPC, en ${y(deMadrugada)} suele ser de madrugada (sobre las ${hora(resumen.find((r) => r.barata < 8).barata)}), y de ${aMediodia[0]} a ${aMediodia.at(-1)}, a mediodía (sobre las 14:00 o 15:00), cuando más producen las placas solares.` },
    { q: '¿Y la hora más cara?', a: `Casi siempre por la tarde-noche, entre las ${hora(Math.min(...resumen.map((r) => r.cara)))} y las ${hora(Math.max(...resumen.map((r) => r.cara)))}, cuando se pone el sol y sube el consumo.` },
    { q: '¿Cuánto ahorro si pongo la lavadora de noche?', a: `En ${nom(ult.mes)}, el kWh de las horas de 0 a 8 costó de media ${nf(ult.noche * IMP, 4)} € con impuestos y el de 18 a 22, ${nf(ult.tarde * IMP, 4)} €. Una lavadora de 1 kWh ahorra unos ${nf(ahorroLav * 100, 0)} céntimos por lavado; unos ${nf(ahorroLav * 200, 0)} € al año con 200 lavados. Solo si tienes el PVPC: en el mercado libre con precio fijo, la hora no cambia nada.` },
  ];
  const cuerpo = `<p class="fecha">Publicado el 17 de diciembre de 2026 · ${ms.length} meses completos, de ${nom(ms[0].mes)} a ${nom(ult.mes)}</p>
<p><strong>La hora más barata de la luz no es siempre la misma:</strong> con los precios del PVPC de Red Eléctrica de los últimos ${ms.length} meses, en ${y(deMadrugada)} lo más barato suele ser la madrugada, y el resto del año, el mediodía, porque las placas solares inundan el mercado de energía barata. La hora más cara casi no cambia: la tarde-noche, entre las 18:00 y las 21:00.</p>
<h2>La hora más barata y la más cara, mes a mes</h2>
<p>Para cada mes del año, la hora que más veces fue la más barata (y la más cara) en los ${Math.min(...resumen.map((r) => r.n))}–${Math.max(...resumen.map((r) => r.n))} años con datos, y la media de las horas de noche (0 a 8) y de tarde (18 a 22), con impuestos.</p>
${tabla(['Mes', 'Hora más barata', 'Hora más cara', 'Noche (0–8 h)', 'Tarde (18–22 h)'], resumen.map((r) => [r.mes[0].toUpperCase() + r.mes.slice(1), hora(r.barata), hora(r.cara), `${nf(r.noche * IMP, 4)} €/kWh`, `${nf(r.tarde * IMP, 4)} €/kWh`]))}
<h2>Los ${ms.length} meses, uno a uno</h2>
${tabla(['Mes', 'Media con impuestos', 'Hora más barata', 'Hora más cara'], [...ms].reverse().map((m) => [nom(m.mes), `${nf(m.media * IMP, 4)} €/kWh`, hora(m.horaBarata), hora(m.horaCara)]))}
<h2>Qué hacer con esto</h2>
<ul>
<li><strong>De ${aMediodia[0]} a ${aMediodia.at(-1)}:</strong> lavadora, lavavajillas, horno o cargar el coche, a primera hora de la tarde (13:00–16:00). Es cuando más baja el precio, y también lo más cómodo.</li>
<li><strong>En ${y(deMadrugada)}:</strong> suele ganar la madrugada. Si tu lavadora tiene inicio diferido, prográmala para las 3:00 o las 4:00.</li>
<li><strong>Todo el año:</strong> evita la franja de 19:00 a 21:00 para lo que gaste mucho.</li>
</ul>
<p>Esto solo vale si tienes la tarifa regulada (PVPC). El precio de cada hora de hoy y de mañana está en ${ext('https://ahorroluz.iaencrudo.es/', 'AhorroLuz')}, y el resumen de cada mes, en los informes de <a href="/informes/luz-noviembre-2026">luz de noviembre</a> y siguientes.</p>
<h2>Cómo se ha calculado</h2>
<p>Se usa el término de energía del PVPC 2.0TD (con peajes y cargos) que publica ${ext(luz.url, 'Red Eléctrica de España')} para cada hora. Para cada mes se busca la hora con el precio medio más bajo y la más alta; para cada mes del año se da la hora que más veces salió. «Con impuestos» suma el Impuesto Especial sobre la Electricidad (5,11269632 %) y el IVA del 21 %. No incluye el término de potencia ni el alquiler del contador.</p>
${faqHtml(preguntas)}`;
  escribir('informes/hora-mas-barata-luz.html', pagina({ ruta, titulo, h1, descripcion, ogDescripcion: descripcion, tipo: 'Article', cuerpo, ld: [{ ...articulo(h1, `https://iaencrudo.es${ruta}`, descripcion, '2026-12-17'), dateModified: luz.actualizado?.slice(0, 10) ?? '2026-12-17' }, faqLd(preguntas)] }));
  INFORMES.push({ ruta, h1, grupo: 'Estudios', resumen: `De madrugada en ${y(deMadrugada)}; a mediodía el resto del año. ${ms.length} meses de precios del PVPC.` });
}


// ---------------------------------------------------------------- 10. Estudio: la luz en 2026 frente a 2024 y 2025 (PVPC de REE)
{
  const luz = JSON.parse(readFileSync(`${AHORRO}/src/data/luz-mensual.json`, 'utf8'));
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  // Año fijo: la página es /informes/precio-luz-2026. Para 2027 se hace otro estudio cuando haya meses completos.
  const ANIO = '2026';
  const anios = ['2024', '2025', ANIO];
  const de = (a) => luz.meses.filter((m) => m.completo && m.mes.startsWith(a));
  // Se comparan los mismos meses completos del año en curso en los tres años.
  const meses = de(ANIO).map((m) => m.mes.slice(5));
  const media = (a, campo = 'media') => { const v = de(a).filter((m) => meses.includes(m.mes.slice(5))); return v.reduce((x, m) => x + m[campo] * m.dias, 0) / v.reduce((x, m) => x + m.dias, 0); };
  const medias = Object.fromEntries(anios.map((a) => [a, media(a)]));
  const pct = (a, b) => `${a >= b ? '+' : '−'}${nf(Math.abs((a / b - 1) * 100), 0)} %`;
  const mes = (a, mm) => luz.meses.find((m) => m.mes === `${a}-${mm}` && m.completo);
  const ult = de(ANIO).at(-1);
  const mmUlt = ult.mes.slice(5);
  const antUlt = mes(String(Number(ANIO) - 1), mmUlt);
  const carosAnio = de(ANIO).filter((m) => anios.slice(0, -1).every((a) => { const o = mes(a, m.mes.slice(5)); return o && m.media > o.media; })).map((m) => MESES[Number(m.mes.slice(5)) - 1]);
  const primerSemestre = de(ANIO).filter((m) => Number(m.mes.slice(5)) <= 6);
  const segundo = de(ANIO).filter((m) => Number(m.mes.slice(5)) >= 7);
  const mediaDe = (v) => v.reduce((x, m) => x + m.media * m.dias, 0) / v.reduce((x, m) => x + m.dias, 0);
  const parcial = luz.meses.find((m) => !m.completo && m.mes.startsWith(ANIO));
  const nochesCaras = de(ANIO).filter((m) => m.noche > m.media).map((m) => MESES[Number(m.mes.slice(5)) - 1]);
  const y = (a) => (a.length > 1 ? `${a.slice(0, -1).join(', ')} y ${a.at(-1)}` : a[0] ?? '');
  const rango = `${MESES[Number(meses[0]) - 1]} a ${MESES[Number(meses.at(-1)) - 1]}`;
  const kwh = (v) => `${nf(v, 4)} €`;
  const c100 = (v) => `${nf(v * 100, 2)} €`;
  const cuanto = (a, b) => `un ${nf(Math.abs((a / b - 1) * 100), 0)} % ${a >= b ? 'más' : 'menos'}`;
  const ruta = `/informes/precio-luz-${ANIO}`;
  const h1 = `Precio de la luz en ${ANIO}: cuánto ha subido frente a ${anios[0]} y ${anios[1]}`;
  const titulo = `Precio de la luz en ${ANIO} frente a ${anios[0]} y ${anios[1]} (PVPC)`;
  const descripcion = `El kWh del PVPC de ${rango} de ${ANIO} costó ${kwh(medias[ANIO])} de media sin impuestos, ${cuanto(medias[ANIO], medias[anios[1]])} que en ${anios[1]}. Mes a mes, datos de REE.`;
  const preguntas = [
    { q: `¿Ha subido la luz en ${ANIO}?`, a: `Sí. De ${rango}, el término de energía del PVPC costó de media ${kwh(medias[ANIO])} por kWh sin impuestos, ${cuanto(medias[ANIO], medias[anios[1]])} que en los mismos meses de ${anios[1]} (${kwh(medias[anios[1]])}) y ${cuanto(medias[ANIO], medias[anios[0]])} que en ${anios[0]} (${kwh(medias[anios[0]])}).` },
    { q: `¿Cuál ha sido el mes más caro de ${ANIO}?`, a: (() => { const m = [...de(ANIO)].sort((a, b) => b.media - a.media)[0]; return `${MESES[Number(m.mes.slice(5)) - 1][0].toUpperCase() + MESES[Number(m.mes.slice(5)) - 1].slice(1)}, con ${kwh(m.media)} por kWh de media sin impuestos. El día más caro de ese mes fue el ${Number(m.diaCaro.fecha.slice(8))}.`; })() },
    { q: '¿Cuánto más pago por cada 100 kWh?', a: `En ${MESES[Number(mmUlt) - 1]} de ${ANIO}, 100 kWh de energía con el PVPC costaron unos ${c100(ult.media)} sin impuestos${antUlt ? `, frente a ${c100(antUlt.media)} en ${MESES[Number(mmUlt) - 1]} de ${Number(ANIO) - 1}` : ''}. Es solo la energía y sin impuestos: la factura suma la potencia contratada, el alquiler del contador, el impuesto eléctrico y el IVA.` },
  ];
  const cuerpo = `<p class="fecha">Publicado el 17 de diciembre de 2026 · meses completos de ${rango} de ${anios.join(', ')}</p>
<p><strong>La luz con tarifa regulada (PVPC) ha sido más cara en ${ANIO}:</strong> de ${rango}, el kWh costó de media <strong>${kwh(medias[ANIO])}</strong> sin impuestos, ${cuanto(medias[ANIO], medias[anios[1]])} que en ${anios[1]} y ${cuanto(medias[ANIO], medias[anios[0]])} que en ${anios[0]}. Pero la subida no fue pareja: el primer semestre fue de ${kwh(mediaDe(primerSemestre))} y el segundo, de ${kwh(mediaDe(segundo))}.</p>
<h2>Mes a mes, los tres años</h2>
<p>Precio medio del término de energía del PVPC 2.0TD sin impuestos, en euros por kWh. ${carosAnio.length ? `En ${y(carosAnio)} de ${ANIO} el precio fue el más alto de los tres años.` : ''}</p>
${tabla(['Mes', ...anios, `${ANIO} frente a ${anios[1]}`], meses.map((mm) => [MESES[Number(mm) - 1][0].toUpperCase() + MESES[Number(mm) - 1].slice(1), ...anios.map((a) => (mes(a, mm) ? kwh(mes(a, mm).media) : '—')), mes(anios[1], mm) ? pct(mes(ANIO, mm).media, mes(anios[1], mm).media) : '—']))}
${parcial ? `<p>Diciembre de ${ANIO} va, hasta el ${Number(luz.actualizado.slice(8, 10))}, en ${kwh(parcial.media)} por kWh; como el mes no ha terminado, no entra en las medias.</p>` : ''}
<h2>Por qué importa la hora (y por qué ha cambiado)</h2>
<p>En ${ANIO} la noche ya no siempre es lo más barato: en ${y(nochesCaras)}, el kWh de 0 a 8 h salió más caro que la media del día, sobre todo porque a mediodía la energía solar baja el precio. Qué hora conviene en cada mes, en el estudio <a href="/informes/hora-mas-barata-luz">¿a qué hora es más barata la luz?</a></p>
<h2>Cuánto supone en euros</h2>
${tabla(['Año', `Media de ${rango}`, 'Por cada 100 kWh de energía'], anios.map((a) => [a, `${kwh(medias[a])}/kWh`, c100(medias[a])]))}
<p>Es solo la energía y sin impuestos. La factura suma el término de potencia y el alquiler del contador, que no dependen de lo que gastes, el impuesto eléctrico y el IVA; el bono social descuenta un porcentaje a quien lo tiene. El precio de cada hora de hoy y de mañana está en ${ext('https://ahorroluz.iaencrudo.es/', 'AhorroLuz')}; cada mes, en los informes de <a href="/informes/luz-noviembre-2026">luz de noviembre</a> y siguientes.</p>
<h2>Cómo se ha calculado</h2>
<p>Se usa el término de energía del PVPC 2.0TD (con peajes y cargos) que publica ${ext(luz.url, 'Red Eléctrica de España')} para cada hora, recogido por AhorroLuz. La media de cada mes es la de todas sus horas; la de cada año, la de sus meses ponderada por días, solo con los meses completos de ${rango} para comparar lo mismo en los tres años. Las cifras van sin impuestos porque el IVA y el impuesto eléctrico no tuvieron los mismos tipos en los tres años: con impuestos, la comparación mezclaría el precio de la energía con los cambios fiscales. Límites: es el precio de la tarifa regulada; en el mercado libre cada contrato tiene su precio.</p>
${faqHtml(preguntas)}`;
  escribir(`informes/precio-luz-${ANIO}.html`, pagina({ ruta, titulo, h1, descripcion, ogDescripcion: descripcion, tipo: 'Article', cuerpo, ld: [{ ...articulo(h1, `https://iaencrudo.es${ruta}`, descripcion, '2026-12-17'), dateModified: luz.actualizado?.slice(0, 10) ?? '2026-12-17' }, faqLd(preguntas)] }));
  INFORMES.push({ ruta, h1, grupo: 'Estudios', resumen: `De ${rango}, ${kwh(medias[ANIO])} por kWh sin impuestos: ${cuanto(medias[ANIO], medias[anios[1]])} que en ${anios[1]}.` });
}

// ---------------------------------------------------------------- Índice
{
  const descripcion = 'Informes con datos oficiales: gasolina, luz, vivienda, IPC, paro, festivos y elecciones, con tablas por provincia y cómo se calcula cada cifra.';
  const MESN = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const clave = (g) => { if (g === 'Estudios') return '9999'; const [mes, , anio] = g.toLowerCase().split(' '); return `${anio}-${String(MESN.indexOf(mes) + 1).padStart(2, '0')}`; };
  const grupos = [...new Set(INFORMES.map((i) => i.grupo ?? 'Noviembre de 2026'))].sort((a, b) => clave(b).localeCompare(clave(a)));
  const cuerpo = `<p>Cada mes resumimos lo que dicen los datos oficiales que recogen nuestras webs: qué ha pasado con el precio de la gasolina, de la luz y de la vivienda, cómo quedan los festivos y otros datos que afectan al bolsillo. Cada informe lleva tablas por provincia o comunidad, la fuente oficial enlazada y la explicación de cómo se calcula cada cifra, con sus límites.</p>
<p>No son noticias copiadas: las cifras se calculan con los datos que nuestras webs descargan cada día de los organismos públicos (el Ministerio para la Transición Ecológica, Red Eléctrica, el BOE, el Ministerio de Vivienda, el INE, el SEPE y el Ministerio del Interior). Si encuentras un error, escríbenos desde <a href="/contacto">contacto</a> y lo corregimos indicando la fecha.</p>
${grupos.map((g) => `<h2>${g}</h2>
<ul>${INFORMES.filter((i) => (i.grupo ?? 'Noviembre de 2026') === g).map((i) => `<li><a href="${i.ruta}">${esc(i.h1)}</a>. ${esc(CERRADOS[`informes${i.ruta.slice(9)}.html`] ?? i.resumen)}</li>`).join('')}</ul>`).join('\n')}
<h2>Qué datos usamos</h2>
<ul><li><strong>Carburantes:</strong> precios de todas las gasolineras de España del Geoportal de Hidrocarburos, guardados cada mañana por RepostaBarato.</li><li><strong>Luz:</strong> PVPC por horas de Red Eléctrica de España, recogido por AhorroLuz.</li><li><strong>Festivos:</strong> resolución anual del BOE y boletines de cada comunidad, recogidos por Vacacionable.</li><li><strong>Vivienda:</strong> valor tasado del Ministerio de Vivienda y Agenda Urbana y alquiler del SERPAVI, recogidos por ViviendaClara.</li><li><strong>Precios y empleo:</strong> IPC del INE y paro registrado del SEPE, recogidos por CapitalPráctico.</li><li><strong>Elecciones:</strong> escrutinio provisional del Ministerio del Interior, recogido por Elecciones al Día.</li></ul>
<p>Cómo los recogemos y sus límites, en <a href="/como-hacemos-este-contenido">cómo hacemos este contenido</a>.</p>`;
  escribir('informes/index.html', pagina({ ruta: '/informes/', titulo: 'Informes mensuales con datos oficiales | IA en Crudo', h1: 'Informes con datos oficiales', descripcion, ogDescripcion: descripcion, tipo: 'CollectionPage', cuerpo }));
}

export const RUTAS_INFORMES = ['/informes/', ...INFORMES.map((i) => i.ruta)];
console.log('Informes generados:', RUTAS_INFORMES.join(', '));
