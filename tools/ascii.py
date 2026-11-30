# Escape non-ASCII characters in a JS source file as \uXXXX (sources must stay ASCII).
import sys
for f in sys.argv[1:]:
    s = open(f, encoding="utf-8").read()
    s = s.replace("/m\u028cst\u0259v/", "must-uv")
    o = "".join(c if ord(c) < 128 else chr(92) + "u%04x" % ord(c) for c in s)
    open(f, "w", encoding="ascii", newline="\n").write(o)
