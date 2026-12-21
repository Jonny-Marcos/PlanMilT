const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../../js/features/map-popups.js'), 'utf8');

test('measurement labels and result popup text are translated without editing the vendor plugin', () => {
    const start = source.indexOf('function translateMeasurementLabels');
    const end = source.indexOf('var measureControl', start);
    const context = {};
    vm.runInNewContext(source.slice(start, end), context);

    const text = value => ({ nodeType: 3, nodeValue: value });
    const element = (tagName, children = [], title = '') => ({
        nodeType: 1,
        tagName,
        childNodes: children,
        attributes: { title },
        getAttribute(name) { return this.attributes[name] || null; },
        setAttribute(name, value) { this.attributes[name] = value; }
    });
    const content = element('div', [
        element('h3', [text('Measure distances and areas')]),
        element('a', [text('Finish measurement')], 'Create a new measurement'),
        element('span', [text('Path distance')]),
        element('p', [text('12.5 km Perimeter')]),
        element('a', [text('Delete')])
    ]);
    const labels = [
        'Start creating a measurement by adding points to the map',
        'Cancel',
        'Last point',
        'Area',
        'Point location',
        'Center on this location',
        'Linear measurement',
        'Center on this line',
        'Area measurement',
        'Center on this area'
    ];
    const labelNodes = labels.map(label => element('p', [text(label)]));
    content.childNodes.push(...labelNodes);

    context.translateMeasurementLabels(content);

    assert.equal(content.childNodes[0].childNodes[0].nodeValue, 'Medir distâncias e áreas');
    assert.equal(content.childNodes[1].childNodes[0].nodeValue, 'Concluir medição');
    assert.equal(content.childNodes[1].attributes.title, 'Iniciar nova medição');
    assert.equal(content.childNodes[2].childNodes[0].nodeValue, 'Distância do percurso');
    assert.equal(content.childNodes[3].childNodes[0].nodeValue, '12.5 km Perímetro');
    assert.equal(content.childNodes[4].childNodes[0].nodeValue, 'Excluir');
    assert.deepEqual(
        labelNodes.map(node => node.childNodes[0].nodeValue),
        [
            'Adicione pontos ao mapa para iniciar a medição.',
            'Cancelar',
            'Último ponto',
            'Área',
            'Localização do ponto',
            'Centralizar neste ponto',
            'Medição linear',
            'Centralizar nesta linha',
            'Medição de área',
            'Centralizar nesta área'
        ]
    );
});

test('measurement results and Leaflet popups are localized after the plugin renders them', () => {
    assert.match(source, /measureControl\._updateResults = function\(\)[\s\S]*?translateMeasurementLabels\(this\.\$results\)/);
    assert.match(source, /map\.on\('popupopen'[\s\S]*?translateMeasurementLabels\(event\.popup\.getContent\(\)\)/);
    assert.match(source, /setAttribute\('aria-label', 'Medir distâncias e áreas'\)/);
});
