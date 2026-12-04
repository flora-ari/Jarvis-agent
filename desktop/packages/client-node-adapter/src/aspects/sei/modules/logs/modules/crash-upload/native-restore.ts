import { NATIVE_MINIDUMP_MAX_SOURCE_BYTES } from './consts';
import { NATIVE_FULL_DUMP_MAX_SOURCE_BYTES } from './consts';



/** Analysis-machine helper uses Python's standard XZ decoder, independent of the Desktop addon. */ const NATIVE_DUMP_RESTORE_SCRIPT = String.raw`#!/usr/bin/env python3
"""Run: python restore.py (or py -3 restore.py on Windows)."""
import hashlib
import json
import lzma
from pathlib import Path

root = Path(__file__).resolve().parent
metadata = json.loads((root / "metadata.json").read_text(encoding="utf-8"))
name = metadata.get("restored_filename")
payload = metadata.get("payload_filename")
size = metadata.get("source_bytes")
expected = metadata.get("source_sha256")
max_size = {
    "native.dmp": ${NATIVE_MINIDUMP_MAX_SOURCE_BYTES},
    "native-full.dmp": ${NATIVE_FULL_DUMP_MAX_SOURCE_BYTES},
}.get(name, 0)
if (name not in ("native.dmp", "native-full.dmp") or payload != name + ".xz"
        or metadata.get("payload_compression") != "xz"
        or type(size) is not int or not 0 < size <= max_size
        or not isinstance(expected, str) or len(expected) != 64
        or any(c not in "0123456789abcdef" for c in expected)):
    raise ValueError("Invalid dump metadata")

output = root / name
created = False
try:
    decoder = lzma.LZMADecompressor(format=lzma.FORMAT_XZ, memlimit=128 * 1024 * 1024)
    digest = hashlib.sha256()
    written = 0
    with (root / payload).open("rb") as source, output.open("xb") as target:
        created = True
        while True:
            chunk = source.read(64 * 1024)
            if not chunk:
                break
            if decoder.eof:
                raise ValueError("Trailing compressed data")
            data = decoder.decompress(chunk, max_length=1024 * 1024)
            while True:
                written += len(data)
                if written > size:
                    raise ValueError("Dump exceeds declared size")
                target.write(data)
                digest.update(data)
                if decoder.eof or decoder.needs_input:
                    break
                data = decoder.decompress(b"", max_length=1024 * 1024)
            if decoder.eof and decoder.unused_data:
                raise ValueError("Trailing compressed data")
    if not decoder.eof or written != size or digest.hexdigest() != expected:
        raise ValueError("Dump length or SHA-256 verification failed")
except BaseException:
    if created:
        output.unlink(missing_ok=True)
    raise

print(f"Verified {output.name}: {written} bytes, SHA-256 {expected}")
`;

;

export { NATIVE_DUMP_RESTORE_SCRIPT };
