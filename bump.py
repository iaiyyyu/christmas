# 每次上线前跑一下：python3 bump.py。给所有脚本带上版本号，访客不会再看到浏览器记着的旧版
import glob, hashlib, json, re
files = sorted(glob.glob('js/**/*.js', recursive=True) + glob.glob('vendor/*.*js'))
h = re.sub(r'<script type="importmap">.*?</script>\n', '', open('index.html', encoding='utf8').read(), flags=re.S)
h = re.sub(r'\?v=[0-9a-f]{8}', '', h); h = re.sub(r"const V='[^']*'", "const V=''", h)
v = hashlib.sha256(h.encode() + b''.join(open(f, 'rb').read() for f in files)).hexdigest()[:8]
m = json.dumps({'imports': {f'./{f}': f'./{f}?v={v}' for f in files if f != 'js/app.js'}}, separators=(',', ':'))
h = h.replace("const V=''", f"const V='{v}'").replace('src="js/app.js"', f'src="js/app.js?v={v}"')
h = h.replace('<!--map-->\n', f'<!--map-->\n<script type="importmap">{m}</script>\n')
open('index.html', 'w', encoding='utf8').write(h); open('version.txt', 'w').write(v); print(v)
