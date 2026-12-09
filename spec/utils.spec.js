import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import fs from 'fs/promises'
import path from 'path'
import process from 'process'
import {
	createFolder,
	createFile,
	toEpubDateFormat,
	excludeFile,
	compareReadingOrder,
	asArray
} from '../src/utils.js'

const testDir = path.join(process.cwd(), 'test-utils')

describe('utils', () => {
	beforeEach(async () => {
		await fs.rm(testDir, { recursive: true, force: true })
	})

	afterEach(async () => {
		await fs.rm(testDir, { recursive: true, force: true })
	})

	describe('createFolder', () => {
		it('should create a folder if it does not exist', async () => {
			const folderPath = path.join(testDir, 'new-folder')
			await createFolder(folderPath)
			const folderExists = await fs
				.stat(folderPath)
				.then(() => true)
				.catch(() => false)
			expect(folderExists).toBe(true)
		})

		it('should return error if unable to create folder', async () => {
			const folderPath = path.join(testDir, 'new-folder')
			await createFile(folderPath, 'Empty')
			const error = await createFolder(folderPath)
			expect(error).toEqual(
				`Error creating folder ${folderPath}: EEXIST: file already exists, mkdir '${folderPath}'`
			)
			const folderExists = await fs
				.stat(folderPath)
				.then(() => true)
				.catch(() => false)
			expect(folderExists).toBe(true)
		})
	})

	describe('createFile', () => {
		it('should create a file with the given content if it does not exist', async () => {
			const filePath = path.join(testDir, 'new-file.txt')
			const content = 'Hello, world!'
			await createFile(filePath, content)
			const fileExists = await fs
				.stat(filePath)
				.then(() => true)
				.catch(() => false)
			expect(fileExists).toBe(true)
			const fileContent = await fs.readFile(filePath, 'utf8')
			expect(fileContent).toBe(content)
		})

		it('should not overwrite an existing file', async () => {
			const filePath = path.join(testDir, 'existing-file.txt')
			const content = 'Hello, world!'
			let error = await createFile(filePath, content)
			expect(error).toBe(null)
			error = await createFile(filePath, 'New content')
			expect(error).not.toEqual(`Error creating file ${filePath}: File already exists`)
			const fileContent = await fs.readFile(filePath, 'utf8')
			expect(fileContent).toBe(content)
		})
	})

	describe('toEpubDateFormat', () => {
		it('should convert a Date object to ISO 8601 format without milliseconds', () => {
			const date = new Date('2023-10-05T12:34:56Z')
			const result = toEpubDateFormat(date)
			expect(result).toBe('2023-10-05T12:34:56Z')
		})

		it('should convert a date string to ISO 8601 format without milliseconds', () => {
			const dateString = '2023-10-05T12:34:56Z'
			const result = toEpubDateFormat(dateString)
			expect(result).toBe('2023-10-05T12:34:56Z')
		})

		it('should convert a timestamp to ISO 8601 format without milliseconds', () => {
			const timestamp = Date.parse('2023-10-05T12:34:56Z')
			const result = toEpubDateFormat(timestamp)
			expect(result).toBe('2023-10-05T12:34:56Z')
		})

		it('should handle invalid dates gracefully', () => {
			const invalidDate = 'invalid-date'
			expect(() => toEpubDateFormat(invalidDate)).toThrow(
				'Error converting date to EPUB format: Invalid time value'
			)
		})
	})

	describe('excludeFile', () => {
		it('should exclude epub files', () => {
			const item = { file: 'file1.epub', type: 'epub' }
			const result = excludeFile(item)
			expect(result).toBeTruthy()
		})
		it('should exclude files/folders matching patterns', () => {
			expect(excludeFile({ file: '.DS_store' })).toBeTruthy()
			expect(excludeFile({ file: '_build' })).toBeTruthy()
			expect(excludeFile({ file: '_BUILD' })).toBeTruthy()
			expect(excludeFile({ file: 'thumbs.db' })).toBeTruthy()
			expect(excludeFile({ file: 'chapters/.config' })).toBeTruthy()
			expect(excludeFile({ type: 'md', file: '.book/book.md' })).toBeTruthy()
			expect(excludeFile({ type: 'md', file: 'xyz/.book/book.md' })).toBeTruthy()
		})

		it('should not exclude markdown file', () => {
			expect(excludeFile({ type: 'md', file: 'chapter.md' })).toBeFalsy()
			expect(excludeFile({ type: 'md', file: 'xyz/book/chapter2.md' })).toBeFalsy()
		})
	})

	describe('compareReadingOrder', () => {
		const sorted = (files) =>
			files
				.map((file) => ({ file }))
				.sort(compareReadingOrder)
				.map((item) => item.file)

		it('puts the landing page of each folder first', () => {
			expect(sorted(['a.md', 'index.md'])).toEqual(['index.md', 'a.md'])
			expect(sorted(['sub/a.md', 'sub/README.md'])).toEqual(['sub/README.md', 'sub/a.md'])
		})

		it('orders numeric prefixes numerically, before unprefixed names', () => {
			expect(sorted(['10-ten.md', 'notes.md', '2-two.md'])).toEqual([
				'2-two.md',
				'10-ten.md',
				'notes.md'
			])
		})

		it('uses natural order for names', () => {
			expect(sorted(['part10.md', 'part2.md'])).toEqual(['part2.md', 'part10.md'])
		})

		it('orders folders by their own prefix and keeps their files together', () => {
			expect(sorted(['04-end.md', '03-ch/02-b.md', '03-ch/01-a.md', '01-start.md'])).toEqual([
				'01-start.md',
				'03-ch/01-a.md',
				'03-ch/02-b.md',
				'04-end.md'
			])
		})

		it('places a file before the folder that shares its name', () => {
			expect(sorted(['03-chapters/01-one.md', '03-chapters.md'])).toEqual([
				'03-chapters.md',
				'03-chapters/01-one.md'
			])
		})
	})

	describe('asArray', () => {
		it('should return an array if not already an array', () => {
			expect(asArray('a')).toEqual(['a'])
			expect(asArray(['a'])).toEqual(['a'])
			expect(asArray(null)).toEqual([])
			expect(asArray(undefined)).toEqual([])
		})
	})
})
