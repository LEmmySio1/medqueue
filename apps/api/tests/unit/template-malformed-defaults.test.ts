import { assert, test } from 'vitest';
import { hasMalformedTemplateToken } from '../../src/database/seeds/TemplateDefinitionsSeed.ts';

test('legacy template placeholder detection identifies invalid literal tokens only', () => {
    assert.equal(hasMalformedTemplateToken('<p>{{true}}</p>'), true);
    assert.equal(hasMalformedTemplateToken('<p>{{ null }}</p>'), true);
    assert.equal(hasMalformedTemplateToken('<p>{{appointment.referenceCode}}</p>'), false);
    assert.equal(hasMalformedTemplateToken('<p>{{nullable}}</p>'), false);
});
