import copy,importlib.util,json,random
from pathlib import Path
spec=importlib.util.spec_from_file_location('parser',Path(__file__).with_name('eurospar-pdf-parser.py'))
parser=importlib.util.module_from_spec(spec);spec.loader.exec_module(parser)
fixture=json.loads(Path('data/eurospar/42-2026-pdf-spans.json').read_text())

def run(pages):return parser.parse_pages(pages,fixture['pdfSha256'])
result=run(fixture['pages'])
assert result['issue']=='42/26'
assert result['validity']=={'from':'2026-10-12','to':'2026-10-14'}
assert len(result['stores'])==6 and 'Järvenpää' in result['stores']
expected={
 'kirjolohifileepala':(5.99,None,'Kala'),
 'proteiinivanukkaat':(5,4,'Maitotuotteet'),
 'tomaatti':(3.99,None,'Hevi'),
 'jauheliha':(5.99,None,'Liha & makkarat'),
 'siivet':(2.99,None,'Liha & makkarat'),
 'omena':(2.99,None,'Hevi'),
 'kiivi':(2.89,None,'Hevi'),
 'juustoviipaleet':(4,2,'Maitotuotteet'),
 'paahtoleivät':(1.69,None,'Leipomo'),
 'uunilenkki':(3,2,'Liha & makkarat'),
 'mikroateriat':(1.99,None,'Valmisruoka'),
 'jäätelöt':(1,None,'Pakasteet'),
 'marjapiirakka':(3.5,2,'Leipomo'),
 'pasteija':(2,3,'Leipomo'),
 'hillomunkki':(3,6,'Leipomo'),
}
assert len(result['offers'])==len(expected)==15
for token,(price,quantity,category) in expected.items():
 matches=[r for r in result['offers'] if token in r['name']]
 assert len(matches)==1,token
 row=matches[0]
 assert (row['offerPrice'],(row['multiUnit'] or {}).get('quantity'),row['category'])==(price,quantity,category),row
 assert row['eans']==[]
 assert row['sourceEvidence']['pdfSha256']==fixture['pdfSha256']

assert all(r['priceBasis']=='per-kg' and r['isWeightedProduct'] for r in result['offers'] if r['name'] in ('omena','tomaatti'))
assert next(r for r in result['offers'] if 'kirjolohifileepala' in r['name'])['restriction']=='Enintään 3 kpl/talous'

# Publisher reading order may change while visual geometry remains identical.
shuffled=copy.deepcopy(fixture['pages']);random.Random(42).shuffle(shuffled[0]['spans'])
assert sorted(run(shuffled)['offers'],key=lambda r:r['id'])==sorted(result['offers'],key=lambda r:r['id'])

# Losing a cents span must reject the publication rather than invent a price.
broken=copy.deepcopy(fixture['pages'])
broken[0]['spans']=[s for s in broken[0]['spans'] if not (s['text']=='69' and 'Digital' in s['font'])]
try:run(broken)
except ValueError:pass
else:raise AssertionError('Missing price cents accepted')
print('PASS EUROSPAR 42/26: 15 source prices, multi-buys, categories, dates, spatial reorder and fail-closed cents')

# Current 43/2026 leaflet: store footer is not a product; top-row products count.
current=json.loads(Path('data/eurospar/43-2026-pdf-spans.json').read_text())
r=parser.parse_pages(current['pages'],current['pdfSha256'])
assert r['issue']=='43/26' and len(r['offers'])==35
assert r['validity']=={'from':'2026-10-22','to':'2026-10-25'}
assert not any('|' in o['name'] for o in r['offers'])
for token,price in [('viljaporsaan fileepihvit',6.99),('kasslerpala',10.99),('kirjolohifilee',12.99)]:
 assert len([o for o in r['offers'] if token in o['name'] and o['offerPrice']==price])==1
print('PASS EUROSPAR 43/2026: 35 offers, footer exclusion, top row and full year')

# A holiday double issue can span month/year boundaries and contain a shorter
# front-page sale and coupon dates that do not extend the publication period.
double_issue=copy.deepcopy(fixture['pages'])
double_issue[0]['text']=(
 'EUROSPAR 52–53/2026\n'
 'IISALMI | JOENSUU | JÄRVENPÄÄ\n'
 'Tarjoukset ovat voimassa myymälöissä maanantaista sunnuntaihin 28.12.–3.1.2027.\n'
 'Tämän sivun tarjoukset voimassa ma-ke 28.–30.12.2026\n'
 'Kuponki voimassa 4.–6.1.2027.'
)
r=run(double_issue)
assert r['issue']=='52-53/26'
assert r['validity']=={'from':'2026-12-28','to':'2027-01-03'}
assert all(o['validFrom']=='2026-12-28' and o['validTo']=='2026-12-30' for o in r['offers'])

# The same typography can be used by a different chain with its own store scope.
double_issue[0]['text']=double_issue[0]['text'].replace('EUROSPAR 52–53/2026','RUOKA 52–53/26').replace(
 'IISALMI | JOENSUU | JÄRVENPÄÄ',
 'Tarjoukset ovat voimassa ruokakaupoissamme: Centtilä (rajoitettu valikoima), Oulu (Jukola, Kaijo) ja Varkaus tai niin kauan kuin tuotteita riittää.'
)
r=parser.parse_pages(double_issue,fixture['pdfSha256'],'tokmanni')
assert r['stores']==['Centtilä','Oulu Jukola','Oulu Kaijonharju','Varkaus']
assert all(o['id'].startswith('tokmanni:52-53/26:') and o['chain']=='TOKMANNI' for o in r['offers'])
print('PASS double issue: publication and cover periods, New Year and independent store scope')

# Two adjacent panels must produce two independent images from the same PDF.
import tempfile
import hashlib
import fitz

image_spec=importlib.util.spec_from_file_location('food_images',Path(__file__).with_name('render-food-leaflet-images.py'))
image_renderer=importlib.util.module_from_spec(image_spec)
image_spec.loader.exec_module(image_renderer)
with tempfile.TemporaryDirectory() as folder:
 folder=Path(folder)
 pdf=folder/'leaflet.pdf'
 with fitz.open() as doc:
  page=doc.new_page(width=400,height=540)
  page.draw_rect(fitz.Rect(12,48,195,280),color=None,fill=(1,0,0))
  page.draw_rect(fitz.Rect(205,48,388,280),color=None,fill=(0,0,1))
  doc.save(pdf)
 digest=hashlib.sha256(pdf.read_bytes()).hexdigest()
 rows=[
  {'id':'left','page':1,'sourceEvidence':{'pdfSha256':digest,'heading':[24,63],'price':[31,210,90,252]}},
  {'id':'right','page':1,'sourceEvidence':{'pdfSha256':digest,'heading':[219,63],'percentage':[225,210,276,252]}},
 ]
 result=image_renderer.render(pdf,rows,'eurospar',folder)
 assert set(result['paths'])=={'left','right'} and not result['missing']
 for key,channel in [('left',0),('right',2)]:
  path=folder/digest/Path(result['paths'][key]).name
  pixmap=fitz.Pixmap(path)
  pixel=pixmap.pixel(pixmap.width//2,pixmap.height//2)
  assert pixel[channel]>240 and all(value<10 for index,value in enumerate(pixel) if index!=channel)
 rows[0]['sourceEvidence']['pdfSha256']='0'*64
 try:image_renderer.render(pdf,rows,'eurospar',folder)
 except ValueError as error:assert 'different PDF' in str(error)
 else:raise AssertionError('Accepted image coordinates from a different PDF')
print('PASS offer images: separate neighboring panels, percentage badges and matching PDF')
