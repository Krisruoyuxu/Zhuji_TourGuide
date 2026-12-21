"""在独立测试服务启动后运行。依赖 playwright 和 Chromium，请使用临时数据库，测试会写入演示账号的问答历史。"""
import os

from playwright.sync_api import sync_playwright


def check(browser, width):
    page = browser.new_page(viewport={"width": width, "height": 960})
    page.set_default_timeout(6000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    url = "https://api.open-meteo.com/**"
    sample = {"current": {"time":"2026-12-21T12:30","temperature_2m":4.4,"weather_code":3,
                          "apparent_temperature":1,"relative_humidity_2m":55,"wind_speed_10m":7},
              "daily": {"time":["2026-12-21","2026-12-22","2026-12-23"],"weather_code":[3,1,61],
                        "temperature_2m_min":[1,2,3],"temperature_2m_max":[8,9,10],
                        "precipitation_probability_max":[0,80,10]}}
    page.clock.install()
    page.route(url, lambda route: route.fulfill(json=sample))
    page.goto("http://127.0.0.1:8096")
    page.wait_for_selector(".cover")
    assert page.evaluate("document.body.scrollWidth <= innerWidth")
    if os.getenv("CAPTURE"):
        page.screenshot(path=f"home{width}.png")
    page.wait_for_selector("#weather-bar strong:has-text('4.4°C')")
    sample["current"]["temperature_2m"] = 6.7
    page.clock.fast_forward(901000)
    page.wait_for_selector("#weather-bar strong:has-text('6.7°C')")
    page.get_by_text("三日预报 →").click()
    page.wait_for_selector("#forecast:has-text('湿度 55%')")
    assert page.locator(".forecast-day").count() == 3
    page.keyboard.press("Escape")
    assert not page.is_checked("#online")
    page.fill("input[name=q]", "五泄门票")
    page.check("#online")
    assert page.input_value("input[name=q]") == "五泄门票"

    def web_result(route):
        assert route.request.post_data_json == {"text":"五泄门票", "previous":[], "online":True}
        route.fulfill(json={"engine":"联网 · 本地模型","answer":"模拟结果[1]", "hits":[],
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
    page.get_by_text("查看三日天气").click()
    page.wait_for_selector("text=降水概率最高 80%", state="visible")
    page.keyboard.press("Escape")
    page.route(url, lambda route: route.abort())
    page.get_by_text("查看三日天气").click()
    page.locator("#forecast button").click()
    page.wait_for_selector("#forecast:has-text('刷新失败')")
    assert "6.7°C" in page.inner_text("#forecast")
    page.reload()
    page.wait_for_selector("#weather-bar:has-text('天气服务暂不可用')")
    page.unroute(url)
    page.route(url, lambda route: route.fulfill(json=sample))
    page.locator("#weather-bar button").click()
    page.wait_for_selector("#weather-bar strong:has-text('6.7°C')")
    page.route("https://tile.openstreetmap.org/**", lambda r: r.abort())
    page.locator("nav button", has_text="游览地图").click()
    page.wait_for_selector("#tiles button")
    page.locator(".atlas-tabs button", has_text="全部").click()
    assert page.locator("[data-point]").count() == 11
    assert page.locator("#atlas-list button").count() == 16
    page.locator("#atlas-list button", has_text="十四都村").click()
    assert page.locator("#atlas-group button").count() == 4
    page.click("text=全览")
    assert page.evaluate("document.body.scrollWidth <= innerWidth")
    if os.getenv("CAPTURE"):
        page.screenshot(path=f"map{width}.png")
    page.click('[data-point="2"]')
    assert "西施故里" in page.inner_text("#atlas-detail")
    if page.get_attribute("#atlas-detail [data-plan]", "aria-pressed") == "false":
        page.click("#atlas-detail [data-plan]")
    page.locator(".atlas-tabs button", has_text="我的路线").click()
    page.route("https://routing.openstreetmap.de/**", lambda r: r.fulfill(json={
        "waypoints": [{"distance": 10}, {"distance": 8}],
        "routes":[{"duration":1500,"distance":24000,"geometry":{
            "type":"LineString","coordinates":[[120.046,29.707],[120.23,29.699]]}}]}))
    page.click("text=计算驾车路线")
    page.wait_for_selector("#roads:has-text('24.0 公里')")
    page.click('[data-point="1"]')
    assert "25 分钟" in page.inner_text("#roads")
    page.click("text=编辑行程")
    page.locator(".stop").last.get_by_label("上移").click()
    first = page.locator(".stop h3").first.inner_text()
    page.click("text=查看路线图")
    assert first in page.inner_text("#atlas-detail")
    page.route("https://www.amap.com/**", lambda r: r.fulfill(body="test"))
    page.click("#transit summary")
    assert page.input_value("#stop-0") == first
    page.click("text=＋ 出发地")
    page.fill("#stop-0", "测试酒店 & 东门")
    page.click("text=生成分段路线")
    assert page.locator(".bus-leg").count() == 2
    assert page.locator(".bus-leg button").count() == 1
    assert page.locator(".bus-leg a").first.evaluate(
        "a => new URL(a.href).searchParams.get('origin')") == "测试酒店 & 东门"
    assert not page.locator("#transit iframe").count()
    page.click(".bus-leg button")
    assert not errors, errors
    page.select_option("#bus-view select", "2")
    assert "type=bus" in page.get_attribute("#bus-view iframe", "src")
    assert "policy=2" in page.get_attribute("#bus-view iframe", "src")
    assert "policy=1" in page.get_attribute("#bus-view a", "href")
    assert page.evaluate("document.body.scrollWidth <= innerWidth")
    page.click("text=＋ 途经点")
    assert not page.locator("#transit iframe").count()
    page.click("text=生成分段路线")
    assert "请填写" in page.inner_text("#bus-result")
    page.locator(".bus-stop button").first.click()
    page.locator(".atlas-canvas").click(position={"x":100, "y":120})
    assert "地图选点" in page.input_value("#stop-0")
    page.fill("#stop-2", "诸暨站")
    page.click("text=反转顺序")
    page.click("text=生成分段路线")
    assert page.locator(".bus-leg").count() == 3
    page.click("text=重新导入行程")
    assert page.locator(".bus-stop").count() == 2
    assert not errors, errors
    page.close()
    print(width, "地图、行程、追问和模拟天气测试通过")


if __name__ == "__main__":
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.getenv("CHROMIUM"))
        for width in [1280, 390]:
            check(browser, width)
        browser.close()
