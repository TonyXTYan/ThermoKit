"""Time independent rows, including host packing and readback on WebGPU.

Run check_quantum_gr.py or check_thermal_fields.py for the chosen topic first.
Each output line is JSON. Use --topic R1 or another code to change the load.
"""
import argparse
import json
import os
import platform
from statistics import median
import subprocess
import time

from batch_checks import ROOT, TARGET, csv, executable, native
from check_quantum_gr import KEYS, inputs, error_fraction
import check_thermal_fields as fields

SIZES = (0, 1, 2, 3, 31, 32, 33, 1024, 65536)


def report(backend, n, times):
    if len(times) != 31:
        raise ValueError("expected first use plus 30 measured repetitions")
    print(json.dumps(dict(backend=backend, rows=n, first_ns=times[0],
                          median_ns=median(times[1:]), p95_ns=sorted(times[1:])[28])), flush=True)


def round_trip(device, size):
    # Measure a separate host→device→host copy of the same row width.
    # This is a baseline, not a subtraction from asynchronous compute time.
    if not size:
        return
    gpu = device.device
    data = bytes(range(32)) * size
    times = []
    for i in range(34):
        start = time.perf_counter_ns()
        buf = gpu.create_buffer_with_data(data=data, usage=device.wgpu.BufferUsage.COPY_SRC)
        try:
            returned = gpu.queue.read_buffer(buf)
        finally:
            buf.destroy()
        elapsed = time.perf_counter_ns() - start
        if returned != data:
            raise ArithmeticError("transfer verification failed")
        if i == 0 or i > 3:
            times.append(elapsed)
    report("round_trip", size, times)


def run():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--topic", choices=KEYS+fields.KEYS, default="R2")
    parser.add_argument("--gpu", action="store_true")
    parser.add_argument("--sizes", type=int, nargs="+", default=SIZES)
    args = parser.parse_args()
    if args.topic in fields.KEYS:
        code = fields.FIRST + fields.KEYS.index(args.topic)
        spec = fields.inputs()[args.topic]
        compare = fields.Comparison.error_fraction
    else:
        code = KEYS.index(args.topic)+1
        spec = inputs()[args.topic]
        compare = error_fraction
    seeds = [[float(x) for x in u] for _, state, *u in spec["cases"] if state == "ok"]
    env = dict(os.environ, CARGO_TARGET_DIR=str(TARGET))
    subprocess.run(["cargo", "build", "--locked", "--offline", "--release",
                    "--manifest-path", "rust/Cargo.toml", "--examples"], env=env, cwd=ROOT, check=True)
    print(json.dumps(dict(topic=args.topic, architecture=platform.machine(),
                          platform=platform.platform(),
                          compiler=subprocess.check_output(["rustc", "-V"], text=True).strip())))
    if args.gpu:
        from gpu.quantum_gr import Device, dispatch
        start = time.perf_counter_ns()
        device = Device()
        print(json.dumps(dict(adapter=device.info, open_ns=time.perf_counter_ns()-start)))
    try:
        for size in args.sizes:
            if size < 0:
                raise ValueError("negative batch size")
            if args.topic == "R2":
                rows = [[1., 3. + (i % 1024)/256, 8., 290. + (i % 101), 200. + i % 512, 500., 3., -2.]
                        for i in range(size)]
            elif args.topic == "R1":
                rows = [[10**(-3 + 7*(i % 1024)/1023)] for i in range(size)]
            elif args.topic == "R4":
                rows = [[(2+i%9)/10, 300.+(i%301), 10**(8+6*(i%1024)/1023)] for i in range(size)]
            else:
                rows = [seeds[i % len(seeds)] for i in range(size)]
            response = subprocess.run([executable("quantum_bench"), str(code)],
                                      text=True, input=csv(rows), capture_output=True, check=True)
            ns = list(map(float, response.stdout.splitlines()))
            report("scalar", size, ns[:31])
            report("simd", size, ns[31:])
            if args.gpu:
                times = []
                for i in range(34):
                    start = time.perf_counter_ns()
                    result = dispatch(device, code, rows)
                    elapsed = time.perf_counter_ns()-start
                    if result.shader_rows != size or result.cpu_rows != 0:
                        raise RuntimeError("silent CPU fallback")
                    if i == 0 or i > 3:
                        times.append(elapsed)
                # Cross-check the actual timed workload, including the final row.
                for got, expected in zip(result.values, native(code, rows), strict=True):
                    for field, v, y in zip(spec["outputs"], got, expected, strict=True):
                        if compare(args.topic, field, v, y, True, expected) > 1:
                            raise ArithmeticError("benchmark output mismatch")
                report("wgsl", size, times)
                round_trip(device, size)
    finally:
        if args.gpu:
            device.close()


if __name__ == "__main__":
    run()
