import Router from './lib/Router.ts';

type OpenApiOperation = {
    summary: string;
    description: string;
    tags: string[];
    operationId: string;
    parameters?: OpenApiParameter[];
    responses: Record<string, OpenApiResponse>;
    security?: Array<{ bearerAuth: [] }>;
    requestBody?: {
        required: true;
        content: Record<string, { schema: Record<string, unknown> }>;
    };
};

type OpenApiParameter = {
    name: string;
    in: 'path' | 'query';
    required?: boolean;
    description: string;
    schema: Record<string, unknown>;
};

type OpenApiResponse = {
    description: string;
    content?: Record<string, { schema: Record<string, unknown> }>;
};

type OpenApiDocument = {
    openapi: '3.0.3';
    info: { title: string; version: string; description: string };
    servers: Array<{ url: string; description: string }>;
    tags: Array<{ name: string; description: string }>;
    paths: Record<string, Record<string, OpenApiOperation>>;
    components: { securitySchemes: { bearerAuth: { type: 'http'; scheme: 'bearer'; bearerFormat: 'JWT' } } };
};

const publicPaths = new Set(['/auth/login', '/auth/refresh', '/auth/logout', '/auth/register']);

const apiDescription = `
MedQueue Flow is a role-protected healthcare operations API for privacy-safe care discovery, patient self-service, facility workflows, and root-only network oversight.

## Access and scope

- **Public directory and account operations** support registration, sign-in, and privacy-safe care discovery without a bearer token.
- **Patient operations** derive ownership from the authenticated token; a patient can access only their own profile, appointments, and permitted care information.
- **Facility operations** require both an authorized role and an active facility assignment. Supply the documented \`facilityId\` only where required; it never broadens access.
- **Doctor workflows** additionally verify that the doctor is assigned to the facility and is the attending doctor where an appointment action requires it.
- **Root operations** are database-wide and root-only. They never use active-facility context.

## Authentication

Protected endpoints require a short-lived HS256 bearer JWT. Sign in through **POST /api/auth/login**, then use Swagger's **Authorize** control to provide \`Bearer <token>\`. The API validates token issuer, audience, expiry, account state, role, and any required facility assignment for every protected request.

## Using this reference

Every operation starts with its operation type and includes its authorization requirement, known path/query parameters, request guidance, and intentional response descriptions. Request bodies are validated at the API boundary. Do not send server-managed fields, credentials other than the sign-in request, or real patient data.

## Safe testing

Use only approved development data with **Try it out**. The configured server below is the API server, not the Swagger documentation server. State-changing endpoints enforce appointment ownership, role boundaries, facility scope, and valid appointment transitions; a successful request remains subject to those rules.
`.trim();

const jsonObjectSchema = (description: string): Record<string, unknown> => ({
    type: 'object',
    description,
    additionalProperties: true,
});

const successResponse = (description: string): OpenApiResponse => ({
    description,
    content: { 'application/json': { schema: jsonObjectSchema('Response shape varies by the documented operation.') } },
});

const tagForPath = (path: string): string => {
    if (path.startsWith('/auth')) return 'Authentication';
    if (path.startsWith('/public')) return 'Public directory';
    if (path.startsWith('/root')) return 'Root portal';
    if (path.startsWith('/admin')) return 'Facility operations';
    if (path.startsWith('/doctor')) return 'Doctor workspace';
    if (path.startsWith('/appointments')) return 'Patient appointments';
    if (path.startsWith('/resources')) return 'Protected resources';
    return 'Portal';
};

const titleForPath = (path: string): string =>
    path
        .replace(/^\//, '')
        .replace(/[:/-]/g, ' ')
        .replace(/\b\w/g, (letter) => letter.toUpperCase()) || 'Service health';

const operationIdFor = (method: string, path: string): string =>
    `${method}${path
        .replace(/[:/-]/g, ' ')
        .replace(/\b\w/g, (letter) => letter.toUpperCase())
        .replace(/\s/g, '')}`;

const pathParameterDescriptions: Record<string, string> = {
    id: 'Numeric record identifier.',
    appointmentId: 'Numeric appointment identifier.',
    assetId: 'Opaque avatar asset identifier from the authenticated account.',
    patientUserId: 'Numeric user identifier for the patient record.',
    scheduleId: 'Numeric doctor schedule identifier.',
    userId: 'Numeric user identifier for the member record.',
    role: 'Portal role to validate for the authenticated user.',
    kind: 'Supported directory or resource kind for this route.',
};

const pathParametersFor = (path: string): OpenApiParameter[] =>
    [...path.matchAll(/:([A-Za-z0-9_]+)/g)].map(([, name]) => ({
        name,
        in: 'path',
        required: true,
        description:
            path.startsWith('/referrals/') ||
            path.startsWith('/appointment-changes/') ||
            path.startsWith('/facility-requests/')
                ? 'Opaque referral, appointment-change, facility-request, or managed-document UUID.'
                : (path === '/admin/reports/:kind' || path === '/root/reports/:kind') && name === 'kind'
                  ? 'Report kind. Medical reports require patientId.'
                  : (pathParameterDescriptions[name] ?? 'Route identifier.'),
        schema:
            path.startsWith('/referrals/') ||
            path.startsWith('/appointment-changes/') ||
            path.startsWith('/facility-requests/')
                ? { type: 'string', format: 'uuid' }
                : (path === '/admin/reports/:kind' || path === '/root/reports/:kind') && name === 'kind'
                  ? {
                        type: 'string',
                        enum:
                            path === '/root/reports/:kind'
                                ? [
                                      'patients',
                                      'appointments',
                                      'metrics',
                                      'directory',
                                      'medical-record',
                                      'medical-certificate',
                                      'facilities',
                                      'schedules',
                                  ]
                                : [
                                      'patients',
                                      'appointments',
                                      'metrics',
                                      'directory',
                                      'medical-record',
                                      'medical-certificate',
                                  ],
                    }
                  : name === 'assetId' || name === 'kind' || name === 'role'
                    ? { type: 'string' }
                    : { type: 'integer' },
    }));

const queryParameter = (
    name: string,
    description: string,
    schema: Record<string, unknown> = { type: 'string' },
): OpenApiParameter => ({ name, in: 'query', description, schema });

const paginationParameters = (): OpenApiParameter[] => [
    queryParameter('page', 'One-based result page. Defaults to 1.', { type: 'integer', minimum: 1, default: 1 }),
    queryParameter('pageSize', 'Maximum rows per page. Defaults to 25 and cannot exceed 100.', {
        type: 'integer',
        minimum: 1,
        maximum: 100,
        default: 25,
    }),
];

const queryParametersFor = (method: string, path: string): OpenApiParameter[] => {
    if (method === 'get' && path.startsWith('/facility-requests'))
        return [
            queryParameter(
                'facilityId',
                'Required active facility assignment. Non-admin users see only their own requests.',
                { type: 'integer', minimum: 1 },
            ),
            ...(path === '/facility-requests'
                ? [
                      queryParameter('page', 'One-based page of 20 requests.', {
                          type: 'integer',
                          minimum: 1,
                          maximum: 10000,
                          default: 1,
                      }),
                  ]
                : []),
        ];
    if (path === '/appointment-changes' || path === '/appointment-changes/options')
        return [
            queryParameter(
                'facilityId',
                'Required for facility roles; patients are always limited to their own visits.',
                { type: 'integer', minimum: 1 },
            ),
        ];
    if (path === '/referrals' || path === '/referrals/options')
        return [
            queryParameter('facilityId', 'Required for doctors; must be an active facility assignment.', {
                type: 'integer',
                minimum: 1,
            }),
            queryParameter(
                'destinationFacilityId',
                'Receiving facility for doctor choices; defaults to the source facility.',
                { type: 'integer', minimum: 1 },
            ),
            queryParameter('appointmentId', 'Optional participant-scoped visit filter.', {
                type: 'integer',
                minimum: 1,
            }),
        ];
    if (path === '/avatars/initials')
        return [
            {
                ...queryParameter('seed', 'Name or label used to derive up to two initials.', {
                    type: 'string',
                    minLength: 1,
                    maxLength: 120,
                }),
                required: true,
            },
        ];
    if (path.startsWith('/resources/') && !path.endsWith('/:id')) return paginationParameters();
    if (path === '/admin/reports/:kind')
        return [
            queryParameter('facilityId', 'Required active facility identifier.', { type: 'integer', minimum: 1 }),
            queryParameter('patientId', 'Required only for medical-record and medical-certificate reports.', {
                type: 'integer',
                minimum: 1,
            }),
        ];
    if (path === '/root/reports/:kind')
        return [
            queryParameter('patientId', 'Required only for medical-record and medical-certificate reports.', {
                type: 'integer',
                minimum: 1,
            }),
        ];
    if (method === 'get' && path === '/admin/members')
        return [
            queryParameter('facilityId', 'Required active facility identifier.', { type: 'integer', minimum: 1 }),
            ...paginationParameters(),
            queryParameter('search', 'Optional member search text, limited to 100 characters.'),
            queryParameter('role', 'Optional facility-member role filter.', {
                type: 'string',
                enum: ['admin', 'doctor', 'nurse', 'staff'],
            }),
        ];
    if (method === 'get' && path === '/admin/members/lookup')
        return [
            queryParameter('email', 'Required email address of the existing account.', {
                type: 'string',
                format: 'email',
            }),
        ];
    if (method === 'delete' && path === '/admin/members/:userId')
        return [queryParameter('facilityId', 'Required active facility identifier.', { type: 'integer', minimum: 1 })];
    if (method === 'get' && path === '/admin/schedules/:scheduleId/affected-appointments')
        return [queryParameter('facilityId', 'Required active facility identifier.', { type: 'integer', minimum: 1 })];
    if (method === 'get' && (path === '/admin/schedules' || path === '/admin/schedule-presets'))
        return [
            queryParameter('facilityId', 'Required active facility identifier.', { type: 'integer', minimum: 1 }),
            queryParameter(
                'doctorId',
                'Optional doctor identifier; doctor callers remain restricted to their token identity.',
                { type: 'integer', minimum: 1 },
            ),
            queryParameter('through', 'Publish active weekly duty through this calendar date.', {
                type: 'string',
                format: 'date',
            }),
            queryParameter('dateFrom', 'Optional inclusive appointment date in YYYY-MM-DD format.'),
            queryParameter('dateTo', 'Optional inclusive appointment date in YYYY-MM-DD format.'),
        ];
    if (path === '/directory/availability')
        return [
            queryParameter('facilityId', 'Required facility identifier.', { type: 'integer', minimum: 1 }),
            queryParameter(
                'slotView',
                'Use individual for distinct patient appointment times; block preserves older clients.',
                { type: 'string', enum: ['individual', 'block'], default: 'block' },
            ),
            queryParameter('from', 'Inclusive ISO start date. Defaults to today.', { type: 'string', format: 'date' }),
            queryParameter('doctorId', 'Optional doctor filter.', { type: 'integer', minimum: 1 }),
            queryParameter('excludeAppointmentId', 'Owned appointment excluded when editing a pending request.', {
                type: 'integer',
                minimum: 1,
            }),
            queryParameter('to', 'Inclusive ISO end date within the rolling published year. Defaults to from.', {
                type: 'string',
                format: 'date',
            }),
        ];
    if (path === '/admin/patients/:patientUserId')
        return [
            queryParameter('facilityId', 'Required active facility identifier.', { type: 'integer', minimum: 1 }),
            queryParameter('full', 'Set to true to include the facility appointment summary.', { type: 'boolean' }),
        ];
    if (path.includes('/consultations')) {
        const parameters = [
            ...(path.startsWith('/admin/')
                ? [
                      queryParameter('facilityId', 'Required active facility identifier.', {
                          type: 'integer',
                          minimum: 1,
                      }),
                  ]
                : [queryParameter('facilityId', 'Optional facility identifier.', { type: 'integer', minimum: 1 })]),
            queryParameter('doctorId', 'Optional doctor identifier.', { type: 'integer', minimum: 1 }),
            queryParameter('appointmentId', 'Optional appointment identifier; supported by outcome routes.', {
                type: 'integer',
                minimum: 1,
            }),
            queryParameter('status', 'Optional appointment status filter.'),
            queryParameter('dateFrom', 'Optional inclusive appointment date in YYYY-MM-DD format.'),
            queryParameter('dateTo', 'Optional inclusive appointment date in YYYY-MM-DD format.'),
            queryParameter('dateFrom', 'Inclusive ISO start date.', { type: 'string', format: 'date' }),
            queryParameter('dateTo', 'Inclusive ISO end date.', { type: 'string', format: 'date' }),
        ];
        return path.endsWith('/consultations')
            ? parameters.filter((parameter) => parameter.name !== 'appointmentId')
            : parameters;
    }
    if (path === '/root/appointments') {
        return [
            ...paginationParameters(),
            queryParameter('status', 'Filter by appointment status.'),
            queryParameter('facilityId', 'Optional facility identifier.', { type: 'integer', minimum: 1 }),
            queryParameter('doctorId', 'Optional doctor identifier.', { type: 'integer', minimum: 1 }),
            queryParameter('followup', 'Optional visit type filter.', { type: 'string', enum: ['yes', 'no'] }),
            queryParameter('search', 'Optional appointment or patient search text.'),
        ];
    }
    if (path === '/root/:kind' || path === '/admin/directory/:kind')
        return [
            ...paginationParameters(),
            queryParameter('search', 'Optional text filter, limited to 100 characters.'),
        ];
    if (method === 'get' && (path === '/admin/appointments' || path === '/admin/appointments/today')) {
        return [
            ...paginationParameters(),
            queryParameter('facilityId', 'Required active facility identifier.', { type: 'integer', minimum: 1 }),
            ...(path === '/admin/appointments'
                ? [queryParameter('status', 'Optional appointment status filter.')]
                : []),
            queryParameter('search', 'Optional appointment or patient search text.'),
        ];
    }
    if (path === '/admin/search')
        return [
            queryParameter('type', 'Directory type to search.'),
            queryParameter('q', 'Search text.'),
            queryParameter('facilityId', 'Active facility identifier.', { type: 'integer', minimum: 1 }),
        ];
    if (path === '/public/directory/search')
        return [
            queryParameter('type', 'Directory type: doctor or facility.'),
            queryParameter(
                'q',
                'Optional privacy-safe search text; omit or leave empty to list the selected category. Non-empty text requires at least three characters.',
            ),
        ];
    if (path === '/directory/search')
        return [
            queryParameter('type', 'Directory type: doctor or facility.'),
            queryParameter(
                'q',
                'Optional doctor name, specialization, facility search text; omit or leave empty to list the selected category.',
            ),
        ];
    if (
        method === 'get' &&
        (path.startsWith('/doctor/') || path.startsWith('/admin/') || path === '/dashboard/overview')
    )
        return [queryParameter('facilityId', 'Active facility identifier.', { type: 'integer', minimum: 1 })];
    return [];
};

const operationTypeFor = (path: string): string => {
    if (path === '/avatars/initials') return 'Public generated avatar operation';
    if (path.startsWith('/resources/')) return 'Protected resource operation';
    if (path.startsWith('/root/')) return 'Root-only, database-wide operation';
    if (path.startsWith('/admin/')) return 'Authorized facility operation';
    if (path.startsWith('/referrals'))
        return 'Participant-only referral review within or between facilities. Both the patient and named receiving doctor must accept. Cross-facility acceptance closes the source visit as referred; the patient books a separate destination appointment. Clinical responses are non-cacheable; full patient records are not exposed by referral review.';
    if (path.startsWith('/doctor/')) return 'Doctor-owned facility workflow';
    if (path.startsWith('/appointments/mine')) return 'Patient-owned appointment workflow';
    if (path.startsWith('/public/')) return 'Privacy-safe public directory operation';
    if (path === '/auth/login' || path === '/auth/register') return 'Public account operation';
    if (path.startsWith('/auth/') || path === '/account/avatar' || path.startsWith('/avatars/'))
        return 'Authenticated account operation';
    if (path.startsWith('/dashboard/')) return 'Role-scoped dashboard operation';
    if (path.startsWith('/directory/')) return 'Authenticated directory operation';
    if (path.startsWith('/context/')) return 'Authorized facility context operation';
    if (path.startsWith('/profile/')) return 'Patient self-service operation';
    return 'Authenticated portal support operation';
};

const routeDetailFor = (method: string, path: string): string => {
    if (path.startsWith('/facility-requests'))
        return 'Active doctor/nurse/staff senders and administrators at the selected facility only; patients and root are excluded. Senders read only their own conversations. Administrators can reply and set status. Messages stay private to the sender and facility administrators. No schedules or appointments are changed. Creating a request requires another active facility administrator recipient.';
    if (path === '/avatars/initials')
        return 'Generate a standalone SVG avatar with up to two initials derived from the supplied seed; no account or uploaded image is read.';
    if (path.startsWith('/resources/')) {
        const resource = titleForPath(path.replace('/resources/', '').replace('/:id', ''));
        if (method === 'get')
            return path.endsWith('/:id')
                ? `Retrieve one ${resource} record by identifier.`
                : `Return a paginated list of ${resource} records.`;
        if (method === 'post') return `Create a ${resource} record. Server-managed fields are rejected.`;
        if (method === 'put') return `Update the selected ${resource} record. Server-managed fields are rejected.`;
        return `Permanently delete the selected ${resource} record when retention rules permit.`;
    }
    if (path.startsWith('/root/')) return 'This route never adopts active-facility context.';
    if (path.startsWith('/admin/')) return 'Provide an active facility identifier where the route requires one.';
    if (path.startsWith('/doctor/')) return 'The API verifies the attending doctor and active facility assignment.';
    if (path.startsWith('/appointments/mine')) return 'The API derives ownership from the bearer token.';
    if (path.startsWith('/public/')) return 'It returns only the explicitly documented public fields.';
    if (path.startsWith('/auth/'))
        return path === '/auth/login'
            ? 'Authenticate an account, receive a short-lived bearer token, and set a rotating refresh cookie.'
            : path === '/auth/refresh'
              ? 'Rotate the HttpOnly refresh cookie and receive a new short-lived bearer token.'
              : path === '/auth/register'
                ? 'Register a patient account using validated profile and account data.'
                : 'Authenticated account operation.';
    if (path === '/account/avatar')
        return 'Upload one JPEG, PNG, or WebP profile image. The API validates the actual image and creates safe renditions.';
    if (path.startsWith('/avatars/'))
        return "Return an authenticated user's current avatar rendition; storage paths are never exposed.";
    return 'Review the declared parameters and authorization requirement before calling this route.';
};

const detailFor = (method: string, path: string): string =>
    `Operation type: ${operationTypeFor(path)}.\n\n${routeDetailFor(method, path)}`;

const summaryFor = (method: string, path: string): string => {
    if (path === '/avatars/initials') return 'Generate initials avatar';
    if (path === '/auth/login') return 'Sign in';
    if (path === '/auth/refresh') return 'Refresh session';
    if (path === '/auth/logout') return 'Sign out';
    if (path === '/auth/register') return 'Register patient account';
    if (path.startsWith('/resources/'))
        return `${method === 'get' ? (path.endsWith('/:id') ? 'Get' : 'List') : method === 'post' ? 'Create' : method === 'put' ? 'Update' : 'Delete'} ${titleForPath(path.replace('/resources/', '').replace('/:id', ''))}`;
    return `${method.toUpperCase()} ${titleForPath(path)}`;
};

const usesJsonBody = (method: string, path: string): boolean =>
    method === 'post' ||
    (method === 'patch' && path === '/admin/schedule-presets/:presetId') ||
    (method === 'put' && path !== '/account/avatar') ||
    (method === 'delete' && path.endsWith('/schedules/:scheduleId')) ||
    (method === 'delete' && path === '/admin/members');

const requestSchemaFor = (method: string, path: string): Record<string, unknown> => {
    if (method === 'post' && path.startsWith('/facility-requests')) {
        const creating = path === '/facility-requests';
        return {
            type: 'object',
            additionalProperties: false,
            required: creating ? ['facilityId', 'category', 'subject', 'message'] : ['facilityId', 'message'],
            properties: {
                facilityId: { type: 'integer', minimum: 1 },
                message: {
                    type: 'string',
                    minLength: 1,
                    maxLength: 2000,
                    description:
                        'Operational concerns only. Do not include patient records or personal medical details.',
                },
                ...(creating
                    ? {
                          category: {
                              type: 'string',
                              enum: ['leave', 'off_day', 'schedule_conflict', 'update', 'other'],
                          },
                          subject: { type: 'string', minLength: 1, maxLength: 120 },
                          startsOn: {
                              type: 'string',
                              format: 'date',
                              description: 'Supply both affected dates or neither.',
                          },
                          endsOn: { type: 'string', format: 'date', description: 'On or after startsOn.' },
                      }
                    : {
                          status: {
                              type: 'string',
                              enum: ['open', 'in_review', 'resolved', 'declined'],
                              description:
                                  'Administrators only. Reply is recorded with the resulting status; no schedule changes are applied.',
                          },
                      }),
            },
        };
    }
    if (method === 'post' && path === '/appointment-changes')
        return {
            type: 'object',
            required: ['appointmentId', 'date', 'time', 'reason'],
            properties: {
                appointmentId: { type: 'integer', minimum: 1 },
                date: { type: 'string', format: 'date' },
                time: { type: 'string', example: '09:30' },
                reason: { type: 'string', enum: ['overtime', 'cancellation', 'referral', 'other'] },
                note: {
                    type: 'string',
                    maxLength: 500,
                    description: 'Scheduling only; do not include clinical details.',
                },
            },
        };
    if (method === 'post' && path === '/appointment-changes/:id/respond')
        return {
            type: 'object',
            required: ['action'],
            properties: { action: { type: 'string', enum: ['accept', 'decline', 'cancel'] } },
        };
    if (method === 'post' && path === '/referrals')
        return {
            type: 'object',
            required: ['facilityId', 'appointmentId', 'receiverDoctorId', 'symptoms'],
            properties: {
                facilityId: { type: 'integer', minimum: 1 },
                destinationFacilityId: { type: 'integer', minimum: 1, description: 'Defaults to the source facility.' },
                appointmentId: { type: 'integer', minimum: 1 },
                receiverDoctorId: { type: 'integer', minimum: 1 },
                symptoms: { type: 'string', minLength: 1, maxLength: 5000 },
                medications: { type: 'string', maxLength: 5000 },
                historySummary: { type: 'string', maxLength: 5000 },
                includePreviousVitals: { type: 'boolean', default: false },
                fileIds: { type: 'array', maxItems: 10, uniqueItems: true, items: { type: 'string', format: 'uuid' } },
            },
        };
    if (method === 'post' && path === '/referrals/:id/respond')
        return {
            type: 'object',
            required: ['action'],
            properties: { action: { type: 'string', enum: ['accept', 'decline', 'cancel'] } },
        };
    if (path === '/auth/login') {
        return {
            type: 'object',
            required: ['email', 'password'],
            properties: {
                email: { type: 'string', format: 'email', description: 'Account email address.' },
                password: { type: 'string', format: 'password', description: 'Account password.' },
                remember: {
                    type: 'boolean',
                    description: 'Persist the refresh cookie across browser restarts on a trusted device.',
                },
            },
        };
    }
    if (path === '/auth/change-password') {
        return {
            type: 'object',
            required: ['currentPassword', 'newPassword'],
            properties: {
                currentPassword: { type: 'string', format: 'password' },
                newPassword: { type: 'string', format: 'password', minLength: 12 },
            },
        };
    }
    if (path === '/auth/register') {
        return {
            type: 'object',
            required: [
                'firstName',
                'lastName',
                'email',
                'password',
                'dateOfBirth',
                'agreement',
                'captchaToken',
                'captchaAnswer',
            ],
            properties: {
                firstName: { type: 'string', minLength: 1 },
                lastName: { type: 'string', minLength: 1 },
                email: { type: 'string', format: 'email' },
                password: { type: 'string', format: 'password', minLength: 8 },
                dateOfBirth: { type: 'string', format: 'date' },
                agreement: {
                    type: 'boolean',
                    description: 'Confirms acceptance of the User Agreement and Privacy Policy.',
                },
                captchaToken: { type: 'string', description: 'Signed human-verification challenge token.' },
                captchaAnswer: { type: 'string', description: 'Answer to the challenge.' },
            },
        };
    }
    if (method === 'post' && path === '/admin/members') {
        return {
            type: 'object',
            required: ['facilityId', 'firstName', 'lastName', 'email', 'password', 'role'],
            properties: {
                facilityId: { type: 'integer', minimum: 1 },
                firstName: { type: 'string', minLength: 1 },
                lastName: { type: 'string', minLength: 1 },
                email: { type: 'string', format: 'email' },
                password: { type: 'string', format: 'password', minLength: 8 },
                role: { type: 'string', enum: ['admin', 'doctor', 'nurse', 'staff'] },
                specializationId: { type: 'integer', minimum: 1, description: 'Required when role is doctor.' },
            },
        };
    }
    if (method === 'put' && path === '/admin/members/:userId') {
        return {
            type: 'object',
            required: ['facilityId', 'firstName', 'lastName'],
            properties: {
                facilityId: { type: 'integer', minimum: 1 },
                firstName: { type: 'string', minLength: 1 },
                lastName: { type: 'string', minLength: 1 },
            },
        };
    }
    if (method === 'delete' && path === '/admin/members') {
        return {
            type: 'object',
            required: ['facilityId', 'userIds'],
            properties: {
                facilityId: { type: 'integer', minimum: 1 },
                userIds: { type: 'array', minItems: 1, maxItems: 100, items: { type: 'integer', minimum: 1 } },
            },
        };
    }
    if (
        (method === 'post' &&
            ['/admin/schedules/:scheduleId/close', '/admin/schedules/:scheduleId/reopen'].includes(path)) ||
        (method === 'delete' &&
            (path === '/admin/schedules/:scheduleId' || path === '/admin/schedule-presets/:presetId'))
    ) {
        return {
            type: 'object',
            required: ['facilityId'],
            properties: { facilityId: { type: 'integer', minimum: 1 } },
        };
    }
    if (path.endsWith('/cancel')) {
        return {
            type: 'object',
            properties: {
                facilityId: { type: 'integer', minimum: 1, description: 'Required for facility-scoped cancellations.' },
                reason: {
                    type: 'string',
                    maxLength: 500,
                    description: 'Required for confirmed appointment cancellations.',
                },
            },
        };
    }
    if (
        path.endsWith('/queue-in') ||
        path.endsWith('/start') ||
        path.endsWith('/complete') ||
        path.endsWith('/confirm')
    ) {
        return {
            type: 'object',
            required: ['facilityId'],
            properties: { facilityId: { type: 'integer', minimum: 1, description: 'Active facility identifier.' } },
        };
    }
    if (path.endsWith('/notify-delay')) {
        return {
            type: 'object',
            required: ['facilityId'],
            properties: {
                facilityId: { type: 'integer', minimum: 1 },
                estimatedMinutes: { type: 'integer', minimum: 1, maximum: 1440 },
            },
        };
    }
    if (path.endsWith('/timing-reason')) {
        return {
            type: 'object',
            required: ['facilityId', 'kind', 'reason'],
            properties: {
                facilityId: { type: 'integer', minimum: 1 },
                kind: { type: 'string', enum: ['delayed', 'unattended', 'withheld', 'extended', 'other'] },
                reason: { type: 'string', minLength: 1, maxLength: 500 },
            },
        };
    }
    if (path.includes('/consultation')) {
        return {
            type: 'object',
            required: ['facilityId', 'diagnosis', 'prescription'],
            properties: {
                facilityId: { type: 'integer', minimum: 1 },
                diagnosis: { type: 'string', maxLength: 5000 },
                prescription: { type: 'string', maxLength: 5000 },
            },
        };
    }
    if (path === '/appointments/mine') {
        return {
            type: 'object',
            required: ['facilityId', 'doctorId', 'appointmentDate', 'appointmentTime'],
            properties: {
                referralId: {
                    type: 'string',
                    format: 'uuid',
                    description: 'Accepted cross-facility referral for this destination booking; creation only.',
                },
                facilityId: { type: 'integer', minimum: 1 },
                doctorId: { type: 'integer', minimum: 1 },
                appointmentDate: { type: 'string', format: 'date' },
                appointmentTime: { type: 'string', example: '09:30' },
                recurrence: { type: 'string', enum: ['daily', 'weekly', 'monthly', 'yearly'] },
                patientComplaints: { type: 'string', maxLength: 2000 },
            },
        };
    }
    if (path === '/admin/appointments') {
        return {
            type: 'object',
            required: ['facilityId', 'patientUserId', 'doctorId', 'appointmentDate', 'appointmentTime'],
            properties: {
                facilityId: { type: 'integer', minimum: 1 },
                patientUserId: { type: 'integer', minimum: 1 },
                doctorId: { type: 'integer', minimum: 1 },
                appointmentDate: { type: 'string', format: 'date' },
                appointmentTime: { type: 'string', example: '09:30' },
                patientComplaints: { type: 'string', maxLength: 2000 },
            },
        };
    }
    if (path === '/admin/schedules') {
        const clock = { type: 'string', pattern: '^(?:[01][0-9]|2[0-3]):[0-5][0-9]$', example: '13:30' };
        return {
            type: 'object',
            required: ['facilityId', 'doctorId', 'scheduledDate'],
            properties: {
                facilityId: { type: 'integer', minimum: 1 },
                doctorId: { type: 'integer', minimum: 1 },
                pairedNurseUserId: { type: 'integer', minimum: 1, nullable: true },
                scheduledDate: { type: 'string', format: 'date', description: 'First duty date for a weekly preset.' },
                maxSlot: {
                    type: 'integer',
                    minimum: 1,
                    maximum: 32767,
                    description: 'Required only for legacy requests without bookingMode.',
                },
                bookingMode: {
                    type: 'string',
                    enum: ['duration', 'capacity'],
                    description: 'With blocks[].value, derives appointment minutes and patient capacity per block.',
                },
                weekly: { type: 'boolean', default: false },
                timeIn: clock,
                timeOut: clock,
                weekdays: {
                    type: 'array',
                    minItems: 1,
                    maxItems: 7,
                    uniqueItems: true,
                    items: { type: 'integer', minimum: 0, maximum: 6 },
                    description: 'Sunday=0 through Saturday=6.',
                },
                blocks: {
                    type: 'array',
                    minItems: 1,
                    maxItems: 12,
                    items: {
                        type: 'object',
                        required: ['timeIn', 'timeOut'],
                        properties: {
                            timeIn: clock,
                            timeOut: clock,
                            value: {
                                type: 'integer',
                                minimum: 1,
                                description: 'Minutes per appointment or maximum patients, according to bookingMode.',
                            },
                        },
                    },
                },
            },
            anyOf: [
                { required: ['maxSlot'], not: { required: ['bookingMode'] } },
                { required: ['bookingMode', 'blocks'] },
            ],
            oneOf: [
                {
                    anyOf: [{ required: ['timeIn', 'timeOut'] }, { required: ['blocks'] }],
                    properties: { weekly: { enum: [false] } },
                },
                { required: ['weekly', 'weekdays', 'blocks'], properties: { weekly: { enum: [true] } } },
            ],
        };
    }
    return jsonObjectSchema('Validated JSON request body. Do not send server-managed fields or real patient data.');
};

const requestBodyFor = (method: string, path: string): OpenApiOperation['requestBody'] => {
    if (path === '/account/avatar') {
        return {
            required: true,
            content: {
                'multipart/form-data': {
                    schema: {
                        type: 'object',
                        required: ['avatar'],
                        properties: { avatar: { type: 'string', format: 'binary' } },
                    },
                },
            },
        };
    }

    return {
        required: true,
        content: {
            'application/json': {
                schema: requestSchemaFor(method, path),
            },
        },
    };
};

const responsesFor = (method: string, path: string): Record<string, OpenApiResponse> => {
    const successDescription =
        method === 'delete'
            ? 'The deletion or assignment-removal operation completed.'
            : method === 'post' && !path.endsWith('/cancel')
              ? 'The create or state-transition operation completed.'
              : 'The requested operation completed.';
    const responses: Record<string, OpenApiResponse> = {
        '200': successResponse(successDescription),
        '400': { description: 'The request failed validation or contains unsupported input.' },
        '401': { description: 'Authentication is required or the bearer token is invalid.' },
        '403': { description: 'The authenticated account is not authorized for this operation or facility.' },
        '404': { description: 'The requested record or route-specific resource was not found.' },
    };

    if (path === '/auth/login')
        responses['429'] = { description: 'Too many sign-in attempts. Retry after the rate-limit window.' };
    if (
        path.includes('appointments') ||
        path.includes('schedule') ||
        path.startsWith('/facility-requests') ||
        path.endsWith('/change-password')
    )
        responses['409'] = {
            description: 'The requested state transition or unique record conflicts with current data.',
        };
    if (method === 'post' && path.startsWith('/facility-requests')) {
        responses['201'] = successResponse('The request or reply was saved with a generic participant notification.');
        delete responses['200'];
    }
    return responses;
};

/**
 * Builds the interactive API reference from the application's registered route definitions.
 *
 * @remarks The document intentionally exposes route contracts and authorization requirements, never sample credentials or patient data.
 * @param apiBaseUrl {string} The externally reachable base URL for API requests made from Swagger UI.
 * @returns {OpenApiDocument} The OpenAPI document served by the Swagger server at `/api-docs/openapi.json`.
 */
export const createOpenApiDocument = (apiBaseUrl: string): OpenApiDocument => {
    const paths: OpenApiDocument['paths'] = {};

    for (const route of Router.getRoutes()) {
        const path = `/api${route.path.replace(/:([A-Za-z0-9_]+)/g, '{$1}')}`;
        const method = route.method.toLowerCase();
        const isPublic = publicPaths.has(route.path) || route.path.startsWith('/public/');
        const operation: OpenApiOperation = {
            summary: summaryFor(method, route.path),
            description: detailFor(method, route.path),
            operationId: operationIdFor(method, route.path),
            tags: [tagForPath(route.path)],
            parameters: [...pathParametersFor(route.path), ...queryParametersFor(method, route.path)],
            responses: responsesFor(method, route.path),
            ...(isPublic ? {} : { security: [{ bearerAuth: [] }] }),
            ...(usesJsonBody(method, route.path) || route.path === '/account/avatar'
                ? { requestBody: requestBodyFor(method, route.path) }
                : {}),
        };

        paths[path] ??= {};
        paths[path][method] = operation;
    }

    return {
        openapi: '3.0.3',
        info: {
            title: 'MedQueue Flow API',
            version: '1.0.0',
            description: apiDescription,
        },
        servers: [{ url: apiBaseUrl, description: 'Configured API server' }],
        tags: [
            { name: 'Authentication', description: 'Sign-in, registration, and account access.' },
            { name: 'Public directory', description: 'Privacy-safe care discovery.' },
            { name: 'Patient appointments', description: 'Patient-owned appointment workflows.' },
            { name: 'Facility operations', description: 'Authorized facility-scoped operations.' },
            { name: 'Doctor workspace', description: 'Assigned doctor appointment workflows.' },
            { name: 'Root portal', description: 'Database-wide root-only oversight.' },
            { name: 'Protected resources', description: 'Authenticated CRUD resources.' },
            { name: 'Portal', description: 'Authenticated portal support endpoints.' },
        ],
        paths,
        components: {
            securitySchemes: {
                bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
            },
        },
    };
};
