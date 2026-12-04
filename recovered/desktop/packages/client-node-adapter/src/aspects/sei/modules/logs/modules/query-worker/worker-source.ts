import { TEMPORARY_LOG_MAX_BYTES } from '../storage-policy/consts';
import { LOCAL_LOG_COLLECTION_BYTES } from '../collection-policy/index';




/** Runs unchanged in source tests and the single-file packaged Electron Main bundle. */ const LOG_QUERY_WORKER_SOURCE = String.raw`
import { createHash } from 'node:crypto'
import { closeSync, fsyncSync, constants, fstatSync, lstatSync, openSync, opendirSync, readSync, realpathSync, writeFileSync, writeSync } from 'node:fs'
import { isAbsolute, join, resolve } from 'node:path'
import { parentPort, threadId, workerData } from 'node:worker_threads'
import { deflateRawSync } from 'node:zlib'

const { filePath, directory, operation, period, selection = {}, chunkBytes, minimumTime, outputSourcePath, fallbackSource, allowFractionalTime, temporaryMaxBytes = ${Math.min(TEMPORARY_LOG_MAX_BYTES, LOCAL_LOG_COLLECTION_BYTES)}, archiveMaxBytes = ${TEMPORARY_LOG_MAX_BYTES}, installerDiagnosticsRoots, macRestartEvidence, windowsRestartEvidence, restartJournalEvidence, restartId } = workerData

const INSTALLER_FILE_BYTES = 1024 * 1024
const INSTALLER_TOTAL_BYTES = 5 * 1024 * 1024
const INSTALLER_ATTEMPTS = 32
const INSTALLER_FILES = 256
const INSTALLER_SCAN_MS = 250
const installerAttemptName = /^[A-Za-z0-9_-]{1,64}$/
const installerFileName = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/
const installerIniNames = new Set(['report.ini', 'transaction.ini', 'today-integrity.ini'])
const upgradeLaunchDirectory = /^upgrade-[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/
const upgradeLaunchNames = new Set([
  'launch-active-pointer-unavailable.json',
  'launch-active-target-unavailable.json',
  'launch-launcher-create-process.json',
  'launch-runtime-create-process.json',
  'launch-js-handoff.json',
  'launch-exited-before-handoff.json',
])
const pathKey = (path) => process.platform === 'win32' ? resolve(path).toLowerCase() : resolve(path)
const sameFile = (left, right) => left.dev === right.dev && left.ino === right.ino
const sameSnapshot = (left, right) => sameFile(left, right) && left.size === right.size && left.mtimeNs === right.mtimeNs && left.ctimeNs === right.ctimeNs

const plainDirectory = (path, canonical) => {
  const stat = lstatSync(path, { bigint: true })

  if (!stat.isDirectory() || stat.isSymbolicLink() || (canonical && pathKey(realpathSync(path)) !== pathKey(canonical))) {
    return undefined
  }

  return stat
}

// Only bounded native installer reports are attached. Nothing is parsed, executed or removed.
const collectInstallerDiagnostics = () => {
  const members = []
  let byteLength = 0

  if (operation !== 'archive' || !Array.isArray(installerDiagnosticsRoots)) {
    return { members, byteLength }
  }

  const deadline = performance.now() + INSTALLER_SCAN_MS
  const attempts = []
  const roots = new Set()
  const readDirectory = (path, limit, visit) => {
    let handle

    try {
      handle = opendirSync(path)

      for (let index = 0; index < limit && performance.now() < deadline; index += 1) {
        const entry = handle.readSync()

        if (!entry) {
          break
        }

        visit(entry)
      }
    } catch {
      // An absent, inaccessible or concurrently removed diagnostic directory is optional.
    } finally {
      if (handle) {
        try {
          handle.closeSync()
        } catch {
          // Collection cannot interrupt ordinary client log upload.
        }
      }
    }
  }

  for (const root of installerDiagnosticsRoots.slice(0, 2)) {
    if (!root || !['localappdata', 'temp'].includes(root.name) || typeof root.path !== 'string' || !isAbsolute(root.path)) {
      continue
    }

    try {
      const stat = plainDirectory(root.path)

      if (!stat) {
        continue
      }

      const canonical = realpathSync(root.path)
      const key = pathKey(canonical)

      if (roots.has(key)) {
        continue
      }

      roots.add(key)

      readDirectory(root.path, 2048, (entry) => {
        if (!installerAttemptName.test(entry.name) || !entry.isDirectory() || entry.isSymbolicLink()) {
          return
        }

        try {
          const path = join(root.path, entry.name)
          const canonicalAttempt = join(canonical, entry.name)
          const attempt = plainDirectory(path, canonicalAttempt)

          if (attempt) {
            attempts.push({ root, rootStat: stat, canonicalRoot: canonical, path, canonical: canonicalAttempt, name: entry.name, stat: attempt })
          }
        } catch {
          // A directory can disappear while the installer is still reporting.
        }
      })
    } catch {
      // Other platforms and installations without native reports remain normal uploads.
    }
  }

  attempts.sort((left, right) => Number(right.stat.mtimeNs - left.stat.mtimeNs))

  for (const attempt of attempts.slice(0, INSTALLER_ATTEMPTS)) {
    if (members.length >= INSTALLER_FILES || byteLength >= INSTALLER_TOTAL_BYTES || performance.now() >= deadline) {
      break
    }

    const files = []
    const isUpgradeLaunch = upgradeLaunchDirectory.test(attempt.name)

    readDirectory(attempt.path, 128, (entry) => {
      const allowed = isUpgradeLaunch
        ? upgradeLaunchNames.has(entry.name)
        : installerIniNames.has(entry.name) || entry.name.toLowerCase().endsWith('.envelope')

      if (entry.isFile() && !entry.isSymbolicLink() && installerFileName.test(entry.name) && allowed) {
        files.push(entry.name)
      }
    })

    files.sort((left, right) => Number(right === 'report.ini') - Number(left === 'report.ini') || left.localeCompare(right))

    for (const name of files) {
      if (members.length >= INSTALLER_FILES || byteLength >= INSTALLER_TOTAL_BYTES || performance.now() >= deadline) {
        break
      }

      let input

      try {
        const currentRoot = plainDirectory(attempt.root.path, attempt.canonicalRoot)
        const currentAttempt = plainDirectory(attempt.path, attempt.canonical)

        if (!currentRoot || !currentAttempt || !sameFile(attempt.rootStat, currentRoot) || !sameFile(attempt.stat, currentAttempt)) {
          continue
        }

        const path = join(attempt.path, name)
        const expected = lstatSync(path, { bigint: true })

        const maxFileBytes = isUpgradeLaunch ? 1024 : INSTALLER_FILE_BYTES
        if (!expected.isFile() || expected.isSymbolicLink() || expected.nlink !== 1n || expected.size <= 0n || expected.size > BigInt(maxFileBytes) || expected.size > BigInt(INSTALLER_TOTAL_BYTES - byteLength) || pathKey(realpathSync(path)) !== pathKey(join(attempt.canonical, name))) {
          continue
        }

        input = openSync(path, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0))
        const before = fstatSync(input, { bigint: true })

        if (!before.isFile() || !sameSnapshot(expected, before)) {
          continue
        }

        const bytes = Buffer.alloc(Number(before.size))
        let offset = 0

        while (offset < bytes.length && performance.now() < deadline) {
          const length = readSync(input, bytes, offset, Math.min(64 * 1024, bytes.length - offset), offset)

          if (!length) {
            break
          }

          offset += length
        }

        const after = fstatSync(input, { bigint: true })
        const finalPath = lstatSync(path, { bigint: true })
        const finalRoot = plainDirectory(attempt.root.path, attempt.canonicalRoot)
        const finalAttempt = plainDirectory(attempt.path, attempt.canonical)

        if (offset !== bytes.length || !sameSnapshot(before, after) || !finalPath.isFile() || finalPath.isSymbolicLink() || !sameSnapshot(after, finalPath) || !finalRoot || !finalAttempt || !sameFile(attempt.rootStat, finalRoot) || !sameFile(attempt.stat, finalAttempt) || pathKey(realpathSync(path)) !== pathKey(join(attempt.canonical, name))) {
          continue
        }

        members.push({ name: 'installer-diagnostics/' + attempt.root.name + '/' + attempt.name + '/' + name, bytes })
        byteLength += bytes.length
      } catch {
        // A changing, oversized or unreadable report never prevents ordinary log upload.
      } finally {
        if (input !== undefined) {
          try {
            closeSync(input)
          } catch {
            // Preserve the optional collection result.
          }
        }
      }
    }
  }

  return { members, byteLength }
}
// The writer only appends or atomically replaces retained files. Keep the opened inode and its
// original EOF, so appends and retention renames cannot alter this query's complete prefix.
const openSnapshot = () => {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const pathStat = lstatSync(filePath, { bigint: true })

    if (!pathStat.isFile() || pathStat.isSymbolicLink()) {
      throw new Error('Unsafe retained log file.')
    }

    const source = openSync(filePath, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0))
    let retained = false

    try {
      const before = fstatSync(source, { bigint: true })

      if (before.dev !== pathStat.dev || before.ino !== pathStat.ino || !before.isFile()) {
        continue
      }

      if (before.size > BigInt(Number.MAX_SAFE_INTEGER)) {
        throw new Error('The retained log file exceeds the supported size.')
      }

      retained = true

      return { file: source, size: Number(before.size), modified: before.mtimeNs }
    } finally {
      if (!retained) {
        closeSync(source)
      }
    }
  }

  throw new Error('Retained logs changed while opening the snapshot.')
}

const bucketSize = { week: 604800000, day: 86400000, '12h': 43200000, '6h': 21600000, '3h': 10800000, hour: 3600000 }
const buckets = new Map()
const records = []
const snapshot = (() => {
  if (restartId !== undefined) return { file: undefined, size: 0 }
  try {
    return openSnapshot()
  } catch (error) {
    if (error.code !== 'ENOENT' && !fallbackSource) {
      throw error
    }
  }

  return { file: undefined, size: 0 }
})()
const { file, size } = snapshot
const maxBytes = operation === 'aggregate' ? Number.MAX_SAFE_INTEGER : Math.min(temporaryMaxBytes, selection.limit === undefined ? Number.MAX_SAFE_INTEGER : selection.limit * 1000)
const bounded = operation !== 'aggregate'
const compare = (left, right) => left.time - right.time || left.offset - right.offset
let selectedBytes = 0
let discardedTime = -Infinity
let discardedOffset = -1
let heap = new Float64Array(3 * 1024)
let heapSize = 0
let inlineSource
let sourceOutput

const assertSnapshotStable = () => {
  if (file === undefined) {
    return
  }

  const current = fstatSync(file, { bigint: true })

  if (current.size < BigInt(size) || (current.size === BigInt(size) && current.mtimeNs !== snapshot.modified)) {
    throw new Error('Retained logs changed within the captured prefix.')
  }
}

// Three packed numbers per heap slot avoid allocating one retained object per log record.
// The discarded key prevents older, later-encountered records crossing an oversized gap.
const retain = (time, offset, length, inline) => {
  if (!bounded) {
    records.push({ time, offset, length })
    selectedBytes += length

    if (inline) {
      inlineSource = { offset, bytes: inline }
    }

    return
  }

  if ((time - discardedTime || offset - discardedOffset) <= 0) {
    return
  }

  if (inline) {
    inlineSource = { offset, bytes: inline }
  }

  if (heapSize * 3 === heap.length) {
    const expanded = new Float64Array(heap.length * 2)

    expanded.set(heap)
    heap = expanded
  }

  let index = heapSize

  heapSize += 1
  selectedBytes += length

  while (index > 0) {
    const parent = (index - 1) >>> 1
    const slot = parent * 3

    if ((heap[slot] - time || heap[slot + 1] - offset) <= 0) {
      break
    }

    heap[index * 3] = heap[slot]
    heap[index * 3 + 1] = heap[slot + 1]
    heap[index * 3 + 2] = heap[slot + 2]
    index = parent
  }

  heap[index * 3] = time
  heap[index * 3 + 1] = offset
  heap[index * 3 + 2] = length

  while (selectedBytes > maxBytes) {
    discardedTime = heap[0]
    discardedOffset = heap[1]
    selectedBytes -= heap[2]
    heapSize -= 1

    if (!heapSize) {
      break
    }

    const last = heapSize * 3
    const lastTime = heap[last]
    const lastOffset = heap[last + 1]
    const lastLength = heap[last + 2]
    let position = 0

    while (position * 2 + 1 < heapSize) {
      let child = position * 2 + 1

      if (child + 1 < heapSize && (heap[(child + 1) * 3] - heap[child * 3] || heap[(child + 1) * 3 + 1] - heap[child * 3 + 1]) < 0) {
        child += 1
      }

      const slot = child * 3

      if ((lastTime - heap[slot] || lastOffset - heap[slot + 1]) <= 0) {
        break
      }

      heap[position * 3] = heap[slot]
      heap[position * 3 + 1] = heap[slot + 1]
      heap[position * 3 + 2] = heap[slot + 2]
      position = child
    }

    heap[position * 3] = lastTime
    heap[position * 3 + 1] = lastOffset
    heap[position * 3 + 2] = lastLength
  }
}

const inspect = (line, offset, inline) => {
  let record

  try {
    record = JSON.parse(line.toString('utf8'))
  } catch {
    return
  }

  const time = record?.time

  if (!Number.isFinite(time) || (operation !== 'source' && !allowFractionalTime && !Number.isSafeInteger(time)) || time < Math.max(0, minimumTime ?? 0) || time > 8640000000000000) {
    return
  }

  if (operation === 'aggregate') {
    const width = bucketSize[period]
    // 1970-01-01 was Thursday; offset by the Monday immediately before it.
    const origin = period === 'week' ? -259200000 : 0
    const start = Math.floor((time - origin) / width) * width + origin
    const bucket = buckets.get(start) ?? { start, end: start + width, sizeBytes: 0 }

    bucket.sizeBytes += line.length
    buckets.set(start, bucket)

    return
  }

  if ((selection.start !== undefined && time < selection.start) || (selection.end !== undefined && time >= selection.end)) {
    return
  }

  retain(time, offset, line.length, inline)
}

try {
  const buffer = Buffer.alloc(64 * 1024)
  let position = 0
  let lineOffset = 0
  let pending = []

  while (operation !== 'zip' && position < size) {
    const length = readSync(file, buffer, 0, Math.min(buffer.length, size - position), position)

    if (!length) {
      throw new Error('The captured log prefix could not be read.')
    }

    let cursor = 0
    let newline = buffer.indexOf(10, cursor)

    while (newline >= 0 && newline < length) {
      let line = buffer.subarray(cursor, newline + 1)

      if (pending.length) {
        pending.push(line)
        line = Buffer.concat(pending)
      }

      inspect(line, lineOffset)

      lineOffset += line.length
      pending = []
      cursor = newline + 1
      newline = buffer.indexOf(10, cursor)
    }

    if (cursor < length) {
      pending.push(Buffer.from(buffer.subarray(cursor, length)))
    }

    position += length
  }

  if (operation === 'zip') {
    if (size <= 0 || size > Math.min(chunkBytes, temporaryMaxBytes)) {
      throw new Error('The diagnostic archive source exceeds its bound.')
    }

    retain(0, 0, size)
  }

  if (fallbackSource) {
    const bytes = Buffer.from(fallbackSource)

    inspect(bytes, size, bytes)
  }

  // An unterminated tail is an in-flight record, never an upload or aggregation record.
  const order = bounded ? Uint32Array.from({ length: heapSize }, (_, index) => index) : undefined

  if (order) {
    order.sort((left, right) => heap[left * 3] - heap[right * 3] || heap[left * 3 + 1] - heap[right * 3 + 1])
  } else {
    records.sort(compare)
  }

  const count = bounded ? heapSize : records.length
  const timeAt = (index) => bounded ? heap[order[index] * 3] : records[index].time
  const offsetAt = (index) => bounded ? heap[order[index] * 3 + 1] : records[index].offset
  const lengthAt = (index) => bounded ? heap[order[index] * 3 + 2] : records[index].length

  assertSnapshotStable()

  const crcTable = new Uint32Array(256)

  for (let index = 0; index < 256; index += 1) {
    let value = index

    for (let bit = 0; bit < 8; bit += 1) {
      value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1
    }

    crcTable[index] = value >>> 0
  }

  // ZIP members use only Node built-ins, so packaged workers need no module resolution.
  const zip = (members) => {
    const localParts = []
    const centralParts = []
    let localBytes = 0
    let centralBytes = 0

    for (const member of members) {
      const { bytes } = member
      const name = Buffer.from(member.name)
      const compressed = deflateRawSync(bytes, { level: 9 })
      let crc = 0xffffffff

      for (const byte of bytes) {
        crc = crcTable[(crc ^ byte) & 255] ^ (crc >>> 8)
      }

      crc = (crc ^ 0xffffffff) >>> 0

      const local = Buffer.alloc(30)

      local.writeUInt32LE(0x04034b50, 0)
      local.writeUInt16LE(20, 4)
      local.writeUInt16LE(0x800, 6)
      local.writeUInt16LE(8, 8)
      local.writeUInt32LE(crc, 14)
      local.writeUInt32LE(compressed.length, 18)
      local.writeUInt32LE(bytes.length, 22)
      local.writeUInt16LE(name.length, 26)

      const central = Buffer.alloc(46)

      central.writeUInt32LE(0x02014b50, 0)
      central.writeUInt16LE(20, 4)
      central.writeUInt16LE(20, 6)
      central.writeUInt16LE(0x800, 8)
      central.writeUInt16LE(8, 10)
      central.writeUInt32LE(crc, 16)
      central.writeUInt32LE(compressed.length, 20)
      central.writeUInt32LE(bytes.length, 24)
      central.writeUInt16LE(name.length, 28)
      central.writeUInt32LE(localBytes, 42)

      localParts.push(local, name, compressed)
      centralParts.push(central, name)
      localBytes += local.length + name.length + compressed.length
      centralBytes += central.length + name.length
    }

    const end = Buffer.alloc(22)

    end.writeUInt32LE(0x06054b50, 0)
    end.writeUInt16LE(members.length, 8)
    end.writeUInt16LE(members.length, 10)
    end.writeUInt32LE(centralBytes, 12)
    end.writeUInt32LE(localBytes, 16)

    return Buffer.concat([...localParts, ...centralParts, end])
  }

  sourceOutput = outputSourcePath ? openSync(outputSourcePath, 'wx', 0o600) : undefined
  const sourceHash = createHash('sha256')
  const archives = []
  const installerDiagnostics = collectInstallerDiagnostics()
  for (const [name, evidence] of [['update-diagnostics/macos-restarts.json', macRestartEvidence], ['update-diagnostics/windows-upgrade.json', windowsRestartEvidence], ['update-diagnostics/restarts.json', restartJournalEvidence]]) {
    if (evidence === undefined) continue
    const bytes = Buffer.from(evidence, 'utf8')
    installerDiagnostics.members.push({ name, bytes })
    installerDiagnostics.byteLength += bytes.length
  }
  let parts = []
  let partBytes = 0
  let archiveBytes = 0

  const flush = () => {
    const attachments = archives.length === 0 ? installerDiagnostics.members : []

    if (!partBytes && !attachments.length) {
      return
    }

    const chunkIndex = archives.length
    const fileName = 'today-desktop-logs-' + chunkIndex + '.zip'
    const path = join(directory, fileName)

    const members = partBytes ? [{ name: 'client.ndjson', bytes: Buffer.concat(parts) }, ...attachments] : attachments
    const content = zip(members)
    if (archiveBytes + content.length > archiveMaxBytes) throw new Error('Temporary log archive budget exceeded.')
    writeFileSync(path, content, { flag: 'wx', mode: 0o600 })
    archiveBytes += content.length
    archives.push({ chunkIndex, fileName, path, sourceByteLength: partBytes + (attachments.length ? installerDiagnostics.byteLength : 0) })

    parts = []
    partBytes = 0
  }

  for (let index = 0; index < count; index += 1) {
    const offset = offsetAt(index)
    const inline = inlineSource?.offset === offset ? inlineSource.bytes : undefined
    let length = lengthAt(index)

    if (partBytes && partBytes + length > chunkBytes) {
      flush()
    }

    // Adjacent records can share one read/buffer while preserving whole-record ZIP boundaries.
    while (!inline && index + 1 < count && offsetAt(index + 1) === offset + length && inlineSource?.offset !== offsetAt(index + 1) && partBytes + length + lengthAt(index + 1) <= chunkBytes) {
      index += 1
      length += lengthAt(index)
    }

    const bytes = inline ?? Buffer.alloc(length)
    let read = inline ? bytes.length : 0

    while (read < bytes.length) {
      const count = readSync(file, bytes, read, bytes.length - read, offset + read)

      if (!count) {
        throw new Error('Selected log record could not be read.')
      }

      read += count
    }

    if (sourceOutput !== undefined) {
      let written = 0

      if (selectedBytes > temporaryMaxBytes) throw new Error('Temporary log source budget exceeded.')
      while (written < bytes.length) {
        const count = writeSync(sourceOutput, bytes, written, bytes.length - written)

        if (!count) {
          throw new Error('The selected diagnostic source could not be written.')
        }

        written += count
      }

      sourceHash.update(bytes)
    } else {
      if (operation === 'zip') {
        sourceHash.update(bytes)
      }

      parts.push(bytes)
      partBytes += bytes.length
    }
  }

  flush()
  assertSnapshotStable()

  if (sourceOutput !== undefined) {
    fsyncSync(sourceOutput)
    closeSync(sourceOutput)
    sourceOutput = undefined
  }

  parentPort.postMessage({
    threadId,
    buckets: [...buckets.values()].sort((left, right) => left.start - right.start),
    archives,
    selectedBytes,
    ...(installerDiagnostics.members.length ? { installerDiagnosticBytes: installerDiagnostics.byteLength, installerDiagnosticFiles: installerDiagnostics.members.length } : {}),
    ...(outputSourcePath ? { sourcePath: outputSourcePath, sourceSha256: sourceHash.digest('hex') } : operation === 'zip' ? { sourceSha256: sourceHash.digest('hex') } : {}),
    ...(count ? { selectedStart: timeAt(0), selectedEnd: timeAt(count - 1) } : {}),
  })
} finally {
  if (sourceOutput !== undefined) {
    closeSync(sourceOutput)
  }

  if (file !== undefined) {
    closeSync(file)
  }
}
`;

;

export { LOG_QUERY_WORKER_SOURCE };
