/**
 * Unit tests for candidateService.addCandidate
 * Covers US-1 through US-7
 */

// ─── Mock @prisma/client before any imports ──────────────────────────────────
jest.mock('@prisma/client', () => {
    class PrismaClientInitializationError extends Error {
        constructor(message: string) {
            super(message);
            this.name = 'PrismaClientInitializationError';
        }
    }

    const mockPrismaInstance = {
        candidate: {
            create: jest.fn(),
            update: jest.fn(),
            findUnique: jest.fn(),
        },
        education: {
            create: jest.fn().mockResolvedValue({ id: 10 }),
            update: jest.fn(),
        },
        workExperience: {
            create: jest.fn().mockResolvedValue({ id: 20 }),
            update: jest.fn(),
        },
        resume: {
            create: jest.fn().mockResolvedValue({
                id: 30,
                candidateId: 1,
                filePath: '/cv.pdf',
                fileType: 'pdf',
                uploadDate: new Date(),
            }),
        },
    };

    return {
        PrismaClient: jest.fn(() => mockPrismaInstance),
        Prisma: { PrismaClientInitializationError },
        __mockPrismaInstance: mockPrismaInstance,
    };
});

import { addCandidate } from '../application/services/candidateService';
import { validateCandidateData } from '../application/validator';
import { PrismaClient, Prisma } from '@prisma/client';

// Helper to get the shared mock Prisma instance
const getMockPrisma = () => (jest.requireMock('@prisma/client') as any).__mockPrismaInstance;

// ─── Helpers ─────────────────────────────────────────────────────────────────
const validCandidate = () => ({
    firstName: 'María',
    lastName: 'García',
    email: 'maria.garcia@example.com',
    phone: '612345678',
    address: 'Calle Mayor 1, Madrid',
});

const validEducation = () => ({
    institution: 'Universidad Complutense',
    title: 'Ingeniería Informática',
    startDate: '2015-09-01',
    endDate: '2020-06-30',
});

const validExperience = () => ({
    company: 'Empresa S.A.',
    position: 'Desarrollador Backend',
    description: 'Desarrollo de APIs REST',
    startDate: '2020-07-01',
    endDate: '2023-12-31',
});

const validCV = () => ({ filePath: '/uploads/cv.pdf', fileType: 'pdf' });

// ─── US-1: Insert a valid candidate ──────────────────────────────────────────
describe('US-1: addCandidate — insert valid candidate', () => {
    beforeEach(() => jest.clearAllMocks());

    describe('happy path', () => {
        it('should save and return the candidate when data is valid', async () => {
            const saved = { id: 1, ...validCandidate() };
            getMockPrisma().candidate.create.mockResolvedValue(saved);

            const result = await addCandidate(validCandidate());

            expect(getMockPrisma().candidate.create).toHaveBeenCalledTimes(1);
            expect(result).toEqual(saved);
        });

        it('should save candidate without optional fields (phone, address)', async () => {
            const data = { firstName: 'Ana', lastName: 'López', email: 'ana@example.com' };
            const saved = { id: 2, ...data };
            getMockPrisma().candidate.create.mockResolvedValue(saved);

            const result = await addCandidate(data);
            expect(result).toEqual(saved);
        });
    });

    describe('error cases', () => {
        it('should throw validation error when firstName is missing', async () => {
            const data = { lastName: 'García', email: 'x@x.com' };
            await expect(addCandidate(data)).rejects.toThrow('Invalid name');
        });

        it('should throw validation error when email is missing', async () => {
            const data = { firstName: 'Ana', lastName: 'López' };
            await expect(addCandidate(data)).rejects.toThrow('Invalid email');
        });
    });
});

// ─── US-2: Candidate data validation ─────────────────────────────────────────
describe('US-2: validateCandidateData — field validation', () => {
    beforeEach(() => jest.clearAllMocks());

    describe('name validation', () => {
        test.each([
            ['empty string', '', 'García'],
            ['single char', 'A', 'García'],
            ['with numbers', 'Ana1', 'García'],
            ['too long', 'A'.repeat(101), 'García'],
            ['valid first, empty last', 'Ana', ''],
            ['valid first, single char last', 'Ana', 'L'],
        ])('should throw Invalid name for name = "%s"', (_label, first, last) => {
            expect(() =>
                validateCandidateData({ firstName: first, lastName: last, email: 'a@b.com' })
            ).toThrow('Invalid name');
        });

        test.each([
            ['simple name', 'Ana', 'López'],
            ['with accent', 'María', 'García'],
            ['compound', 'José Luis', 'Martínez'],
            ['with ñ', 'Begoña', 'Muñoz'],
        ])('should NOT throw for valid name: %s', (_label, first, last) => {
            expect(() =>
                validateCandidateData({ firstName: first, lastName: last, email: 'a@b.com' })
            ).not.toThrow();
        });
    });

    describe('email validation', () => {
        test.each([
            ['no domain', 'user@'],
            ['no @', 'userexample.com'],
            ['empty', ''],
            ['no tld', 'user@example'],
        ])('should throw Invalid email for email = "%s"', (_label, email) => {
            expect(() =>
                validateCandidateData({ firstName: 'Ana', lastName: 'López', email })
            ).toThrow('Invalid email');
        });

        it('should NOT throw for a valid email', () => {
            expect(() =>
                validateCandidateData({ firstName: 'Ana', lastName: 'López', email: 'ana@example.com' })
            ).not.toThrow();
        });
    });

    describe('phone validation', () => {
        test.each([
            ['starts with 1', '112345678'],
            ['too short', '61234567'],
            ['too long', '6123456789'],
            ['starts with 5', '512345678'],
        ])('should throw Invalid phone for phone = "%s"', (_label, phone) => {
            expect(() =>
                validateCandidateData({ firstName: 'Ana', lastName: 'López', email: 'a@b.com', phone })
            ).toThrow('Invalid phone');
        });

        test.each([
            ['6xx', '612345678'],
            ['7xx', '712345678'],
            ['9xx', '912345678'],
        ])('should NOT throw for valid phone %s', (_label, phone) => {
            expect(() =>
                validateCandidateData({ firstName: 'Ana', lastName: 'López', email: 'a@b.com', phone })
            ).not.toThrow();
        });

        it('should NOT throw when phone is undefined', () => {
            expect(() =>
                validateCandidateData({ firstName: 'Ana', lastName: 'López', email: 'a@b.com' })
            ).not.toThrow();
        });
    });

    describe('address validation', () => {
        it('should throw Invalid address when address exceeds 100 chars', () => {
            const address = 'A'.repeat(101);
            expect(() =>
                validateCandidateData({ firstName: 'Ana', lastName: 'López', email: 'a@b.com', address })
            ).toThrow('Invalid address');
        });

        it('should NOT throw for a valid address', () => {
            expect(() =>
                validateCandidateData({
                    firstName: 'Ana', lastName: 'López', email: 'a@b.com', address: 'Calle Mayor 1',
                })
            ).not.toThrow();
        });

        it('should NOT throw when address is undefined', () => {
            expect(() =>
                validateCandidateData({ firstName: 'Ana', lastName: 'López', email: 'a@b.com' })
            ).not.toThrow();
        });
    });

    describe('update mode (id provided)', () => {
        it('should skip all validation when id is present', () => {
            expect(() => validateCandidateData({ id: 5 })).not.toThrow();
        });
    });
});

// ─── US-3: Insert candidate with education ───────────────────────────────────
describe('US-3: addCandidate — with education', () => {
    beforeEach(() => jest.clearAllMocks());

    describe('happy path', () => {
        it('should save candidate and education records', async () => {
            const saved = { id: 1, ...validCandidate() };
            getMockPrisma().candidate.create.mockResolvedValue(saved);
            getMockPrisma().education.create.mockResolvedValue({ id: 10 });

            const result = await addCandidate({ ...validCandidate(), educations: [validEducation()] });
            expect(result).toEqual(saved);
        });

        it('should save candidate with education that has no endDate', async () => {
            const saved = { id: 1, ...validCandidate() };
            getMockPrisma().candidate.create.mockResolvedValue(saved);
            getMockPrisma().education.create.mockResolvedValue({ id: 11 });

            const edu = { institution: 'UPM', title: 'Grado', startDate: '2020-09-01' };
            const result = await addCandidate({ ...validCandidate(), educations: [edu] });
            expect(result).toEqual(saved);
        });

        it('should save candidate with multiple educations', async () => {
            const saved = { id: 1, ...validCandidate() };
            getMockPrisma().candidate.create.mockResolvedValue(saved);
            getMockPrisma().education.create.mockResolvedValue({ id: 10 });

            const result = await addCandidate({
                ...validCandidate(),
                educations: [validEducation(), { institution: 'UAM', title: 'Master', startDate: '2020-09-01' }],
            });
            expect(result).toEqual(saved);
        });
    });

    describe('error cases', () => {
        it('should throw Invalid institution when institution is missing', async () => {
            const edu = { ...validEducation(), institution: '' };
            await expect(addCandidate({ ...validCandidate(), educations: [edu] }))
                .rejects.toThrow('Invalid institution');
        });

        it('should throw Invalid institution when institution is too long', async () => {
            const edu = { ...validEducation(), institution: 'U'.repeat(101) };
            await expect(addCandidate({ ...validCandidate(), educations: [edu] }))
                .rejects.toThrow('Invalid institution');
        });

        it('should throw Invalid title when title is missing', async () => {
            const edu = { ...validEducation(), title: '' };
            await expect(addCandidate({ ...validCandidate(), educations: [edu] }))
                .rejects.toThrow('Invalid title');
        });

        it('should throw Invalid title when title is too long', async () => {
            const edu = { ...validEducation(), title: 'T'.repeat(101) };
            await expect(addCandidate({ ...validCandidate(), educations: [edu] }))
                .rejects.toThrow('Invalid title');
        });

        it('should throw Invalid date when startDate is missing in education', async () => {
            const edu = { institution: 'UPM', title: 'Grado', startDate: '' };
            await expect(addCandidate({ ...validCandidate(), educations: [edu] }))
                .rejects.toThrow('Invalid date');
        });

        it('should throw Invalid end date when education endDate has wrong format', async () => {
            const edu = { ...validEducation(), endDate: '2020/06/30' };
            await expect(addCandidate({ ...validCandidate(), educations: [edu] }))
                .rejects.toThrow('Invalid end date');
        });
    });
});

// ─── US-4: Insert candidate with work experience ─────────────────────────────
describe('US-4: addCandidate — with work experience', () => {
    beforeEach(() => jest.clearAllMocks());

    describe('happy path', () => {
        it('should save candidate and work experience records', async () => {
            const saved = { id: 1, ...validCandidate() };
            getMockPrisma().candidate.create.mockResolvedValue(saved);
            getMockPrisma().workExperience.create.mockResolvedValue({ id: 20 });

            const result = await addCandidate({ ...validCandidate(), workExperiences: [validExperience()] });
            expect(result).toEqual(saved);
        });

        it('should save work experience without optional description and endDate', async () => {
            const saved = { id: 1, ...validCandidate() };
            getMockPrisma().candidate.create.mockResolvedValue(saved);
            getMockPrisma().workExperience.create.mockResolvedValue({ id: 21 });

            const exp = { company: 'ACME', position: 'Dev', startDate: '2021-01-01' };
            const result = await addCandidate({ ...validCandidate(), workExperiences: [exp] });
            expect(result).toEqual(saved);
        });
    });

    describe('error cases', () => {
        it('should throw Invalid company when company is empty', async () => {
            const exp = { ...validExperience(), company: '' };
            await expect(addCandidate({ ...validCandidate(), workExperiences: [exp] }))
                .rejects.toThrow('Invalid company');
        });

        it('should throw Invalid company when company is too long', async () => {
            const exp = { ...validExperience(), company: 'C'.repeat(101) };
            await expect(addCandidate({ ...validCandidate(), workExperiences: [exp] }))
                .rejects.toThrow('Invalid company');
        });

        it('should throw Invalid position when position is empty', async () => {
            const exp = { ...validExperience(), position: '' };
            await expect(addCandidate({ ...validCandidate(), workExperiences: [exp] }))
                .rejects.toThrow('Invalid position');
        });

        it('should throw Invalid position when position is too long', async () => {
            const exp = { ...validExperience(), position: 'P'.repeat(101) };
            await expect(addCandidate({ ...validCandidate(), workExperiences: [exp] }))
                .rejects.toThrow('Invalid position');
        });

        it('should throw Invalid description when description exceeds 200 chars', async () => {
            const exp = { ...validExperience(), description: 'D'.repeat(201) };
            await expect(addCandidate({ ...validCandidate(), workExperiences: [exp] }))
                .rejects.toThrow('Invalid description');
        });

        it('should NOT throw when description is within 200 chars', async () => {
            const saved = { id: 1, ...validCandidate() };
            getMockPrisma().candidate.create.mockResolvedValue(saved);
            getMockPrisma().workExperience.create.mockResolvedValue({ id: 20 });

            const exp = { ...validExperience(), description: 'D'.repeat(200) };
            await expect(addCandidate({ ...validCandidate(), workExperiences: [exp] })).resolves.toBeDefined();
        });

        it('should throw Invalid date when startDate is missing in experience', async () => {
            const exp = { company: 'ACME', position: 'Dev', startDate: '' };
            await expect(addCandidate({ ...validCandidate(), workExperiences: [exp] }))
                .rejects.toThrow('Invalid date');
        });

        it('should throw Invalid end date when experience endDate has wrong format', async () => {
            const exp = { ...validExperience(), endDate: '31-12-2023' };
            await expect(addCandidate({ ...validCandidate(), workExperiences: [exp] }))
                .rejects.toThrow('Invalid end date');
        });
    });
});

// ─── US-5: Insert candidate with CV attachment ───────────────────────────────
describe('US-5: addCandidate — with CV attachment', () => {
    beforeEach(() => jest.clearAllMocks());

    describe('happy path', () => {
        it('should save candidate and resume record', async () => {
            const saved = { id: 1, ...validCandidate() };
            getMockPrisma().candidate.create.mockResolvedValue(saved);
            getMockPrisma().resume.create.mockResolvedValue({
                id: 30, candidateId: 1, filePath: '/cv.pdf', fileType: 'pdf', uploadDate: new Date(),
            });

            const result = await addCandidate({ ...validCandidate(), cv: validCV() });
            expect(result).toEqual(saved);
        });
    });

    describe('error cases', () => {
        it('should throw Invalid CV data when cv lacks filePath', async () => {
            const cv = { fileType: 'pdf' };
            await expect(addCandidate({ ...validCandidate(), cv }))
                .rejects.toThrow('Invalid CV data');
        });

        it('should throw Invalid CV data when cv lacks fileType', async () => {
            const cv = { filePath: '/cv.pdf' };
            await expect(addCandidate({ ...validCandidate(), cv }))
                .rejects.toThrow('Invalid CV data');
        });

        it('should throw Invalid CV data when cv is a string', async () => {
            await expect(addCandidate({ ...validCandidate(), cv: 'bad' }))
                .rejects.toThrow('Invalid CV data');
        });

        it('should throw Invalid CV data when filePath is not a string', async () => {
            const cv = { filePath: 123, fileType: 'pdf' };
            await expect(addCandidate({ ...validCandidate(), cv }))
                .rejects.toThrow('Invalid CV data');
        });

        it('should NOT validate CV when cv is an empty object', async () => {
            const saved = { id: 1, ...validCandidate() };
            getMockPrisma().candidate.create.mockResolvedValue(saved);

            const result = await addCandidate({ ...validCandidate(), cv: {} });
            expect(result).toEqual(saved);
        });
    });
});

// ─── US-6: Duplicate email error ─────────────────────────────────────────────
describe('US-6: addCandidate — duplicate email', () => {
    beforeEach(() => jest.clearAllMocks());

    it('should throw "The email already exists" on Prisma P2002 error', async () => {
        const p2002 = Object.assign(new Error('Unique constraint failed'), { code: 'P2002' });
        getMockPrisma().candidate.create.mockRejectedValue(p2002);

        await expect(addCandidate(validCandidate()))
            .rejects.toThrow('The email already exists in the database');
    });

    it('should rethrow unknown DB errors as-is', async () => {
        const dbError = new Error('Unknown DB error');
        getMockPrisma().candidate.create.mockRejectedValue(dbError);

        await expect(addCandidate(validCandidate())).rejects.toThrow('Unknown DB error');
    });
});

// ─── US-7: Update existing candidate ─────────────────────────────────────────
describe('US-7: addCandidate — update existing candidate', () => {
    beforeEach(() => jest.clearAllMocks());

    describe('happy path', () => {
        it('should update candidate when id is provided', async () => {
            const updated = { id: 5, firstName: 'Carlos', lastName: 'Ruiz', email: 'carlos@example.com' };
            getMockPrisma().candidate.update.mockResolvedValue(updated);

            const result = await addCandidate({ id: 5, firstName: 'Carlos', lastName: 'Ruiz', email: 'carlos@example.com' });
            expect(getMockPrisma().candidate.update).toHaveBeenCalledTimes(1);
            expect(result).toEqual(updated);
        });

        it('should skip validation when id is provided (missing fields allowed)', async () => {
            const updated = { id: 5 };
            getMockPrisma().candidate.update.mockResolvedValue(updated);

            const result = await addCandidate({ id: 5 });
            expect(result).toEqual(updated);
        });
    });

    describe('error cases', () => {
        it('should throw when candidate with given id is not found (P2025)', async () => {
            const notFound = Object.assign(new Error('Record not found'), { code: 'P2025' });
            getMockPrisma().candidate.update.mockRejectedValue(notFound);

            await expect(addCandidate({ id: 99 }))
                .rejects.toThrow('No se pudo encontrar el registro del candidato');
        });

        it('should rethrow generic errors during update', async () => {
            const genericError = new Error('some generic update error');
            getMockPrisma().candidate.update.mockRejectedValue(genericError);

            await expect(addCandidate({ id: 99 }))
                .rejects.toThrow('some generic update error');
        });
    });
});

// ─── Candidate model direct tests ────────────────────────────────────────────
import { Candidate } from '../domain/models/Candidate';

describe('Candidate model', () => {
    beforeEach(() => jest.clearAllMocks());

    describe('save() — with pre-populated arrays (create path)', () => {
        it('should include education create block when education array is populated', async () => {
            const saved = { id: 1, firstName: 'Ana', lastName: 'López', email: 'ana@example.com' };
            getMockPrisma().candidate.create.mockResolvedValue(saved);

            const candidate = new Candidate({
                firstName: 'Ana', lastName: 'López', email: 'ana@example.com',
                education: [{ institution: 'UPM', title: 'Grado', startDate: new Date('2020-01-01') }],
            });
            const result = await candidate.save();
            expect(getMockPrisma().candidate.create).toHaveBeenCalledWith(
                expect.objectContaining({ data: expect.objectContaining({ educations: expect.anything() }) })
            );
            expect(result).toEqual(saved);
        });

        it('should include workExperiences create block when workExperience array is populated', async () => {
            const saved = { id: 2, firstName: 'Ana', lastName: 'López', email: 'ana@example.com' };
            getMockPrisma().candidate.create.mockResolvedValue(saved);

            const candidate = new Candidate({
                firstName: 'Ana', lastName: 'López', email: 'ana@example.com',
                workExperience: [{ company: 'ACME', position: 'Dev', startDate: new Date('2020-01-01') }],
            });
            const result = await candidate.save();
            expect(getMockPrisma().candidate.create).toHaveBeenCalledWith(
                expect.objectContaining({ data: expect.objectContaining({ workExperiences: expect.anything() }) })
            );
            expect(result).toEqual(saved);
        });

        it('should include resumes create block when resumes array is populated', async () => {
            const saved = { id: 3, firstName: 'Ana', lastName: 'López', email: 'ana@example.com' };
            getMockPrisma().candidate.create.mockResolvedValue(saved);

            const candidate = new Candidate({
                firstName: 'Ana', lastName: 'López', email: 'ana@example.com',
                resumes: [{ filePath: '/cv.pdf', fileType: 'pdf' }],
            });
            const result = await candidate.save();
            expect(getMockPrisma().candidate.create).toHaveBeenCalledWith(
                expect.objectContaining({ data: expect.objectContaining({ resumes: expect.anything() }) })
            );
            expect(result).toEqual(saved);
        });
    });

    describe('save() — update path with arrays', () => {
        it('should include education create block on update when education array is populated', async () => {
            const updated = { id: 5, firstName: 'Ana', lastName: 'López', email: 'ana@example.com' };
            getMockPrisma().candidate.update.mockResolvedValue(updated);

            const candidate = new Candidate({
                id: 5, firstName: 'Ana', lastName: 'López', email: 'ana@example.com',
                education: [{ institution: 'UPM', title: 'Grado', startDate: new Date('2020-01-01') }],
            });
            const result = await candidate.save();
            expect(getMockPrisma().candidate.update).toHaveBeenCalledWith(
                expect.objectContaining({ data: expect.objectContaining({ educations: expect.anything() }) })
            );
            expect(result).toEqual(updated);
        });
    });

    describe('findOne()', () => {
        it('should return a Candidate instance when record exists', async () => {
            const data = { id: 1, firstName: 'Ana', lastName: 'López', email: 'ana@example.com' };
            getMockPrisma().candidate.findUnique.mockResolvedValue(data);

            const candidate = await Candidate.findOne(1);
            expect(candidate).toBeInstanceOf(Candidate);
            expect(candidate?.email).toBe('ana@example.com');
        });

        it('should return null when record does not exist', async () => {
            getMockPrisma().candidate.findUnique.mockResolvedValue(null);

            const candidate = await Candidate.findOne(999);
            expect(candidate).toBeNull();
        });
    });
});
