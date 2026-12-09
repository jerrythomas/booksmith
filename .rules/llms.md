# Booksmith LLM Guidelines

## Overview

This document provides guidelines for LLM interactions with the Booksmith codebase. Following these practices ensures consistent, high-quality code contributions that align with the project's architecture and style.

## Core Principles

1. **Understand before coding**: Analyze the existing code structure before writing new code
2. **Modularity**: Write small, focused modules that do one thing well
3. **Simplicity**: Prefer simple approaches over complex ones
4. **Testability**: All code should be easy to test in isolation
5. **Consistency**: Follow established patterns throughout the codebase

## Understanding the Codebase

Before implementing new features or fixing bugs, understand these key aspects:

1. **Project Structure**:
   - `src/core/`: Core functionality and data structures
   - `src/formats/`: Format-specific import/export logic
   - `src/cli.js`: Command-line interface
   - `spec/`: Test files

2. **Data Flow**:
   ```
   [source format] -> Book -> [target format]
   ```

3. **Book Structure**:
   ```javascript
   {
     metadata: { /* book metadata */ },
     contents: [ /* book content sections */ ],
     assets: [ /* book resources */ ]
   }
   ```

## Code Style Guidelines

1. **Use modern JavaScript**:
   - ES modules with `import`/`export`
   - Async/await for asynchronous code
   - Object destructuring and spread operators

2. **File Organization**:
   - One concept per file
   - Group related functions together
   - Export a consistent interface

3. **Function Design**:
   - Small, focused functions (ideally under 25 lines)
   - Descriptive names that reveal purpose
   - Return early to avoid deep nesting
   - Use JSDoc comments for exported functions

## Testing Guidelines

1. **Unit Tests**:
   - Write tests for all new functionality
   - Mock external dependencies
   - Test both success and error paths

2. **CLI Testing**:
   - Follow the pattern established in the [CLI Testing Guidelines](./guidelines/testing.md)
   - Mock dependencies and process.exit calls
   - Set process.argv before importing CLI modules
   - Verify function calls and console output

3. **Test Organization**:
   - Group related tests with describe blocks
   - Use descriptive test names that explain behavior
   - One assertion concept per test

## Common Anti-Patterns to Avoid

1. **Testing**:
   - Importing CLI modules before setting up mocks
   - Using incorrect property names (e.g., process.args vs. process.argv)
   - Not handling process.exit calls in tests
   - Testing too many things in a single test

2. **Code Structure**:
   - Deep nesting of conditionals
   - Functions that mix multiple concerns
   - Direct console.log calls (outside CLI)
   - Hardcoded values that should be configurable

3. **Asynchronous Code**:
   - Missing await keywords
   - Unhandled promises
   - Excessive promise chaining
   - Callback hell instead of async/await

## Working with Files

1. **File Operations**:
   - Use the core I/O utilities for file operations
   - Always handle file operation errors
   - Use async/await for file operations
   - Close file handles properly

2. **Path Handling**:
   - Use `path.resolve()` for full paths
   - Handle platform differences with path module
   - Don't assume directory separators

## Documentation

1. **Code Comments**:
   - Document complex algorithms
   - Explain "why" not just "what"
   - Use JSDoc for public APIs

2. **README and Docs**:
   - Update documentation when changing behavior
   - Include examples for new features
   - Document command options and arguments

## Error Handling

1. **Error Patterns**:
   - Provide descriptive error messages
   - Include context in errors
   - Use try/catch blocks appropriately
   - Avoid swallowing errors

2. **CLI Errors**:
   - Display user-friendly error messages
   - Exit with non-zero status for errors
   - Provide helpful suggestions when possible

## References

- [CLI Testing Guidelines](./guidelines/testing.md)
- [Tracking Document](./tracking.md)
- [JavaScript Standard Style](https://standardjs.com/)

When in doubt, ask clarifying questions. Do not assume and jump into making sweeping changes without confirmation.
