/*
 * Oficina Digital · propuesta del guion en Word (.docx)
 *
 * Arma un .docx real, sin librerías ni internet: un zip (sin comprimir) con los XML de Word
 * y la imagen del árbol. Se abre en Word, Google Docs y LibreOffice.
 * Marca: encabezado «Horizonts · by ipcom» (texto, mientras llega el logo).
 */
(function () {
  var OD = (window.OD = window.OD || {});

  // ------------------------------------------------------------------ zip (método «store», sin compresión)
  var CRC_T = (function () {
    var t = new Uint32Array(256);
    for (var n = 0; n < 256; n++) {
      var c = n;
      for (var k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })();
  function crc32(b) {
    var c = 0xffffffff;
    for (var i = 0; i < b.length; i++) c = CRC_T[(c ^ b[i]) & 255] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }
  function utf8(s) {
    return new TextEncoder().encode(s);
  }
  function zip(files) {
    var now = new Date();
    var dosTime = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1);
    var dosDate = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
    var parts = [],
      central = [],
      offset = 0;
    files.forEach(function (f) {
      var name = utf8(f.name),
        data = typeof f.data === 'string' ? utf8(f.data) : f.data,
        crc = crc32(data);
      var lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true);
      lh.setUint16(4, 20, true);
      lh.setUint16(6, 0x0800, true); // nombres en UTF-8
      lh.setUint16(8, 0, true); // store
      lh.setUint16(10, dosTime, true);
      lh.setUint16(12, dosDate, true);
      lh.setUint32(14, crc, true);
      lh.setUint32(18, data.length, true);
      lh.setUint32(22, data.length, true);
      lh.setUint16(26, name.length, true);
      lh.setUint16(28, 0, true);
      parts.push(new Uint8Array(lh.buffer), name, data);
      var ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true);
      ch.setUint16(4, 20, true);
      ch.setUint16(6, 20, true);
      ch.setUint16(8, 0x0800, true);
      ch.setUint16(10, 0, true);
      ch.setUint16(12, dosTime, true);
      ch.setUint16(14, dosDate, true);
      ch.setUint32(16, crc, true);
      ch.setUint32(20, data.length, true);
      ch.setUint32(24, data.length, true);
      ch.setUint16(28, name.length, true);
      ch.setUint32(42, offset, true);
      central.push(new Uint8Array(ch.buffer), name);
      offset += 30 + name.length + data.length;
    });
    var cdSize = central.reduce(function (s, p) {
      return s + p.length;
    }, 0);
    var end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, files.length, true);
    end.setUint16(10, files.length, true);
    end.setUint32(12, cdSize, true);
    end.setUint32(16, offset, true);
    var all = parts.concat(central, [new Uint8Array(end.buffer)]);
    var total = all.reduce(function (s, p) {
      return s + p.length;
    }, 0);
    var out = new Uint8Array(total),
      pos = 0;
    all.forEach(function (p) {
      out.set(p, pos);
      pos += p.length;
    });
    return out;
  }

  // ------------------------------------------------------------------ ayudas de WordprocessingML
  var INK = '1F2321',
    INK2 = '5E6562',
    LINE = 'D5DAD7',
    DARK = '151717',
    GREEN = '2BE07A',
    GREEN_INK = '13A957';

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  // un tramo de texto: o = { b, i, color, size (medios puntos), font }
  function r(text, o) {
    o = o || {};
    var pr = '';
    if (o.b) pr += '<w:b/>';
    if (o.i) pr += '<w:i/>';
    if (o.color) pr += '<w:color w:val="' + o.color + '"/>';
    if (o.size) pr += '<w:sz w:val="' + o.size + '"/><w:szCs w:val="' + o.size + '"/>';
    if (o.caps) pr += '<w:caps/>';
    if (o.spacing) pr += '<w:spacing w:val="' + o.spacing + '"/>';
    return '<w:r>' + (pr ? '<w:rPr>' + pr + '</w:rPr>' : '') + '<w:t xml:space="preserve">' + esc(text) + '</w:t></w:r>';
  }
  // un párrafo: runs = texto o lista de r(); o = { style, align, after, before, keep, border (color), shade, indent }
  function p(runs, o) {
    o = o || {};
    if (typeof runs === 'string') runs = r(runs);
    else if (Array.isArray(runs)) runs = runs.join('');
    var pr = '';
    if (o.style) pr += '<w:pStyle w:val="' + o.style + '"/>';
    if (o.keep) pr += '<w:keepNext/>';
    if (o.border) pr += '<w:pBdr><w:left w:val="single" w:sz="24" w:space="10" w:color="' + o.border + '"/></w:pBdr>';
    if (o.shade) pr += '<w:shd w:val="clear" w:color="auto" w:fill="' + o.shade + '"/>';
    if (o.before !== undefined || o.after !== undefined)
      pr += '<w:spacing' + (o.before !== undefined ? ' w:before="' + o.before + '"' : '') + (o.after !== undefined ? ' w:after="' + o.after + '"' : '') + '/>';
    if (o.indent) pr += '<w:ind w:left="' + o.indent + '" w:right="' + (o.indentR || 0) + '"/>';
    if (o.align) pr += '<w:jc w:val="' + o.align + '"/>';
    return '<w:p>' + (pr ? '<w:pPr>' + pr + '</w:pPr>' : '') + runs + '</w:p>';
  }
  // tabla: cols = anchos en twips; rows = listas de celdas (texto o { runs, fill }); head = primera fila oscura
  function table(cols, rows, head) {
    var total = cols.reduce(function (a, b) {
      return a + b;
    }, 0);
    var x =
      '<w:tbl><w:tblPr><w:tblW w:w="' + total + '" w:type="dxa"/>' +
      '<w:tblBorders>' +
      ['top', 'left', 'bottom', 'right', 'insideH', 'insideV']
        .map(function (s) {
          return '<w:' + s + ' w:val="single" w:sz="4" w:space="0" w:color="' + LINE + '"/>';
        })
        .join('') +
      '</w:tblBorders><w:tblLayout w:type="fixed"/>' +
      '<w:tblCellMar><w:top w:w="80" w:type="dxa"/><w:left w:w="120" w:type="dxa"/><w:bottom w:w="80" w:type="dxa"/><w:right w:w="120" w:type="dxa"/></w:tblCellMar>' +
      '</w:tblPr><w:tblGrid>' +
      cols
        .map(function (w) {
          return '<w:gridCol w:w="' + w + '"/>';
        })
        .join('') +
      '</w:tblGrid>';
    rows.forEach(function (row, ri) {
      var isHead = head && ri === 0;
      x += '<w:tr>' + (isHead ? '<w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>' : '<w:trPr><w:cantSplit/></w:trPr>');
      row.forEach(function (cell, ci) {
        var c = typeof cell === 'string' ? { text: cell } : cell;
        var fill = isHead ? DARK : c.fill || (ri % 2 === 0 ? 'F6F8F7' : 'FFFFFF');
        var runs = c.runs || r(c.text, isHead ? { b: true, color: 'FFFFFF', size: 19 } : { size: 19, b: c.b, color: c.color });
        x +=
          '<w:tc><w:tcPr><w:tcW w:w="' + cols[ci] + '" w:type="dxa"/><w:shd w:val="clear" w:color="auto" w:fill="' + fill + '"/></w:tcPr>' +
          p([runs], { after: 0 }) + // runs ya es XML: va en lista para que p() no lo escape como texto
          '</w:tc>';
      });
      x += '</w:tr>';
    });
    return x + '</w:tbl>' + p('', { after: 120 });
  }

  function image(rid, cx, cy, name, descr) {
    return (
      '<w:p><w:pPr><w:spacing w:after="80"/><w:jc w:val="center"/></w:pPr><w:r><w:drawing>' +
      '<wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="' + cx + '" cy="' + cy + '"/>' +
      '<wp:docPr id="1" name="' + esc(name) + '" descr="' + esc(descr) + '"/>' +
      '<wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" noChangeAspect="1"/></wp:cNvGraphicFramePr>' +
      '<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">' +
      '<pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="1" name="' + esc(name) + '"/><pic:cNvPicPr/></pic:nvPicPr>' +
      '<pic:blipFill><a:blip r:embed="' + rid + '"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>' +
      '<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="' + cx + '" cy="' + cy + '"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>' +
      '</pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>'
    );
  }

  // ------------------------------------------------------------------ partes fijas del paquete
  var NS_W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
  var HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';

  var CONTENT_TYPES =
    HEAD +
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="xml" ContentType="application/xml"/>' +
    '<Default Extension="png" ContentType="image/png"/>' +
    '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>' +
    '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>' +
    '<Override PartName="/word/header1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.header+xml"/>' +
    '<Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/>' +
    '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>' +
    '</Types>';

  var ROOT_RELS =
    HEAD +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>' +
    '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>' +
    '</Relationships>';

  var DOC_RELS =
    HEAD +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>' +
    '<Relationship Id="rIdHeader" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/header" Target="header1.xml"/>' +
    '<Relationship Id="rIdFooter" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/>' +
    '<Relationship Id="rIdTree" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/arbol.png"/>' +
    '</Relationships>';

  // Poppins es la letra de la marca; si el equipo no la tiene instalada, Word usa Arial
  var FONT = '<w:rFonts w:ascii="Poppins" w:hAnsi="Poppins" w:eastAsia="Poppins" w:cs="Arial"/>';
  function pStyle(id, name, ppr, rpr, extra) {
    return (
      '<w:style w:type="paragraph" w:styleId="' + id + '"><w:name w:val="' + name + '"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/>' +
      (extra || '') + '<w:qFormat/><w:pPr>' + ppr + '</w:pPr><w:rPr>' + rpr + '</w:rPr></w:style>'
    );
  }
  var STYLES =
    HEAD +
    '<w:styles ' + NS_W + '>' +
    '<w:docDefaults><w:rPrDefault><w:rPr>' + FONT + '<w:color w:val="' + INK + '"/><w:sz w:val="20"/><w:szCs w:val="20"/><w:lang w:val="es-CO"/></w:rPr></w:rPrDefault>' +
    '<w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="288" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>' +
    '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>' +
    pStyle('Title', 'Title', '<w:spacing w:before="0" w:after="60"/>', '<w:b/><w:color w:val="111312"/><w:sz w:val="48"/><w:szCs w:val="48"/>') +
    pStyle('Subtitle', 'Subtitle', '<w:spacing w:after="240"/>', '<w:color w:val="' + INK2 + '"/><w:sz w:val="26"/><w:szCs w:val="26"/>') +
    pStyle(
      'Heading1', 'heading 1',
      '<w:keepNext/><w:spacing w:before="360" w:after="140"/><w:pBdr><w:bottom w:val="single" w:sz="12" w:space="4" w:color="' + GREEN + '"/></w:pBdr><w:outlineLvl w:val="0"/>',
      '<w:b/><w:color w:val="111312"/><w:sz w:val="30"/><w:szCs w:val="30"/>'
    ) +
    pStyle('Heading2', 'heading 2', '<w:keepNext/><w:spacing w:before="240" w:after="80"/><w:outlineLvl w:val="1"/>', '<w:b/><w:color w:val="111312"/><w:sz w:val="23"/><w:szCs w:val="23"/>') +
    pStyle('Frase', 'Frase de Lía', '<w:spacing w:before="40" w:after="100"/><w:ind w:left="240"/>', '<w:color w:val="111312"/><w:sz w:val="21"/><w:szCs w:val="21"/>') +
    pStyle('Nota', 'Nota', '<w:spacing w:after="80"/>', '<w:color w:val="' + INK2 + '"/><w:sz w:val="18"/><w:szCs w:val="18"/>') +
    '</w:styles>';

  function header(empresa) {
    return (
      HEAD +
      '<w:hdr ' + NS_W + '>' +
      '<w:p><w:pPr><w:pBdr><w:bottom w:val="single" w:sz="6" w:space="6" w:color="' + LINE + '"/></w:pBdr>' +
      '<w:tabs><w:tab w:val="right" w:pos="9972"/></w:tabs><w:spacing w:after="0"/></w:pPr>' +
      r('Horizonts', { b: true, color: '111312', size: 22 }) +
      r(' · by ', { color: INK2, size: 18 }) +
      r('ipcom', { b: true, color: GREEN_INK, size: 18 }) +
      '<w:r><w:tab/></w:r>' +
      r('Propuesta para ' + empresa, { color: INK2, size: 18 }) +
      '</w:p></w:hdr>'
    );
  }
  function footer(bot) {
    return (
      HEAD +
      '<w:ftr ' + NS_W + '>' +
      '<w:p><w:pPr><w:tabs><w:tab w:val="right" w:pos="9972"/></w:tabs><w:spacing w:after="0"/></w:pPr>' +
      r('Preparado por ' + bot + ', asistente digital · Horizonts by ipcom', { color: INK2, size: 16 }) +
      '<w:r><w:tab/></w:r>' +
      r('Página ', { color: INK2, size: 16 }) +
      '<w:fldSimple w:instr="PAGE"><w:r><w:rPr><w:color w:val="' + INK2 + '"/><w:sz w:val="16"/></w:rPr><w:t>1</w:t></w:r></w:fldSimple>' +
      '</w:p></w:ftr>'
    );
  }
  function core(g) {
    var iso = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
    return (
      HEAD +
      '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">' +
      '<dc:title>' + esc('Propuesta de guion de ventas · ' + g.empresa) + '</dc:title>' +
      '<dc:creator>' + esc(g.bot + ' · Horizonts by ipcom') + '</dc:creator>' +
      '<dcterms:created xsi:type="dcterms:W3CDTF">' + iso + '</dcterms:created>' +
      '</cp:coreProperties>'
    );
  }

  // ------------------------------------------------------------------ el documento
  var MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  function dateText(d) {
    return d.getDate() + ' de ' + MONTHS[d.getMonth()] + ' de ' + d.getFullYear();
  }
  var CONTENT_W = 9972; // ancho útil en twips (carta, márgenes de 2 cm)

  function documentXml(g, img) {
    var T = g.types;
    var b = [];
    // portada corta
    b.push(p([r('ASESORÍA DE ' + g.bot.toUpperCase() + ' · VENTAS', { b: true, color: GREEN_INK, size: 18, spacing: 20 })], { after: 60 }));
    b.push(p('Propuesta de guion de ventas', { style: 'Title' }));
    b.push(p('Propuesta para ' + g.empresa, { style: 'Subtitle' }));
    b.push(
      table(
        [2400, CONTENT_W - 2400],
        [
          [{ text: 'Campaña', b: true }, g.campaign],
          [{ text: 'Objetivo', b: true }, g.goal],
          [{ text: 'Tono', b: true }, g.toneName + ' (' + g.toneHint + ')'],
          [{ text: 'Preparado por', b: true }, g.bot + ', asistente digital de Horizonts'],
          [{ text: 'Fecha', b: true }, dateText(g.date)]
        ],
        false
      )
    );

    // 1. principios
    b.push(p('1. Principios del guion', { style: 'Heading1' }));
    b.push(p(g.bot + ' estudió el objetivo de la campaña y lo que pasó en las llamadas. De ahí salen estas reglas:'));
    g.principles.forEach(function (pr, i) {
      var runs = [r(i + 1 + '. ' + pr.t + ' ', { b: true }), r(pr.d, { color: INK })];
      if (pr.seen) runs.push(r(' ' + pr.seen, { color: GREEN_INK, b: true }));
      b.push(p(runs, { indent: 240, after: 80 }));
    });

    // 2. el árbol
    b.push(p('2. Mapa del guion', { style: 'Heading1' }));
    b.push(p('Cada línea es un posible camino de la conversación, según lo que responda el cliente. Cada caja es un paso de la llamada; encima de cada una está lo que dice el cliente. Las flechas punteadas son atajos a un paso que ya aparece en el mapa.'));
    b.push(image('rIdTree', img.cx, img.cy, 'arbol.png', 'Mapa del guion de ventas con los posibles caminos de la conversación y sus objeciones'));
    b.push(
      p(
        Object.keys(T).map(function (k) {
          return r('■ ', { color: T[k].word, size: 22 }) + r(T[k].name + '    ', { color: INK2, size: 17 });
        }),
        { align: 'center', after: 120 }
      )
    );

    // 3. paso a paso
    b.push(p('3. Guion paso a paso', { style: 'Heading1' }));
    b.push(p('Las frases están en tono ' + g.toneName.toLowerCase() + ' (' + g.toneHint + '). Lo que va entre corchetes, como [nombre], lo completa el sistema en cada llamada.', { style: 'Nota' }));
    g.steps.forEach(function (s) {
      var tp = T[s.type];
      b.push(
        p([r(s.n + '. ' + s.title + '   ', {}), r('■ ', { color: tp.word, size: 20 }), r(tp.name, { color: INK2, size: 17, b: false })], { style: 'Heading2' })
      );
      if (s.heard) b.push(p([r('Cuando el cliente dice ', { color: INK2 }), r(s.heard, { b: true })], { after: 40, keep: true }));
      b.push(p([r('«' + s.text + '»', {})], { style: 'Frase', border: tp.word, keep: !!(s.routes.length || s.note || s.end) }));
      if (s.note) b.push(p([r('Clave: ', { b: true, color: INK2, size: 18 }), r(s.note, { color: INK2, size: 18 })], { after: 80, keep: !!s.routes.length }));
      if (s.routes.length) {
        b.push(
          table(
            [4200, CONTENT_W - 4200],
            [['Si el cliente dice…', g.bot + ' sigue con…']].concat(
              s.routes.map(function (rt) {
                var st = g.byId[rt.to];
                return [rt.say, { runs: r('■ ', { color: T[rt.type].word, size: 19 }) + r(st.n + '. ' + rt.title, { size: 19 }) }];
              })
            ),
            true
          )
        );
      } else if (s.end) {
        b.push(p([r('→ ' + s.end, { color: INK2, size: 18, i: true })], { after: 160 }));
      }
    });

    // 4. objeciones
    b.push(p('4. Objeciones y cómo responderlas', { style: 'Heading1' }));
    b.push(table([2600, 4300, CONTENT_W - 6900], [['Objeción', 'Qué responde ' + g.bot, 'Siguiente paso']].concat(g.objections), true));

    // 5. vocabulario
    b.push(p('5. Vocabulario', { style: 'Heading1' }));
    b.push(p([r('Conviene usar: ', { b: true, color: GREEN_INK }), r(g.use.map(function (w) { return '«' + w + '»'; }).join(', ') + '.')]));
    b.push(p([r('Conviene evitar:', { b: true, color: 'B3261E' })], { after: 60 }));
    g.avoid.forEach(function (a) {
      b.push(p([r('•  ' + a[0] + ': ', { b: true }), r(a[1])], { indent: 240, after: 60 }));
    });

    // 6. próximos pasos
    b.push(p('6. Próximos pasos', { style: 'Heading1' }));
    [
      'Revisar el guion con el equipo comercial y ajustar las frases que lo necesiten.',
      'Adaptar saludos, despedidas y modismos al país de la campaña.',
      'Cargar el guion en Horizonts y medir en la próxima campaña cuántos llegan a «Venta cerrada».'
    ].forEach(function (t, i) {
      b.push(p([r(i + 1 + '. ', { b: true, color: GREEN_INK }), r(t)], { indent: 240, after: 60 }));
    });
    b.push(
      p(
        [r('Guion de demostración con datos inventados. En producción, Claude lo arma con el objetivo y las conversaciones reales de la campaña.', { i: true, color: INK2, size: 16 })],
        { before: 240 }
      )
    );

    var sect =
      '<w:sectPr><w:headerReference w:type="default" r:id="rIdHeader"/><w:footerReference w:type="default" r:id="rIdFooter"/>' +
      '<w:pgSz w:w="12240" w:h="15840"/><w:pgMar w:top="1300" w:right="1134" w:bottom="1134" w:left="1134" w:header="560" w:footer="560" w:gutter="0"/></w:sectPr>';
    return (
      HEAD +
      '<w:document ' + NS_W + ' xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing">' +
      '<w:body>' + b.join('') + sect + '</w:body></w:document>'
    );
  }

  /*
   * g: lo que devuelve OD.Guion.build(); tree: { bytes, w, h } (PNG del árbol).
   * Devuelve los bytes del .docx.
   */
  function build(g, tree) {
    var cx = CONTENT_W * 635; // twips → EMU
    var cy = Math.round((cx * tree.h) / tree.w);
    return zip([
      { name: '[Content_Types].xml', data: CONTENT_TYPES },
      { name: '_rels/.rels', data: ROOT_RELS },
      { name: 'docProps/core.xml', data: core(g) },
      { name: 'word/document.xml', data: documentXml(g, { cx: cx, cy: cy }) },
      { name: 'word/_rels/document.xml.rels', data: DOC_RELS },
      { name: 'word/styles.xml', data: STYLES },
      { name: 'word/header1.xml', data: header(g.empresa) },
      { name: 'word/footer1.xml', data: footer(g.bot) },
      { name: 'word/media/arbol.png', data: tree.bytes }
    ]);
  }

  function download(bytes, filename) {
    var blob = new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 4000);
  }

  OD.Docx = { build: build, download: download, zip: zip, crc32: crc32 };
})();
