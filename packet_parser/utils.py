import struct


def read_u8(data: bytes, offset: int) -> int:
    return data[offset]


def read_i8(data: bytes, offset: int) -> int:
    val = data[offset]
    return val - 256 if val >= 128 else val


def read_u16(data: bytes, offset: int) -> int:
    return struct.unpack_from('<H', data, offset)[0]


def read_i16(data: bytes, offset: int) -> int:
    return struct.unpack_from('<h', data, offset)[0]


def read_u32(data: bytes, offset: int) -> int:
    return struct.unpack_from('<I', data, offset)[0]


def read_f32(data: bytes, offset: int) -> float:
    return struct.unpack_from('<f', data, offset)[0]


def read_u64(data: bytes, offset: int) -> int:
    return struct.unpack_from('<Q', data, offset)[0]


def read_u8_array(data: bytes, offset: int, count: int) -> list[int]:
    return [data[offset + i] for i in range(count)]


def read_i8_array(data: bytes, offset: int, count: int) -> list[int]:
    result = []
    for i in range(count):
        val = data[offset + i]
        result.append(val - 256 if val >= 128 else val)
    return result


def read_u16_array(data: bytes, offset: int, count: int) -> list[int]:
    return [read_u16(data, offset + i * 2) for i in range(count)]


def read_i16_array(data: bytes, offset: int, count: int) -> list[int]:
    return [read_i16(data, offset + i * 2) for i in range(count)]


def read_f32_array(data: bytes, offset: int, count: int) -> list[float]:
    return [read_f32(data, offset + i * 4) for i in range(count)]


def normalize_dir(value: int) -> float:
    return value / 32767.0


def read_string(data: bytes, offset: int, max_len: int) -> str:
    end = data.find(b'\x00', offset)
    if end == -1:
        end = offset + max_len
    return data[offset: min(end, offset + max_len)].decode('utf-8', errors='replace').strip()
