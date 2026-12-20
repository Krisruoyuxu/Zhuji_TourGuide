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
assert len(req(g,'GET','spots'))==8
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
