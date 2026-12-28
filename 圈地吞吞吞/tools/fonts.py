"""可选：更新中文文案后用 fonttools[woff] 生成离线字形子集。"""
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont

root = Path(__file__).resolve().parent.parent
source = root / 'src'
fonts = source / 'fonts'
fonts.mkdir(exist_ok=True)
text = ''.join(f.read_text(encoding='utf-8') for f in [root/'index.html', *source.glob('*.js')])
for name, family, key, chars in [
    ('title','zcool-kuaile','chinese-simplified-400','圈地吞'),
    ('bold','noto-sans-sc','chinese-simplified-900',''.join({ch for ch in text if ord(ch)>127})),
    ('numbers','rubik','latin-800',''.join(map(chr,range(32,127)))+'×·')]:
    original=root/'node_modules'/'@fontsource'/family/'files'/f'{family}-{key}-normal.woff2'
    font=TTFont(original)
    tool=subset.Subsetter();tool.populate(text=chars);tool.subset(font)
    font.flavor='woff2';font.save(fonts/(name+'.woff2'))
    print(name,len(font.getBestCmap()))
