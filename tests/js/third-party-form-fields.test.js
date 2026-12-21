const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');

const main = fs.readFileSync(path.join(__dirname, '../../js/features/main.js'), 'utf8');

test('map color picker and geocoder identify their generated inputs', () => {
    const colorInput = {};
    const cityInput = {};
    const picker = {
        spectrum(options) {
            if (options === 'container') {
                return {
                    find(selector) {
                        assert.equal(selector, '.sp-input');
                        return { attr(name, value) { colorInput[name] = value; } };
                    }
                };
            }
            assert.equal(typeof options.change, 'function');
            return this;
        }
    };
    const geocoder = {
        on(event, handler) {
            assert.equal(event, 'markgeocode');
            assert.equal(typeof handler, 'function');
            return this;
        },
        addTo() { return this; },
        getContainer() {
            return { querySelector: selector => selector === 'input' ? cityInput : null };
        }
    };
    const context = {
        $: selector => {
            assert.equal(selector, '#colorPicker');
            return picker;
        },
        defaultColor: '#000000',
        L: { Control: { geocoder: () => geocoder } },
        map: {}
    };
    const colorStart = main.indexOf("            $('#colorPicker').spectrum({");
    const colorEnd = main.indexOf("                .attr('id', 'drawingColorValue');", colorStart);
    assert.ok(colorStart >= 0 && colorEnd > colorStart);
    vm.runInNewContext(main.slice(colorStart, colorEnd + "                .attr('id', 'drawingColorValue');".length), context);
    const geocoderStart = main.indexOf('            var mapGeocoder = L.Control.geocoder({');
    const geocoderEnd = main.indexOf("            mapGeocoder.getContainer().querySelector('input').id = 'mapCitySearch';", geocoderStart);
    assert.ok(geocoderStart >= 0 && geocoderEnd > geocoderStart);
    vm.runInNewContext(main.slice(geocoderStart, geocoderEnd + "            mapGeocoder.getContainer().querySelector('input').id = 'mapCitySearch';".length), context);
    assert.equal(colorInput.id, 'drawingColorValue');
    assert.equal(cityInput.id, 'mapCitySearch');
});
