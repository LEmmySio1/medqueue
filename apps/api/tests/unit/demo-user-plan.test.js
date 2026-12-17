import { assert, test } from 'vitest';
import {
    createDemoUserEmailAddress,
    createDemoUserPlan,
    demoRoleCounts,
    demoRoleCodes,
} from '../../src/database/seeds/DemoUserPlan.ts';

test('demo-user plan creates the documented fixed role counts', () => {
    const plan = createDemoUserPlan();
    assert.equal(plan.userCount, 170);
    assert.equal(plan.roles.length, plan.userCount);
    for (const role of demoRoleCodes)
        assert.equal(plan.roles.filter((candidate) => candidate === role).length, demoRoleCounts[role]);
});

test('demo user emails are role-prefixed, name-based medueue.dev addresses and remain unique', () => {
    assert.equal(
        createDemoUserEmailAddress('doctor', 'Maria-Jose', "O'Neil", 7),
        'doctor.maria.jose.o.neil.7@medueue.dev',
    );
    assert.notEqual(
        createDemoUserEmailAddress('doctor', 'Ana', 'Santos', 1),
        createDemoUserEmailAddress('doctor', 'Ana', 'Santos', 2),
    );
    assert.equal(createDemoUserEmailAddress('patient', 'Ana', 'Santos', 1), 'patient.ana.santos.1@medueue.dev');
});
