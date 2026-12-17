import { assert, test } from 'vitest';
import { calculateDropdownPopupPosition } from '../../src/utils/dropdownPosition.ts';

test('dropdown popup moves above a low trigger and remains within the horizontal viewport', () => {
    const position = calculateDropdownPopupPosition({
        trigger: { left: 1160, right: 1240, top: 650, bottom: 690 },
        popupWidth: 280,
        popupHeight: 320,
        viewportWidth: 1280,
        viewportHeight: 720,
    });

    assert.equal(position.direction, 'up');
    assert.ok(position.left >= 16);
    assert.ok(position.left + 280 <= 1264);
    assert.ok(position.top >= 16);
});

test('explicit placement and alignment remain available for intentional exceptions', () => {
    const position = calculateDropdownPopupPosition({
        trigger: { left: 24, right: 224, top: 120, bottom: 160 },
        popupWidth: 240,
        popupHeight: 180,
        viewportWidth: 800,
        viewportHeight: 600,
        placement: 'down',
        align: 'right',
    });

    assert.equal(position.direction, 'down');
    assert.equal(position.left, 16);
    assert.equal(position.top, 168);
});
