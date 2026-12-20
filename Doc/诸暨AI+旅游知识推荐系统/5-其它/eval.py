import requests
s=requests.Session();u='http://127.0.0.1:8096/api/'
s.post(u+'login',json=dict(name='guest',password='Trip@826')).raise_for_status()
for q,i in [('想徒步看瀑布',1),('江边听西施的故事',2),('带小朋友去开蚌',3),('湿地观鸟',4),('想拍古村建筑',5),('去老街走走',6),('亲子研学去哪儿',7),('想了解袜子和纺织',8),('下雨天看珍珠',3),('想看飞流直下的水',1),('浪漫约会',2),('希望感受田园生活',7),('火星基地',0),('五泄几点开门',-1)]:
 a=s.post(u+'ask',json=dict(text=q)).json();h=a['hits']
 top=-1 if a['engine']=='时效提示' else h[0]['spot']['id'] if h else 0
 print(q,i,top,h[0]['score'] if h else 0,'✓' if top==i else '×')
