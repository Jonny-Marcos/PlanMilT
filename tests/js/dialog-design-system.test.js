const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const styles = fs.readFileSync(path.join(__dirname, '../../css/app.css'), 'utf8');

test('shared dialogs define semantic action colors and responsive size variants', () => {
    assert.match(styles, /--planmilt-action-primary:\s*#435f88/);
    assert.match(styles, /--planmilt-action-neutral:\s*#6c757d/);
    assert.match(styles, /--planmilt-action-destructive:\s*#b42318/);
    assert.match(styles, /\.swal2-popup\.planmilt-dialog\s*\{[^}]*width:\s*min\(720px/);
    assert.match(styles, /\.swal2-popup\.planmilt-dialog\.planmilt-dialog-compact\s*\{[^}]*width:\s*min\(520px/);
    assert.match(styles, /\.swal2-popup\.planmilt-dialog\.planmilt-dialog-wide\s*\{[^}]*width:\s*min\(1040px/);
    assert.match(styles, /\.swal2-popup \.swal2-actions \.swal2-confirm\s*\{[^}]*background-color:\s*var\(--planmilt-action-primary\)/);
    assert.match(styles, /\.swal2-popup \.swal2-actions \.swal2-cancel\s*\{[^}]*background-color:\s*var\(--planmilt-action-neutral\)/);
});
