"""Достаёт из вывода туннеля Railway адрес базы и печатает его в stdout.

Вызывается из run.sh внутри $(...), поэтому адрес с паролем на экран не попадает.
Ошибки пишутся в stderr без секретов. Принимает только локальный адрес (127.0.0.1 или localhost):
туннель всегда открывается на вашем компьютере.
"""
import re
import sys

try:
    text = open(sys.argv[1], encoding="utf-8", errors="replace").read()
except OSError:
    sys.stderr.write("не удалось прочитать вывод туннеля\n")
    sys.exit(1)

m = re.search(r"URL:\s+(postgres(?:ql)?://[^\s@]+@(?:127\.0\.0\.1|localhost):\d+/\w+)", text)
if not m:
    sys.stderr.write("в выводе туннеля нет локального адреса базы\n")
    sys.exit(1)
print(m.group(1))
