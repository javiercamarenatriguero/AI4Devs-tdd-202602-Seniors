# Metaprompt — Unit Tests for Candidate Insertion

## Role

You are a senior developer expert in **Node.js**, **TypeScript**, **Prisma ORM** and **Jest** (ts-jest).

---

## Goal

Write a comprehensive unit test suite in:

```
backend/src/tests/tests-iniciales.test.ts
```

---

## Project Context

| Item | Value |
|---|---|
| Stack | Node.js · TypeScript · Prisma · Jest (ts-jest) |
| Jest config | `jest.config.js` at project root |
| Coverage threshold | 80% on lines · functions · branches · statements |
| Target file | `backend/src/tests/tests-iniciales.test.ts` |

---

## User Stories to Cover

### US-1 — Insert a valid candidate
- **File:** `backend/src/application/services/candidateService.ts` → `addCandidate`
- A candidate with valid `firstName`, `lastName` and `email` is saved to the database and returns the created object.

### US-2 — Candidate data validation
- **File:** `backend/src/application/validator.ts` → `validateCandidateData`
- Validates:
  - `name` — 2–100 chars, only letters / spaces / accented characters
  - `email` — RFC format
  - `phone` — starts with 6, 7 or 9; exactly 9 digits
  - `address` — max 100 chars
  - `dates` — format `YYYY-MM-DD`

### US-3 — Insert candidate with education
- Candidate may include an `educations` array.
- Each entry requires `institution`, `title`, `startDate`; `endDate` is optional.

### US-4 — Insert candidate with work experience
- Candidate may include a `workExperiences` array.
- Each entry requires `company`, `position`, `startDate`; `description` (max 200 chars) and `endDate` are optional.

### US-5 — Insert candidate with attached CV
- Candidate may include a `cv` object with `filePath` and `fileType`.

### US-6 — Duplicate email
- If the email already exists in the database, `addCandidate` must throw:
  ```
  Error('The email already exists in the database')
  ```

### US-7 — Update existing candidate
- If `id` is provided, `validateCandidateData` skips mandatory field validation and `Candidate.save()` calls `prisma.candidate.update` instead of `create`.

---

## Implementation Instructions

### 1. Mock `@prisma/client`

Mock the entire Prisma client so no real database connection is made:

```ts
jest.mock('@prisma/client', () => {
  const mockPrismaClient = {
    candidate: {
      create: jest.fn(),
      update: jest.fn(),
      findUnique: jest.fn(),
    },
    education: { create: jest.fn() },
    workExperience: { create: jest.fn() },
    resume: { create: jest.fn() },
  };
  return {
    PrismaClient: jest.fn(() => mockPrismaClient),
    Prisma: { PrismaClientInitializationError: class extends Error {} },
  };
});
```

Configure `mockResolvedValue` / `mockRejectedValue` per test as needed.

### 2. Parameterise validation cases

Use `test.each` for all field validation scenarios:

```ts
test.each([
  ['', 'empty string'],
  ['A', 'too short'],
  ['A'.repeat(101), 'too long'],
  ['John123', 'contains numbers'],
])('rejects firstName "%s" (%s)', (name) => {
  expect(() =>
    validateCandidateData({ firstName: name, lastName: 'Doe', email: 'a@b.com' })
  ).toThrow('Invalid name');
});
```

### 3. Suite structure

Organise with nested `describe` blocks:

```
describe('Validator – validateCandidateData')
  describe('firstName validation')
  describe('lastName validation')
  describe('email validation')
  describe('phone validation')
  describe('address validation')
  describe('education validation')
  describe('work experience validation')
  describe('CV validation')

describe('CandidateService – addCandidate')
  describe('happy path')
  describe('error cases')
```

### 4. Required imports

```ts
import { addCandidate } from '../../application/services/candidateService';
import { validateCandidateData } from '../../application/validator';
import { PrismaClient } from '@prisma/client';
```

### 5. General rules

- Use `beforeEach(() => jest.clearAllMocks())` to reset mocks between tests.
- Do **not** use `console.log` inside tests.
- Use realistic test data: real-looking names, valid emails, valid Spanish phone numbers (e.g. `612345678`).
- Cover both **happy path** and **unhappy path** for every user story.
- The output must be a **complete, ready-to-run file** executable with `npm test`.
