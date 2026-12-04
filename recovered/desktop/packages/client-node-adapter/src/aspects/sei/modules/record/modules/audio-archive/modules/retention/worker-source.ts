
/**
 * A self-contained module URL keeps the worker usable inside the packaged single-file main bundle.
 * Its source is passed unchanged to Node; bundler helpers and application dependencies never cross
 * this thread boundary. The integration tests execute this exact source in a real worker.
 */ const AUDIO_ARCHIVE_RETENTION_WORKER_SOURCE = String.raw`
import { lstat, opendir, realpath, unlink } from 'node:fs/promises'
import { join } from 'node:path'
import { parentPort, threadId, workerData } from 'node:worker_threads'

const parseTimestamp = (name) => {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2})([:-])(\d{2})\5(\d{2})(?:-[1-9]\d*)?\.wav$/.exec(name)

  if (!match) {
    return undefined
  }

  const [year, month, day, hour, minute, second] = [1, 2, 3, 4, 6, 7].map((index) => Number(match[index]))
  const date = new Date(0)

  date.setFullYear(year, month - 1, day)

  date.setHours(hour, minute, second, 0)

  if (
    date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day ||
    date.getHours() !== hour || date.getMinutes() !== minute || date.getSeconds() !== second
  ) {
    return undefined
  }

  return date.getTime()
}

const sameEntry = (left, right) => left.dev === right.dev && left.ino === right.ino
const isOwned = (stats) => typeof process.getuid !== 'function' || stats.uid === process.getuid()
const { directoryPath, nowEpochMs } = workerData
const root = await lstat(directoryPath)

if (root.isSymbolicLink() || !root.isDirectory() || !isOwned(root)) {
  throw new Error('The recording archive directory is unsafe.')
}

const canonicalPath = await realpath(directoryPath)
const cutoff = nowEpochMs - 60 * 24 * 60 * 60 * 1000
let deleted = 0

for await (const entry of await opendir(canonicalPath)) {
  const timestamp = parseTimestamp(entry.name)

  if (!entry.isFile() || timestamp === undefined || timestamp >= cutoff) {
    continue
  }

  const path = join(canonicalPath, entry.name)

  try {
    const currentRoot = await lstat(canonicalPath)

    if (!currentRoot.isDirectory() || currentRoot.isSymbolicLink() || !sameEntry(root, currentRoot)) {
      break
    }

    const stats = await lstat(path)

    if (!stats.isFile() || stats.isSymbolicLink() || !isOwned(stats) || stats.nlink !== 1) {
      continue
    }

    const confirmed = await lstat(path)

    if (!sameEntry(stats, confirmed) || !confirmed.isFile()) {
      continue
    }

    await unlink(path)

    deleted += 1
  } catch {
    // A concurrently removed file or an inaccessible entry must not stop the remaining cleanup.
  }
}

parentPort.postMessage({ threadId, deleted })
`;

;

export { AUDIO_ARCHIVE_RETENTION_WORKER_SOURCE };
