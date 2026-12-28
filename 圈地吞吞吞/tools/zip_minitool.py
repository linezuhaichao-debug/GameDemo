"""从显式清单生成可复现的小红书 ZIP，检查每个条目的 CRC 和内容。"""

from pathlib import Path
import sys
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo


def package(preview: Path, files: list[str]) -> Path:
    """preview 是构建目录，files 是包内相对路径。返回核验通过的 ZIP 绝对路径。"""
    target = preview.parent / '圈地吞吞吞.zip'
    temp = target.with_suffix('.zip.tmp')
    with ZipFile(temp, 'w') as archive:
        for name in sorted(files):
            entry = ZipInfo(name, (2026, 1, 1, 0, 0, 0))
            entry.create_system = 3
            entry.external_attr = 0o100644 << 16
            archive.writestr(entry, (preview / name).read_bytes(), ZIP_DEFLATED, 9)
    with ZipFile(temp) as archive:
        if temp.stat().st_size > 10 * 1024**2 or sum(f.file_size for f in archive.infolist()) > 30 * 1024**2:
            raise ValueError('小工具超过平台包体限制')
        for name in files:
            if archive.read(name) != (preview / name).read_bytes():
                raise ValueError(f'压缩结果与预览内容不同 {name}')
    return temp.replace(target)


if __name__ == '__main__':
    output = package(Path(sys.argv[1]), sys.argv[2:])
    print(f'{output}  {output.stat().st_size} bytes')
