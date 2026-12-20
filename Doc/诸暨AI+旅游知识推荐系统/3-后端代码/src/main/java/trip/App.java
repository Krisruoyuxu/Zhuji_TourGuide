package trip;

import org.springframework.boot.*;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.dao.DuplicateKeyException;
import jakarta.servlet.http.HttpSession;
import java.util.*;
import static org.springframework.http.HttpStatus.*;

@SpringBootApplication
@RestController
@RequestMapping("/api")
public class App implements CommandLineRunner {
 public static void main(String[] args){ SpringApplication.run(App.class,args); }
 private final JdbcTemplate db;
 private final BCryptPasswordEncoder encoder=new BCryptPasswordEncoder();
 App(JdbcTemplate db){this.db=db;}

 public void run(String... args){
  for(String u:List.of("guest","admin")){
   if(db.queryForObject("select count(*) from account where login=?",Integer.class,u)==0)
    db.update("insert into account values(?,?,?)",u,encoder.encode(u.equals("admin")?"River@826":"Trip@826"),u.equals("admin")?"ADMIN":"USER");
  }
 }
 String user(HttpSession s){
  String u=(String)s.getAttribute("user");
  if(u==null) throw new ResponseStatusException(UNAUTHORIZED);
  return u;
 }
 void admin(HttpSession s){
  user(s);
  if(!"ADMIN".equals(s.getAttribute("role")))throw new ResponseStatusException(FORBIDDEN);
 }
 static void check(boolean ok){if(!ok)throw new ResponseStatusException(BAD_REQUEST);}
 @ExceptionHandler(DuplicateKeyException.class) @ResponseStatus(CONFLICT)
 public void duplicate(){}
 record Login(String name,String password){}
 @PostMapping("/login")
 public Object login(@RequestBody Login form,jakarta.servlet.http.HttpServletRequest request){
  var rows=db.queryForList("select * from account where login=?",form.name());
  if(rows.isEmpty()||form.password()==null||!encoder.matches(form.password(),(String)rows.get(0).get("digest")))
   throw new ResponseStatusException(UNAUTHORIZED);
  request.getSession().invalidate();
  HttpSession s=request.getSession(true);
  s.setAttribute("user",form.name());s.setAttribute("role",rows.get(0).get("kind"));
  return me(s);
 }
 @GetMapping("/me") public Object me(HttpSession s){return Map.of("name",user(s),"role",s.getAttribute("role"));}
 @PostMapping("/logout") public void logout(HttpSession s){s.invalidate();}
 @GetMapping("/spots") public List<Map<String,Object>> spots(){
  return db.queryForList("select * from spot order by id");
 }
 record Spot(String title,String category,String tags,int hours,String body,String link){}
 @PostMapping("/spots") public void add(@RequestBody Spot p,HttpSession s){write(p,null,s);}
 @PutMapping("/spots/{id}") public void write(@RequestBody Spot p,@PathVariable Long id,HttpSession s){
  admin(s);
  check(p.title()!=null&&!p.title().isBlank()&&p.title().length()<=40&&
   p.category()!=null&&List.of("山水","人文","体验").contains(p.category())&&
   p.tags()!=null&&!p.tags().isBlank()&&p.tags().length()<=100&&p.hours()>=1&&p.hours()<=12&&
   p.body()!=null&&!p.body().isBlank()&&p.body().length()<=800&&p.link()!=null&&p.link().matches("https://[a-zA-Z0-9.-]+/[^\\s]*")&&p.link().length()<=500);
  if(id==null)db.update("insert into spot(title,category,tags,hours,body,link) values(?,?,?,?,?,?)",p.title().trim(),p.category(),p.tags(),p.hours(),p.body(),p.link());
  else found(db.update("update spot set title=?,category=?,tags=?,hours=?,body=?,link=? where id=?",p.title().trim(),p.category(),p.tags(),p.hours(),p.body(),p.link(),id));
 }
 void found(int n){if(n==0)throw new ResponseStatusException(NOT_FOUND);}
 @DeleteMapping("/spots/{id}") public void remove(@PathVariable long id,HttpSession s){
  admin(s);found(db.update("delete from spot where id=?",id));
 }
 @GetMapping("/saved") public Object saved(HttpSession s){
  return db.queryForList("select place from saved where owner=? order by place",Long.class,user(s));
 }
 @PutMapping("/saved/{id}") public void save(@PathVariable long id,HttpSession s){
  found(db.update("merge into saved(owner,place) key(owner,place) select ?,id from spot where id=?",user(s),id));
 }
 @DeleteMapping("/saved/{id}") public void unsave(@PathVariable long id,HttpSession s){
  db.update("delete from saved where owner=? and place=?",user(s),id);
 }
 record Question(String text){}
 @PostMapping("/ask") public Rag.Reply ask(@RequestBody Question q,HttpSession s){
  String u=user(s);
  check(q.text()!=null&&!q.text().isBlank()&&q.text().length()<=200);
  var r=Rag.reply(q.text().trim(),spots());
  db.update("insert into inquiry(owner,question,answer,engine) values(?,?,?,?)",u,q.text(),r.answer(),r.engine());
  return r;
 }
 @GetMapping("/history") public Object history(HttpSession s){
  return db.queryForList("select question,answer,engine,created from inquiry where owner=? order by id desc limit 20",user(s));
 }
 @GetMapping("/stats") public Object stats(HttpSession s){
  admin(s);
  return Map.of("收藏次数",db.queryForList("select title as label,count(place) as n from spot left join saved on id=place group by id,title order by n desc,id"),
  "知识条数",db.queryForList("select category as label,count(*) as n from spot group by category order by category"),
  "问答次数",db.queryForList("select engine as label,count(*) as n from inquiry group by engine order by n desc"));
 }
}
