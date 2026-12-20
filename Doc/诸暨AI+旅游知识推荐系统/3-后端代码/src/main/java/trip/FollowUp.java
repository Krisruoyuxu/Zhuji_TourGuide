package trip;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

/** 前端只传上轮景点编号。顺序来自对话，内容始终以当前知识库为准。 */
final class FollowUp {
    private static final Pattern NUMBER =
            Pattern.compile("第([一二三四五1-5])(?!次|天|日|[0-9])(?:个|处|站|家)?");
    private static final Pattern LIMIT = Pattern.compile("([一二两三四五六七八九1-9])个?小时");

    private static int number(String value) {
        if (value.equals("两")) return 2;
        if (Character.isDigit(value.charAt(0))) return Integer.parseInt(value);
        return "一二三四五六七八九".indexOf(value) + 1;
    }

    static Rag.Reply answer(String question, List<Long> previous, List<Map<String, Object>> spots) {
        if (previous == null || previous.isEmpty()) return Rag.reply(question, spots);
        var ordinal = NUMBER.matcher(question);
        boolean numbered = ordinal.find();
        boolean isFollowUp =
                question.matches(
                        ".*(这几|这些|其中|上面|刚才|哪个|哪一个|它们|那几|换一批|还有别的|再推荐|那里|那边|这里|这个|最短|最久|最省时|我只有|只有|那如果).*");
        if (!numbered && !isFollowUp) return Rag.reply(question, spots);

        var remaining =
                spots.stream()
                        .filter(s -> !previous.contains(((Number) s.get("id")).longValue()))
                        .toList();
        if (question.matches(".*(换一批|还有别的|再推荐).*")) {
            String preference = question.replaceAll("换一批|还有别的|再推荐", "");
            var next = Rag.reply(preference, remaining);
            if (!next.hits().isEmpty() || next.engine().equals("时效提示")) return next;
            var alternatives = remaining.stream().limit(3).map(s -> new Rag.Hit(s, 0)).toList();
            return alternatives.isEmpty()
                    ? next
                    : GuideSearch.compare(question, alternatives, System.getenv("TRIP_MODEL"));
        }

        List<Rag.Hit> items = new ArrayList<>();
        for (int i = 0; i < previous.size(); i++) {
            if (numbered && i + 1 != number(ordinal.group(1))) continue;
            long id = previous.get(i);
            spots.stream()
                    .filter(s -> ((Number) s.get("id")).longValue() == id)
                    .findFirst()
                    .ifPresent(s -> items.add(new Rag.Hit(s, 0)));
        }
        if (items.isEmpty()) return new Rag.Reply("上轮没有这个编号，或该地点已下架。", "追问", List.of());
        if (Rag.isLive(question)) return new Rag.Reply("请查看景区当日公告或行程页的天气预报。", "时效提示", items);

        var limit = LIMIT.matcher(question);
        if (limit.find() && !numbered) {
            int hours = number(limit.group(1));
            items.removeIf(hit -> hours(hit) > hours);
        }
        if (question.matches(".*(亲子|孩子|小朋友|带娃).*")) {
            items.removeIf(hit -> !hit.spot().get("tags").toString().contains("亲子"));
        }
        if (question.matches(".*(雨天|下雨|室内).*")) {
            items.removeIf(hit -> !hit.spot().get("tags").toString().matches(".*(雨天|室内).*"));
        }
        if (items.isEmpty())
            return new Rag.Reply("上一组没有符合条件的资料。可以另问“雨天室内去哪儿”或“亲子研学”。", "追问", List.of());
        if (question.matches(".*(最短|最省时|最久|时间最长).*")) {
            Comparator<Rag.Hit> order = Comparator.comparingInt(FollowUp::hours);
            if (question.matches(".*(最久|最长).*")) order = order.reversed();
            int best = hours(items.stream().min(order).orElseThrow());
            items.removeIf(item -> hours(item) != best);
        }
        StringBuilder answer = new StringBuilder("接着上轮的地点来看，建议时长不含交通。");
        for (int i = 0; i < items.size(); i++) {
            var spot = items.get(i).spot();
            answer.append("\n\n[")
                    .append(i + 1)
                    .append("] ")
                    .append(spot.get("title"))
                    .append(" · ")
                    .append(spot.get("hours"))
                    .append(" 小时\n")
                    .append(
                            items.size() == 1
                                    ? spot.get("body")
                                    : spot.get("body").toString().split("。", 2)[0] + "。");
        }
        return new Rag.Reply(answer.toString(), "上下文筛选", items);
    }

    private static int hours(Rag.Hit hit) {
        return ((Number) hit.spot().get("hours")).intValue();
    }
}
