const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../../js/features/drawing-loading.js'), 'utf8');
const iconSource = fs.readFileSync(path.join(__dirname, '../../js/features/icon-selector.js'), 'utf8');

test('loading a saved plan asks for its name rather than a user account', async () => {
    let click;
    let prompt;
    const context = {
        document: { getElementById: () => ({ addEventListener(name, callback) { click = callback; } }) },
        window: { PlanMilT: {} },
        Swal: { async fire(options) { prompt = options; return { value: null }; } }
    };
    vm.runInNewContext(source, context);
    await click();
    assert.equal(prompt.title, '<i class="fas fa-folder-open" aria-hidden="true"></i> Carregar planejamento');
    assert.equal(prompt.inputPlaceholder, 'Nome do planejamento');
    assert.match(prompt.inputValidator(''), /nome do planejamento/);
    assert.equal(prompt.inputValidator('plano-1'), undefined);
});

for (const legacy of [true, false]) {
    for (const editable of [true, false]) {
        test(`loads a plan from ${legacy ? 'legacy' : 'current'} endpoint ${editable ? 'for editing' : 'as a layer'}`, async () => {
            const name = 'Plano São João & Cia=1';
            const requests = [];
            const recent = [];
            const overlays = [];
            let cleared = 0;
            const collection = { type: 'FeatureCollection', features: [] };
            const context = {
                document: { getElementById: () => ({ addEventListener() {} }) },
                window: { location: { href: 'https://example.test/PlanMilT-dev/index.html' }, PlanMilT: {
                    apiClient: { request: async (url, options) => {
                        requests.push({ url, options });
                        const body = new URLSearchParams(options.body);
                        const value = body.get(legacy ? 'usuario' : 'plan_name');
                        return { ok: true, json: async () => value === name && body.get('link') === ''
                            ? collection : { error: 'Nenhum desenho encontrado para o usuário fornecido.' } };
                    } },
                    drawingAutoSave: { pauseForLoad() {} },
                    coverageImage: { clear() {}, fromFeature() { throw new Error('unexpected raster'); } },
                    welcome: { record(value) { recent.push(value); return true; } }
                } },
                Swal: { fire: async () => ({ isConfirmed: editable }) },
                L: { geoJson: () => ({ addTo() { return this; } }) },
                map: {}, drawnItems: { clearLayers() { cleared++; }, getLayers: () => [] },
                addNewOverlayLayer(name) { overlays.push(name); },
                isValidGeoJson: value => value?.type === 'FeatureCollection' && Array.isArray(value.features),
                console: { info() {}, error(...args) { throw new Error(args.join(' ')); } }
            };
            vm.runInNewContext(source, context);
            await context.window.PlanMilT.drawingLoading.load(name);
            assert.equal(requests[0].url, 'php/endpoints/drawing-load.php');
            const body = new URLSearchParams(requests[0].options.body);
            assert.equal(body.get('plan_name'), name);
            assert.equal(body.get('usuario'), name);
            assert.equal(cleared, editable ? 1 : 0);
            assert.deepEqual(overlays, editable ? [] : [name]);
            assert.deepEqual(recent, [name]);
        });
    }
}

for (const [response, expected] of [
    [{ error: 'Nenhum desenho encontrado para o usuário fornecido.' }, /Planejamento não encontrado/],
    [{ error: 'Não foi possível carregar os desenhos.' }, /servidor não conseguiu carregar/],
    [{ error: 'dados internos confidenciais' }, /servidor não conseguiu carregar/],
    [{ unexpected: true }, /dados inválidos/]
]) {
    test(`reports loading failure without interpreting it as GeoJSON: ${expected}`, async () => {
        const alerts = [];
        const logs = [];
        const context = {
            document: { getElementById: () => ({ addEventListener() {} }) },
            window: { location: { href: 'https://example.test/' }, PlanMilT: {
                apiClient: { request: async () => ({ ok: true, json: async () => response }) }
            } },
            Swal: { fire: (...args) => { alerts.push(args); } },
            isValidGeoJson: value => value?.type === 'FeatureCollection',
            console: { info() {}, error(...args) { logs.push(args); } }
        };
        vm.runInNewContext(source, context);
        await context.window.PlanMilT.drawingLoading.load('plano');
        assert.match(alerts[0][1], expected);
        assert.doesNotMatch(JSON.stringify({ alerts, logs }), /dados internos confidenciais/);
    });
}

test('local restoration reuses editable drawing loading without a server request or dialog', async () => {
    const feature = { type: 'Feature', properties: { color: '#123456', fillPattern: 'patternDots' },
        geometry: { type: 'Polygon', coordinates: [[[0, 0], [1, 0], [1, 1], [0, 0]]] } };
    const restored = [];
    const pattern = {};
    const context = {
        document: { getElementById: () => ({ addEventListener() {} }) },
        window: { location: { href: 'https://example.test/' }, PlanMilT: {
            drawingPatterns: { get: () => pattern },
            coverageImage: { clear() {} }
        } },
        L: { geoJson(data, options) {
            const layer = { feature, setStyle(style) { this.style = style; } };
            options.onEachFeature(data.features[0], layer);
            return { addTo() {} };
        } },
        map: {}, drawnItems: { clearLayers() {}, addLayer(layer) { restored.push(layer); } },
        isValidGeoJson: () => true,
        console: { info() {}, error(error) { throw error; } }
    };
    vm.runInNewContext(source, context);
    await context.window.PlanMilT.drawingLoading.restore({ type: 'FeatureCollection', features: [feature] });
    assert.equal(restored.length, 1);
    assert.equal(restored[0].feature, feature);
    assert.equal(restored[0].style.fillPattern, pattern);
});

for (const editable of [true, false]) {
    test(`saved coverage keeps its color and opacity when loaded ${editable ? 'for editing' : 'as overlay'}`, async () => {
        let click;
        const recent = [];
        const styles = [];
        const added = [];
        let pauses = 0;
        const feature = {
            type: 'Feature',
            properties: { color: '#ff9900', fillColor: '#ff9900', fillOpacity: 0.6, rxPower: '-92.50' },
            geometry: { type: 'Polygon', coordinates: [[[0, 0], [1, 0], [1, 1], [0, 0]]] }
        };
        let prompt = 0;
        const map = { fitBounds() {} };
        const drawnItems = {
            clearLayers() { assert.equal(pauses, 1); },
            addLayer(layer) { added.push(layer); },
            getLayers() { return added; },
            getBounds() { return {}; }
        };
        const L = {
            geoJson(data, options) {
                if (!data) return { addTo() { return this; }, addLayer(layer) { added.push(layer); } };
                const layer = { setStyle(style) { styles.push(style); } };
                options.onEachFeature(data.features[0], layer);
                return { addTo() { return this; } };
            }
        };
        const context = {
            document: { getElementById: () => ({ addEventListener(name, callback) { click = callback; } }) },
            window: {
                location: { href: 'https://example.test/' },
                PlanMilT: {
                    welcome: { record(name) { recent.push(name); return true; } },
                    drawingAutoSave: { pauseForLoad() { pauses++; } },
                    coverageImage: { clear() {}, fromFeature() { throw new Error('unexpected raster'); } },
                    apiClient: { request: async () => ({ ok: true, json: async () => ({ type: 'FeatureCollection', features: [feature] }) }) }
                }
            },
            Swal: { fire: async () => ++prompt === 1 ? { value: 'teste' } : { isConfirmed: editable } },
            L, map, drawnItems,
            addNewOverlayLayer() {},
            isValidGeoJson: () => true,
            console: { info() {}, error() {} }
        };
        vm.runInNewContext(source, context);
        if (editable) {
            await click();
        } else {
            prompt = 1;
            await context.window.PlanMilT.drawingLoading.load('teste');
        }
        assert.equal(added.length, 1);
        assert.equal(pauses, editable ? 1 : 0);
        assert.equal(styles.length, 1);
        assert.equal(styles[0].color, '#ff9900');
        assert.equal(styles[0].fillColor, '#ff9900');
        assert.equal(styles[0].fillOpacity, 0.6);
        assert.equal(feature.properties.rxPower, '-92.50');
        assert.deepEqual(recent, ['teste']);
    });
}

for (const editable of [true, false]) {
    test(`restores raster coverage ${editable ? 'to the editable planning' : 'in a separate overlay'}`, async () => {
        let click;
        const raster = { type: 'Feature', geometry: null, properties: { coverageImage: { image: 'data:image/png;base64,AA==' } } };
        const restored = [];
        let cleared = false;
        let prompt = 0;
        const context = {
            document: { getElementById: () => ({ addEventListener(name, callback) { click = callback; } }) },
            window: {
                location: { href: 'https://example.test/' },
                PlanMilT: {
                    welcome: { record() { return true; } },
                    apiClient: { request: async () => ({ ok: true, json: async () => ({ type: 'FeatureCollection', features: [raster] }) }) },
                    coverageImage: {
                        fromFeature(feature) { assert.equal(feature, raster); return { raster: true }; },
                        clear() { cleared = true; },
                        add(feature) { restored.push(feature); },
                        getGroup() { return { getBounds: () => ({}) }; }
                    }
                }
            },
            Swal: { fire: async () => ++prompt === 1 ? { value: 'teste' } : { isConfirmed: editable } },
            L: { geoJson(data) {
                if (!data) return { addTo() { return this; }, addLayer(layer) { restored.push(layer); }, getBounds() { return {}; } };
                assert.equal(data.features.length, 0);
                return { addTo() { return this; } };
            } },
            map: { fitBounds() {} },
            drawnItems: { clearLayers() {}, getLayers: () => [] },
            addNewOverlayLayer() {}, isValidGeoJson: () => true,
            console: { info() {}, error(error) { throw new Error(error); } }
        };
        vm.runInNewContext(source, context);
        await click();
        assert.equal(restored.length, 1);
        assert.equal(cleared, editable);
    });
}

test('direct recent loading does not record invalid or failed responses', async () => {
    let response = { ok: true, json: async () => ({ error: 'not found' }) };
    const recent = [];
    const alerts = [];
    const context = {
        document: { getElementById: () => ({ addEventListener() {} }) },
        window: { location: { href: 'https://example.test/' }, PlanMilT: {
            apiClient: { request: async () => response },
            welcome: { record(name) { recent.push(name); return true; } }
        } },
        Swal: { fire(...args) { alerts.push(args); } },
        isValidGeoJson: () => false,
        console: { info() {}, error() {} }
    };
    vm.runInNewContext(source, context);
    await context.window.PlanMilT.drawingLoading.load('teste');
    response = { ok: false, status: 500 };
    await context.window.PlanMilT.drawingLoading.load('teste');
    assert.deepEqual(recent, []);
    assert.equal(alerts.length, 2);
});

for (const editable of [true, false]) {
    test(`restores military symbol metadata and sizing ${editable ? 'for editing' : 'as overlay'}`, async () => {
        const data = { iconUrl: 'data:image/svg+xml,test', config: { sidc: '13031000141211000000', options: {} },
            iconSize: [90, 50], iconAnchor: [60, 25] };
        const feature = { type: 'Feature', properties: { iconUrl: data.iconUrl, militarySymbol: data },
            geometry: { type: 'Point', coordinates: [-50, -20] } };
        const restored = [];
        let icon;
        const context = {
            document: { getElementById: () => ({ addEventListener() {} }) },
            window: { location: { href: 'https://example.test/' }, PlanMilT: {
                apiClient: { request: async () => ({ ok: true, json: async () => ({ type: 'FeatureCollection', features: [feature] }) }) },
                welcome: { record: () => true },
                coverageImage: { clear() {} },
                militarySymbols: { createIcon(actual) { assert.equal(actual, data); return { data: actual }; } }
            } },
            Swal: { fire: async () => ({ isConfirmed: editable }) },
            L: { geoJson(input, options) {
                if (!input) return { addTo() { return this; }, addLayer(layer) { restored.push(layer); } };
                const layer = { feature, setIcon(value) { icon = value; } };
                options.onEachFeature(feature, layer);
                return { addTo() { return this; } };
            } },
            map: { fitBounds() {} },
            drawnItems: { clearLayers() {}, addLayer(layer) { restored.push(layer); }, getLayers: () => [], getBounds: () => ({}) },
            addNewOverlayLayer() {}, isValidGeoJson: () => true,
            console: { info() {}, error(error) { throw new Error(error); } }
        };
        vm.runInNewContext(iconSource, context);
        vm.runInNewContext(source, context);
        await context.window.PlanMilT.drawingLoading.load('teste');
        assert.equal(restored.length, 1);
        assert.equal(icon.data, data);
        assert.equal(restored[0].feature.properties.militarySymbol.config.sidc, data.config.sidc);
    });
}

for (const mode of ['local', 'editable', 'overlay']) {
    test(`restores default and custom markers in ${mode} drawings`, async () => {
        const features = ['marker-icon.png', 'css/images/marker-icon.png', 'symbols/custom/marker-icon.png'].map(iconUrl => ({
            type: 'Feature', properties: { iconUrl }, geometry: { type: 'Point', coordinates: [-50, -20] }
        }));
        const restored = [];
        class DefaultIcon {}
        const L = {
            Icon: { Default: DefaultIcon },
            icon: options => ({ options }),
            geoJson(data, options) {
                if (!data) return { addTo() { return this; }, addLayer(layer) { restored.push(layer); }, getBounds: () => ({}) };
                data.features.forEach(feature => {
                    const layer = { feature, setIcon(icon) { this.icon = icon; } };
                    options.onEachFeature(feature, layer);
                });
                return { addTo() { return this; } };
            }
        };
        const data = { type: 'FeatureCollection', features };
        const context = {
            document: { getElementById: () => ({ addEventListener() {} }) },
            window: { location: { href: 'https://example.test/app/' }, PlanMilT: {
                apiClient: { request: async () => ({ ok: true, json: async () => data }) },
                welcome: { record: () => true },
                coverageImage: { clear() {} }
            } },
            Swal: { fire: async () => ({ isConfirmed: mode === 'editable' }) },
            L, map: { fitBounds() {} },
            drawnItems: { clearLayers() {}, addLayer(layer) { restored.push(layer); }, getLayers: () => [], getBounds: () => ({}) },
            addNewOverlayLayer() {}, isValidGeoJson: () => true,
            console: { info() {}, error(error) { throw error; } }
        };
        vm.runInNewContext(iconSource, context);
        vm.runInNewContext(source, context);
        if (mode === 'local') await context.window.PlanMilT.drawingLoading.restore(data);
        else await context.window.PlanMilT.drawingLoading.load('teste');
        assert.equal(restored.length, 3);
        assert.ok(restored[0].icon instanceof DefaultIcon);
        assert.ok(restored[1].icon instanceof DefaultIcon);
        assert.equal(restored[2].icon.options.iconUrl, 'symbols/custom/marker-icon.png');
        assert.equal(restored[2].icon.options.iconSize.join(','), '40,40');
    });
}

for (const editable of [true, false]) {
    test(`restores tactical boundary label offsets ${editable ? 'for editing' : 'as overlay'}`, async () => {
        const feature = {
            type: 'Feature',
            properties: {
                text: '1º Pel',
                role: 'boundaryLabel',
                boundaryOffset: [0, -14],
                color: '#123456'
            },
            geometry: { type: 'Point', coordinates: [-50, -20] }
        };
        const icons = [];
        let prompt = 0;
        const context = {
            document: { getElementById: () => ({ addEventListener() {} }) },
            window: {
                location: { href: 'https://example.test/' },
                PlanMilT: {
                    apiClient: { request: async () => ({ ok: true, json: async () => ({ type: 'FeatureCollection', features: [feature] }) }) },
                    welcome: { record: () => true },
                    coverageImage: { clear() {} },
                    tacticalGraphics: {
                        createBoundaryLabelIcon(leaflet, text, offset, color) {
                            return leaflet.divIcon({ className: 'tactical-graphic-label', text, offset, color });
                        }
                    }
                }
            },
            Swal: { fire: async () => ++prompt === 1 ? { value: 'teste' } : { isConfirmed: editable } },
            L: {
                geoJson(data, options) {
                    if (!data) return { addTo() { return this; }, addLayer() {}, getBounds() { return {}; } };
                    data.features.forEach(savedFeature => {
                        const layer = { setIcon(icon) { icons.push(icon); } };
                        options.onEachFeature(savedFeature, layer);
                    });
                    return { addTo() { return this; }, getBounds() { return {}; } };
                },
                divIcon(options) { return options; }
            },
            map: { fitBounds() {} },
            drawnItems: { clearLayers() {}, addLayer() {}, getLayers: () => [], getBounds: () => ({}) },
            addNewOverlayLayer() {},
            isValidGeoJson: () => true,
            console: { info() {}, error(error) { throw new Error(error); } }
        };

        vm.runInNewContext(source, context);
        await context.window.PlanMilT.drawingLoading.load('teste');

        assert.equal(icons.length, 1);
        assert.equal(icons[0].className, 'tactical-graphic-label');
        assert.equal(icons[0].offset.join(','), '0,-14');
        assert.equal(icons[0].text, '1º Pel');
        assert.equal(icons[0].color, '#123456');
    });
}

for (const editable of [true, false]) {
    test(`registers a persisted boundary line ${editable ? 'for editing' : 'as an overlay'}`, async () => {
        const feature = {
            type: 'Feature',
            properties: { boundaryId: 'limit-1', color: '#123456',
                tacticalGraphic: { name: 'Boundary', boundary: { type: 'Companhia', leftText: 'A', rightText: 'B', count: 2 } } },
            geometry: { type: 'LineString', coordinates: [[0, 0], [1, 0]] }
        };
        const registrations = [];
        const layers = [];
        const context = {
            document: { getElementById: () => ({ addEventListener() {} }) },
            window: { location: { href: 'https://example.test/' }, PlanMilT: {
                apiClient: { request: async () => ({ ok: true, json: async () => ({ type: 'FeatureCollection', features: [feature] }) }) },
                welcome: { record: () => true },
                coverageImage: { clear() {} }
            } },
            tacticalGraphics: { registerBoundaryLayer(layer, canEdit) { registrations.push({ layer, canEdit: !!canEdit }); } },
            Swal: { fire: async () => ({ isConfirmed: editable }) },
            L: { geoJson(data, options) {
                if (!data) return { addTo() { return this; }, addLayer(layer) { layers.push(layer); } };
                const layer = { feature, setStyle() {} };
                options.onEachFeature(feature, layer);
                return { addTo() { return this; } };
            } },
            map: { fitBounds() {} },
            drawnItems: { clearLayers() {}, addLayer(layer) { layers.push(layer); }, getLayers: () => [], getBounds: () => ({}) },
            addNewOverlayLayer() {}, isValidGeoJson: () => true,
            console: { info() {}, error(error) { throw new Error(error); } }
        };
        vm.runInNewContext(source, context);
        await context.window.PlanMilT.drawingLoading.load('teste');
        assert.equal(registrations.length, 1);
        assert.equal(registrations[0].canEdit, editable);
        assert.equal(registrations[0].layer.feature, feature);
        assert.equal(layers.length, 1);
    });
}
