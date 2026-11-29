import hashlib,json,base64,io
from pathlib import Path
from PIL import Image
root=Path('/tmp/ziiply-49av')
# Rectangles checked against the publisher's printed product panels.
pages={
1:[('Atria nauta',10,553,107,646),('Clemenules',458,182,604,352),('Fazer kääreelliset',130,694,231,853),('Pouttu',222,527,301,653)],
2:[('K-Menu',247,425,391,551),('PAPRIKA',425,424,507,622),('Royal Gala',13,432,201,545)],
3:[('Juustoportti',425,437,493,587),('Valio laktoosittomat',224,437,281,586),('Savuhovi',11,442,93,580),('Vaasan pehmeät',20,229,199,322),('Khoisan',16,64,91,216),('PrimaDog',58,648,167,828),('PrimaCat',323,636,481,797)],
4:[('Atria artesaani',14,641,93,785),('Kariniemen',502,438,616,531),('Kotisinappi',222,665,307,785),('Kivikylän',218,427,308,581),('Saarioinen',12,433,96,578),('Tamminen',420,675,496,790)],
5:[('Apetina',13,435,110,577),('Atria kanan minuuttifileet',420,645,515,787),('KIEHU',49,233,106,379),('MUREA',219,640,300,785),('Valio laktoositon keittiön',21,645,107,786)],
6:[('Doritos',432,650,525,797),('Jack Link',430,266,523,386),('Knatter',221,647,309,798),('Malaco',426,447,523,587),('Estrella',22,649,104,805),('Paahdetut',421,77,527,173)],
7:[('Celsius',424,646,489,790),('Nåbe',23,447,88,582),('Olvi Vichyt',241,637,405,754),('Red Bull',13,673,92,783),('Urheilujuomat',18,63,90,174),('Vitamiinivedet',16,220,91,371)],
8:[('Elmex',177,653,234,745),('Biozell',420,198,486,346)],
9:[('Scandy',165,175,392,433),('WhiteON',30,651,138,829),('The Humble',449,256,599,377),('Colgate',16,483,180,624),('Nivea',350,479,470,615),('Carmex',326,644,509,840)],
10:[('Max Factor',258,295,367,420),('Taika',14,480,204,620),('Lavera',327,473,529,614),('Laponie',75,643,145,837),('Murumuru',326,648,502,835)],
11:[('FAIRY',51,86,160,294),('WC-puhdistusaineet',30,326,166,548),('Finish',300,102,478,317),('Sini pikasiivous',12,586,290,803)],
12:[('Lotus Soft',30,123,331,300),('Lotus Emilia',486,122,732,300),('Pirkka paistopussi',44,480,224,696),('Libero',423,757,727,896)],
}
cells=[]
mapping={}
for page,rectangles in pages.items():
 image=Image.open(root/(f'page-{page:02}.png' if page<12 else 'check-12.png')).convert('RGB')
 for prefix,*rect in rectangles:
  assert 0<=rect[0]<rect[2]<=image.width and 0<=rect[1]<rect[3]<=image.height
  crop=image.crop(rect)
  crop.thumbnail((280,280))
  canvas=Image.new('RGB',(300,300),'white')
  canvas.paste(crop,((300-crop.width)//2,(300-crop.height)//2))
  data=io.BytesIO()
  canvas.save(data,'JPEG',quality=86,optimize=True)
  key=hashlib.sha256(prefix.encode()).hexdigest()[:16]
  y=len(cells)*300
  cells.append(f'<view id="{key}" viewBox="0 {y} 300 300"/><image x="0" y="{y}" width="300" height="300" href="data:image/jpeg;base64,{base64.b64encode(data.getvalue()).decode()}"/>')
  mapping[prefix]=key
(root/'reviewed-images.svg').write_text('<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300" viewBox="0 0 300 300">'+''.join(cells)+'</svg>')
(root/'reviewed-image-map.json').write_text(json.dumps(mapping,ensure_ascii=False))
print(len(cells))
