package trip;

import static org.springframework.http.HttpStatus.*;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;

import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;

@SpringBootApplication
@RestController
@RequestMapping("/api")
public class App implements CommandLineRunner {

    // ==================== 成员变量 ====================

    private final JdbcTemplate db;

    private final BCryptPasswordEncoder encoder = new BCryptPasswordEncoder();

    // ==================== 程序入口 ====================

    public static void main(String[] args) {
        SpringApplication.run(App.class, args);
    }

    public App(JdbcTemplate db) {
        this.db = db;
    }

    // ==================== 初始化数据库账号 ====================

    /** 应用启动时检查默认账号是否存在。 不存在时创建普通用户及管理员账号。 */
    @Override
    public void run(String... args) {

        for (String username : List.of("guest", "admin")) {

            Integer count =
                    db.queryForObject(
                            "select count(*) from account where login=?", Integer.class, username);

            if (count == 0) {

                String password = username.equals("admin") ? "River@826" : "Trip@826";

                String role = username.equals("admin") ? "ADMIN" : "USER";

                db.update(
                        "insert into account values(?,?,?)",
                        username,
                        encoder.encode(password),
                        role);
            }
        }
    }

    // ==================== 身份认证与权限检查 ====================

    /** 获取当前登录用户。 未登录时返回 HTTP 401。 */
    String user(HttpSession session) {

        String username = (String) session.getAttribute("user");

        if (username == null) {
            throw new ResponseStatusException(UNAUTHORIZED);
        }

        return username;
    }

    /** 检查当前用户是否拥有管理员权限。 权限不足时返回 HTTP 403。 */
    void admin(HttpSession session) {

        user(session);

        if (!"ADMIN".equals(session.getAttribute("role"))) {
            throw new ResponseStatusException(FORBIDDEN);
        }
    }

    // ==================== 通用异常处理 ====================

    /** 检查请求参数是否合法。 */
    static void check(boolean valid) {

        if (!valid) {
            throw new ResponseStatusException(BAD_REQUEST);
        }
    }

    /** 检查数据库操作是否成功影响目标记录。 */
    void found(int affectedRows) {

        if (affectedRows == 0) {
            throw new ResponseStatusException(NOT_FOUND);
        }
    }

    /** 数据库唯一键冲突时返回 HTTP 409。 */
    @ExceptionHandler(DuplicateKeyException.class)
    @ResponseStatus(CONFLICT)
    public void duplicate() {}

    // ==================== 用户登录与退出 ====================

    record Login(String name, String password) {}

    record Registration(String name, String password, String confirmPassword) {}

    @PostMapping("/register")
    @ResponseStatus(CREATED)
    public Object register(@RequestBody Registration form, HttpServletRequest request) {
        String name = form.name() == null ? "" : form.name().strip();
        String password = form.password();

        check(name.matches("[一-龥A-Za-z0-9_]{3,24}"));
        check(
                password != null
                        && !password.isBlank()
                        && password.codePointCount(0, password.length()) >= 8
                        && password.getBytes(java.nio.charset.StandardCharsets.UTF_8).length <= 72
                        && password.equals(form.confirmPassword()));

        // 由数据库主键处理并发重名，冲突统一返回 409。角色只由服务端指定。
        db.update(
                "insert into account(login, digest, kind) values(?, ?, ?)",
                name,
                encoder.encode(password),
                "USER");
        return startSession(request, name, "USER");
    }

    @PostMapping("/login")
    public Object login(@RequestBody Login form, HttpServletRequest request) {
        List<Map<String, Object>> rows =
                db.queryForList(
                        "select login, digest, kind from account where login=?", form.name());

        if (rows.isEmpty()
                || form.password() == null
                || form.password().getBytes(java.nio.charset.StandardCharsets.UTF_8).length > 72
                || !encoder.matches(form.password(), (String) rows.get(0).get("digest"))) {
            throw new ResponseStatusException(UNAUTHORIZED);
        }
        var account = rows.get(0);
        return startSession(request, (String) account.get("login"), (String) account.get("kind"));
    }

    private Object startSession(HttpServletRequest request, String username, String role) {
        HttpSession previous = request.getSession(false);
        if (previous != null) {
            previous.invalidate();
        }
        HttpSession session = request.getSession(true);
        session.setAttribute("user", username);
        session.setAttribute("role", role);
        return me(session);
    }

    /** 获取当前用户信息。 */
    @GetMapping("/me")
    public Object me(HttpSession session) {

        return Map.of(
                "name", user(session),
                "role", session.getAttribute("role"));
    }

    /** 用户退出登录。 */
    @PostMapping("/logout")
    public void logout(HttpSession session) {

        session.invalidate();
    }

    // ==================== 景点信息管理 ====================

    record Spot(String title, String category, String tags, int hours, String body, String link) {}

    /** 获取全部景点信息。 */
    @GetMapping("/spots")
    public List<Map<String, Object>> spots() {

        return db.queryForList("select * from spot order by id");
    }

    /** 新增景点。 */
    @PostMapping("/spots")
    public void add(@RequestBody Spot spot, HttpSession session) {

        write(spot, null, session);
    }

    /** 新增或更新景点信息。 当 id 为 null 时执行新增操作。 */
    @PutMapping("/spots/{id}")
    public void write(@RequestBody Spot spot, @PathVariable Long id, HttpSession session) {

        admin(session);

        // -------------------- 参数合法性检查 --------------------

        check(
                spot.title() != null
                        && !spot.title().isBlank()
                        && spot.title().length() <= 40
                        && spot.category() != null
                        && List.of("山水", "人文", "体验").contains(spot.category())
                        && spot.tags() != null
                        && !spot.tags().isBlank()
                        && spot.tags().length() <= 100
                        && spot.hours() >= 1
                        && spot.hours() <= 12
                        && spot.body() != null
                        && !spot.body().isBlank()
                        && spot.body().length() <= 800
                        && spot.link() != null
                        && spot.link().matches("https://[a-zA-Z0-9.-]+/[^\\s]*")
                        && spot.link().length() <= 500);

        // -------------------- 新增景点 --------------------

        if (id == null) {

            db.update(
                    "insert into spot(title,category,tags,hours,body,link) "
                            + "values(?,?,?,?,?,?)",
                    spot.title().trim(),
                    spot.category(),
                    spot.tags(),
                    spot.hours(),
                    spot.body(),
                    spot.link());

        } else {

            // -------------------- 更新景点 --------------------

            int affectedRows =
                    db.update(
                            "update spot "
                                    + "set title=?,category=?,tags=?,hours=?,body=?,link=? "
                                    + "where id=?",
                            spot.title().trim(),
                            spot.category(),
                            spot.tags(),
                            spot.hours(),
                            spot.body(),
                            spot.link(),
                            id);

            found(affectedRows);
        }
    }

    /** 删除指定景点。 */
    @DeleteMapping("/spots/{id}")
    public void remove(@PathVariable long id, HttpSession session) {

        admin(session);

        int affectedRows = db.update("delete from spot where id=?", id);

        found(affectedRows);
    }

    // ==================== 用户收藏管理 ====================

    /** 获取当前用户收藏的全部景点编号。 */
    @GetMapping("/saved")
    public Object saved(HttpSession session) {

        return db.queryForList(
                "select place from saved where owner=? order by place", Long.class, user(session));
    }

    /** 添加收藏，避免重复写入相同的收藏记录。 */
    @PutMapping("/saved/{id}")
    public void save(@PathVariable long id, HttpSession session) {

        int affectedRows =
                db.update(
                        "merge into saved(owner,place) "
                                + "key(owner,place) "
                                + "select ?,id from spot where id=?",
                        user(session),
                        id);

        found(affectedRows);
    }

    /** 取消收藏。 */
    @DeleteMapping("/saved/{id}")
    public void unsave(@PathVariable long id, HttpSession session) {

        db.update("delete from saved where owner=? and place=?", user(session), id);
    }

    // ==================== AI 旅游问答 ====================

    private final WebSearch webSearch = new WebSearch();

    record Question(String text, List<Long> previous, boolean online) {}

    /** 游客使用同一套检索和生成逻辑，只有登录用户的提问会进入个人历史。 */
    @PostMapping("/ask")
    public Rag.Reply ask(@RequestBody Question question, HttpServletRequest request) {
        String text = question.text();
        check(text != null && !text.isBlank() && text.length() <= 200);

        HttpSession session = request.getSession(false);
        String username = session == null ? null : (String) session.getAttribute("user");
        List<Long> previous = question.previous();
        check(
                previous == null
                        || (previous.size() <= 5
                                && previous.stream().allMatch(id -> id != null && id > 0)));
        Rag.Reply reply =
                question.online()
                        ? webSearch.answer(text.trim())
                        : FollowUp.answer(text.trim(), previous, spots());
        if (question.online() && reply.sources().isEmpty()) return reply;

        if (username != null) {
            db.update(
                    "insert into inquiry(owner,question,answer,engine) values(?,?,?,?)",
                    username,
                    text,
                    reply.historyText(),
                    reply.engine());
        }
        return reply;
    }

    /** 获取当前用户最近 20 条问答记录。 */
    @GetMapping("/history")
    public Object history(HttpSession session) {

        return db.queryForList(
                "select question,answer,engine,created "
                        + "from inquiry "
                        + "where owner=? "
                        + "order by id desc "
                        + "limit 20",
                user(session));
    }

    // ==================== 管理员数据统计 ====================

    /** 统计各景点收藏次数、知识类别数量及问答次数。 */
    @GetMapping("/stats")
    public Object stats(HttpSession session) {

        admin(session);

        // 统计每个景点的收藏次数。
        var favoriteStats =
                db.queryForList(
                        "select title as label,count(place) as n "
                                + "from spot "
                                + "left join saved on id=place "
                                + "group by id,title "
                                + "order by n desc,id");

        // 统计不同类别的旅游知识数量。
        var categoryStats =
                db.queryForList(
                        "select category as label,count(*) as n "
                                + "from spot "
                                + "group by category "
                                + "order by category");

        // 统计不同问答模式的使用次数。
        var inquiryStats =
                db.queryForList(
                        "select engine as label,count(*) as n "
                                + "from inquiry "
                                + "group by engine "
                                + "order by n desc");

        return Map.of(
                "收藏次数", favoriteStats,
                "知识条数", categoryStats,
                "问答次数", inquiryStats);
    }
}
