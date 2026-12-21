const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../../js/features/help-and-planning.js'), 'utf8');
const welcomeSource = fs.readFileSync(path.join(__dirname, '../../js/features/welcome.js'), 'utf8');
const mainSource = fs.readFileSync(path.join(__dirname, '../../js/features/main.js'), 'utf8');
const sharedLayersSource = fs.readFileSync(path.join(__dirname, '../../js/features/shared-layers.js'), 'utf8');

test('shared planning links load names using the current and legacy fields', async () => {
    const name = 'São João & Norte';
    const calls = [];
    const added = [];
    const context = {
        URL, URLSearchParams,
        document: { addEventListener() {}, querySelector: () => null, querySelectorAll: () => [] },
        window: { location: { href: `https://example.test/PlanMilT/?camada=${encodeURIComponent(name)}` },
            PlanMilT: { apiClient: { request: async (url, options) => {
                calls.push({ url, options });
                const body = new URLSearchParams(options.body);
                return { ok: true, json: async () => body.get('usuario') === name
                    ? { type: 'FeatureCollection', features: [] } : { error: 'não encontrado' } };
            } } } },
        L: { geoJson: () => ({ addTo() { return this; } }) },
        map: {}, layerRegistry: {}, addNewOverlayLayer(name) { added.push(name); },
        isValidGeoJson: value => value?.type === 'FeatureCollection',
        Swal: { fire() { throw new Error('unexpected error'); } },
        console: { info() {}, warn(...args) { throw new Error(args.join(' ')); }, error(...args) { throw new Error(args.join(' ')); } }
    };
    vm.runInNewContext(sharedLayersSource.slice(0, sharedLayersSource.indexOf("document.getElementById('shareLink')")), context);
    await context.loadSharedLayers();
    assert.equal(calls[0].url, 'php/endpoints/drawing-load.php');
    const body = new URLSearchParams(calls[0].options.body);
    assert.equal(body.get('plan_name'), name);
    assert.equal(body.get('usuario'), name);
    assert.deepEqual(added, [name]);
});

test('sharing links targets the current installation and retains the map fragment', async () => {
    for (const href of ['https://example.test/', 'https://example.test/PlanMilT/',
        'https://example.test/PlanMilT/index.html?old=1#12/-21/-51']) {
        let handler;
        const alerts = [];
        const context = {
            URL, URLSearchParams, console,
            window: { location: new URL(href), PlanMilT: {} },
            document: {
                addEventListener() {},
                getElementById() { return { addEventListener(name, callback) { handler = callback; } }; }
            },
            Swal: { fire(options) {
                alerts.push(options);
                return Promise.resolve(alerts.length === 1
                    ? { value: { planNames: ['São João & Norte'], images: ['1', '2'] } }
                    : { isConfirmed: false });
            } }
        };
        vm.runInNewContext(sharedLayersSource, context);
        await handler();
        const generated = new URL(alerts[1].html.match(/value="([^"]+)"/)[1]);
        assert.equal(generated.origin, new URL(href).origin);
        assert.equal(generated.pathname, new URL('.', href).pathname);
        assert.equal(generated.searchParams.get('camada'), 'São João & Norte');
        assert.equal(generated.searchParams.get('calco'), '1,2');
        assert.equal(generated.hash, new URL(href).hash);
        assert.equal(generated.searchParams.has('old'), false);
    }
});

function setup(ready = Promise.resolve()) {
    const handlers = {};
    const recent = [];
    const shown = [];
    const alerts = [];
    const elements = {};
    let request;
    let visible = false;
    const context = {
        window: { location: { href: 'https://example.test/' }, PlanMilT: {
            sharedLayersReady: ready,
            welcome: {
                record(name) { recent.push(name); return true; },
                show(automatic) { shown.push(automatic); },
                bindPreference(checkbox, status) { checkbox.boundStatus = status; }
            },
            geoJsonSerialization: { toFeatureCollection: () => ({ type: 'FeatureCollection', features: [] }) }
        } },
        document: {
            addEventListener(name, callback) { handlers[name] = callback; },
            getElementById(id) {
                if (!elements[id]) elements[id] = {
                    attributes: {},
                    addEventListener(name, callback) { handlers[id] = callback; },
                    setAttribute(name, value) { this.attributes[name] = value; }
                };
                return elements[id];
            }
        },
        Swal: {
            fire(config) {
                alerts.push(config);
                if (config.didOpen) config.didOpen();
                return Promise.resolve({ isConfirmed: true, value: { planName: 'teste', senha: 'senha' } });
            },
            close() {},
            isVisible: () => visible
        },
        planejamentoLayer: {},
        $: { ajax(options) { request = options; } },
        console: { info() {}, error() {} }
    };
    vm.runInNewContext(source, context);
    return { handlers, recent, shown, alerts, elements, getRequest: () => request, setVisible(value) { visible = value; } };
}

test('welcome waits for shared resources and does not replace an active dialog', async () => {
    let finish;
    const ready = new Promise(resolve => { finish = resolve; });
    const fixture = setup(ready);
    const pending = fixture.handlers.DOMContentLoaded();
    assert.deepEqual(fixture.shown, []);
    finish();
    await pending;
    assert.deepEqual(fixture.shown, [true]);
    fixture.setVisible(true);
    await fixture.handlers.DOMContentLoaded();
    assert.deepEqual(fixture.shown, [true]);
    fixture.handlers.helpButton();
    assert.equal(fixture.alerts.at(-1).title, '<i class="fas fa-question-circle" aria-hidden="true"></i> Ajuda do PlanMilT');
    assert.deepEqual(fixture.shown, [true]);
    assert.equal(fixture.elements.helpWelcomeShow.boundStatus, fixture.elements.helpStorageError);
    fixture.handlers.helpOpenWelcome();
    assert.deepEqual(fixture.shown, [true, undefined]);
});

test('help provides an icon-based guide and switches between one accessible topic at a time', () => {
    const fixture = setup();
    fixture.handlers.helpButton();
    const html = fixture.alerts.at(-1).html;
    for (const term of ['aria-label="Assuntos da ajuda"', 'aria-controls="helpPanel-radio"',
        'fa-broadcast-tower', 'fa-shield-alt', 'Simbologia militar', 'KMZ', 'Criar tema',
        'Predição de Enlace', '72, 180 ou 360 radiais', 'Penetração/Difração',
        'Planejamento automático', 'Pacotes offline', 'CORS', 'Open-Meteo', 'A0 a A4',
        'Aparecer mensagem de boas-vindas', 'Salvar planejamento', 'senha']) {
        assert.ok(html.includes(term), term);
    }
    assert.match(html, /id="helpPanel-start"[^>]*><h3/);
    assert.match(html, /id="helpPanel-radio"[^>]* hidden>/);
    fixture.handlers['helpTopic-radio']();
    assert.equal(fixture.elements['helpPanel-start'].hidden, true);
    assert.equal(fixture.elements['helpPanel-radio'].hidden, false);
    assert.equal(fixture.elements['helpTopic-radio'].attributes['aria-pressed'], 'true');
    assert.equal(fixture.elements['helpTopic-start'].attributes['aria-pressed'], 'false');
    fixture.handlers['helpTopic-offline']();
    assert.equal(fixture.elements['helpPanel-radio'].hidden, true);
    assert.equal(fixture.elements['helpPanel-offline'].hidden, false);
    const root = path.join(__dirname, '../..');
    const iconCss = ['css/fontawesome-all.min.css', 'css/all.min.css']
        .map(file => fs.readFileSync(path.join(root, file), 'utf8')).join('\n');
    const iconNames = new Set((fixture.alerts.at(-1).title + html).match(/fa-[a-z0-9-]+/g));
    for (const icon of iconNames) assert.ok(iconCss.includes(`.${icon}:before`), icon);
    assert.match(mainSource, /id="saveDrawings"[^>]*title="Salvar planejamento"/);
    assert.match(mainSource, /id="loadDrawings"[^>]*title="Carregar planejamento"/);
    assert.match(sharedLayersSource, /<label for="planNameInput">Insira os nomes dos planejamentos:<\/label>/);
    assert.match(sharedLayersSource, /id="planNameInput"[^>]*placeholder="Nome do planejamento"/);
    assert.match(sharedLayersSource, /id="addPlanNameBtn"[^>]*>Adicionar planejamento<\/button>/);
    assert.match(sharedLayersSource, /Você deve inserir pelo menos um nome de planejamento/);
    assert.match(sharedLayersSource, /camadasParam = encodeURIComponent\(planNames\.join\(','\)\)/);
});

test('help and welcome share the existing preference and preserve recent entries', () => {
    const handlers = {};
    const elements = {};
    const values = new Map();
    const key = 'planmilt.welcome.v1:/plan/';
    values.set(key, JSON.stringify({ hidden: true, recent: [{ name: 'recente', date: '2026-01-01T00:00:00.000Z' }] }));
    const document = {
        addEventListener(name, callback) { handlers[name] = callback; },
        getElementById(id) {
            if (!elements[id]) elements[id] = {
                children: [], textContent: '',
                addEventListener(name, callback) { this[name] = callback; },
                setAttribute(name, value) { this[name] = value; },
                appendChild(child) { this.children.push(child); }
            };
            return elements[id];
        },
        createElement() { return { addEventListener() {} }; }
    };
    const window = { location: { href: 'https://example.test/plan/' }, PlanMilT: {} };
    const Swal = {
        DismissReason: { cancel: 'cancel' },
        fire(config) { config.didOpen(); return Promise.resolve({}); },
        close() {}, isVisible: () => false
    };
    const context = {
        window, document, Swal, URL,
        localStorage: { getItem: key => values.get(key) || null, setItem: (key, value) => values.set(key, value) },
        console
    };
    vm.runInNewContext(welcomeSource, context);
    vm.runInNewContext(source, context);
    document.getElementById('helpButton').click();
    const helpCheckbox = document.getElementById('helpWelcomeShow');
    assert.equal(helpCheckbox.checked, false);
    helpCheckbox.checked = true;
    helpCheckbox.change();
    assert.equal(JSON.parse(values.get(key)).hidden, false);
    document.getElementById('helpOpenWelcome').click();
    const welcomeCheckbox = document.getElementById('welcomeShow');
    assert.equal(welcomeCheckbox.checked, true);
    welcomeCheckbox.checked = false;
    welcomeCheckbox.change();
    document.getElementById('helpButton').click();
    assert.equal(helpCheckbox.checked, false);
    assert.equal(JSON.parse(values.get(key)).recent[0].name, 'recente');
});

test('successful planning suggestion saves enter recent list; failed ones do not', async () => {
    const fixture = setup();
    fixture.handlers.savePlanningButton();
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(fixture.alerts[0].title, '<i class="fas fa-save" aria-hidden="true"></i> Salvar planejamento');
    assert.match(fixture.alerts[0].html, /placeholder="Nome do planejamento"/);
    const request = fixture.getRequest();
    assert.equal(request.url, 'php/endpoints/drawing-save.php');
    assert.equal(request.data.plan_name, 'teste');
    assert.equal(request.data.usuario, 'teste');
    request.success('Senha incorreta');
    request.error({ status: 500 }, 'error', 'failure');
    assert.deepEqual(fixture.recent, []);
    request.success('Desenho salvo com sucesso!');
    assert.deepEqual(fixture.recent, ['teste']);
});
