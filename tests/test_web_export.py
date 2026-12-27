"""Kortsiden samles sikkert af skabelon, stylesheet, script og data."""

from src.web_export import render, script_json


def test_script_json_cannot_close_the_script_element():
    assert "</script" not in script_json({"navn": "</script><script>alert(1)</script>"})


def test_render_fills_every_placeholder():
    html = render({"a": 1})

    assert "__" + "DATA__" not in html
    for marker in ("__LEAFLET_CSS__", "__STYLES__", "__APP__", "__FONT__"):
        assert marker not in html
