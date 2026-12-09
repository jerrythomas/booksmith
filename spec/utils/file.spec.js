import { describe, it, expect, vi, beforeEach } from 'vitest'
import * as fileUtils from '../../src/utils/file.js'
import fs from 'fs/promises'
import path from 'path'

// Mock fs/promises
vi.mock('fs/promises')

describe('File Utilities', () => {
  beforeEach(() => {
    vi.resetAllMocks()
  })

  describe('makeDir', () => {
    it('should create a directory', async () => {
      // Mock fs.mkdir to resolve successfully
      fs.mkdir.mockResolvedValue(undefined)
      
      await fileUtils.makeDir('test-dir')
      
      expect(fs.mkdir).toHaveBeenCalledWith('test-dir', { recursive: true })
    })

    it('should ignore EEXIST errors', async () => {
      // Mock fs.mkdir to reject with EEXIST
      const error = new Error('Directory already exists')
      error.code = 'EEXIST'
      fs.mkdir.mockRejectedValue(error)
      
      // Should not throw error
      await fileUtils.makeDir('test-dir')
      
      expect(fs.mkdir).toHaveBeenCalledWith('test-dir', { recursive: true })
    })

    it('should throw other errors', async () => {
      // Mock fs.mkdir to reject with a different error
      const error = new Error('Permission denied')
      error.code = 'EPERM'
      fs.mkdir.mockRejectedValue(error)
      
      await expect(fileUtils.makeDir('test-dir'))
        .rejects.toThrow('Failed to create directory')
      
      expect(fs.mkdir).toHaveBeenCalledWith('test-dir', { recursive: true })
    })
  })

  describe('writeFile', () => {
    it('should write text content to a file', async () => {
      // Mock path.dirname to return a predictable value for testing
      vi.spyOn(path, 'dirname').mockReturnValue('test')
      fs.writeFile.mockResolvedValue(undefined)
      
      await fileUtils.writeFile('test/file.txt', 'content')
      
      // Should create parent directory
      expect(fs.mkdir).toHaveBeenCalledWith('test', { recursive: true })
      
      // Should write file with default encoding
      expect(fs.writeFile).toHaveBeenCalledWith('test/file.txt', 'content', 'utf8')
    })

    it('should write binary content', async () => {
      // Mock path.dirname to return a predictable value for testing
      vi.spyOn(path, 'dirname').mockReturnValue('test')
      fs.writeFile.mockResolvedValue(undefined)
      
      const binaryContent = Buffer.from('binary data')
      await fileUtils.writeFile('test/image.png', binaryContent, 'binary')
      
      // Should write file with binary encoding
      expect(fs.writeFile).toHaveBeenCalledWith('test/image.png', binaryContent, 'binary')
    })

    it('should throw errors', async () => {
      // Mock path.dirname to return a predictable value for testing
      vi.spyOn(path, 'dirname').mockReturnValue('test')
      fs.writeFile.mockRejectedValue(new Error('Write failed'))
      
      await expect(fileUtils.writeFile('test/file.txt', 'content'))
        .rejects.toThrow('Failed to write file')
    })
  })

  describe('readFile', () => {
    it('should read a file with default encoding', async () => {
      fs.readFile.mockResolvedValue('file content')
      
      const result = await fileUtils.readFile('test.txt')
      
      expect(result).toBe('file content')
      expect(fs.readFile).toHaveBeenCalledWith('test.txt', 'utf8')
    })

    it('should read a file with custom encoding', async () => {
      fs.readFile.mockResolvedValue(Buffer.from('binary content'))
      
      await fileUtils.readFile('test.bin', 'binary')
      
      expect(fs.readFile).toHaveBeenCalledWith('test.bin', 'binary')
    })

    it('should throw meaningful errors', async () => {
      fs.readFile.mockRejectedValue(new Error('File not found'))
      
      await expect(fileUtils.readFile('missing.txt'))
        .rejects.toThrow('Failed to read file: missing.txt')
    })
  })

  describe('fileExists', () => {
    it('should return true if file exists', async () => {
      fs.access.mockResolvedValue(undefined)
      
      const result = await fileUtils.fileExists('existing.txt')
      
      expect(result).toBe(true)
      expect(fs.access).toHaveBeenCalledWith('existing.txt')
    })

    it('should return false if file does not exist', async () => {
      fs.access.mockRejectedValue(new Error('File not found'))
      
      const result = await fileUtils.fileExists('nonexistent.txt')
      
      expect(result).toBe(false)
      expect(fs.access).toHaveBeenCalledWith('nonexistent.txt')
    })
  })

  describe('listFiles', () => {
    it('should list files in a directory (non-recursive)', async () => {
      // Mock readdir to return a mix of files and directories
      fs.readdir.mockResolvedValue([
        { name: 'file1.txt', isFile: () => true, isDirectory: () => false },
        { name: 'file2.txt', isFile: () => true, isDirectory: () => false },
        { name: 'subdir', isFile: () => false, isDirectory: () => true }
      ])
      
      // Mock path.join
      vi.spyOn(path, 'join').mockImplementation((...args) => args.join('/'))
      
      const result = await fileUtils.listFiles('/test/dir')
      
      expect(result).toEqual([
        '/test/dir/file1.txt',
        '/test/dir/file2.txt'
      ])
      
      expect(fs.readdir).toHaveBeenCalledTimes(1)
      expect(fs.readdir).toHaveBeenCalledWith('/test/dir', { withFileTypes: true })
    })

    it('should list files recursively', async () => {
      // Mock recursive directory structure
      fs.readdir.mockImplementation((dirPath) => {
        if (dirPath === '/test/dir') {
          return Promise.resolve([
            { name: 'file1.txt', isFile: () => true, isDirectory: () => false },
            { name: 'subdir', isFile: () => false, isDirectory: () => true }
          ])
        } else if (dirPath === '/test/dir/subdir') {
          return Promise.resolve([
            { name: 'file2.txt', isFile: () => true, isDirectory: () => false }
          ])
        }
        return Promise.resolve([])
      })
      
      // Mock path.join to combine paths
      vi.spyOn(path, 'join').mockImplementation((...args) => args.join('/'))
      
      const result = await fileUtils.listFiles('/test/dir', { recursive: true })
      
      // Ensure list is sorted for reliable test comparison
      result.sort();
      
      expect(result).toEqual([
        '/test/dir/file1.txt',
        '/test/dir/subdir/file2.txt'
      ])
      
      expect(fs.readdir).toHaveBeenCalledTimes(2)
    })

    it('should handle errors', async () => {
      fs.readdir.mockRejectedValue(new Error('Permission denied'))
      
      await expect(fileUtils.listFiles('/test/dir'))
        .rejects.toThrow('Failed to list files in directory')
    })
  })
})