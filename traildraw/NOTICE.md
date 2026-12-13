# MANUS-VI · Credits and redistribution

The original Python and C adapter code is © 2026 Riluchi, [MIT](../LICENSE). The artwork samples in `examples/` and the sample conversions of the sail, house, tetrahedron and chess king are © 2026 Riluchi, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [Artwork credits](../examples/LICENSE.md). Input models and drawings supplied by other authors retain their own terms.

## 日本語の筆画

[KanjiVG](https://kanjivg.tagaini.net/) © 2009–2026 Ulrich Apel、[CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)。[固定版](https://github.com/KanjiVG/kanjivg/tree/9d7220dfca09107dca2e0b0e45f90f696185e3c3)の標準字形6,984字から筆画を抽出・折れ線化・簡略化し、`kanjivg.jsonl` に保存しました。派生した辞書のライセンスも同じです。[ライセンス全文](KanjiVG-LICENSE.txt)

For a drawing using KanjiVG, credit the author, source, changes and license in its accompanying description. Share adapted glyph material under the same terms. Keep credits outside the commands, even if a ZIP comment already includes them.

> [KanjiVG](https://kanjivg.tagaini.net/) © 2009–2026 Ulrich Apel、筆画を折れ線化・簡略化、[CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)

## SVG and FBX

- [fontTools 4.59.0](https://github.com/fonttools/fonttools/tree/4.59.0) © 2017 Just van Rossum. The Studio ZIP includes the Python modules needed by the SVG reader. See `licenses/fontTools-LICENSE.txt` (MIT) and `licenses/fontTools-LICENSE.external.txt` in that ZIP. A source checkout uses a separately installed copy.
- [ufbx v0.23.1](https://github.com/ufbx/ufbx/tree/26a482ae66871d7de36eb722aa060bce95bce274) © 2020 Samuli Raivio. The optional Windows x64 reader uses the MIT alternative. [Full upstream notice](fbx/ufbx-LICENSE.txt). The source checkout contains the adapter and build instructions.
