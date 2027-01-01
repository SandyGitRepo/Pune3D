import sys
from PIL import Image
raw, w, h, out = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
im = Image.frombytes('RGBA', (w, h), open(raw, 'rb').read())
if out.endswith('.jpg'):
    im.convert('RGB').save(out, quality=82, optimize=True)
else:
    # leaf atlas keeps alpha; quantise colours to shrink it
    a = im.getchannel('A')
    q = im.convert('RGB').quantize(colors=192, method=Image.Quantize.MEDIANCUT).convert('RGB')
    q.putalpha(a)
    q.save(out, optimize=True)
