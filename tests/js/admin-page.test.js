const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const endpoint = fs.readFileSync(
    path.join(__dirname, '../../php/endpoints/admin.php'),
    'utf8'
);

test('admin page retains its existing action hooks and uses semantic section landmarks', () => {
    [
        'id="loginPanel"',
        'id="passwordPanel"',
        'id="adminPanel"',
        'id="entitySelect"',
        'id="tableHead"',
        'id="tableBody"',
        'id="recordForm"',
        'id="refreshButton"',
        'id="logoutButton"',
        'id="searchForm"',
        'id="searchField"',
        'id="searchMode"',
        'id="elevationFilesInput"',
        'id="uploadElevationButton"',
        '<nav class="topbar"',
        '<header class="page-heading"',
        '<section id="adminPanel"'
    ].forEach(marker => assert.ok(endpoint.includes(marker), `Missing admin page hook/landmark: ${marker}`));
});

test('admin page styling is responsive, keyboard-visible and respects reduced-motion preferences', () => {
    assert.match(endpoint, /@media\(max-width:720px\)/);
    assert.match(endpoint, /@media\(max-width:520px\)/);
    assert.match(endpoint, /:focus-visible/);
    assert.match(endpoint, /prefers-reduced-motion:reduce/);
    assert.match(endpoint, /\.table-empty/);
});

test('admin search supports field/match filters and elevation upload uses authenticated multipart', () => {
    assert.match(endpoint, /searchFieldsByEntity/);
    assert.match(endpoint, /filters: currentSearch/);
    assert.match(endpoint, /action', 'upload_files'/);
    assert.match(endpoint, /credentials: 'same-origin'/);
    assert.match(endpoint, /move_uploaded_file\(/);
    assert.match(endpoint, /validateElevationUpload\(/);
});

test('admin map settings expose and submit the translator options', () => {
    assert.match(endpoint, /translationEnabled\.checked = settings\.mapDefaults\.translation\.enabled/);
    assert.match(endpoint, /settings\.mapDefaults\.translation\.languages\.includes\(code\)/);
    assert.match(endpoint, /enabled: formData\.has\('translationEnabled'\)/);
    assert.match(endpoint, /languages: formData\.getAll\('translationLanguages'\)/);
});

test('admin upload handler is in scope and login/password panels are restored on startup', () => {
    assert.ok(
        endpoint.indexOf('async function uploadElevationFiles()') < endpoint.indexOf('async function deleteFile(name)'),
        'The upload handler must be declared outside deleteFile before its listener is bound.'
    );
    assert.match(endpoint, /addEventListener\('click', uploadElevationFiles\)/);
    assert.match(endpoint, /loginPanel\.hidden = adminConfig\.authenticated/);
    assert.match(endpoint, /passwordPanel\.hidden = !showPassword/);
    assert.match(endpoint, /adminPanel\.hidden = !adminConfig\.authenticated \|\| showPassword/);
    assert.match(endpoint, /\n    updatePanels\(\);\n    updateSearchControls\(\);/);
});

function createAdminPage(config) {
    const elements = new Map();
    const requests = [];
    let password = '12345678';
    const element = () => ({
        listeners: {}, dataset: {}, values: {}, children: [], hidden: true, value: '',
        addEventListener(type, callback) { this.listeners[type] = callback; },
        replaceChildren() { this.children = []; },
        appendChild(child) { this.children.push(child); },
        reset() { this.values = {}; this.resetCount = (this.resetCount || 0) + 1; },
        focus() { this.focused = true; }
    });
    const getElement = id => {
        if (!elements.has(id)) elements.set(id, element());
        return elements.get(id);
    };
    getElement('entitySelect').value = 'settings';
    const currentPasswordInput = element();
    const document = {
        getElementById: getElement,
        createElement: element,
        querySelector(selector) {
            assert.equal(selector, '#passwordForm [name="currentPassword"]');
            return currentPasswordInput;
        }
    };
    const scriptStart = endpoint.indexOf('<script>');
    const scriptEnd = endpoint.indexOf('</script>', scriptStart);
    assert.ok(scriptStart !== -1 && scriptEnd > scriptStart, 'Admin script not found.');
    const script = endpoint.slice(scriptStart + '<script>'.length, scriptEnd)
        .replace('<?= $clientConfig ?>', JSON.stringify(config));
    vm.runInNewContext(script, {
        document,
        FormData: class {
            constructor(form) { this.values = form.values; }
            get(name) { return this.values[name]; }
        },
        fetch: async (url, options) => {
            const body = JSON.parse(options.body);
            requests.push(body);
            let result;
            if (body.action === 'login') {
                result = body.password === password ? { mustChangePassword: false } : { error: 'Senha incorreta.' };
            } else if (body.action === 'change_password') {
                if (body.currentPassword !== password) result = { error: 'A senha atual está incorreta.' };
                else { password = body.newPassword; result = { success: true }; }
            } else if (body.action === 'get_settings') {
                result = { mapDefaults: { defaultLayers: [], center: null, zoom: null,
                    translation: { enabled: false, languages: [] } } };
            } else if (body.action === 'logout') {
                result = { success: true };
            } else throw new Error(`Unexpected action: ${body.action}`);
            return { ok: !result.error, json: async () => result };
        }
    });
    const trigger = (id, type) => getElement(id).listeners[type]({
        currentTarget: getElement(id), preventDefault() {}
    });
    return { getElement, trigger, requests, currentPasswordInput };
}

test('authenticated administrators can cancel or change their password and log in again', async () => {
    const page = createAdminPage({ csrf: 'token', authenticated: false, mustChangePassword: false, requirePasswordChange: false });
    page.getElement('loginForm').values.password = '12345678';
    await page.trigger('loginForm', 'submit');
    assert.equal(page.getElement('adminPanel').hidden, false);
    page.trigger('changePasswordButton', 'click');
    assert.equal(page.getElement('passwordPanel').hidden, false);
    assert.equal(page.getElement('adminPanel').hidden, true);
    assert.equal(page.getElement('cancelPasswordButton').hidden, false);
    assert.equal(page.currentPasswordInput.focused, true);
    page.getElement('passwordForm').values.currentPassword = '12345678';
    page.trigger('cancelPasswordButton', 'click');
    assert.equal(page.getElement('adminPanel').hidden, false);
    assert.deepEqual(page.getElement('passwordForm').values, {});
    assert.equal(page.getElement('changePasswordButton').focused, true);

    page.trigger('changePasswordButton', 'click');
    const form = page.getElement('passwordForm');
    form.values = { currentPassword: 'incorreta', newPassword: 'nova-senha', confirmPassword: 'diferente' };
    const previousRequests = page.requests.length;
    await page.trigger('passwordForm', 'submit');
    assert.equal(page.requests.length, previousRequests);
    assert.match(page.getElement('notice').textContent, /confirmação/);
    form.values.confirmPassword = 'nova-senha';
    await page.trigger('passwordForm', 'submit');
    assert.equal(page.getElement('passwordPanel').hidden, false);
    assert.match(page.getElement('notice').textContent, /senha atual está incorreta/);
    form.values.currentPassword = '12345678';
    const settingsRequests = page.requests.filter(request => request.action === 'get_settings').length;
    await page.trigger('passwordForm', 'submit');
    assert.equal(page.getElement('adminPanel').hidden, false);
    assert.deepEqual(form.values, {});
    assert.match(page.getElement('notice').textContent, /Senha alterada/);
    assert.equal(page.requests.filter(request => request.action === 'get_settings').length, settingsRequests);
    assert.equal(page.requests.find(request => request.action === 'change_password').csrf, 'token');
    await page.trigger('logoutButton', 'click');
    page.getElement('loginForm').values.password = 'nova-senha';
    await page.trigger('loginForm', 'submit');
    assert.equal(page.getElement('adminPanel').hidden, false);
});

test('mandatory password change cannot be cancelled if reenabled', async () => {
    const page = createAdminPage({ csrf: 'token', authenticated: true, mustChangePassword: true, requirePasswordChange: true });
    assert.equal(page.getElement('adminPanel').hidden, true);
    assert.equal(page.getElement('passwordPanel').hidden, false);
    assert.equal(page.getElement('cancelPasswordButton').hidden, true);
    page.trigger('cancelPasswordButton', 'click');
    assert.equal(page.getElement('passwordPanel').hidden, false);
    page.getElement('passwordForm').values = {
        currentPassword: '12345678', newPassword: 'nova-senha', confirmPassword: 'nova-senha'
    };
    await page.trigger('passwordForm', 'submit');
    assert.equal(page.getElement('adminPanel').hidden, false);
    assert.equal(page.getElement('passwordPanel').hidden, true);
});
