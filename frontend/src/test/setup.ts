// Adds DOM matchers (toBeInTheDocument, toHaveAttribute, …).
// Testing Library unmounts after each test on its own because `globals: true`.
import '@testing-library/jest-dom/vitest';
