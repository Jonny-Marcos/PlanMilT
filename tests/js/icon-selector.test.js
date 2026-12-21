const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');

global.window = {};
global.document = {
    createElement(tagName) {
        return new FakeElement(tagName);
    }
};

class FakeElement {
    constructor(tagName) {
        this.tagName = tagName;
        this.children = [];
        this.dataset = {};
        this.style = {};
        this.listeners = new Map();
        this.attributes = {};
        this.textContent = '';
    }

    set innerHTML(value) {
        this.html = value;
        this.children = [];
    }

    appendChild(child) {
        this.children.push(child);
        return child;
    }

    addEventListener(eventName, listener) {
        this.listeners.set(eventName, listener);
    }

    setAttribute(name, value) {
        this.attributes[name] = value;
    }

    click() {
        this.listeners.get('click')?.call(this, { target: this });
    }
}

require('../../js/features/icon-selector.js');

test('icon controls are no longer permanently displayed on the toolbar', () => {
    const main = fs.readFileSync(path.join(__dirname, '../../js/features/main.js'), 'utf8');
    assert.doesNotMatch(main, /id="(?:iconPreview|iconSelectorToggle|createMilitarySymbol)"/);
});

test('selector displays and selects catalog icons in a subdirectory', () => {
    const path = '/PlanMilT/symbols/friend/bda-inf-mtz.svg';
    let selected;
    const browser = window.PlanMilT.iconSelector.createBrowser([path], {
        onSelectIcon(key, url) { selected = { key, url }; },
        onSelectSymbol() {}
    });
    browser.children[1].children[1].click();
    browser.children[2].children[0].click();
    const icon = browser.children[3].children[0];
    assert.equal(icon.children[0].src, path);
    icon.click();
    assert.deepEqual(selected, { key: 'friend/bda-inf-mtz', url: path });
});

test('marker icon workflow selects, reuses, creates and cancels without losing the previous choice', async () => {
    const previousBody = document.body;
    const previousMilitary = window.PlanMilT.militarySymbols;
    const symbol = { iconUrl: 'data:image/svg+xml,generated', config: { sidc: 'test' } };
    let dialogAction = 'choose';
    const dialogs = [];
    document.body = { appendChild(dialog) { dialogs.push(dialog); } };
    const originalCreate = document.createElement;
    document.createElement = tag => {
        const element = originalCreate(tag);
        if (tag === 'dialog') {
            element.append = (...children) => children.forEach(child => element.appendChild(child));
            element.remove = () => {};
            element.close = () => element.listeners.get('close')();
            element.showModal = () => {
                if (dialogAction === 'cancel') return element.close();
                const browser = element.children[1];
                browser.children[1].children[1].click();
                browser.children[3].children[1].click();
            };
        }
        return element;
    };
    window.PlanMilT.militarySymbols = {
        open: async () => symbol,
        createIcon: (data, leaflet) => leaflet.icon({ iconUrl: data.iconUrl })
    };
    const selector = window.PlanMilT.iconSelector.attach({
        leaflet: { icon: options => ({ options }) },
        apiClient: { getJson: async () => ['symbols/friend/alpha.svg'] }
    });
    let action = 'select';
    let html;
    const preview = {};
    const alert = {
        fire: async options => {
            html = options.html;
            options.didOpen();
            return action === 'cancel' ? { isDismissed: true } : { isConfirmed: true, value: action };
        },
        getPopup: () => ({ querySelector: () => preview })
    };
    try {
        const first = await selector.selectForMarker(alert);
        assert.equal(first.options.iconUrl, 'symbols/friend/alpha.svg');
        assert.doesNotMatch(html, /Usar este ícone/);
        action = 'use';
        assert.equal(await selector.selectForMarker(alert), first);
        assert.match(html, /Usar este ícone/);
        assert.equal(preview.src, first.options.iconUrl);
        action = 'create';
        const created = await selector.selectForMarker(alert);
        assert.equal(created.militarySymbol, symbol);
        action = 'cancel';
        assert.equal(await selector.selectForMarker(alert), null);
        window.PlanMilT.militarySymbols.open = async () => null;
        action = 'create';
        assert.equal(await selector.selectForMarker(alert), null);
        action = 'select';
        dialogAction = 'cancel';
        assert.equal(await selector.selectForMarker(alert), null);
        assert.equal(selector.getSelectedIcon(), created);
    } finally {
        document.body = previousBody;
        document.createElement = originalCreate;
        window.PlanMilT.militarySymbols = previousMilitary;
    }
});

test('a catalog loading error is reported and the next selection retries', async () => {
    let attempts = 0;
    const messages = [];
    const previousError = console.error;
    console.error = () => {};
    const selector = window.PlanMilT.iconSelector.attach({
        leaflet: { icon: options => ({ options }) },
        apiClient: { getJson: async () => { attempts++; throw new Error('Rede indisponível'); } }
    });
    const alert = {
        fire: async (...args) => {
            if (typeof args[0] === 'string') {
                messages.push(args[1]);
                return {};
            }
            return { isConfirmed: true, value: 'select' };
        }
    };
    try {
        assert.equal(await selector.selectForMarker(alert), null);
        assert.equal(await selector.selectForMarker(alert), null);
        assert.equal(attempts, 2);
        assert.equal(messages.length, 2);
        assert.match(messages[0], /Não foi possível/);
    } finally {
        console.error = previousError;
    }
});

test('icon selector loads paths and exposes the selected Leaflet icon', async () => {
    const container = new FakeElement('div');
    const preview = new FakeElement('img');
    const iconOptions = [];
    const apiClient = {
        async getJson(url) {
            assert.equal(url, 'symbols/icons.php');
            return ['symbols/friend/alpha.svg', 'symbols/c2/bravo.svg'];
        }
    };
    const leaflet = {
        icon(options) {
            iconOptions.push(options);
            return { options };
        }
    };
    const selector = window.PlanMilT.iconSelector.attach({
        container,
        preview,
        leaflet,
        apiClient
    });

    assert.equal(selector.getSelectedIconKey(), 'null');
    assert.equal(selector.getSelectedIcon(), null);

    await selector.load();

    assert.deepEqual(iconOptions[0], {
        iconUrl: 'symbols/friend/alpha.svg',
        iconSize: [40, 40],
        iconAnchor: [15, 15],
        popupAnchor: [0, -15]
    });

    const toggleButton = container.children[0];
    const selectorContent = container.children[1];
    const searchInput = selectorContent.children[0];
    const folderList = selectorContent.children[1];
    const categoryList = selectorContent.children[2];
    const iconList = selectorContent.children[3];
    assert.match(searchInput.id, /^icon-browser-search-\d+$/);
    const anotherBrowser = window.PlanMilT.iconSelector.createBrowser(
        ['symbols/friend/beta.svg'],
        { onSelectIcon() {}, onSelectSymbol() {} }
    );
    assert.notEqual(searchInput.id, anotherBrowser.children[0].id);
    assert.equal(folderList.children.length, 3);

    toggleButton.click();
    assert.equal(selectorContent.style.display, 'block');
    folderList.children[1].click();
    assert.equal(iconList.children[0].textContent, 'Ícones sem classificação');
    const selectedIcon = iconList.children[1];
    selectedIcon.click();

    assert.equal(selector.getSelectedIconKey(), 'friend/alpha');
    assert.equal(selector.getSelectedIcon().options.iconUrl, 'symbols/friend/alpha.svg');
    assert.equal(preview.src, 'symbols/friend/alpha.svg');
    assert.equal(preview.hidden, false);
    assert.equal(selectorContent.style.display, 'none');
    assert.equal(toggleButton.textContent, 'Selecionar ícone');
});

test('a generated icon can be selected without removing existing icons', async () => {
    const container = new FakeElement('div');
    const preview = new FakeElement('img');
    const leaflet = { icon: options => ({ options }) };
    window.PlanMilT.militarySymbols = { createIcon: (data, L) => L.icon({ iconUrl: data.iconUrl }) };
    const selector = window.PlanMilT.iconSelector.attach({
        container, preview, leaflet,
        apiClient: { getJson: async () => ['symbols/friend/alpha.svg'] }
    });
    await selector.load();
    const symbol = { iconUrl: 'data:image/svg+xml,generated', config: { sidc: 'test' } };
    selector.selectMilitarySymbol(symbol);
    assert.equal(selector.getSelectedIcon().militarySymbol, symbol);
    assert.equal(preview.src, symbol.iconUrl);
    assert.equal(preview.hidden, false);
    assert.equal(container.children[0].textContent, 'Selecionar ícone');
    container.children[1].children[1].children[1].click();
    container.children[1].children[3].children[1].click();
    assert.equal(selector.getSelectedIcon().options.iconUrl, 'symbols/friend/alpha.svg');
});

test('generated icon tray in the selector selects a saved symbol', async () => {
    const container = new FakeElement('div');
    const preview = new FakeElement('img');
    const symbol = { iconUrl: 'data:image/svg+xml,recent', config: { sidc: 'test' } };
    window.PlanMilT.militarySymbols = {
        createIcon: (data, L) => L.icon({ iconUrl: data.iconUrl }),
        renderRecentTray(tray, onSelect) {
            const button = new FakeElement('button');
            button.addEventListener('click', () => onSelect(symbol));
            tray.appendChild(button);
        }
    };
    const selector = window.PlanMilT.iconSelector.attach({
        container, preview, leaflet: { icon: options => ({ options }) },
        apiClient: { getJson: async () => ['symbols/friend/alpha.svg'] }
    });
    await selector.load();
    const panel = container.children[1];
    container.children[0].click();
    panel.children[1].children[0].click();
    assert.equal(panel.children[1].children[0].textContent, 'Ícones gerados anteriormente');
    panel.children[3].children[0].children[0].click();
    assert.equal(selector.getSelectedIcon().militarySymbol, symbol);
    assert.equal(preview.src, symbol.iconUrl);
    assert.equal(panel.style.display, 'none');
    assert.equal(container.children[0].textContent, 'Selecionar ícone');
});

test('existing icons are accessible in their divisions and C2 is shared without changing paths', async () => {
    const container = new FakeElement('div');
    const directories = ['friend', 'enemy', 'c2'];
    const paths = directories.flatMap(directory =>
        fs.readdirSync(path.join(__dirname, '../../symbols', directory))
            .filter(name => name.endsWith('.svg'))
            .map(name => `symbols/${directory}/${name}`)
    );
    paths.push('symbols/friend/new-unclassified.svg');
    const selector = window.PlanMilT.iconSelector.attach({
        container, preview: new FakeElement('img'), leaflet: { icon: options => ({ options }) },
        apiClient: { getJson: async () => paths }
    });
    await selector.load();
    const [search, folders, categories, icons] = container.children[1].children;
    assert.equal(search.type, 'search');
    assert.equal(search.getAttribute?.('aria-label') || search.attributes['aria-label'], 'Buscar ícones por nome ou categoria');
    const categoryNames = ['Infantaria', 'Cavalaria', 'Artilharia', 'Engenharia', 'Logística', 'Comunicações', 'Aviação'];
    const samples = {
        friend: {
            Infantaria: 'bda-inf-mtz-planejada', Cavalaria: 'rgt-cav-mec', Artilharia: 'gac-105ar',
            Engenharia: 'btl-eng-cnst', Logística: 'gpt-log', Comunicações: 'bcom', Aviação: 'bavex'
        },
        enemy: {
            Infantaria: 'ft-blt-inf-mec', Cavalaria: 'reg-cav-mec', Artilharia: 'gac-155-AR',
            Engenharia: 'btl-eng', Logística: 'btl-log', Comunicações: 'btl-com'
        }
    };

    for (const [directory, label] of [['friend', 'Amigo'], ['enemy', 'Inimigo']]) {
        const folder = folders.children.find(button => button.textContent === label);
        folder.click();
        assert.equal(folder.attributes['aria-pressed'], 'true');
        assert.deepEqual(categories.children.map(button => button.textContent), categoryNames);
        const unclassified = icons.children.flatMap(item => item.children.filter(child => child.tagName === 'img'));
        if (directory === 'friend') {
            assert.equal(icons.children[0].textContent, 'Ícones sem classificação');
            assert.deepEqual(unclassified.map(image => image.alt), ['new-unclassified']);
            icons.children[1].click();
            assert.equal(selector.getSelectedIconKey(), 'friend/new-unclassified');
        } else {
            assert.equal(unclassified.length, 0);
        }
        const seen = unclassified.map(image => image.src);
        for (const category of categories.children) {
            category.click();
            assert.equal(category.attributes['aria-pressed'], 'true');
            const images = icons.children.flatMap(item => item.children.filter(child => child.tagName === 'img'));
            const local = images.filter(image => image.dataset.optionValue.startsWith(`${directory}/`));
            const shared = images.filter(image => image.dataset.optionValue.startsWith('c2/'));
            if (!(directory === 'enemy' && category.textContent === 'Aviação')) {
                assert.ok(local.length > 0, `${label}: ${category.textContent} está vazia`);
                assert.ok(local.some(image => image.alt === samples[directory][category.textContent]));
            }
            seen.push(...local.map(image => image.src));
            if (category.textContent === 'Comunicações') {
                assert.equal(shared.length, paths.filter(icon => icon.startsWith('symbols/c2/')).length);
                assert.ok(icons.children.some(item => item.textContent === 'C2 (comum)'));
                icons.children.find(item => item.dataset.optionValue === shared[0].dataset.optionValue).click();
                assert.equal(selector.getSelectedIcon().options.iconUrl, shared[0].src);
                assert.equal(selector.getSelectedIconKey(), shared[0].dataset.optionValue);
                assert.ok(local.some(image => image.alt === 'cia-ge'));
                if (directory === 'enemy') {
                    for (const name of ['btl-com-ge', 'mae-confirmada', 'mae-estimada', 'mage-confirmada', 'mage-estimada', 'pel-ge']) {
                        assert.ok(local.some(image => image.alt === name), name);
                    }
                }
            }
            if (category.textContent === 'Infantaria') {
                for (const name of ['cia-ac', 'corpo-ex', ...(directory === 'enemy' ? ['pc-de'] : [])]) {
                    assert.ok(local.some(image => image.alt === name), name);
                }
            }
            if (category.textContent === 'Artilharia' && directory === 'friend') {
                assert.ok(local.some(image => image.alt === 'gaaae'));
            }
            if (directory === 'friend') {
                const reassigned = {
                    Aviação: ['bavex', 'esqd-avex'],
                    Comunicações: ['bcomge', 'bge', 'gce', 'gp-cntr-sist'],
                    Artilharia: ['bia-cmdo', 'cia-busc-alvos'],
                    Infantaria: ['cia-ass-civ', 'cia-c-ap', 'cia-pe', 'de', 'ft-bil-amv', 'pc-de-pcp-planejada']
                };
                for (const name of reassigned[category.textContent] || []) {
                    assert.ok(local.some(image => image.alt === name), name);
                }
            }
            if (directory === 'enemy' && category.textContent === 'Aviação') {
                assert.equal(local.length, 0);
                assert.equal(icons.children[0].textContent, 'Nenhum ícone nesta divisão.');
            }
        }
        assert.deepEqual(seen.sort(), paths.filter(icon => icon.startsWith(`symbols/${directory}/`)).sort());
    }
});

test('icon search ignores accents, searches category names, and preserves the original icon key', async () => {
    const container = new FakeElement('div');
    const selector = window.PlanMilT.iconSelector.attach({
        container,
        preview: new FakeElement('img'),
        leaflet: { icon: options => ({ options }) },
        apiClient: { getJson: async () => [
            'symbols/friend/gac-105ar.svg',
            'symbols/friend/bda-inf-mtz.svg',
            'symbols/c2/bravo.svg'
        ] }
    });
    await selector.load();
    const [search, , , icons] = container.children[1].children;
    search.value = 'ARTILHARIA';
    search.listeners.get('input')();

    assert.deepEqual(icons.children.filter(item => item.tagName === 'button')
        .map(item => item.dataset.optionValue), ['friend/gac-105ar']);
    icons.children.find(item => item.dataset.optionValue === 'friend/gac-105ar').click();
    assert.equal(selector.getSelectedIconKey(), 'friend/gac-105ar');

    search.value = 'comunicacoes';
    search.listeners.get('input')();
    assert.ok(icons.children.some(item => item.dataset.optionValue === 'c2/bravo'));
});