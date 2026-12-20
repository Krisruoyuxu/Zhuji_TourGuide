INSERT INTO spot SELECT 1,'五泄风景区','山水','瀑布 徒步 山水 摄影 爬山 五洩',4,'五泄以层层跌落的瀑布为看点。可以先在湖边看两岸山色，再沿东源方向找一处观瀑点。想拍慢门水流，可以多留一段停留时间，行程不必排满。','https://sx.bendibao.com/tour/2024924/27401.shtm' WHERE NOT EXISTS (SELECT 1 FROM migration WHERE version_no=1) AND NOT EXISTS (SELECT 1 FROM spot WHERE id=1);
INSERT INTO spot SELECT 2,'西施故里旅游区','人文','西施 浣纱 历史 文化 散步 情侣 江边',2,'沿浣江散步，围绕西施传说与越地文化安排参观。先从江边看水岸格局，再选择一处文化展陈细读，最后回到河边。适合希望少赶路的半日游。','https://thirdpage.thepaper.cn/h5/jrtt/31666774' WHERE NOT EXISTS (SELECT 1 FROM migration WHERE version_no=1) AND NOT EXISTS (SELECT 1 FROM spot WHERE id=2);
INSERT INTO spot SELECT 3,'山下湖珍珠小镇','体验','珍珠 开蚌 购物 手作 亲子 雨天',2,'这里可以了解淡水珍珠从养殖到加工的过程。亲子游可先观察珠形与光泽，再向商户询问开蚌体验的计价方式。雨天出发前应确认室内项目是否开放。','https://thirdpage.thepaper.cn/h5/jrtt/31666774' WHERE NOT EXISTS (SELECT 1 FROM migration WHERE version_no=1) AND NOT EXISTS (SELECT 1 FROM spot WHERE id=3);
INSERT INTO spot SELECT 4,'白塔湖国家湿地公园','山水','湖泊 湿地 观鸟 自然 摄影 亲子',3,'把白塔湖作为认识湿地的自然课堂。可从开阔水面和岸边植被入手，对比不同环境里的鸟类活动。带孩子时可以做一张观察清单，记录看到的颜色和形态。','https://thirdpage.thepaper.cn/h5/jrtt/31666774' WHERE NOT EXISTS (SELECT 1 FROM migration WHERE version_no=1) AND NOT EXISTS (SELECT 1 FROM spot WHERE id=4);
INSERT INTO spot SELECT 5,'十四都村','人文','古村 古建筑 历史 建筑 摄影 文化',2,'村落以清代建筑群为特色。可把藏绿古建筑和周氏宗祠作为观察线索，比较门楼、院落与街巷之间的关系。拍照前留意民居边界，尊重当地生活。','https://m.thepaper.cn/newsDetail_forward_28380756' WHERE NOT EXISTS (SELECT 1 FROM migration WHERE version_no=1) AND NOT EXISTS (SELECT 1 FROM spot WHERE id=5);
INSERT INTO spot SELECT 6,'马剑老街','人文','古街 老街 慢游 散步 人文 建筑',1,'沿街观察旧店铺与街巷尺度，适合安排一段短距离慢游。若从五泄方向继续走访传统聚落，可以把老街作为补充一站，出发前单独核对交通时间。','https://m.thepaper.cn/newsDetail_forward_28380756' WHERE NOT EXISTS (SELECT 1 FROM migration WHERE version_no=1) AND NOT EXISTS (SELECT 1 FROM spot WHERE id=6);
INSERT INTO spot SELECT 7,'米果果小镇','体验','亲子 农业 研学 田园 孩子 体验',3,'以田园和农业体验为主题，适合带孩子围绕作物生长做观察。可与山下湖珍珠小镇组合，一站了解农业，一站了解珍珠加工。具体体验项目按当日安排选择。','https://thirdpage.thepaper.cn/h5/jrtt/31666774' WHERE NOT EXISTS (SELECT 1 FROM migration WHERE version_no=1) AND NOT EXISTS (SELECT 1 FROM spot WHERE id=7);
INSERT INTO spot SELECT 8,'大唐袜艺小镇','体验','工业 纺织 袜子 研学 工艺 设计',2,'从一双袜子入手了解诸暨的纺织产业。参观时可以关注原料、织造与图案设计三个环节，比较日常用品中的工艺差别。团体参观前先核实接待条件。','https://sx.bendibao.com/tour/2024924/27401.shtm' WHERE NOT EXISTS (SELECT 1 FROM migration WHERE version_no=1) AND NOT EXISTS (SELECT 1 FROM spot WHERE id=8);
MERGE INTO migration KEY(version_no) VALUES(1);

-- 第二批资料只导入一次，保留原账号、收藏以及管理员的修改。
INSERT INTO spot (id, title, category, tags, hours, body, link)
SELECT 9, '斗岩风景区', '山水', '奇岩 山峰 山景 爬山 摄影', 3,
       '想看岩壁和山形，可以把斗岩作为目的地。试着在山脚和较高处分别取景，比较岩峰的轮廓。出发前确认步道开放情况。',
       'https://www.yeecai.com/tour/showSceneInfo?id=1819'
WHERE NOT EXISTS (SELECT 1 FROM migration WHERE version_no = 2)
  AND NOT EXISTS (SELECT 1 FROM spot WHERE id = 9 OR title = '斗岩风景区');

INSERT INTO spot (id, title, category, tags, hours, body, link)
SELECT 10, '香榧森林公园', '山水', '香榧 古树 森林 林间 植物 自然', 3,
       '这里的主角是成片的香榧树。可以把林间漫步变成植物观察，看看树冠的形状和林下光影。不要随意采摘果实。',
       'https://you.ctrip.com/sight/zhuji690/109839.html'
WHERE NOT EXISTS (SELECT 1 FROM migration WHERE version_no = 2)
  AND NOT EXISTS (SELECT 1 FROM spot WHERE id = 10 OR title = '香榧森林公园');

INSERT INTO spot (id, title, category, tags, hours, body, link)
SELECT 11, '枫桥经验陈列馆', '人文', '枫桥 陈列馆 展览 室内 研学 雨天', 1,
       '陈列馆位于枫桥古镇孝义路入口一带，靠近枫溪江。适合想了解基层治理和枫桥经验的访客，可结合古镇街巷一起参观。行前确认接待安排。',
       'https://sxsk.sx.gov.cn/art/2023/10/23/art_1485117_58722127.html'
WHERE NOT EXISTS (SELECT 1 FROM migration WHERE version_no = 2)
  AND NOT EXISTS (SELECT 1 FROM spot WHERE id = 11 OR title = '枫桥经验陈列馆');

INSERT INTO spot (id, title, category, tags, hours, body, link)
SELECT 12, '马剑戴氏宗祠', '人文', '马剑 宗祠 民俗 牌匾 历史 室内', 1,
       '宗祠里的民俗展陈与牌匾能帮助理解马剑的地方文化。可以先逛老街再来这里，留意街巷里见过的生活器物。入内前确认开放情况。',
       'https://m.thepaper.cn/newsDetail_forward_28380756'
WHERE NOT EXISTS (SELECT 1 FROM migration WHERE version_no = 2)
  AND NOT EXISTS (SELECT 1 FROM spot WHERE id = 12 OR title = '马剑戴氏宗祠');

INSERT INTO spot (id, title, category, tags, hours, body, link)
SELECT 13, '红枫岭营地', '体验', '露营 房车 户外 运动 自然 研学', 3,
       '五泄镇红枫岭村的营地把户外运动和自然研学放在一起。喜欢慢节奏的人可以只留一段营地休息时间，若要体验房车请提前确认。',
       'https://m.thepaper.cn/newsDetail_forward_28380756'
WHERE NOT EXISTS (SELECT 1 FROM migration WHERE version_no = 2)
  AND NOT EXISTS (SELECT 1 FROM spot WHERE id = 13 OR title = '红枫岭营地');

INSERT INTO spot (id, title, category, tags, hours, body, link)
SELECT 14, '时空马剑谷世界', '体验', '马剑 栗金村 萌宠 丛林穿越 露营 亲子', 3,
       '马剑镇栗金村的乡村游乐项目包括萌宠互动和丛林体验。带孩子可以先选一项体验，提前核实项目开放和年龄要求。',
       'https://m.thepaper.cn/newsDetail_forward_28380756'
WHERE NOT EXISTS (SELECT 1 FROM migration WHERE version_no = 2)
  AND NOT EXISTS (SELECT 1 FROM spot WHERE id = 14 OR title = '时空马剑谷世界');

INSERT INTO spot (id, title, category, tags, hours, body, link)
SELECT 15, '藏绿古建筑群', '人文', '藏绿 古建 清代 民居 十四都', 1,
       '藏绿是十四都村的一部分，可以从民居院落看清代村庄的空间布局。与十四都村合并游览时无需重复计算时间，参观以公共区域为限。',
       'https://m.thepaper.cn/newsDetail_forward_28380756'
WHERE NOT EXISTS (SELECT 1 FROM migration WHERE version_no = 2)
  AND NOT EXISTS (SELECT 1 FROM spot WHERE id = 15 OR title = '藏绿古建筑群');

INSERT INTO spot (id, title, category, tags, hours, body, link)
SELECT 16, '十四都周氏宗祠', '人文', '周氏 宗祠 十四都 周敦颐 莲文化', 1,
       '在十四都村看周氏宗祠，可结合周敦颐后裔的聚居历史来理解村里的莲文化。建议和藏绿古建筑群一起安排，留意现场参观规定。',
       'https://m.thepaper.cn/newsDetail_forward_28380756'
WHERE NOT EXISTS (SELECT 1 FROM migration WHERE version_no = 2)
  AND NOT EXISTS (SELECT 1 FROM spot WHERE id = 16 OR title = '十四都周氏宗祠');

MERGE INTO migration KEY(version_no) VALUES(2);
