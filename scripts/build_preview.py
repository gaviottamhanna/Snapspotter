# Builds the browser preview into a folder that works from any address (not only the site root).
# Usage (from the project root): python3 scripts/build_preview.py OUTPUT_DIR
import os, re, shutil, subprocess, sys
out = os.path.abspath(sys.argv[1])
shutil.rmtree(out, ignore_errors=True)
env = dict(os.environ, EXPO_OFFLINE='1', CI='1')
subprocess.run(['npx', 'expo', 'export', '--platform', 'web', '--output-dir', out], check=True, env=env,
               stdout=subprocess.DEVNULL)
os.remove(os.path.join(out, 'metadata.json'))
# Only Ionicons is used; drop the other icon fonts.
fonts = os.path.join(out, 'assets/node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts')
for f in os.listdir(fonts):
    if not f.startswith('Ionicons'):
        os.remove(os.path.join(fonts, f))
# Make the app's own paths relative, then resolve them against the folder the page was opened from.
ABS = re.compile(r'''(["'`(])/(_expo/|assets/|preview/)''')
for root, _, files in os.walk(out):
    for f in files:
        if f.endswith(('.js', '.html', '.css')):
            p = os.path.join(root, f)
            s = open(p, encoding='utf-8').read()
            s = ABS.sub(r'\1\2', s)
            # code chunks are resolved against the address; use the page's base folder instead
            s = re.sub(r'new URL\((\w+),window\.location\)', r'new URL(\1,document.baseURI)', s)
            s = re.sub(r'(\.buildUrlForBundle=function\((\w)\)\{)',
                       r"\1if(typeof document!=='undefined'&&!/^https?:/.test(\2))return new URL(\2,document.baseURI).toString();", s)
            open(p, 'w', encoding='utf-8').write(s)
# The preview host reserves names that start with "_": rename them and every reference to them.
renames = {}
for root, dirs, files in os.walk(out, topdown=False):
    for name in files + dirs:
        if name.startswith(('_', '+')) or '[' in name:
            new = re.sub(r'[\[\]]', '', 'x' + name.lstrip('_+'))
            renames[name] = new
            os.rename(os.path.join(root, name), os.path.join(root, new))
for root, _, files in os.walk(out):
    for f in files:
        if f.endswith(('.js', '.html', '.css')):
            p = os.path.join(root, f)
            s = open(p, encoding='utf-8').read()
            for old, new in sorted(renames.items(), key=lambda kv: -len(kv[0])):
                s = re.sub(r'(?<=[/"\'`])' + re.escape(old) + r'(?=[/"\'`])', new, s) if '.' not in old else s.replace('/' + old, '/' + new)
            open(p, 'w', encoding='utf-8').write(s)
head = ('<script>(function(){var d=location.href.replace(/[#?].*$/,"").replace(/[^/]*$/,"");'
        'document.write(\'<base href="\'+d+\'">\');'
        'try{history.replaceState(null,"","/")}catch(e){}})();</script>')
p = os.path.join(out, 'index.html')
s = open(p, encoding='utf-8').read()
s = s.replace('<head>', '<head>' + head, 1).replace('<title>SnapSpotter</title>', '<title>SnapSpotter preview</title>')
open(p, 'w', encoding='utf-8').write(s)
n = sum(len(f) for _, _, f in os.walk(out))
print('preview built:', out, n, 'files')
