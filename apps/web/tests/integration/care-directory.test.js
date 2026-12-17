import { readFile } from 'node:fs/promises';
import { assert, test } from 'vitest';
import { careSearchEndpoint, mapCareResults, patientBookingPath } from '../../src/utils/careDirectory.ts';

test('patient Find Care keeps its patient-only protected route', () => {
    assert.equal(
        careSearchEndpoint('patient', 'heart clinic', 'facility'),
        '/directory/search?type=facility&q=heart%20clinic',
    );
});

test('patient Find Care can request every available result in a selected category without a keyword', () => {
    assert.equal(careSearchEndpoint('patient', '', 'doctor'), '/directory/search?type=doctor&q=');
    assert.equal(careSearchEndpoint('patient', '', 'facility'), '/directory/search?type=facility&q=');
});

test('public Find Care is limited to its separate privacy-safe directory route', () => {
    assert.equal(
        careSearchEndpoint('public', 'heart clinic', 'facility'),
        '/public/directory/search?type=facility&q=heart%20clinic',
    );
});

test('Admin and Root Search retain their role-scoped category sets', async () => {
    const [adminSearch, rootSearch] = await Promise.all([
        readFile(new URL('../../src/pages/admin/Search.tsx', import.meta.url), 'utf8'),
        readFile(new URL('../../src/pages/root/RootSearch.tsx', import.meta.url), 'utf8'),
    ]);

    assert.match(
        adminSearch,
        /admin: \[[\s\S]*\['patient', 'Patients'\],[\s\S]*\['appointment', 'Appointments'\],[\s\S]*\['doctor', 'Doctors'\]/,
    );
    assert.match(adminSearch, /doctor: \[[\s\S]*\['patient', 'Patients'\],[\s\S]*\['appointment', 'Appointments'\]/);
    assert.match(
        rootSearch,
        /\['patients', 'Patients'\],[\s\S]*\['doctors', 'Doctors'\],[\s\S]*\['specializations', 'Specializations'\],[\s\S]*\['facilities', 'Facilities'\],[\s\S]*\['appointments', 'Appointments'\],[\s\S]*\['nurses', 'Nurses'\],[\s\S]*\['users', 'Users'\]/,
    );
});

test('patient Find Care matches a doctor full name as well as individual name fields', async () => {
    const controller = await readFile(
        new URL('../../../api/src/app/controllers/PortalController.ts', import.meta.url),
        'utf8',
    );
    const patientDirectorySearch = controller.slice(
        controller.indexOf('static async searchDirectory'),
        controller.indexOf('static async searchPublicDirectory'),
    );

    assert.match(patientDirectorySearch, /concat_ws\(' ', p\.first_name, p\.last_name\) ilike \$\{pattern\}/);
});

test('patient and public Find Care accept blank keywords and reject short non-empty keywords', async () => {
    const controller = await readFile(
        new URL('../../../api/src/app/controllers/PortalController.ts', import.meta.url),
        'utf8',
    );
    const patientDirectorySearch = controller.slice(
        controller.indexOf('static async searchDirectory'),
        controller.indexOf('static async searchPublicDirectory'),
    );
    const publicDirectorySearch = controller.slice(controller.indexOf('static async searchPublicDirectory'));

    assert.match(patientDirectorySearch, /if \(!type \|\| \(query\.length > 0 && query\.length < 3\)\)/);
    assert.match(
        patientDirectorySearch,
        /join users u on u\.id = d\.user_id and u\.is_active = true and u\.deleted_at is null/,
    );
    assert.match(
        patientDirectorySearch,
        /join users u2 on u2\.id = d\.user_id and u2\.is_active = true and u2\.deleted_at is null/,
    );
    assert.match(publicDirectorySearch, /if \(!type \|\| \(query\.length > 0 && query\.length < 3\)\)/);
});

test('patient booking lists assigned doctors separately from their available schedules', async () => {
    const [modal, routes, controller] = await Promise.all([
        readFile(new URL('../../src/pages/patient/PatientBookingModal.tsx', import.meta.url), 'utf8'),
        readFile(new URL('../../../api/src/routes/ResourceRoutes.ts', import.meta.url), 'utf8'),
        readFile(new URL('../../../api/src/app/controllers/PortalController.ts', import.meta.url), 'utf8'),
    ]);

    assert.match(modal, /\/directory\/facilities\/\$\{facility\}\/doctors/);
    assert.match(modal, /options=\{doctorOptions\}/);
    assert.match(
        routes,
        /'\/directory\/facilities\/:facilityId\/doctors',\s*requireRoles\('patient'\),\s*PortalController\.listFacilityDoctors/,
    );
    assert.match(controller, /static async listFacilityDoctors/);
});

test('patient and public facility search include active facilities without active doctors', async () => {
    const controller = await readFile(
        new URL('../../../api/src/app/controllers/PortalController.ts', import.meta.url),
        'utf8',
    );
    const patientDirectorySearch = controller.slice(
        controller.indexOf('static async searchDirectory'),
        controller.indexOf('static async searchPublicDirectory'),
    );
    const publicDirectorySearch = controller.slice(controller.indexOf('static async searchPublicDirectory'));

    for (const search of [patientDirectorySearch, publicDirectorySearch]) {
        assert.match(search, /from facilities f join facility_types ft on .*? left join \(doctor_facilities df/);
        assert.match(search, /on df\.facility_id = f\.id and df\.is_active = true where f\.is_active = true/);
        assert.match(
            search,
            /join users u2 on u2\.id = d\.user_id and u2\.is_active = true and u2\.deleted_at is null/,
        );
        assert.match(search, /filter \(where p\.id is not null\), ''\) as doctors/);
    }
});

test('guest empty searches select facilities while typed searches retain their category', async () => {
    const component = await readFile(
        new URL('../../src/shared/components/CareDirectorySearch.tsx', import.meta.url),
        'utf8',
    );

    assert.match(component, /query\.trim\(\)\.length === 0/);
    assert.match(component, /if \(term\.length > 0 && term\.length < 3\) return;/);
    assert.match(component, /const searchScope = audience === 'public' && term.length === 0 \? 'facility' : scope;/);
    assert.match(component, /careSearchEndpoint\(audience, term, searchScope\)/);
    assert.match(component, /mapCareResults\(response.data, searchScope\)/);
    assert.match(component, /disabled=\{!canSubmit \|\| loading\}/);
});

test('public Find Care matches doctor full names and specializations', async () => {
    const controller = await readFile(
        new URL('../../../api/src/app/controllers/PortalController.ts', import.meta.url),
        'utf8',
    );
    const publicDirectorySearch = controller.slice(controller.indexOf('static async searchPublicDirectory'));

    assert.match(publicDirectorySearch, /concat_ws\(' ', p\.first_name, p\.last_name\) ilike \$\{pattern\}/);
    assert.match(publicDirectorySearch, /s\.name ilike \$\{pattern\}/);
});

test('CareDirectorySearch provides accessible list and card result display controls', async () => {
    const component = await readFile(
        new URL('../../src/shared/components/CareDirectorySearch.tsx', import.meta.url),
        'utf8',
    );

    assert.match(component, /const \[resultView, setResultView\] = useState<'list' \| 'cards'>\('cards'\)/);
    assert.match(component, /aria-label="Display search results as a list"/);
    assert.match(component, /aria-label="Display search results as cards"/);
    assert.match(component, /aria-pressed=\{resultView === 'list'\}/);
    assert.match(component, /aria-pressed=\{resultView === 'cards'\}/);
    assert.match(component, /sm:columns-2 xl:columns-3/);
    assert.match(component, /: 'mt-4 grid gap-4'/);
    assert.match(component, /className=\{`w-full self-start rounded border bg-white p-5/);
});

test('doctor results show professional fields without carrying unrelated API fields into details', () => {
    const [result] = mapCareResults(
        [
            {
                doctorName: 'Dr. Maria Santos',
                specialization: 'Cardiology',
                facilities: 'Central Clinic',
                patientName: 'Private Patient',
            },
        ],
        'doctor',
    );
    assert.equal(result.title, 'Dr. Maria Santos');
    assert.deepEqual(result.facts, [
        { label: 'Specialization', value: 'Cardiology' },
        { label: 'Facilities', value: 'Central Clinic' },
    ]);
    assert.equal(JSON.stringify(result).includes('Private Patient'), false);
});

test('patient booking handoff retains only the selected facility or doctor identifier', () => {
    assert.equal(
        patientBookingPath(
            { id: 42, facilityId: 7, type: 'Doctor', title: 'Dr. Maria Santos', detail: 'Cardiology', facts: [] },
            'doctor',
        ),
        '/patient/appointments?book=true&source=doctor&doctorId=42&facilityId=7',
    );
    assert.equal(
        patientBookingPath(
            { id: 7, type: 'Facility', title: 'Central Clinic', detail: 'Main Street', facts: [] },
            'facility',
        ),
        '/patient/appointments?book=true&source=facility&facilityId=7',
    );
});

test('facility results expose available directory context and omit missing contact fields', () => {
    const [result] = mapCareResults(
        [
            {
                facilityName: 'Central Clinic',
                facilityType: 'clinic',
                address: 'Main Street',
                doctors: 'Dr. Santos',
                specializations: 'Cardiology',
                mobileNumber: null,
            },
        ],
        'facility',
    );
    assert.equal(result.detail, 'Main Street');
    assert.deepEqual(result.facts, [
        { label: 'Facility Type', value: 'clinic' },
        { label: 'Address', value: 'Main Street' },
        { label: 'Specializations', value: 'Cardiology' },
        { label: 'Doctors', value: 'Dr. Santos' },
    ]);
});
