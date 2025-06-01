# Testing CLI Commands in Booksmith

## Overview

This document outlines best practices and patterns for testing CLI commands in the Booksmith project. Properly testing CLI functionality is critical to ensuring that the command-line interface works as expected across all supported commands and options.

## Core Principles

1. **Mock dependencies**: Always mock external modules and side effects
2. **Isolate tests**: Each test should focus on a single command or feature
3. **Verify assertions**: Check that the expected operations were performed
4. **Monitor outputs**: Capture and verify console outputs when relevant
5. **Reset state between tests**: Ensure each test runs with a clean environment

## CLI Testing Pattern

### Recommended Approach

Our recommended approach for testing CLI commands is demonstrated in the `init command` test:

```javascript
describe('init command', () => {
  it('should create and save a new book', async () => {
    // 1. Set up process.argv to simulate CLI arguments
    process.argv = ['node', 'src/cli.js', 'init', '--folder', './my-book']
    
    // 2. Import the CLI module AFTER setting up mocks and args
    await import('../src/cli.js')
    
    // 3. Resolve paths as they would be resolved in the actual CLI
    const folder = path.resolve('./my-book')
    
    // 4. Verify the expected functions were called with correct arguments
    expect(bookCore.createBook).toHaveBeenCalled()
    expect(io.saveBook).toHaveBeenCalledWith(
      expect.objectContaining({
        metadata: expect.any(Object),
        contents: expect.any(Array),
        assets: expect.any(Array)
      }),
      folder
    )
    
    // 5. Check that appropriate user feedback was provided
    expect(console.log).toHaveBeenCalledWith(expect.stringContaining('my-book'))
  })
})
```

### Key Steps

1. **Setup test environment**:
   - Mock all external dependencies (`vi.mock()`)
   - Set up spies for console methods
   - Provide mock implementations for dependencies
   - Store original process.argv for restoration later

2. **Simulate CLI invocation**:
   - Set `process.argv` with the command and arguments
   - Only import the CLI module after setting up the test environment
   - Use dynamic imports (`await import()`) rather than static imports

3. **Verify behavior**:
   - Check that the expected functions were called with the right arguments
   - Verify console output matches expectations
   - Ensure any side effects occurred as expected

4. **Clean up after each test**:
   - Restore original process.argv
   - Reset modules to ensure fresh imports in subsequent tests

## Anti-Patterns to Avoid

1. **Importing CLI before test setup**:
   ```javascript
   // BAD: Importing before setting process.argv
   import '../src/cli.js'
   
   it('should run command', () => {
     process.argv = ['node', 'cli.js', 'command']
     // Test will fail because CLI was already executed on import
   })
   ```

2. **Using incorrect property names**:
   ```javascript
   // BAD: Using process.args instead of process.argv
   process.args = ['node', 'cli.js', 'command']
   ```

3. **Not mocking process.exit**:
   ```javascript
   // BAD: Not handling process.exit calls
   // This will terminate your tests when an error occurs
   ```

4. **Testing multiple commands in a single test**:
   ```javascript
   // BAD: Testing too much in one test
   it('should handle multiple commands', () => {
     // Test init, import, and export all at once
   })
   ```

5. **Direct execution without proper mocking**:
   ```javascript
   // BAD: Direct execution can have side effects
   exec('node src/cli.js init', () => { /* assertions */ })
   ```

## Handling process.exit

When testing CLI commands, it's important to handle `process.exit()` calls properly:

1. **Mock process.exit** to prevent test termination:
   ```javascript
   beforeEach(() => {
     vi.spyOn(process, 'exit').mockImplementation(() => {})
   })
   ```

2. **Verify exit codes** when testing error conditions:
   ```javascript
   expect(process.exit).toHaveBeenCalledWith(1) // For errors
   ```

## Testing Console Output

Console output is an important part of CLI user experience:

1. **Mock console methods**:
   ```javascript
   let consoleLogSpy;
   
   beforeEach(() => {
     consoleLogSpy = vi.spyOn(console, 'log').mockImplementation(() => {})
   })
   
   afterEach(() => {
     consoleLogSpy.mockRestore()
   })
   ```

2. **Verify output content**:
   ```javascript
   expect(console.log).toHaveBeenCalledWith(expect.stringContaining('expected text'))
   ```

## Testing Multiple Commands

For projects with multiple CLI commands, maintain test organization:

1. **Group tests by command**:
   ```javascript
   describe('init command', () => {
     // init command tests
   })
   
   describe('export command', () => {
     // export command tests
   })
   ```

2. **Reset between tests**:
   ```javascript
   let originalArgv;
   
   beforeEach(() => {
     // Store original argv
     originalArgv = process.argv;
     
     // Reset mocks and modules
     vi.resetAllMocks()
     vi.resetModules() // Ensures fresh CLI import each time
   })
   
   afterEach(() => {
     // Restore original argv
     process.argv = originalArgv;
     
     // Reset modules again to clean state
     vi.resetModules()
   })
   ```

## Module Caching Issues

When testing CLI modules that are imported dynamically, be aware of module caching:

1. **Reset modules between tests**:
   The same CLI module might be imported multiple times across tests. Use `vi.resetModules()` to ensure each test gets a fresh instance.

2. **Handling dynamic imports**:
   ```javascript
   // Clear module cache before import
   vi.resetModules();
   // Import the module dynamically
   await import('../src/cli.js');
   ```

3. **Avoid static imports of CLI modules**:
   ```javascript
   // BAD: Static import executes immediately
   import '../src/cli.js'
   
   // GOOD: Dynamic import allows proper setup first
   await import('../src/cli.js')
   ```

## Complete Test Setup Example

Here's a complete test setup pattern for CLI commands:

```javascript
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

// Mock dependencies
vi.mock('../src/core/book.js')
vi.mock('../src/core/io.js')

describe('CLI Module', () => {
  let consoleLogSpy;
  let consoleErrorSpy;
  let originalArgv;

  beforeEach(() => {
    // Store original argv
    originalArgv = process.argv;
    
    // Reset mocks and modules
    vi.resetAllMocks();
    vi.resetModules();
    
    // Set up console spies
    consoleLogSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    consoleErrorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    
    // Mock implementation setup...
  });

  afterEach(() => {
    // Restore original state
    process.argv = originalArgv;
    consoleLogSpy.mockRestore();
    consoleErrorSpy.mockRestore();
    vi.resetModules();
  });

  describe('command name', () => {
    it('should do something', async () => {
      // Setup command
      process.argv = ['node', 'src/cli.js', 'command', '--option', 'value'];
      
      // Import CLI module
      await import('../src/cli.js');
      
      // Verify behavior
      expect(someMock).toHaveBeenCalled();
      expect(console.log).toHaveBeenCalledWith(expect.stringContaining('expected text'));
    });
  });
});
```

## Further Considerations

- Consider using a setup file to reduce boilerplate across test files
- Test error handling paths thoroughly
- Test with various option combinations to ensure full coverage
- When testing commands that depend on file system operations, ensure all file system operations are properly mocked
- For error cases, remember to mock `process.exit` to prevent test termination
- Consider that module cache issues can be subtle - if a test behaves unexpectedly, check module caching

By following these guidelines, you'll create maintainable, reliable tests for CLI commands that properly verify behavior without unwanted side effects.