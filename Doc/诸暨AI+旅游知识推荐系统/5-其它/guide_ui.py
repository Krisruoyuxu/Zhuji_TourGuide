"""在独立测试服务启动后运行。依赖 playwright 和 Chromium，请使用临时数据库，测试会写入演示账号的问答历史。"""
import os

from playwright.sync_api import sync_playwright


def check(browser, width):
    page = browser.new_page(viewport={"width": width, "height": 960})
    page.set_default_timeout(6000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto("http://127.0.0.1:8096")
    page.wait_for_selector(".cover")
    assert page.evaluate("document.body.scrollWidth <= innerWidth")
    if os.getenv("CAPTURE"):
        page.screenshot(path=f"home{width}.png")
    assert not page.is_checked("#online")
    page.fill("input[name=q]", "五泄门票")
    page.check("#online")
    assert page.input_value("input[name=q]") == "五泄门票"

    def web_result(route):
        assert route.request.post_data_json == {"text":"五泄门票", "previous":[], "online":True}
        route.fulfill(json={"engine":"联网 · GPT-OSS 20B","answer":"模拟结果[1]", "hits":[],
            "sources":[{"title":"模拟公告", "url":"https://example.org/a","snippet":"<b>摘录</b>"}]})

    page.route("**/api/ask", web_result)
    page.press("input[name=q]", "Enter")
    page.wait_for_selector(".web-sources a")
    assert page.is_checked("#online")
    assert page.get_attribute(".web-sources a","href") == "https://example.org/a"
    assert page.locator(".web-sources details b").count() == 0
    assert page.evaluate("document.body.scrollWidth <= innerWidth")
    page.unroute("**/api/ask")
    page.uncheck("#online")
    assert page.locator(".web-sources").count() == 0
    page.locator(".chip").last.click()
    page.wait_for_selector("#reply article")
    page.fill("main input[name=q]", "第二个怎么玩")
    page.press("main input[name=q]", "Enter")
    page.wait_for_selector("text=上下文筛选")
    assert "五泄" in page.locator("#reply article").first.inner_text()
    page.locator("#reply .add").first.click()
    page.locator("nav button", has_text="行程手册").click()
    assert "五泄" in page.inner_text("#timeline")
    page.on("dialog", lambda dialog: dialog.accept())
    page.get_by_text("生成行程 →").click()
    assert page.locator(".stop").count() >= 2
    page.locator('[aria-label="下移"]').first.click()
    assert "五泄" in page.locator(".stop").first.inner_text()
    assert page.evaluate("document.body.scrollWidth <= innerWidth")
    if os.getenv("CAPTURE"):
        page.screenshot(path=f"plan{width}.png")
    page.locator(".stop .actions button").last.click()
    page.reload()
    page.locator("nav button", has_text="行程手册").click()
    assert page.locator(".stop").count() == 1
    assert "五泄" in page.inner_text("#timeline")
    page.emulate_media(media="print")
    assert page.locator("aside").is_hidden() and page.locator(".stop").first.is_visible()
    page.emulate_media(media="screen")
    page.click("#auth")
    page.fill("#username", "guest")
    page.fill("#password", "Trip@826")
    page.click("#signin .on")
    page.wait_for_selector("#auth:has-text('退出')")
    page.wait_for_selector("#timeline")
    assert page.locator(".stop").count() == 0
    page.locator("nav button", has_text="智能问答").click()
    page.fill("main input[name=q]", "诸暨半日游")
    page.press("main input[name=q]", "Enter")
    page.get_by_text("按时间排行程 →").click()
    assert page.locator("aside select").nth(1).input_value() == "4"
    page.get_by_text("生成行程 →").click()
    assert page.locator(".stop").count() and "超出" not in page.inner_text("#timeline")
    page.click("#auth")
    page.wait_for_selector("#register")
    page.locator("nav button", has_text="行程手册").click()
    assert "五泄" in page.inner_text("#timeline")
    url = "https://api.open-meteo.com/**"
    sample = {"daily": {"time": ["2026-12-20", "2026-12-21", "2026-12-22"],
                        "temperature_2m_min": [1, 2, 3], "temperature_2m_max": [8, 9, 10],
                        "precipitation_probability_max": [0, 80, 10]}}
    page.route(url, lambda route: route.fulfill(json=sample))
    page.get_by_text("查看三日天气").click()
    page.wait_for_selector("text=降水概率最高 80%", state="visible")
    page.keyboard.press("Escape")
    page.route(url, lambda route: route.abort())
    page.get_by_text("查看三日天气").click()
    page.wait_for_selector("text=天气服务暂不可用")
    assert not errors, errors
    page.close()
    print(width, "行程、追问和模拟天气测试通过")


if __name__ == "__main__":
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.getenv("CHROMIUM"))
        for width in [1280, 390]:
            check(browser, width)
        browser.close()
