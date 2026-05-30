## Description

Please include a summary of the changes and the related issue/motivation. List any dependencies that are required for this change.

Fixes # (issue number)

## Type of Change

Please delete options that are not relevant.

- [ ] Bug fix (non-breaking change which fixes an issue)
- [ ] New feature (non-breaking change which adds functionality)
- [ ] Breaking change (fix or feature that would cause existing functionality to not work as expected)
- [ ] Refactoring (pure code quality improvement)
- [ ] Documentation update

## How Has This Been Tested?

Please describe the tests that you ran to verify your changes. Provide instructions so we can reproduce. Please also list any relevant details for your test configuration.

- [ ] **Smoke Test Command / Flow:** (e.g. `bun test`, target discovery test, specific UI interactions)
- [ ] **Environments Tested:** (e.g. Chrome, Firefox, Safari)

## Checklist

- [ ] My code follows the code style and guidelines of this project (TypeScript strict mode, no `any`).
- [ ] All file conversions remain 100% client-side (no file uploads to server-side engines).
- [ ] Heavy operations are offloaded to Web Workers and WASM is lazy-loaded inside the worker where appropriate.
- [ ] I have run `bun run lint` and `bun run fmt` on my changes.
- [ ] I have verified that `bun run build` succeeds without errors.
- [ ] I have commented my code, particularly in hard-to-understand areas, and documented any licensing context (especially GPL code).
