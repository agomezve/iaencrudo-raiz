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

const RAIZ = new URL('..', import.meta.url);
const escribir = (archivo, html) => {
  const url = new URL(archivo, RAIZ);
  mkdirSync(new URL('.', url), { recursive: true });
  writeFileSync(url, html);
};
const H = homedir();
const REPOSTA = process.env.REPOSTA ?? `${H}/Desktop/repostabarato`;
const AHORRO = process.env.AHORRO ?? `${H}/Desktop/webs/ahorro-web`;
const ELECCIONES = process.env.ELECCIONES ?? `${H}/Desktop/webs/elecciones-web`;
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

// ---------------------------------------------------------------- Índice
{
  const descripcion = 'Informes mensuales de IA en Crudo con datos oficiales: precio de la gasolina y del diésel, precio de la luz y elecciones, con tablas por provincia.';
  const cuerpo = `<p>Cada mes resumimos lo que han dicho los datos oficiales que recogen nuestras webs: qué ha pasado con el precio de la gasolina, de la luz y otros datos que afectan al bolsillo, con tablas por provincia y la explicación de cómo se calcula cada cifra.</p>
<h2>Noviembre de 2026</h2>
<ul>${INFORMES.map((i) => `<li><a href="${i.ruta}">${esc(i.h1)}</a>. ${esc(i.resumen)}</li>`).join('')}</ul>
<p>Las cifras salen del Ministerio para la Transición Ecológica, Red Eléctrica y el Ministerio del Interior. Cómo las recogemos y sus límites, en <a href="/como-hacemos-este-contenido">cómo hacemos este contenido</a>.</p>`;
  escribir('informes/index.html', pagina({ ruta: '/informes/', titulo: 'Informes mensuales con datos oficiales | IA en Crudo', h1: 'Informes con datos oficiales', descripcion, ogDescripcion: descripcion, tipo: 'CollectionPage', cuerpo }));
}

export const RUTAS_INFORMES = ['/informes/', ...INFORMES.map((i) => i.ruta)];
console.log('Informes generados:', RUTAS_INFORMES.join(', '));
