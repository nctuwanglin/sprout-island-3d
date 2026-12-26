"""把三套字型裁成網站實際用到的字，需要 fonttools、brotli 與 @fontsource 套件。
用法：python3 scripts/subset-fonts.py <含 node_modules 的資料夾>
文字有增減時要重跑，否則新字會退回系統字型。"""
import glob, os, sys, tempfile
from fontTools import subset
from fontTools.merge import Merger
from fontTools.ttLib import TTFont

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
mods = os.path.join(sys.argv[1] if len(sys.argv) > 1 else root, "node_modules/@fontsource")
text = "".join(open(f, encoding="utf8").read() for f in glob.glob(root + "/src/**/*.*", recursive=True) + [root + "/index.html"])
latin = "".join(map(chr, range(32, 127)))
bopomofo = "".join(map(chr, range(0x3105, 0x312A))) + "ˉˊˇˋ˙"
FONTS = {
    "huninn": ("huninn", 400, text + latin + bopomofo),
    "wenkai": ("lxgw-wenkai-tc", 400, text + latin + bopomofo),
    "andika": ("andika", 400, latin),
}
for out, (pkg, weight, chars) in FONTS.items():
    want = {ord(c) for c in chars if ord(c) > 31}
    parts = []
    for i, f in enumerate(sorted(glob.glob(f"{mods}/{pkg}/files/*-{weight}-normal.woff2"))):
        font = TTFont(f)
        have = want & set(font.getBestCmap())
        if not have:
            continue
        want -= have
        o = subset.Options(layout_features=[], hinting=False, notdef_outline=True, drop_tables=["GSUB", "GPOS", "GDEF", "BASE", "vhea", "vmtx", "VORG", "DSIG", "STAT", "MATH"])
        s = subset.Subsetter(o)
        s.populate(unicodes=have)
        s.subset(font)
        font.flavor = None
        p = os.path.join(tempfile.gettempdir(), f"{out}-{i}.ttf")
        font.save(p)
        parts.append(p)
    merged = Merger().merge(parts) if len(parts) > 1 else TTFont(parts[0])
    merged.flavor = "woff2"
    dest = f"{root}/public/fonts/{out}.woff2"
    merged.save(dest)
    print(out, len(parts), "片", os.path.getsize(dest) // 1024, "KB，缺字：", "".join(map(chr, sorted(want)))[:80])
