"""在独立测试库上执行，依赖 requests。"""
import requests,sys
url='http://127.0.0.1:8096/api/'
a=requests.Session();g=requests.Session()
def req(s,method,path,status=200,**data):
 r=s.request(method,url+path,json=data or None,timeout=75)
 print(method,path,r.status_code,flush=True)
 assert r.status_code==status,r.text
 return r.json() if r.content and status==200 else None
def login(s,n,p):return req(s,'POST','login',name=n,password=p)
assert len(req(g,'GET','spots'))==16
req(g,'GET','saved',401)
req(g,'POST','login',401,name='guest',password='bad')
assert login(g,'guest','Trip@826')['role']=='USER'
req(g,'GET','stats',403)
req(g,'DELETE','spots/1',403)
req(g,'PUT','saved/2');req(g,'PUT','saved/2')
assert req(g,'GET','saved')==[2]
req(g,'DELETE','saved/2')
assert not req(g,'GET','saved')
req(g,'PUT','saved/9999',404)
req(g,'POST','ask',400,text='   ')
assert req(g,'POST','ask',text='今天五泄门票多少钱')['engine']=='时效提示'
assert not req(g,'POST','ask',text='火星基地')['hits']
assert login(a,'admin','River@826')['role']=='ADMIN'
assert not req(a,'GET','history')
d=dict(title='测试园区',category='人文',tags='春游',hours=2,body='临时条目',link='https://example.org/')
req(a,'POST','spots',400,**dict(d,hours=13))
req(a,'POST','spots',**d)
req(a,'POST','spots',409,**d)
id=str(req(g,'GET','spots')[-1]['id'])
req(a,'PUT','spots/'+id,**dict(d,title='新园区'))
assert req(g,'GET','spots')[-1]['title']=='新园区'
req(g,'PUT','saved/'+id)
req(a,'DELETE','spots/'+id)
assert not req(g,'GET','saved')
req(a,'GET','stats')
req(a,'POST','logout');req(a,'GET','stats',401)
r=req(g,'POST','ask',text='想徒步看瀑布')
print(r['engine'],r['answer'])
assert r['hits'][0]['spot']['id']==1 and r['hits'][0]['score']==8
assert len(req(g,'GET','history'))==3
print('PASS')

# 游客不写入问答表，统计总数也应保持不变。
visitor = requests.Session()
login(a, "admin", "River@826")
before = req(a, "GET", "stats")["问答次数"]
assert req(visitor, "POST", "ask", text="想徒步看瀑布")["hits"][0]["spot"]["id"] == 1
assert req(a, "GET", "stats")["问答次数"] == before
req(visitor, "GET", "history", 401)
req(visitor, "PUT", "saved/1", 401)

# 注册、重名、角色与个人数据隔离。
from uuid import uuid4

name = "旅行者_" + uuid4().hex[:8]
password = "TravelTest_123"
form = dict(name=name, password=password, confirmPassword=password)
for changes in ({"name": "!"}, {"confirmPassword": "wrong"},
                {"password": "short", "confirmPassword": "short"},
                {"password": "中" * 25, "confirmPassword": "中" * 25}):
    req(visitor, "POST", "register", 400, **{**form, **changes})

req(visitor, "POST", "register", 201, role="ADMIN", **form)
assert req(visitor, "GET", "me") == {"role": "USER", "name": name}
req(visitor, "GET", "stats", 403)
req(visitor, "DELETE", "spots/1", 403)
req(requests.Session(), "POST", "register", 409, **form)
assert req(visitor, "GET", "history") == []
req(visitor, "POST", "ask", text="五泄门票")
req(visitor, "PUT", "saved/1")
req(visitor, "POST", "logout")
req(visitor, "GET", "history", 401)
login(visitor, name, password)
assert len(req(visitor, "GET", "history")) == 1
assert req(visitor, "GET", "saved") == [1]
assert req(g, "GET", "saved") == []
assert len(req(g, "GET", "history")) == 3
print("注册与游客权限测试通过")

for question, expected in [
    ("诸暨最著名的几个景点", 3),
    ("介绍一下诸暨最著名的几个景点", 3),
    ("介绍一下诸暨", 3),
    ("第一次来诸暨，推荐两处必去景点", 2),
    ("诸暨五大景点", 5),
]:
    reply = req(requests.Session(), "POST", "ask", text=question)
    assert len(reply["hits"]) == expected
    for index, hit in enumerate(reply["hits"], 1):
        assert f"[{index}] " + hit["spot"]["title"] in reply["answer"]
    print(question, reply["engine"])

def follow(text, ids):
    answer = req(requests.Session(), "POST", "ask", text=text, previous=ids)
    return [hit["spot"]["id"] for hit in answer["hits"]]

assert follow("第二个怎么玩", [2, 1, 3]) == [1]
assert follow("其中哪个适合孩子", [2, 1, 3]) == [3]
assert follow("我只有两小时", [2, 1, 3]) == [2, 3]
assert follow("其中哪个最久", [2, 1, 3]) == [1]
assert follow("第四个呢", [2, 1, 3]) == []
assert not set(follow("换一批", [2, 1, 3])) & {2, 1, 3}
req(requests.Session(), "POST", "ask", 400, text="第一个", previous=[None])
print("追问测试通过")
