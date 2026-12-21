package trip;

import com.fasterxml.jackson.databind.ObjectMapper;

import java.io.IOException;

/** 使用模拟服务检查协议、来源过滤和降级逻辑。运行时加 -ea。 */
public class WebSearchCheck {
    public static void main(String[] args) throws IOException {
        var mapper = new ObjectMapper();
        var search =
                mapper.readTree(
                        """
                        {"results":[
                            {"url":"javascript:alert(1)","content":"不可用"},
                            {"url":"https://example.org/a","title":"公告","content":"模拟公告"},
                            {"url":"https://example.org/a","content":"重复"}
                        ]}
                        """);
        WebSearch.Transport fake =
                (url, key, payload) -> {
                    if (url.endsWith("/search")) {
                        assert key.equals("search");
                        assert payload.get("query").equals("浙江诸暨 五泄门票");
                        return search;
                    }
                    assert url.equals("http://127.0.0.1:11434/api/generate");
                    assert key.isEmpty();
                    assert Boolean.FALSE.equals(payload.get("stream"));
                    assert payload.get("prompt").toString().contains("模拟公告");
                    if (payload.get("model").equals("offline")) throw new IOException();
                    if (payload.get("model").equals("missing"))
                        throw new WebSearch.ServiceError(404);
                    assert payload.get("model").equals("qwen2.5:7b");

                    return mapper.readTree(
                            """
                            {"response":"模拟答案[1]","done":true}
                            """);
                };
        var answer = new WebSearch("search", "qwen2.5:7b", fake).answer("五泄门票");
        assert answer.sources().size() == 1 && answer.answer().equals("模拟答案[1]");
        assert answer.historyText().contains("https://example.org/a");
        assert new WebSearch(null, null, fake).answer("五泄门票").answer().contains("TAVILY_API_KEY");
        assert new WebSearch("search", null, fake).answer("五泄门票").engine().contains("仅搜索");
        for (String model : new String[] {"offline", "missing"}) {
            var fallback = new WebSearch("search", model, fake).answer("五泄门票");
            assert fallback.engine().contains("仅搜索") && fallback.sources().size() == 1;
        }
        assert new WebSearch(
                        "search",
                        "qwen2.5:7b",
                        (u, k, p) -> {
                            throw new WebSearch.ServiceError(429);
                        })
                .answer("五泄门票")
                .answer()
                .contains("额度");
        assert new WebSearch(
                        "search",
                        "model",
                        (u, k, p) -> {
                            throw new IOException();
                        })
                .answer("五泄门票")
                .sources()
                .isEmpty();
        System.out.println("联网问答模拟测试通过");
    }
}
