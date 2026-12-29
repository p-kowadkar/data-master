"""Only the native evaluator reads source. References are fixed Python functions."""
import subprocess
import sys

exe = sys.argv[1]
subprocess.run([exe], check=True)
loop = "for i in range(count):\n"
cases = 0


def run(source, count):
    return subprocess.run([exe, str(count)], input=source, text=True, check=True,
                          capture_output=True, timeout=2).stdout


for n in (3, 2, 4, 1, 5, 6):
    for limit in ("count", "0", "3", "12"):
        trips = n if limit == "count" else int(limit)
        body = f"for i in range({limit}):\n    print(i)\n    cast('chime')"
        assert run(body, n) == f"{trips}\n" + "".join(f"{i}\n" for i in range(trips))
        cases += 1
    for sign, predicate in [("<", lambda i: i < 2), (">", lambda i: i > 2), ("<=", lambda i: i <= 2),
                            (">=", lambda i: i >= 2), ("==", lambda i: i == 2), ("!=", lambda i: i != 2)]:
        program = loop + f'    if i {sign} 2:\n        cast("chime")\n    else:\n        print("rest")'
        hits = sum(predicate(i) for i in range(n))
        assert run(program, n) == f"{hits}\n" + "rest\n" * (n-hits)
        cases += 1
    assert run(loop + "    print(count)", n) == "0\n" + f"{n}\n"*n
    cases += 1

invalid = ["", "while True:", "import os", "for i in range(13):\n    print(i)", loop,
           loop + "    cast('chime')\n    cast('unknown')", loop + "    if i == 0:",
           loop + "    print('x')\n        print(0)", loop + "    print(count + 1)",
           loop + "    print('open)", loop + "    cast('chime'); print(1)", loop + "    print(__name__)",
           loop + "    for i in range(2):\n        cast('chime')", loop + "\tprint(i)",
           "for i in range(0):\n    cast('bad')", "for i in range(999999999999):\n    print(i)",
           loop + "    print('x'*500)", loop + "    cast('chime')\n    print('" + "a"*60 + "')",
           "for i in range(12):\n    cast('chime')\n    cast('chime')"]
for bad in invalid:
    assert run(bad, 3).startswith("error "), bad
print(f"BELLS_PARITY_OK trusted={cases} rejected={len(invalid)}")
