"""Optional headless WGSL thermodynamics. Requires wgpu only to open a device.

Call dispatch(device, code, rows) to force shader execution. Supply a callable
fallback(code, rows) -> rows to permit binary64 replay. Results retain their
original order and report actual device and fallback counts. The fallback gets
the original unrounded inputs, including after a partial device failure.
"""
from dataclasses import dataclass
from math import exp, hypot, isfinite, sqrt
from pathlib import Path
import struct

from . import thermal_fields

# Batch selectors 1–14 keep their original order.
SHAPES = ((4, 8), (7, 6), (8, 8), (5, 6), (3, 8), (6, 6), (3, 4),
          (1, 5), (8, 8), (5, 5), (3, 6), (3, 8), (4, 8), (2, 6)) + thermal_fields.SHAPES
ROW = struct.Struct("<8f")
# Below the WebGPU minimum storage-buffer limit and dispatch dimension.
CHUNK = 65536


class Unavailable(RuntimeError):
    """A compute device is absent or was lost."""


class PrecisionError(ArithmeticError):
    """The requested calculation needs binary64."""


@dataclass
class Batch:
    values: list
    shader_rows: int
    cpu_rows: int
    reason: str = ""


def _validate(code, row):
    """Validate the physical domain before rounding any input to binary32."""
    n, _ = SHAPES[code - 1]
    if len(row) != n or not all(map(isfinite, row)):
        raise ValueError("bad row shape or non-finite value")

    def density(p, x, y):
        return 0 <= p <= 1 and hypot(x, y) <= sqrt(p * (1 - p)) * (1 + 2**-50)

    if code >= thermal_fields.FIRST:
        valid = thermal_fields.valid(code, row)
    elif code == 2:
        valid = density(*row[:3]) and any(row[3:6]) and 0 < row[6] < 1
    elif code == 3:
        valid = any(row)
    elif code == 4:
        valid = density(*row[:3]) and all(0 <= x <= 1 for x in row[3:])
    elif code == 5:
        valid = min(row[:2]) >= 0 and 0 <= row[2] <= 1
    elif code == 6:
        gh, gc, th, tc, sh, sc = row
        valid = gh >= gc > 0 and th >= tc > 0 and 0 <= sh <= 1 and 0 <= sc <= 1 and sh + sc > 0
    elif code == 7:
        p, eps, theta = row
        valid = 0 <= p <= 1 and 0 <= eps <= 0.5 and theta > 0
    elif code == 8:
        valid = 0.001 <= row[0] <= 10000
    elif code == 9:
        valid = min(row[1:3]) > 2 * row[0] >= 0 and row[3] > 0 and min(row[4:6]) >= 0
    elif code == 10:
        valid = row[1] > 2 * row[0] >= 0 and row[2] > 0 and row[4] >= 0
    elif code in (11, 12, 13):
        valid = min(row) > 0
    elif code == 14:
        valid = 0 < row[0] < 8/9 and 0 <= row[1] <= 1
    else:
        valid = code == 1
    if not valid:
        raise ValueError("outside the physical domain")


def _eligible(code, row):
    """Conservative precision envelope, independent of any test-case label."""
    if code >= thermal_fields.FIRST:
        return thermal_fields.eligible(code, row)
    if any(abs(x) > 1e16 or 0 < abs(x) < 1e-12 for x in row):
        return False
    if code == 1:
        a, b, x, y = row
        gap = hypot(a-b, 2*x, 2*y)
        # The smaller eigenvalue can disappear when a large nearly
        # rank-one Hamiltonian is rounded before dispatch.
        return (max(map(abs, row)) <= 80 and gap <= 75
                and (min(a, b) <= 3 or abs(a+b-gap) > 0.1*min(a, b))
                and (a == b or abs(a-b) > 2e-6 * max(abs(a), abs(b))))
    if code == 2:
        return 1e-5 <= row[6] <= 1 - 0.001
    if code == 3:
        a, b, c, d = (complex(x, y) for x, y in zip(row[::2], row[1::2]))
        # The small Schmidt weight depends on the *difference* of these
        # products. A sparse product with both terms zero is still exact.
        return abs(a*d - b*c) >= 0.02*(abs(a*d) + abs(b*c))
    if code == 5:
        return max(row[:2]) <= 40
    if code == 6:
        gh, gc, th, tc = row[:4]
        x, y = gh/th, gc/tc
        # The heat and work ledger amplifies errors in nearly equal
        # occupations and nearly equal gaps.
        return (max(x, y) <= 40 and (gh <= 5 or
                (gh-gc > 0.05*gh and abs(x-y) > 0.1*max(1, x, y))))
    if code == 7:
        # Large temperatures amplify cancellation in the entropy loss.
        return row[2] <= 5
    if code == 9:
        m, r1, r2, temp, a, b, q1, q2 = row
        if min(r1, r2) <= 2.1*m or max(a, b)/temp > 40:
            return False
        if q1 * q2 < 0 and not (q1 == -q2 and (m == 0 or r1 == r2)):
            u, v = sqrt(1-2*m/r1)*q1, sqrt(1-2*m/r2)*q2
            scale = max(abs(u), abs(v))
            if scale > min(temp, 1.)*2 and abs(u+v) < 0.08*scale:
                return False
        return True
    if code == 10:
        return row[1] > 2.1 * row[0] and max(abs(row[3]), row[4]) / row[2] <= 12
    if code in (11, 12):
        a, temp, nu = row
        x = 4.799243073366221e-11 * nu / temp
        if not (1e-4 <= a <= 1e5 and 1e-3 <= temp <= 1e6 and 1e6 <= nu <= 1e16 and x <= 40):
            return False
        if code == 12:
            return temp/a >= 1e-5
        # A lower bound on the Planck radiance, using 1−exp(−x) ≤ min(1,x).
        # Avoid intermediate underflow on devices that flush subnormal values.
        floor = 1.47e-50 * nu**3 * exp(-x) / min(1, x)
        ceiling = 1.03e-54 * temp * a**5 * nu**4  # Rayleigh–Jeans bound per µm
        return min(floor, floor*a**3, floor*a**5*nu**2*3e-15) > 1e-36 and ceiling < 1e38
    if code == 13:
        n, t, binding, r = row
        k, b = 1.5*n*t, binding/r
        if min(abs(k-b), abs(2*k-b)) < 0.02*max(k, b) and max(k, b) > 5:
            # A small, exactly representable integer balance is safe.
            return all(x.is_integer() and abs(x) <= 2**23
                       for x in map(float, (*row, k, b))) and b*r == binding
        return True
    if code == 14:
        return row[0] < 0.86 and (row[1] <= 0.995 or row[1] == 1)
    return True


class Device:
    """Load each reusable compute pipeline on its first submission."""

    def __init__(self):
        try:
            import wgpu
            adapter = wgpu.gpu.request_adapter_sync(power_preference="high-performance")
            if adapter is None:
                raise Unavailable("no adapter")
            self.info = dict(adapter.info)
            self.device = adapter.request_device_sync()
        except (ImportError, RuntimeError, OSError) as exc:
            raise Unavailable("WebGPU adapter unavailable") from exc
        self.wgpu = wgpu
        self.pipelines = {}

    def _pipeline(self, code):
        file = "thermal_fields.wgsl" if code >= thermal_fields.FIRST else "quantum_gr.wgsl"
        if file in self.pipelines:
            return self.pipelines[file]
        shader = self.device.create_shader_module(
            code=Path(__file__).with_name(file).read_text(encoding="utf8"))
        # Compilation or binding errors must remain visible to the caller.
        self.pipelines[file] = self.device.create_compute_pipeline(
            layout="auto", compute={"module": shader, "entry_point": "main"})
        return self.pipelines[file]

    def close(self):
        if self.device is not None:
            self.device.destroy()
            self.device = None

    def compute(self, code, rows):
        if self.device is None:
            raise Unavailable("device closed")
        try:
            result = []
            for i in range(0, len(rows), CHUNK):
                result.extend(self._chunk(code, rows[i:i+CHUNK]))
            return result
        except self.wgpu.GPUValidationError:
            raise
        except (self.wgpu.GPUError, RuntimeError) as exc:
            raise Unavailable("device execution failed") from exc

    def _chunk(self, code, rows):
        n, size = SHAPES[code - 1]
        padded = (0.,) * (8 - n)
        data = bytearray(len(rows) * ROW.size)
        for i, row in enumerate(rows):
            ROW.pack_into(data, i * ROW.size, *row, *padded)
        device = self.device
        pipeline = self._pipeline(code)
        flags = self.wgpu.BufferUsage
        buffers = []
        try:
            buffers.append(device.create_buffer_with_data(data=data, usage=flags.STORAGE))
            buffers.append(device.create_buffer(size=len(data), usage=flags.STORAGE | flags.COPY_SRC))
            buffers.append(device.create_buffer_with_data(data=struct.pack("<I", code), usage=flags.UNIFORM))
            bindings = device.create_bind_group(
                layout=pipeline.get_bind_group_layout(0),
                entries=[{"binding": i, "resource": {"buffer": buf}} for i, buf in enumerate(buffers)])
            encoder = device.create_command_encoder()
            work = encoder.begin_compute_pass()
            work.set_pipeline(pipeline)
            work.set_bind_group(0, bindings)
            work.dispatch_workgroups((len(rows) + 63) // 64)
            work.end()
            device.queue.submit([encoder.finish()])
            raw = device.queue.read_buffer(buffers[1])
            return [list(v[:size]) for v in ROW.iter_unpack(raw)]
        finally:
            for buf in buffers:
                buf.destroy()


def dispatch(device, code, rows, *, fallback=None):
    """Submit a homogeneous batch. A forced run raises on any CPU substitution."""
    if type(code) is not int or not 1 <= code <= len(SHAPES):
        raise ValueError("unknown model code")
    rows = list(rows)
    if not rows:
        return Batch([], 0, 0)
    device_indices, cpu_indices = [], []
    for i, row in enumerate(rows):
        _validate(code, row)
        (device_indices if _eligible(code, row) else cpu_indices).append(i)
    if cpu_indices and fallback is None:
        raise PrecisionError("batch needs binary64")
    values = [None] * len(rows)
    reason = "precision" if cpu_indices else ""
    if device_indices:
        try:
            if device is None:
                raise Unavailable("no device")
            result = device.compute(code, [rows[i] for i in device_indices])
            for i, value in zip(device_indices, result, strict=True):
                if len(value) != SHAPES[code-1][1] or not all(map(isfinite, value)):
                    raise PrecisionError("invalid shader output")
                values[i] = value
        except (Unavailable, PrecisionError) as exc:
            if fallback is None:
                raise
            # Discard all partial output from a failed submission.
            device_indices, cpu_indices = [], list(range(len(rows)))
            reason = str(exc)
    if cpu_indices:
        result = fallback(code, [rows[i] for i in cpu_indices])
        for i, value in zip(cpu_indices, result, strict=True):
            if len(value) != SHAPES[code-1][1] or not all(map(isfinite, value)):
                raise PrecisionError("bad CPU replay result")
            values[i] = value
    return Batch(values, len(device_indices), len(cpu_indices), reason)
